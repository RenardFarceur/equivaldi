import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creerServices, ETIQUETTE } from '../lib/services.js';
import { GRACE, champsAbonnement, finEssaiStripe } from '../lib/etat.js';
import { lireCle, TOUTES_LES_CLES, OFFRES } from '../lib/offres.js';
import { fauxFirestore, fauxStripe, abonnement, silencieux } from './faux.js';

const MAINTENANT = Date.UTC(2026, 11, 3, 12, 0, 0);
const JOUR = 86400000;
const PRIX = Object.fromEntries(TOUTES_LES_CLES.map(c => [c, { id: 'price_' + c, lookup_key: c, active: true }]));
const PORTAIL = [{ id: 'bpc_autre', metadata: {} }, { id: 'bpc_equivaldi', metadata: { equivaldi: 'portail' } }];

// une écurie e1 gérée par u1 (créée le 1er novembre 2026 : ni « à vie », ni en découverte)
function base(extra = {}) {
  return Object.assign({
    'structures/e1': { nom: 'Écurie du Valdi', gerante: 'u1', creeLe: Date.UTC(2026, 10, 10), abonnement: { statut: 'essai', finEssai: Date.UTC(2026, 10, 20) } },
    'structures/e1/membres/u1': { role: 'gerante', email: 'celia@exemple.fr' },
    'structures/e1/membres/u2': { role: 'equipe', email: 'lea@exemple.fr' }
  }, extra);
}
function monter({ db = fauxFirestore(base()), stripe = fauxStripe({ prix: PRIX, portail: PORTAIL }), modeLive = false } = {}) {
  return { db, stripe, s: creerServices({ stripe, db, modeLive, urlAppli: 'https://equivaldi.fr', maintenant: () => MAINTENANT, log: silencieux }) };
}
const GERANTE = { uid: 'u1', email: 'celia@exemple.fr', admin: false };
const appel = (stripe, nom) => stripe.appels.filter(a => a.nom === nom);
const rejette = async (p, code) => { await assert.rejects(p, e => e.code === code || (e.httpErrorCode && e.code === code) || String(e.code).endsWith(code)); };

test('catalogue : six prix, clés lisibles, montants décidés le 3 décembre', () => {
  assert.deepEqual(TOUTES_LES_CLES, ['sanspub_mois', 'sanspub_an', 'maison_mois', 'maison_an', 'pro_mois', 'pro_an']);
  assert.deepEqual(lireCle('pro_an'), { offre: 'pro', formule: 'an' });
  assert.equal(lireCle('gold_an'), null);
  assert.deepEqual(Object.fromEntries(Object.entries(OFFRES).map(([k, o]) => [k, o.prix])), { sanspub: { mois: 199, an: 990 }, maison: { mois: 499, an: 4990 }, pro: { mois: 1999, an: 19990 } });
});

test('payer : refuse une formule inconnue, une personne qui n\'est pas la gérante, une écurie à vie', async () => {
  const { s } = monter();
  await rejette(s.payer(GERANTE, { sid: 'e1', offre: 'gold', formule: 'an' }), 'invalid-argument');
  await rejette(s.payer(GERANTE, { sid: '../x', offre: 'pro', formule: 'an' }), 'invalid-argument');
  await rejette(s.payer({ uid: 'u2' }, { sid: 'e1', offre: 'pro', formule: 'an' }), 'permission-denied');
  await rejette(s.payer({ uid: 'u9' }, { sid: 'e1', offre: 'pro', formule: 'an' }), 'permission-denied');
  await rejette(s.payer(GERANTE, { sid: 'e404', offre: 'pro', formule: 'an' }), 'not-found');
  const v = monter({ db: fauxFirestore(base({ 'structures/e1': { nom: 'X', gerante: 'u1', creeLe: Date.UTC(2026, 9, 1), abonnement: { statut: 'fondatrice' } } })) });
  await rejette(v.s.payer(GERANTE, { sid: 'e1', offre: 'pro', formule: 'an' }), 'failed-precondition');
});

test('payer : une page de paiement Stripe avec TVA, numéro de TVA, CGV, sans liste de moyens de paiement', async () => {
  const { s, stripe, db } = monter();
  const r = await s.payer(GERANTE, { sid: 'e1', offre: 'maison', formule: 'an' });
  assert.match(r.url, /^https:\/\/checkout\.stripe\.com\//);
  const [cus] = appel(stripe, 'customers.create');
  assert.equal(cus.args[0].metadata.sid, 'e1');
  assert.equal(cus.args[0].email, 'celia@exemple.fr');
  assert.equal(cus.args[1].idempotencyKey, 'equivaldi-client-test-e1');
  const [cs] = appel(stripe, 'checkout.sessions.create');
  const p = cs.args[0];
  assert.equal(p.mode, 'subscription');
  assert.equal(p.customer, 'cus_1');
  assert.equal(p.client_reference_id, 'e1');
  assert.deepEqual(p.line_items, [{ price: 'price_maison_an', quantity: 1 }]);
  assert.deepEqual(p.automatic_tax, { enabled: true });
  assert.deepEqual(p.tax_id_collection, { enabled: true });
  assert.deepEqual(p.customer_update, { address: 'auto', name: 'auto' });
  assert.equal(p.billing_address_collection, 'auto');
  assert.deepEqual(p.consent_collection, { terms_of_service: 'required' });
  assert.equal(p.allow_promotion_codes, true);
  assert.match(p.custom_text.terms_of_service_acceptance.message, /conditions de vente/);
  assert.equal(p.locale, 'auto');
  assert.equal(p.success_url, 'https://equivaldi.fr/?abo=ok');
  assert.equal(p.cancel_url, 'https://equivaldi.fr/?abo=annule');
  assert.equal(p.integration_identifier, ETIQUETTE);
  assert.equal(ETIQUETTE, 'hosted_web_0001');
  assert.equal(p.ui_mode, 'hosted_page');
  assert.equal(p.origin_context, 'web');
  assert.deepEqual(p.subscription_data.billing_mode, { type: 'flexible' });
  assert.equal('payment_method_types' in p, false);
  assert.equal(p.subscription_data.trial_end, undefined, 'découverte finie : pas d\'essai');
  assert.equal(p.subscription_data.metadata.sid, 'e1');
  // la correspondance client ↔ écurie est gardée par le serveur, par mode
  assert.deepEqual(db.lire('stripe_test_clients/cus_1').sid, 'e1');
  assert.equal(db.lire('stripe_test_ecuries/e1').cus, 'cus_1');
  // le prix est cherché par sa clé, pas reçu de l'appli
  assert.deepEqual(appel(stripe, 'prices.list')[0].args[0], { lookup_keys: ['maison_an'], active: true, limit: 1 });
  // deuxième passage : même client, prix en cache
  await s.payer(GERANTE, { sid: 'e1', offre: 'maison', formule: 'an' });
  assert.equal(appel(stripe, 'customers.create').length, 1);
  assert.equal(appel(stripe, 'prices.list').length, 1);
});

test('payer : Pro demande l\'adresse complète ; une formule pas encore créée chez Stripe est refusée', async () => {
  const { s, stripe } = monter();
  await s.payer(GERANTE, { sid: 'e1', offre: 'pro', formule: 'mois' });
  assert.equal(appel(stripe, 'checkout.sessions.create')[0].args[0].billing_address_collection, 'required');
  const v = monter({ stripe: fauxStripe({ prix: {}, portail: PORTAIL }) });
  await rejette(v.s.payer(GERANTE, { sid: 'e1', offre: 'pro', formule: 'mois' }), 'failed-precondition');
});

test('payer pendant la découverte : premier prélèvement à la fin de la découverte (sauf à moins de 49 h)', async () => {
  const fin = MAINTENANT + 40 * JOUR;
  const { s, stripe } = monter({ db: fauxFirestore(base({ 'structures/e1': { nom: 'X', gerante: 'u1', creeLe: MAINTENANT - 20 * JOUR, abonnement: { statut: 'essai', finEssai: fin } } })) });
  const r = await s.payer(GERANTE, { sid: 'e1', offre: 'pro', formule: 'an' });
  assert.equal(appel(stripe, 'checkout.sessions.create')[0].args[0].subscription_data.trial_end, Math.floor(fin / 1000));
  assert.equal(r.essai, Math.floor(fin / 1000) * 1000);
  // l'administration peut tester un paiement immédiat ; une gérante ordinaire, non
  await s.payer(Object.assign({}, GERANTE, { admin: true }), { sid: 'e1', offre: 'pro', formule: 'an', sansDecouverte: true });
  assert.equal(appel(stripe, 'checkout.sessions.create')[1].args[0].subscription_data.trial_end, undefined);
  await s.payer(GERANTE, { sid: 'e1', offre: 'pro', formule: 'an', sansDecouverte: true });
  assert.equal(appel(stripe, 'checkout.sessions.create')[2].args[0].subscription_data.trial_end, Math.floor(fin / 1000));
  assert.equal(finEssaiStripe({ finEssai: MAINTENANT + 48 * 3600000 }, MAINTENANT), null);
  assert.equal(finEssaiStripe({ finEssai: MAINTENANT + 50 * 3600000 }, MAINTENANT), Math.floor((MAINTENANT + 50 * 3600000) / 1000));
});

test('payer quand l\'écurie est déjà abonnée : le portail confirme le changement, sans deuxième abonnement', async () => {
  const db = fauxFirestore(base({ 'stripe_test_ecuries/e1': { cus: 'cus_9', sub: 'sub_9', etat: 'active' } }));
  const stripe = fauxStripe({ prix: PRIX, portail: PORTAIL, abonnements: { sub_9: abonnement({ id: 'sub_9', cus: 'cus_9', cle: 'maison_mois', prixId: 'price_maison_mois' }) } });
  const { s } = monter({ db, stripe });
  const r = await s.payer(GERANTE, { sid: 'e1', offre: 'pro', formule: 'an' });
  assert.equal(r.portail, true);
  const [ps] = appel(stripe, 'billingPortal.sessions.create');
  assert.deepEqual(ps.args[0].flow_data, { type: 'subscription_update_confirm', subscription_update_confirm: { subscription: 'sub_9', items: [{ id: 'si_sub_9', price: 'price_pro_an', quantity: 1 }] } });
  assert.equal(ps.args[0].configuration, 'bpc_equivaldi');
  assert.equal(ps.args[0].return_url, 'https://equivaldi.fr/?abo=portail');
  assert.equal(appel(stripe, 'checkout.sessions.create').length, 0);
  // même formule : le portail, sans changement
  const r2 = await s.payer(GERANTE, { sid: 'e1', offre: 'maison', formule: 'mois' });
  assert.equal(r2.deja, true);
  assert.equal(appel(stripe, 'billingPortal.sessions.create')[1].args[0].flow_data, undefined);
});

test('gérer : portail, résiliation, carte ; résiliation immédiate avant la suppression de l\'écurie', async () => {
  const sans = monter();
  await rejette(sans.s.gerer(GERANTE, { sid: 'e1' }), 'failed-precondition');
  // écurie à supprimer sans client Stripe dans ce mode : rien à arrêter, la suppression continue
  assert.deepEqual(await sans.s.gerer(GERANTE, { sid: 'e1', action: 'resilier-maintenant' }), { resilie: false });
  await rejette(sans.s.gerer({ uid: 'u2' }, { sid: 'e1' }), 'permission-denied');
  const db = fauxFirestore(base({ 'stripe_test_ecuries/e1': { cus: 'cus_9', sub: 'sub_9', etat: 'active' } }));
  const stripe = fauxStripe({ prix: PRIX, portail: PORTAIL, abonnements: { sub_9: abonnement({ id: 'sub_9', cus: 'cus_9' }) } });
  const { s } = monter({ db, stripe });
  assert.match((await s.gerer(GERANTE, { sid: 'e1' })).url, /billing\.stripe\.com/);
  await s.gerer(GERANTE, { sid: 'e1', action: 'resilier' });
  await s.gerer(GERANTE, { sid: 'e1', action: 'paiement' });
  const ps = appel(stripe, 'billingPortal.sessions.create').map(a => a.args[0]);
  assert.equal(ps[0].flow_data, undefined);
  assert.deepEqual(ps[1].flow_data, { type: 'subscription_cancel', subscription_cancel: { subscription: 'sub_9' } });
  assert.deepEqual(ps[2].flow_data, { type: 'payment_method_update' });
  assert.equal(ps[0].customer, 'cus_9');
  assert.equal(ps[0].locale, 'auto');
  const r = await s.gerer(GERANTE, { sid: 'e1', action: 'resilier-maintenant' });
  assert.equal(r.resilie, true);
  assert.deepEqual(appel(stripe, 'subscriptions.cancel')[0].args, ['sub_9', { prorate: false }]);
  assert.equal(db.lire('stripe_test_ecuries/e1').etat, 'canceled');
});

// ---------- Webhooks ----------
const evenement = (type, objet, extra = {}) => Object.assign({ id: 'evt_' + type + '_' + (objet.id || ''), type, livemode: false, data: { object: objet } }, extra);

test('webhook : un paiement réussi abonne l\'écurie (formule d\'après la clé du prix)', async () => {
  const db = fauxFirestore(base());
  const stripe = fauxStripe({ prix: PRIX, portail: PORTAIL, abonnements: { sub_1: abonnement() } });
  const { s } = monter({ db, stripe });
  await s.payer(GERANTE, { sid: 'e1', offre: 'maison', formule: 'an' });   // crée cus_1 et la correspondance
  const r = await s.traiterEvenement(evenement('checkout.session.completed', { id: 'cs_1', mode: 'subscription', subscription: 'sub_1', customer: 'cus_1', client_reference_id: 'e1' }));
  assert.deepEqual(r, { sid: 'e1', etat: 'active' });
  const a = db.lire('structures/e1').abonnement;
  assert.equal(a.statut, 'abonnee');
  assert.equal(a.offre, 'maison');
  assert.equal(a.formule, 'an');
  assert.equal(a.source, 'stripe');
  assert.equal(a.fin, 1800000000 * 1000 + GRACE);
  assert.equal(a.finEssai, Date.UTC(2026, 10, 20), 'le reste de l\'abonnement est gardé');
  assert.equal(a.stripe.etat, 'active');
  assert.equal(a.stripe.periodeFin, 1800000000 * 1000);
  assert.equal(JSON.stringify(a).includes('cus_') || JSON.stringify(a).includes('sub_'), false, 'pas d\'identifiant Stripe dans la fiche lue par l\'équipe');
  assert.equal(db.lire('stripe_test_ecuries/e1').sub, 'sub_1');
  assert.equal(db.lire('stripe_test_evenements/evt_checkout.session.completed_cs_1').ok, true);
  // le même événement une deuxième fois : rien de plus
  const n = appel(stripe, 'subscriptions.retrieve').length;
  assert.deepEqual(await s.traiterEvenement(evenement('checkout.session.completed', { id: 'cs_1', mode: 'subscription', subscription: 'sub_1', customer: 'cus_1' })), { ignore: 'deja' });
  assert.equal(appel(stripe, 'subscriptions.retrieve').length, n);
});

test('webhook : un événement de l\'autre mode est ignoré (bac à sable ≠ réel)', async () => {
  const { s, db } = monter();
  assert.deepEqual(await s.traiterEvenement(evenement('customer.subscription.updated', abonnement(), { livemode: true })), { ignore: 'mode' });
  assert.equal(db.ecritures.length, 0);
  const live = monter({ modeLive: true });
  assert.deepEqual(await live.s.traiterEvenement(evenement('customer.subscription.updated', abonnement())), { ignore: 'mode' });
});

test('webhook : essai, échec de paiement, résiliation prévue, fin d\'abonnement', async () => {
  const db = fauxFirestore(base({ 'stripe_test_clients/cus_1': { sid: 'e1' }, 'stripe_test_ecuries/e1': { cus: 'cus_1' } }));
  const subs = { sub_1: abonnement({ status: 'trialing', essai: 1790000000, cle: 'pro_an', prixId: 'price_pro_an' }) };
  const stripe = fauxStripe({ prix: PRIX, abonnements: subs });
  const { s } = monter({ db, stripe });
  const ev = (type, id) => evenement(type, { id: 'sub_1' }, { id });
  await s.traiterEvenement(ev('customer.subscription.created', 'evt_a'));
  let a = db.lire('structures/e1').abonnement;
  assert.equal(a.statut, 'abonnee');
  assert.equal(a.offre, 'pro');
  assert.equal(a.stripe.essaiFin, 1790000000 * 1000);
  subs.sub_1 = abonnement({ status: 'past_due', cle: 'pro_an', prixId: 'price_pro_an' });
  await s.traiterEvenement(evenement('invoice.payment_failed', { id: 'in_1', customer: 'cus_1', parent: { type: 'subscription_details', subscription_details: { subscription: 'sub_1' } } }, { id: 'evt_b' }));
  a = db.lire('structures/e1').abonnement;
  assert.equal(a.statut, 'abonnee', 'paiement refusé : l\'écurie garde sa formule pendant les relances');
  assert.equal(a.stripe.etat, 'past_due');
  subs.sub_1 = abonnement({ status: 'active', annule: true, cle: 'pro_an', prixId: 'price_pro_an' });
  await s.traiterEvenement(ev('customer.subscription.updated', 'evt_c'));
  a = db.lire('structures/e1').abonnement;
  assert.equal(a.stripe.resilie, true);
  assert.equal(a.stripe.finPrevue, 1800000000 * 1000);
  assert.equal(a.stripe.essaiFin, null);
  subs.sub_1 = abonnement({ status: 'canceled', finLe: 1800000000, cle: 'pro_an', prixId: 'price_pro_an' });
  await s.traiterEvenement(ev('customer.subscription.deleted', 'evt_d'));
  a = db.lire('structures/e1').abonnement;
  assert.equal(a.statut, 'termine');
  assert.equal(a.fin, 1800000000 * 1000);
  assert.equal(a.finEssai, Date.UTC(2026, 10, 20));
});

test('webhook : un paiement en attente (incomplete) ne change pas la formule', () => {
  const c = champsAbonnement(abonnement({ status: 'incomplete' }), MAINTENANT);
  assert.deepEqual(Object.keys(c), ['abonnement.stripe']);
});

test('webhook : la fin d\'un ancien abonnement ne touche pas au nouveau', async () => {
  const db = fauxFirestore(base({ 'stripe_test_clients/cus_1': { sid: 'e1' }, 'stripe_test_ecuries/e1': { cus: 'cus_1', sub: 'sub_new', etat: 'active' } }));
  const stripe = fauxStripe({ abonnements: { sub_old: abonnement({ id: 'sub_old', status: 'canceled' }) } });
  const { s } = monter({ db, stripe });
  assert.deepEqual(await s.traiterEvenement(evenement('customer.subscription.deleted', { id: 'sub_old' })), { sid: 'e1', ignore: 'ancien' });
  assert.equal(db.lire('structures/e1').abonnement.statut, 'essai');
});

test('webhook : facture payée → dernier paiement noté (pas les factures à 0 €)', async () => {
  const db = fauxFirestore(base({ 'stripe_test_clients/cus_1': { sid: 'e1' }, 'stripe_test_ecuries/e1': { cus: 'cus_1', sub: 'sub_1' } }));
  const stripe = fauxStripe({ abonnements: { sub_1: abonnement() } });
  const { s } = monter({ db, stripe });
  const facture = (id, montant) => ({ id, number: 'EQ-' + id, customer: 'cus_1', amount_paid: montant, status_transitions: { paid_at: 1795000000 }, parent: { type: 'subscription_details', subscription_details: { subscription: 'sub_1' } } });
  await s.traiterEvenement(evenement('invoice.paid', facture('in_0', 0)));
  assert.equal(db.lire('structures/e1').abonnement.paiement, undefined);
  await s.traiterEvenement(evenement('invoice.paid', facture('in_1', 4990)));
  assert.deepEqual(db.lire('structures/e1').abonnement.paiement, { fournisseur: 'stripe', montant: 49.9, le: 1795000000000, ref: 'EQ-in_1' });
});

test('webhook : écurie supprimée → l\'abonnement est arrêté', async () => {
  const db = fauxFirestore({ 'stripe_test_clients/cus_1': { sid: 'e1' }, 'stripe_test_ecuries/e1': { cus: 'cus_1', sub: 'sub_1' } });
  const stripe = fauxStripe({ abonnements: { sub_1: abonnement() } });
  const { s } = monter({ db, stripe });
  const r = await s.traiterEvenement(evenement('customer.subscription.updated', { id: 'sub_1' }));
  assert.equal(r.ignore, 'ecurie-supprimee');
  assert.deepEqual(appel(stripe, 'subscriptions.cancel')[0].args, ['sub_1', { prorate: false }]);
});

test('webhook : client inconnu → métadonnées en secours ; client d\'une autre écurie → refusé', async () => {
  const db = fauxFirestore(base());
  const stripe = fauxStripe({ abonnements: { sub_1: abonnement({ cus: 'cus_x', sid: 'e1' }) } });
  const { s } = monter({ db, stripe });
  assert.deepEqual(await s.traiterEvenement(evenement('customer.subscription.created', { id: 'sub_1' })), { sid: 'e1', etat: 'active' });
  assert.equal(db.lire('stripe_test_clients/cus_x').sid, 'e1');
  const db2 = fauxFirestore(base({ 'stripe_test_ecuries/e1': { cus: 'cus_vrai' } }));
  const v = monter({ db: db2, stripe: fauxStripe({ abonnements: { sub_2: abonnement({ id: 'sub_2', cus: 'cus_pirate', sid: 'e1' }) } }) });
  assert.deepEqual(await v.s.traiterEvenement(evenement('customer.subscription.created', { id: 'sub_2' })), { sid: 'e1', ignore: 'client' });
  assert.equal(db2.lire('structures/e1').abonnement.statut, 'essai');
});

test('webhook : litige → retrouvé par le paiement et la facture, noté pour l\'écurie', async () => {
  const db = fauxFirestore(base({ 'stripe_test_clients/cus_1': { sid: 'e1' }, 'stripe_test_ecuries/e1': { cus: 'cus_1', sub: 'sub_1' } }));
  const stripe = fauxStripe({
    charges: { ch_1: { id: 'ch_1', payment_intent: 'pi_1' } },
    paiementsFacture: { pi_1: [{ invoice: 'in_1' }] },
    factures: { in_1: { id: 'in_1', customer: 'cus_1', parent: { type: 'subscription_details', subscription_details: { subscription: 'sub_1' } } } }
  });
  const { s } = monter({ db, stripe });
  const r = await s.traiterEvenement(evenement('charge.dispute.created', { id: 'dp_1', charge: 'ch_1', payment_intent: null, amount: 4990 }));
  assert.equal(r.sid, 'e1');
  assert.deepEqual(appel(stripe, 'invoicePayments.list')[0].args[0], { payment: { type: 'payment_intent', payment_intent: 'pi_1' }, status: 'paid', limit: 100 });
  const risques = db.lire('stripe_test_ecuries/e1').risques;
  assert.equal(risques.length, 1);
  assert.equal(risques[0].type, 'charge.dispute.created');
  assert.equal(risques[0].montant, 49.9);
  assert.equal(db.lire('structures/e1').abonnement.statut, 'essai', 'pas d\'action automatique');
});

test('webhook : un type d\'événement non suivi est accepté sans rien faire', async () => {
  const { s, db } = monter();
  assert.deepEqual(await s.traiterEvenement(evenement('customer.created', { id: 'cus_1' })), { ignore: 'type' });
  assert.equal(db.lire('stripe_test_evenements/evt_customer.created_cus_1').ok, true);
});
