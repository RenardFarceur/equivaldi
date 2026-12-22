/* Rapport de la semaine (22 décembre 2026), pour l'administration.
   Chaque lundi à partir de 8 h (heure de Paris), la semaine écoulée (lundi à dimanche) est comparée à la précédente,
   rangée dans rapports/{lundi de la semaine}, puis annoncée par une notification aux comptes d'administration.
   Sources : les totaux anonymes (mesures) et les écuries (date de création, dernière ouverture, abonnement). */
import { maintenantParis, appareilsSurs } from './rappels.js';

const ajoute = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const JOUR = 86400000;

// la semaine finie la plus récente : du lundi au dimanche
export function semainePassee(jour) {
  const j = new Date(jour + 'T12:00:00Z').getUTCDay();          // 0 = dimanche
  const lundi = ajoute(jour, -((j + 6) % 7) - 7);
  return { du: lundi, au: ajoute(lundi, 6) };
}

// additionne des documents mesures/{jour} (les comptes d'administration sont écartés)
export function totaux(docs) {
  const r = { appareils: 0, appuis: 0, jours: 0, n: {}, d: {} };
  for (const x of docs) {
    if (!x || x.equipe) continue;
    r.jours++;
    r.appareils += Number(x.appareils) || 0;
    for (const c of ['n', 'd']) for (const [k, v] of Object.entries(x[c] || {})) if (Number.isFinite(v)) {
      r[c][k] = (r[c][k] || 0) + v;
      if (c === 'n' && k.startsWith('b:')) r.appuis += v;
    }
  }
  return r;
}

export function construire({ mesures, avant, ecuries, du, au, t }) {
  const a = totaux(mesures), b = totaux(avant);
  // fonctionnalités : part des journées d'utilisation où elles ont servi, en pour cent
  const part = (x, k) => x.appareils ? Math.min(100, Math.round((x.d[k] || 0) / x.appareils * 100)) : null;
  const f = [...new Set([...Object.keys(a.d), ...Object.keys(b.d)])].filter(k => k.startsWith('f:') && k !== 'f:admin')
    .map(k => ({ k: k.slice(2), part: part(a, k) || 0, avant: part(b, k) })).sort((x, y) => y.part - x.part);
  const boutons = Object.entries(a.n).filter(([k]) => k.startsWith('b:')).sort((x, y) => y[1] - x[1]).slice(0, 10)
    .map(([k, n]) => ({ k: k.slice(2), n, avant: b.n[k] || 0 }));
  const debut = Date.parse(du + 'T00:00:00Z') - 3600000, fin = debut + 7 * JOUR;   // à une heure près l'été : sans importance ici
  const E = { total: ecuries.length, nouvelles: 0, ouvertes: 0, abonnees: 0 };
  for (const e of ecuries) {
    if (e.creeLe >= debut && e.creeLe < fin) E.nouvelles++;
    if (e.vu >= t - 7 * JOUR) E.ouvertes++;
    const ab = e.abonnement || {};
    if (ab.source === 'stripe' && ab.statut === 'abonnee' && (ab.fin || 0) > t) E.abonnees++;
  }
  return { du, au, le: t, appareils: a.appareils, appareilsAvant: b.jours ? b.appareils : null, appuis: a.appuis, appuisAvant: b.jours ? b.appuis : null, jours: a.jours, fonctions: f, boutons, ecuries: E };
}

export function annonce(r) {
  const s = (n, un, pl) => `${n} ${n > 1 ? pl : un}`;
  const parJour = Math.round(r.appareils / 7 * 10) / 10;
  return {
    title: 'EquiValdi · la semaine en chiffres',
    body: r.appareils
      ? `${String(parJour).replace('.', ',')} téléphones par jour, ${s(r.ecuries.nouvelles, 'nouvelle écurie', 'nouvelles écuries')}. Touche pour voir le rapport.`
      : `Aucune utilisation mesurée, ${s(r.ecuries.nouvelles, 'nouvelle écurie', 'nouvelles écuries')}.`,
    tag: 'rapport-' + r.du, url: './?rapport=' + r.du,
  };
}

/* Appelé à chaque passage du planificateur : ne fait quelque chose que le lundi entre 8 h et midi, une seule fois.
   uidAdmins() → les identifiants des comptes d'administration ; push(abonnement, charge) comme pour les rappels. */
export async function rapportHebdo({ db, push, uidAdmins, t = Date.now(), log = console }) {
  const { jour, creneau } = maintenantParis(t);
  if (new Date(jour + 'T12:00:00Z').getUTCDay() !== 1 || creneau < '08:00' || creneau >= '12:00') return null;
  const { du, au } = semainePassee(jour), ref = db.collection('rapports').doc(du);
  if ((await ref.get()).exists) return null;
  const lire = async (d, f) => (await db.collection('mesures').where('jour', '>=', d).where('jour', '<=', f).get()).docs.map(x => x.data());
  const [mesures, avant, st] = await Promise.all([lire(du, au), lire(ajoute(du, -7), ajoute(du, -1)), db.collection('structures').select('creeLe', 'vu', 'abonnement').get()]);
  const r = construire({ mesures, avant, ecuries: st.docs.map(x => x.data()), du, au, t });
  try { await ref.create(r); } catch (e) { if (e && e.code === 6) return null; throw e; }   // déjà fait par un autre passage
  const charge = JSON.stringify(annonce(r));
  let envoyes = 0;
  for (const uid of await uidAdmins()) {
    const app = await db.collection('utilisateurs').doc(uid).collection('appareils').get();
    for (const a of appareilsSurs(app.docs)) {
      try { await push(a.data().abonnement, charge); envoyes++; }
      catch (e) { if (e && (e.statusCode === 404 || e.statusCode === 410)) await a.ref.delete(); else log.warn('rapport: envoi refusé', { code: e && e.statusCode }); }
    }
  }
  log.info('rapport', { du, au, envoyes });
  return { du, envoyes };
}
