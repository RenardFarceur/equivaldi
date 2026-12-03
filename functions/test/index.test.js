/* Les fonctions telles que Firebase les appelle : signature du webhook, connexion exigée.
   (Aucun appel réseau : l'événement de test vient de l'autre mode et s'arrête avant Firestore.) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import Stripe from 'stripe';

process.env.GCLOUD_PROJECT = process.env.GCLOUD_PROJECT || 'equivaldi-test';
process.env.STRIPE_CLE = 'rk_test_faux';
process.env.STRIPE_WEBHOOK = 'whsec_test_secret';
const { stripeWebhook, abonnementPayer, abonnementGerer, API_STRIPE } = await import('../index.js');

function reponse() {
  const r = { statut: 200, corps: null };
  r.status = s => { r.statut = s; return r; };
  r.send = b => { r.corps = b; return r; };
  r.json = b => { r.corps = b; return r; };
  r.set = () => r; r.setHeader = () => r; r.getHeader = () => undefined; r.end = () => r; r.on = () => r;
  return r;
}
function requete(corps, signature, methode = 'POST') {
  const brut = Buffer.from(corps);
  const h = { 'stripe-signature': signature, 'content-type': 'application/json' };
  return { method: methode, rawBody: brut, body: JSON.parse(corps), headers: h, header: k => h[k.toLowerCase()], get: k => h[k.toLowerCase()], url: '/', on() {} };
}
const payload = JSON.stringify({ id: 'evt_sig', object: 'event', type: 'customer.subscription.updated', livemode: true, data: { object: { id: 'sub_1' } } });

test('version de l\'API Stripe : celle de la bibliothèque installée', () => {
  assert.equal(API_STRIPE, '2026-11-18.endive');
});

test('webhook : signature valide acceptée, réponse 200', async () => {
  const sig = Stripe.webhooks.generateTestHeaderString({ payload, secret: 'whsec_test_secret' });
  const res = reponse();
  await stripeWebhook(requete(payload, sig), res);
  assert.equal(res.statut, 200);
  assert.deepEqual(res.corps, { recu: true, ignore: 'mode' });
});

test('webhook : signature fausse, corps modifié ou mauvaise méthode refusés', async () => {
  const faux = Stripe.webhooks.generateTestHeaderString({ payload, secret: 'whsec_autre' });
  let res = reponse();
  await stripeWebhook(requete(payload, faux), res);
  assert.equal(res.statut, 400);
  const bon = Stripe.webhooks.generateTestHeaderString({ payload, secret: 'whsec_test_secret' });
  res = reponse();
  await stripeWebhook(requete(payload.replace('sub_1', 'sub_2'), bon), res);
  assert.equal(res.statut, 400);
  res = reponse();
  await stripeWebhook(requete(payload, bon, 'GET'), res);
  assert.equal(res.statut, 405);
});

test('fonctions appelées par l\'appli : connexion et adresse vérifiée exigées', async () => {
  for (const f of [abonnementPayer, abonnementGerer]) {
    await assert.rejects(f.run({ auth: null, data: { sid: 'e1', offre: 'pro', formule: 'an' } }), e => e.code === 'unauthenticated');
    await assert.rejects(f.run({ auth: { uid: 'u1', token: { email: 'a@b.fr', email_verified: false } }, data: {} }), e => e.code === 'unauthenticated');
  }
});
