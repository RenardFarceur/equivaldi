/* Rappels des tâches (21 décembre 2026).
   Dans l'appli, chacun peut demander « Me rappeler à 7 h 30 » sur une tâche : la tâche garde
   rappels = { uid: 'HH:MM' } et rappelH = ['HH:MM', …] (pour la requête). Toutes les 15 minutes, le serveur
   cherche les tâches dont un rappel tombe sur le créneau (heure de Paris), vérifie qu'elles sont encore
   à faire aujourd'hui, et envoie une notification aux téléphones de la personne (Web Push). */

export const FUSEAU = 'Europe/Paris';
export const PAS = 15;   // minutes entre deux passages

// date (AAAA-MM-JJ) et créneau (HH:MM, arrondi au quart d'heure inférieur) à Paris
export function maintenantParis(t = Date.now()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('fr-FR', { timeZone: FUSEAU, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(t)).filter(x => x.type !== 'literal').map(x => [x.type, x.value]));
  const m = Math.floor(Number(p.minute) / PAS) * PAS;
  return { jour: `${p.year}-${p.month}-${p.day}`, creneau: `${p.hour}:${String(m).padStart(2, '0')}` };
}
export const creneauDe = hhmm => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || ''));
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  return `${m[1].padStart(2, '0')}:${String(Math.floor(+m[2] / PAS) * PAS).padStart(2, '0')}`;
};

const ajoute = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// la même règle que tacheEtat() dans l'appli (30-logic.js) : la tâche est-elle à faire aujourd'hui ?
export function aFaireAujourdhui(tk, jour) {
  if (!tk) return false;
  const faits = (Array.isArray(tk.fait) ? tk.fait : []).filter(f => f && /^\d{4}-\d{2}-\d{2}$/.test(f.d)).map(f => f.d).sort().reverse();
  const der = faits[0] || null;
  if (tk.freq === 'une') {
    if (der) return false;
    const due = /^\d{4}-\d{2}-\d{2}$/.test(tk.date || '') ? tk.date : null;
    return !due || due <= jour;   // sans date : à faire ; datée : le jour même ou en retard
  }
  if (!der) return true;
  const n = tk.freq === 'jours' ? Math.max(1, Math.round(Number(tk.n) || 1)) : 1;
  return ajoute(der, n) <= jour;
}

// le texte de la notification
export function message(tk, { ecurie = '', cheval = '', pre = '' } = {}) {
  const ou = [cheval, pre].filter(Boolean).join(' · ');
  return {
    title: `Rappel · ${String(tk.titre || 'Tâche').slice(0, 80)}`,
    body: [ou, ecurie ? `À faire aujourd'hui · ${ecurie}` : "À faire aujourd'hui"].filter(Boolean).join('\n'),
    tag: `tache-${tk.id || ''}`,
    url: './?tache=' + encodeURIComponent(tk.id || ''),
  };
}

/* L'adresse d'envoi est écrite par le téléphone dans son propre document : on n'envoie qu'aux vrais services de
   notification des navigateurs, jamais à une adresse choisie par quelqu'un (22 décembre 2026). */
const SERVICES = [/^fcm\.googleapis\.com$/, /^([a-z0-9-]+\.)*push\.services\.mozilla\.com$/, /^([a-z0-9-]+\.)*push\.apple\.com$/, /^([a-z0-9-]+\.)*notify\.windows\.com$/];
export const APPAREILS_MAX = 10;   // par personne, les plus récents
export function adresseSure(sub) {
  if (!sub || typeof sub.endpoint !== 'string' || sub.endpoint.length > 1000) return false;
  try { const u = new URL(sub.endpoint); return u.protocol === 'https:' && !u.port && !u.username && SERVICES.some(r => r.test(u.hostname)); }
  catch (e) { return false; }
}
export const appareilsSurs = docs => docs.filter(a => adresseSure(a.data().abonnement))
  .sort((a, b) => (Number(b.data().le) || 0) - (Number(a.data().le) || 0)).slice(0, APPAREILS_MAX);

/* Un passage : db (firebase-admin), push(appareil, charge) → envoie ou lève une erreur avec statusCode. */
export async function envoyerRappels({ db, push, t = Date.now(), log = console }) {
  const { jour, creneau } = maintenantParis(t);
  const snap = await db.collectionGroup('taches').where('rappelH', 'array-contains', creneau).get();
  let envoyes = 0, taches = 0;
  const cacheNoms = new Map();
  for (const d of snap.docs) {
    const tk = Object.assign({ id: d.id }, d.data());
    if (!aFaireAujourdhui(tk, jour)) continue;
    const st = d.ref.parent.parent;   // structures/{sid}
    if (!st) continue;
    const uids = Object.entries(tk.rappels || {}).filter(([, h]) => creneauDe(h) === creneau).map(([u]) => u);
    if (!uids.length) continue;
    taches++;
    if (!cacheNoms.has(st.id)) {
      const s = await st.get();
      cacheNoms.set(st.id, s.exists ? (s.data().nom || '') : null);
    }
    const ecurie = cacheNoms.get(st.id);
    if (ecurie === null) continue;   // écurie supprimée
    let cheval = '', pre = '';
    if (tk.horseId) { const h = await st.collection('chevaux').doc(tk.horseId).get(); if (h.exists) cheval = h.data().nom || ''; }
    if (tk.preId) { const p = await st.collection('pres').doc(tk.preId).get(); if (p.exists) pre = p.data().nom || ''; }
    const charge = JSON.stringify(Object.assign(message(tk, { ecurie, cheval, pre }), { sid: st.id }));
    for (const uid of uids) {
      // seulement si la personne fait toujours partie de l'écurie
      if (!(await st.collection('membres').doc(uid).get()).exists) continue;
      const app = await db.collection('utilisateurs').doc(uid).collection('appareils').get();
      for (const a of appareilsSurs(app.docs)) {
        const sub = a.data().abonnement;
        try { await push(sub, charge); envoyes++; }
        catch (e) {
          // abonnement expiré ou retiré : on oublie cet appareil
          if (e && (e.statusCode === 404 || e.statusCode === 410)) await a.ref.delete();
          else log.warn('rappels: envoi refusé', { code: e && e.statusCode, message: e && e.message });
        }
      }
    }
  }
  return { jour, creneau, taches, envoyes };
}
