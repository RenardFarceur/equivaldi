import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { aPublier, publier, client, probleme, legendeFinale } from '../publier.mjs';

const cal = JSON.parse(readFileSync(new URL('../calendrier.json', import.meta.url)));
const pub = (o = {}) => ({ id: 'a', date: '2026-12-28', heure: '12:30', type: 'image', reseaux: ['instagram', 'facebook'], fichier: 'x.jpg', legende: 'Salut', ...o });
const T = s => new Date(s);

test('échéance à l’heure de Paris, hiver et été, sans rattrapage après 12 h', () => {
  const c = { publications: [pub()] };
  assert.equal(aPublier(c, {}, T('2026-12-28T11:29:00Z')).length, 0);
  assert.equal(aPublier(c, {}, T('2026-12-28T11:30:00Z')).length, 2);
  assert.equal(aPublier(c, {}, T('2026-12-29T00:00:00Z')).length, 0);
  assert.equal(aPublier({ publications: [pub({ date: '2027-07-01' })] }, {}, T('2027-07-01T10:30:00Z')).length, 2);
  assert.equal(aPublier(c, { 'a:instagram': {}, 'a:facebook': {} }, T('2026-12-28T12:00:00Z')).length, 0);
});

function fauxMeta({ echec } = {}) {
  const appels = [];
  const fetch = async (url, o) => {
    const chemin = new URL(url).pathname.replace('/v26.0/', '');
    appels.push(`${o.method} ${chemin}`);
    if (echec && chemin.endsWith(echec)) return { ok: false, status: 400, json: async () => ({ error: { message: 'refusé' } }) };
    const j = chemin === 'PAGE' ? { name: 'EquiValdi', instagram_business_account: { id: 'IG' } }
      : chemin === 'IG/media' ? { id: 'BOITE' } : chemin === 'BOITE' ? { status_code: 'FINISHED' }
      : chemin === 'PAGE/video_reels' ? { video_id: 'V', upload_url: 'https://rupload.facebook.com/V' } : { id: '1', post_id: '2' };
    return { ok: true, json: async () => j };
  };
  return { appels, api: client({ pageId: 'PAGE', jeton: 'j', fetch }) };
}
const passer = (o) => publier({ etat: {}, maintenant: T('2026-12-28T11:40:00Z'), actif: true, existe: () => true, sauver: async () => {}, dire: () => {}, ...o });

test('image puis reel publiés sur les deux réseaux, une seule fois', async () => {
  for (const p of [pub(), pub({ type: 'reel', fichier: 'x.mp4' })]) {
    const { api, appels } = fauxMeta(), etat = {};
    const c = { publications: [p] };
    assert.equal(await passer({ calendrier: c, api, etat }), 0);
    assert.equal(etat['a:instagram'].statut, 'publié');
    assert.equal(etat['a:facebook'].statut, 'publié');
    const n = appels.length;
    await passer({ calendrier: c, api, etat });
    assert.equal(appels.length, n);
  }
});

test('essai à blanc : aucun appel', async () => {
  const { api, appels } = fauxMeta();
  await passer({ calendrier: { publications: [pub()] }, api, actif: false });
  assert.deepEqual(appels, []);
});

test('échec avant publication : réessayé ; échec au geste final : jamais rejoué', async () => {
  const c = { publications: [pub({ reseaux: ['instagram'] })] };
  let etat = {};
  assert.equal(await passer({ calendrier: c, etat, api: fauxMeta({ echec: 'IG/media' }).api }), 1);
  assert.deepEqual(etat, {});
  etat = {};
  assert.equal(await passer({ calendrier: c, etat, api: fauxMeta({ echec: 'media_publish' }).api }), 1);
  assert.equal(etat['a:instagram'].statut, 'incertain');
});

test('garde-fous : XX, conditions du code, fichier absent', () => {
  const oui = () => true;
  assert.match(probleme(pub(), 'facebook', 'Il reste XX codes', oui), /XX/);
  assert.match(probleme(pub(), 'facebook', 'Code BIENVENUE50 !', oui), /conditions/);
  assert.match(probleme(pub(), 'facebook', 'Salut', () => false), /absent/);
  assert.equal(legendeFinale(pub({ legende: 'Reste XX' }), 87), 'Reste 87');
});

test('calendrier : identifiants uniques, images présentes, conditions du code', () => {
  assert.equal(new Set(cal.publications.map(p => p.id)).size, cal.publications.length);
  for (const p of cal.publications) {
    const s = probleme(p, 'instagram', legendeFinale(p, 50), f => p.type === 'reel' || existsSync(new URL(`../../campagne/${f}`, import.meta.url)));
    assert.equal(s, null, p.id);
  }
});

test('publication bloquée : une seule alerte, puis publiée une fois corrigée', async () => {
  const c = { publications: [pub({ reseaux: ['facebook'] })] }, etat = {}, { api } = fauxMeta();
  assert.equal(await passer({ calendrier: c, api, etat, existe: () => false }), 1);
  assert.equal(await passer({ calendrier: c, api, etat, existe: () => false }), 0);
  assert.equal(await passer({ calendrier: c, api, etat }), 0);
  assert.equal(etat['a:facebook'].statut, 'publié');
});
