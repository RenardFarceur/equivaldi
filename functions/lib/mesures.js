/* Mesure d'usage anonyme (22 décembre 2026) : quels boutons, quels écrans, quelles fonctionnalités servent.
   L'appli compte sur le téléphone, puis envoie des totaux : jamais de nom, de texte saisi, d'écurie ni de cheval.
   Le serveur additionne dans un document par jour, mesures/{AAAA-MM-JJ} :
     n  = { clé: nombre d'appuis }        d = { clé: nombre d'appareils qui s'en sont servis ce jour-là }
     roles = { gerante: appareils, … }    appareils = nombre d'appareils actifs ce jour-là
   Les comptes d'administration vont dans mesures/{jour}_equipe, pour ne pas fausser les chiffres.
   L'identifiant de la personne n'est ni enregistré ni journalisé. */

export const CLE = /^[a-z0-9][a-z0-9:_-]{0,59}$/i;
const ROLES = ['gerante', 'equipe', 'lecture', 'proprio', 'cavalier'];
const MAX_CLES = 250;          // clés acceptées dans un envoi
const MAX_CLES_JOUR = 1200;    // clés différentes dans un document (bien au-delà des boutons de l'appli)
const MAX_N = 3000;            // appuis sur une même clé dans un envoi
const JOUR = 86400000;

const isoParis = t => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));

// un envoi de l'appli, nettoyé ; null s'il n'y a rien d'utilisable
export function nettoyer(data, t = Date.now()) {
  const x = data && typeof data === 'object' ? data : {};
  const jour = String(x.jour || '');
  // un téléphone resté hors ligne peut envoyer jusqu'à 7 jours plus tard ; demain est accepté (horloges décalées)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(jour) || jour > isoParis(t + JOUR) || jour < isoParis(t - 7 * JOUR)) return null;
  const n = {}, d = [];
  const brut = x.n && typeof x.n === 'object' && !Array.isArray(x.n) ? Object.entries(x.n) : [];
  for (const [k, v] of brut.slice(0, MAX_CLES)) {
    const c = Math.floor(Number(v));
    if (CLE.test(k) && c > 0) n[k] = Math.min(c, MAX_N);
  }
  for (const k of (Array.isArray(x.d) ? x.d : []).slice(0, MAX_CLES)) if (typeof k === 'string' && n[k] && !d.includes(k)) d.push(k);
  if (!Object.keys(n).length) return null;
  return { jour, n, d, premier: x.premier === true, role: ROLES.includes(x.role) ? x.role : '' };
}

export async function compter({ db, plus, data, admin = false, t = Date.now() }) {
  const m = nettoyer(data, t);
  if (!m) return { ok: false };
  const ref = db.collection('mesures').doc(m.jour + (admin ? '_equipe' : ''));
  await db.runTransaction(async tx => {
    const s = await tx.get(ref), avant = (s.exists && s.data().n) || {};
    let place = Math.max(0, MAX_CLES_JOUR - Object.keys(avant).length);
    const n = {}, d = {};
    for (const [k, v] of Object.entries(m.n)) {
      if (!(k in avant) && place-- <= 0) continue;   // document plein : seules les clés connues continuent
      n[k] = plus(v);
      if (m.d.includes(k)) d[k] = plus(1);
    }
    const maj = { jour: m.jour, equipe: admin, maj: t, n, d };
    if (m.premier) { maj.appareils = plus(1); if (m.role) maj.roles = { [m.role]: plus(1) }; }
    tx.set(ref, maj, { merge: true });
  });
  return { ok: true };
}

/* Ménage quotidien : transferts de chevaux expirés depuis une semaine, mesures de plus de 25 mois */
export async function menage({ db, t = Date.now(), log = console }) {
  const tr = await db.collection('transferts').where('expire', '<', t - 7 * JOUR).limit(200).get();
  for (const x of tr.docs) await db.recursiveDelete(x.ref);
  const me = await db.collection('mesures').where('jour', '<', isoParis(t - 760 * JOUR)).limit(200).get();
  for (const x of me.docs) await x.ref.delete();
  const r = { transferts: tr.docs.length, mesures: me.docs.length };
  if (r.transferts || r.mesures) log.info('menage', r);
  return r;
}
