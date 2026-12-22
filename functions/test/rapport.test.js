import { test } from 'node:test';
import assert from 'node:assert/strict';
import { semainePassee, construire, annonce, rapportHebdo } from '../lib/rapport.js';

const LUNDI = Date.UTC(2026, 11, 28, 7, 0);   // lundi 28 décembre 2026, 8 h à Paris
const m = (jour, appareils, d, n, equipe = false) => ({ jour, appareils, d, n, equipe });

test('la semaine passée va du lundi au dimanche', () => {
  assert.deepEqual(semainePassee('2026-12-28'), { du: '2026-12-21', au: '2026-12-27' });
  assert.deepEqual(semainePassee('2026-12-27'), { du: '2026-12-14', au: '2026-12-20' });
  assert.deepEqual(semainePassee('2027-01-04'), { du: '2026-12-28', au: '2027-01-03' });
});

test('le rapport compare à la semaine d\'avant et ignore les comptes d\'administration', () => {
  const r = construire({
    du: '2026-12-21', au: '2026-12-27', t: LUNDI,
    mesures: [m('2026-12-22', 4, { 'f:foin': 2, 'f:taches': 4 }, { 'b:tick': 10, 'e:foin': 3 }), m('2026-12-23', 6, { 'f:foin': 3 }, { 'b:tick': 5 }), m('2026-12-23', 50, { 'f:foin': 50 }, { 'b:tick': 500 }, true)],
    avant: [m('2026-12-15', 5, { 'f:foin': 1 }, { 'b:tick': 3 })],
    ecuries: [{ creeLe: Date.UTC(2026, 11, 23), vu: LUNDI - 1000, abonnement: { statut: 'essai' } }, { creeLe: 1, vu: 1, abonnement: { source: 'stripe', statut: 'abonnee', fin: LUNDI + 1e6 } }, {}],
  });
  assert.equal(r.appareils, 10); assert.equal(r.appareilsAvant, 5);
  assert.equal(r.appuis, 15); assert.equal(r.appuisAvant, 3);
  assert.deepEqual(r.fonctions, [{ k: 'foin', part: 50, avant: 20 }, { k: 'taches', part: 40, avant: 0 }]);
  assert.deepEqual(r.boutons, [{ k: 'tick', n: 15, avant: 3 }]);
  assert.deepEqual(r.ecuries, { total: 3, nouvelles: 1, ouvertes: 1, abonnees: 1 });
  assert.match(annonce(r).body, /^1,4 téléphones par jour, 1 nouvelle écurie\./);
});

test('sans semaine d\'avant, pas de comparaison', () => {
  const r = construire({ du: '2026-12-21', au: '2026-12-27', t: LUNDI, mesures: [m('2026-12-22', 2, { 'f:foin': 1 }, {})], avant: [], ecuries: [] });
  assert.equal(r.appareilsAvant, null); assert.equal(r.fonctions[0].avant, null);
});

function base() {
  const ranges = new Map(), docs = d => ({ docs: d.map(x => ({ data: () => x })) });
  const q = { where: () => q, get: async () => docs([m('2026-12-22', 2, { 'f:foin': 1 }, { 'b:tick': 1 })]) };
  const app = { docs: [{ data: () => ({ le: 1, abonnement: { endpoint: 'https://fcm.googleapis.com/x' } }), ref: { delete: async () => {} } }] };
  return {
    ranges,
    collection: c => c === 'mesures' ? q : c === 'structures' ? { select: () => ({ get: async () => docs([{ creeLe: 1 }]) }) }
      : c === 'rapports' ? { doc: id => ({ get: async () => ({ exists: ranges.has(id) }), create: async v => { ranges.set(id, v); } }) }
        : { doc: () => ({ collection: () => ({ get: async () => app }) }) },
  };
}
test('une seule fois, le lundi entre 8 h et midi', async () => {
  const db = base(), envois = [], o = { db, push: async (s, c) => { envois.push(JSON.parse(c)); }, uidAdmins: async () => ['a', 'b'], log: { info() {}, warn() {} } };
  assert.equal(await rapportHebdo({ ...o, t: LUNDI - 15 * 60000 }), null, '7 h 45');
  assert.equal(await rapportHebdo({ ...o, t: LUNDI + 864e5 }), null, 'mardi');
  assert.equal(await rapportHebdo({ ...o, t: LUNDI + 4 * 36e5 }), null, 'midi');
  assert.deepEqual(await rapportHebdo({ ...o, t: LUNDI }), { du: '2026-12-21', envoyes: 2 });
  assert.equal(await rapportHebdo({ ...o, t: LUNDI + 15 * 60000 }), null, 'déjà fait');
  assert.equal(envois[0].url, './?rapport=2026-12-21');
  assert.equal(db.ranges.size, 1);
});
