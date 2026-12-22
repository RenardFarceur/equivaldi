import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nettoyer, compter, menage } from '../lib/mesures.js';

const T = Date.UTC(2026, 11, 22, 20, 0);
const env = x => Object.assign({ jour: '2026-12-22', n: { 'b:tick': 3, 'e:accueil': 2 }, d: ['b:tick'], premier: true, role: 'gerante' }, x);

test('un envoi est nettoyé : clés, nombres, dates', () => {
  assert.deepEqual(nettoyer(env(), T), { jour: '2026-12-22', n: { 'b:tick': 3, 'e:accueil': 2 }, d: ['b:tick'], premier: true, role: 'gerante' });
  assert.equal(nettoyer(null, T), null);
  assert.equal(nettoyer(env({ jour: '2026-12-01' }), T), null, 'trop vieux');
  assert.equal(nettoyer(env({ jour: '2027-01-15' }), T), null, 'futur');
  assert.equal(nettoyer(env({ jour: '../x' }), T), null);
  assert.equal(nettoyer(env({ n: { 'nom@mail.fr': 1, 'avec espace': 2, '': 1, '__proto__x.y': 1, 'b:x': -2, 'b:y': 'a' } }), T), null);
  assert.equal(nettoyer(env({ n: { 'b:tick': 1e9 } }), T).n['b:tick'], 3000);
  assert.equal(nettoyer(env({ role: 'patron' }), T).role, '');
  assert.equal(Object.keys(nettoyer(env({ n: Object.fromEntries(Array.from({ length: 900 }, (_, i) => ['k' + i, 1])) }), T).n).length, 250);
});

function base(docs = {}) {
  const data = new Map(Object.entries(docs)), efface = [];
  const fusion = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = v && v.plus ? (Number(o[k]) || 0) + v.plus : v && typeof v === 'object' && !Array.isArray(v) ? fusion(o[k] || {}, v) : v; return o; };
  const ref = p => ({ path: p, delete: async () => { efface.push(p); data.delete(p); } });
  return {
    data, efface,
    collection: c => ({
      doc: id => ref(c + '/' + id),
      where: (ch, op, v) => ({ limit: () => ({ get: async () => ({ docs: [...data].filter(([k, x]) => k.startsWith(c + '/') && x[ch] < v).map(([k]) => ({ ref: ref(k) })) }) }) }),
    }),
    recursiveDelete: async r => { efface.push(r.path); data.delete(r.path); },
    runTransaction: async fn => fn({ get: async r => ({ exists: data.has(r.path), data: () => data.get(r.path) }), set: (r, v) => data.set(r.path, fusion(data.get(r.path) || {}, v)) }),
  };
}
const plus = n => ({ plus: n });

test('les totaux s\'additionnent, sans rien qui désigne une personne', async () => {
  const db = base();
  await compter({ db, plus, data: Object.assign(env(), { uid: 'secret', email: 'a@b.fr' }), t: T });
  await compter({ db, plus, data: env({ premier: false, d: [] }), t: T });
  await compter({ db, plus, data: env({ role: 'equipe' }), t: T });
  const d = db.data.get('mesures/2026-12-22');
  assert.deepEqual(d, { jour: '2026-12-22', equipe: false, maj: T, n: { 'b:tick': 9, 'e:accueil': 6 }, d: { 'b:tick': 2 }, appareils: 2, roles: { gerante: 1, equipe: 1 } });
  assert.ok(!JSON.stringify([...db.data]).includes('secret'));
});

test("les comptes d'administration sont comptés à part", async () => {
  const db = base();
  await compter({ db, plus, data: env(), admin: true, t: T });
  assert.deepEqual([...db.data.keys()], ['mesures/2026-12-22_equipe']);
});

test('un document plein n\'accepte plus de nouvelles clés', async () => {
  const db = base({ 'mesures/2026-12-22': { n: Object.fromEntries(Array.from({ length: 1199 }, (_, i) => ['k' + i, 1])) } });
  await compter({ db, plus, data: env({ n: { k0: 1, neuf1: 1, neuf2: 1 } }), t: T });
  const n = db.data.get('mesures/2026-12-22').n;
  assert.equal(n.k0, 2);
  assert.equal(Object.keys(n).length, 1200);
});

test('ménage : transferts expirés et vieilles mesures', async () => {
  const db = base({ 'transferts/VIEUX': { expire: T - 8 * 864e5 }, 'transferts/RECENT': { expire: T - 864e5 }, 'mesures/2024-01-01': { jour: '2024-01-01' }, 'mesures/2026-12-01': { jour: '2026-12-01' } });
  assert.deepEqual(await menage({ db, t: T, log: { info() {} } }), { transferts: 1, mesures: 1 });
  assert.deepEqual(db.efface, ['transferts/VIEUX', 'mesures/2024-01-01']);
});
