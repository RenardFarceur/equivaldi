import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maintenantParis, creneauDe, aFaireAujourdhui, message, envoyerRappels, adresseSure, appareilsSurs } from '../lib/rappels.js';

test('heure de Paris arrondie au quart d\'heure, été comme hiver', () => {
  assert.deepEqual(maintenantParis(Date.UTC(2026, 11, 21, 6, 37)), { jour: '2026-12-21', creneau: '07:30' });   // hiver : UTC+1
  assert.deepEqual(maintenantParis(Date.UTC(2026, 6, 14, 5, 0)), { jour: '2026-07-14', creneau: '07:00' });     // été : UTC+2
  assert.deepEqual(maintenantParis(Date.UTC(2026, 11, 31, 23, 10)), { jour: '2027-01-01', creneau: '00:00' });  // passage d'année
  assert.equal(creneauDe('7:44'), '07:30');
  assert.equal(creneauDe('25:00'), null);
});

test('à faire aujourd\'hui : même règle que l\'appli', () => {
  const j = '2026-12-21';
  assert.equal(aFaireAujourdhui({ freq: 'jour' }, j), true);
  assert.equal(aFaireAujourdhui({ freq: 'jour', fait: [{ d: '2026-12-21' }] }, j), false);
  assert.equal(aFaireAujourdhui({ freq: 'jour', fait: [{ d: '2026-12-20' }] }, j), true);
  assert.equal(aFaireAujourdhui({ freq: 'jours', n: 3, fait: [{ d: '2026-12-19' }] }, j), false);
  assert.equal(aFaireAujourdhui({ freq: 'jours', n: 3, fait: [{ d: '2026-12-18' }] }, j), true);
  assert.equal(aFaireAujourdhui({ freq: 'une', date: '2026-12-24' }, j), false);
  assert.equal(aFaireAujourdhui({ freq: 'une', date: '2026-12-20' }, j), true);
  assert.equal(aFaireAujourdhui({ freq: 'une', fait: [{ d: '2026-12-01' }] }, j), false);
});

test('texte de la notification', () => {
  const m = message({ id: 't1', titre: 'Foin du matin' }, { ecurie: 'Les Peupliers', cheval: 'Tornade' });
  assert.equal(m.title, 'Rappel · Foin du matin');
  assert.equal(m.body, "Tornade\nÀ faire aujourd'hui · Les Peupliers");
  assert.equal(m.tag, 'tache-t1');
});

// une petite base en mémoire : chemins « a/b/c/d » → données
function base(docs) {
  const data = new Map(Object.entries(docs));
  const ref = path => {
    const parts = path.split('/');
    return {
      id: parts.at(-1), path,
      get parent() { const c = parts.slice(0, -1); return { id: c.at(-1), get parent() { return c.length > 1 ? ref(c.slice(0, -1).join('/')) : null; } }; },
      get: async () => ({ exists: data.has(path), id: parts.at(-1), data: () => data.get(path), ref: ref(path) }),
      delete: async () => { data.delete(path); },
      collection: n => coll(path + '/' + n),
    };
  };
  const coll = path => ({
    doc: id => ref(path + '/' + id),
    get: async () => ({ docs: [...data.keys()].filter(k => k.startsWith(path + '/') && k.split('/').length === path.split('/').length + 1).map(k => ({ id: k.split('/').at(-1), data: () => data.get(k), ref: ref(k) })) }),
  });
  return {
    data,
    collection: coll,
    collectionGroup: nom => ({
      where: (champ, op, v) => ({
        get: async () => ({ docs: [...data.keys()].filter(k => { const p = k.split('/'); return p.at(-2) === nom && (data.get(k)[champ] || []).includes(v); })
          .map(k => ({ id: k.split('/').at(-1), data: () => data.get(k), ref: ref(k) })) }),
      }),
    }),
  };
}

test('un passage : bonne personne, bon créneau, tâche pas encore faite', async () => {
  const db = base({
    'structures/s1': { nom: 'Les Peupliers' },
    'structures/s1/membres/u1': { role: 'gerante' },
    'structures/s1/membres/u2': { role: 'equipe' },
    'structures/s1/chevaux/h1': { nom: 'Tornade' },
    'structures/s1/taches/t1': { titre: 'Foin du matin', freq: 'jour', horseId: 'h1', rappels: { u1: '07:30', u2: '18:00', u3: '07:30' }, rappelH: ['07:30', '18:00'] },
    'structures/s1/taches/t2': { titre: 'Déjà fait', freq: 'jour', fait: [{ d: '2026-12-21' }], rappels: { u1: '07:30' }, rappelH: ['07:30'] },
    'utilisateurs/u1/appareils/a1': { abonnement: { endpoint: 'https://fcm.googleapis.com/fcm/send/1' } },
    'utilisateurs/u1/appareils/a2': { abonnement: { endpoint: 'https://web.push.apple.com/expire' } },
    'utilisateurs/u2/appareils/a3': { abonnement: { endpoint: 'https://updates.push.services.mozilla.com/wpush/3' } },
    'utilisateurs/u3/appareils/a4': { abonnement: { endpoint: 'https://fcm.googleapis.com/fcm/send/4' } },   // ne fait plus partie de l'écurie
  });
  const envois = [];
  const push = async (sub, charge) => {
    if (sub.endpoint.endsWith('expire')) { const e = new Error('Gone'); e.statusCode = 410; throw e; }
    envois.push([sub.endpoint, JSON.parse(charge)]);
  };
  const r = await envoyerRappels({ db, push, t: Date.UTC(2026, 11, 21, 6, 33), log: { warn() {} } });
  assert.deepEqual(r, { jour: '2026-12-21', creneau: '07:30', taches: 1, envoyes: 1 });
  assert.deepEqual(envois.map(e => e[0]), ['https://fcm.googleapis.com/fcm/send/1']);
  assert.equal(envois[0][1].title, 'Rappel · Foin du matin');
  assert.match(envois[0][1].body, /Tornade/);
  assert.equal(db.data.has('utilisateurs/u1/appareils/a2'), false, "l'appareil expiré est oublié");
});

test("on n'envoie qu'aux services de notification des navigateurs", () => {
  const ok = u => adresseSure({ endpoint: u });
  assert.equal(ok('https://fcm.googleapis.com/fcm/send/abc'), true);
  assert.equal(ok('https://web.push.apple.com/QK'), true);
  assert.equal(ok('https://updates.push.services.mozilla.com/wpush/v2/x'), true);
  assert.equal(ok('https://wns2-par02p.notify.windows.com/w/?token=x'), true);
  for (const u of ['http://fcm.googleapis.com/x', 'https://exemple.fr/x', 'https://fcm.googleapis.com.exemple.fr/x', 'https://fcm.googleapis.com:8443/x',
    'https://a@fcm.googleapis.com/x', 'https://169.254.169.254/', 'https://localhost/', '', null]) assert.equal(ok(u), false, String(u));
  const docs = Array.from({ length: 14 }, (_, i) => ({ data: () => ({ le: i, abonnement: { endpoint: 'https://fcm.googleapis.com/' + i } }) }));
  assert.equal(appareilsSurs(docs).length, 10);
  assert.equal(appareilsSurs(docs)[0].data().le, 13);
});
