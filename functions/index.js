/* Fonctions Firebase d'EquiValdi : le paiement des abonnements avec Stripe.
   - abonnementPayer : la gérante choisit une formule ; renvoie l'adresse de la page de paiement Stripe
     (ou du portail, si l'écurie est déjà abonnée et change de formule).
   - abonnementGerer : ouvre le portail client Stripe (factures, carte, changement de formule, résiliation).
   - stripeWebhook : Stripe prévient d'un paiement, d'un renouvellement, d'un échec… ; l'abonnement de l'écurie
     est mis à jour dans Firestore (structures/{sid}.abonnement), que l'appli suit en direct.
   Les clés ne sont jamais dans le code : Google Secret Manager (firebase functions:secrets:set). */
import { onCall, onRequest, HttpsError } from 'firebase-functions/v2/https';
import { setGlobalOptions } from 'firebase-functions/v2';
import { defineSecret, defineString } from 'firebase-functions/params';
import * as logger from 'firebase-functions/logger';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import Stripe from 'stripe';
import { creerServices } from './lib/services.js';

initializeApp();
setGlobalOptions({ region: 'europe-west1', maxInstances: 5 });

// clé restreinte Stripe (rk_test_… dans le bac à sable, rk_live_… en réel) et secret de signature du webhook
const STRIPE_CLE = defineSecret('STRIPE_CLE');
const STRIPE_WEBHOOK = defineSecret('STRIPE_WEBHOOK');
const URL_APPLI = defineString('URL_APPLI', { default: 'https://equivaldi.fr' });
// comptes d'administration (les mêmes que dans l'appli et firestore.rules)
const ADMIN_MAILS = ['bennizdu03@gmail.com', 'celiacourtois8@gmail.com'];
// version de l'API Stripe, la même que celle du webhook déclaré par outils/installer.mjs
export const API_STRIPE = '2026-11-18.endive';

let services = null, cleUtilisee = null;
function svc() {
  const cle = String(STRIPE_CLE.value() || "").trim();   // un retour à la ligne collé avec la clé la rendrait invalide
  if (!services || cle !== cleUtilisee) {
    const stripe = new Stripe(cle, { apiVersion: API_STRIPE, maxNetworkRetries: 2, appInfo: { name: 'EquiValdi', url: 'https://equivaldi.fr' } });
    services = creerServices({ stripe, db: getFirestore(), modeLive: /^[rs]k_live_/.test(cle), urlAppli: URL_APPLI.value(), log: logger });
    cleUtilisee = cle;
  }
  return services;
}

// la personne connectée, adresse vérifiée (comme dans l'appli)
function qui(request) {
  const a = request.auth;
  if (!a || !a.token || a.token.email_verified !== true) throw new HttpsError('unauthenticated', "Connecte-toi d'abord.");
  const email = String(a.token.email || '').toLowerCase();
  return { uid: a.uid, email, admin: ADMIN_MAILS.includes(email) };
}
// une erreur Stripe : le détail dans les journaux, un message simple dans l'appli
const enveloppe = fn => async request => {
  const auth = qui(request);
  try { return await fn(auth, request.data); }
  catch (e) {
    if (e instanceof HttpsError) throw e;
    logger.error('stripe: erreur', { type: e && e.type, code: e && e.code, message: e && e.message, requestId: e && e.requestId });
    throw new HttpsError('internal', "Le paiement n'a pas pu s'ouvrir. Réessaie dans un moment.");
  }
};
const appels = { secrets: [STRIPE_CLE], cors: [/^https:\/\/(www\.)?equivaldi\.fr$/, 'https://renardfarceur.github.io'] };

export const abonnementPayer = onCall(appels, enveloppe((auth, data) => svc().payer(auth, data)));
export const abonnementGerer = onCall(appels, enveloppe((auth, data) => svc().gerer(auth, data)));

export const stripeWebhook = onRequest({ secrets: [STRIPE_CLE, STRIPE_WEBHOOK], invoker: 'public' }, async (req, res) => {
  if (req.method !== 'POST') { res.status(405).send('POST seulement'); return; }
  let event;
  try {
    event = Stripe.webhooks.constructEvent(req.rawBody, req.get('stripe-signature'), String(STRIPE_WEBHOOK.value() || "").trim());
  } catch (e) {
    logger.warn('stripe: signature de webhook refusée', { message: e && e.message });
    res.status(400).send('Signature invalide');
    return;
  }
  try {
    const r = await svc().traiterEvenement(event);
    res.status(200).json({ recu: true, ignore: (r && r.ignore) || null });
  } catch (e) {
    // Stripe renverra l'événement plus tard
    logger.error('stripe: webhook en échec', { id: event.id, type: event.type, message: e && e.message });
    res.status(500).send('Erreur');
  }
});
