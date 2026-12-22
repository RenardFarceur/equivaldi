/* Fonctions Firebase d'EquiValdi : le paiement des abonnements avec Stripe.
   - abonnementPayer : la gérante choisit une formule ; renvoie l'adresse de la page de paiement Stripe
     (ou du portail, si l'écurie est déjà abonnée et change de formule).
   - abonnementGerer : ouvre le portail client Stripe (factures, carte, changement de formule, résiliation).
   - stripeWebhook : Stripe prévient d'un paiement, d'un renouvellement, d'un échec… ; l'abonnement de l'écurie
     est mis à jour dans Firestore (structures/{sid}.abonnement), que l'appli suit en direct.
   - rappelsTaches : toutes les 15 minutes, les rappels des tâches (lib/rappels.js), en notifications Web Push.
   - notifCle : donne à l'appli la clé publique des notifications.
   Les clés ne sont jamais dans le code : Google Secret Manager (firebase functions:secrets:set). */
import { onCall, onRequest, HttpsError } from 'firebase-functions/v2/https';
import { setGlobalOptions } from 'firebase-functions/v2';
import { defineSecret, defineString } from 'firebase-functions/params';
import * as logger from 'firebase-functions/logger';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import Stripe from 'stripe';
import * as webpushNs from 'web-push';
const webpush = webpushNs.default || webpushNs;
import { creerServices } from './lib/services.js';
import { envoyerRappels, appareilsSurs, FUSEAU } from './lib/rappels.js';
import { compter, menage } from './lib/mesures.js';
import { rapportHebdo } from './lib/rapport.js';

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
const appels = { secrets: [STRIPE_CLE], cors: [/^https:\/\/(www\.)?equivaldi\.fr$/] };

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

/* ---------- Rappels des tâches (21 décembre 2026) ----------
   Clés VAPID créées par outils/vapid.mjs : la privée dans Secret Manager, la publique dans functions/.env.equivaldi. */
const VAPID_PRIVEE = defineSecret('VAPID_PRIVEE');
const VAPID_PUBLIQUE = defineString('VAPID_PUBLIQUE', { default: '' });
const CONTACT = 'mailto:contact@equivaldi.fr';

export const notifCle = onCall({ cors: appels.cors }, async request => {
  qui(request);
  const cle = VAPID_PUBLIQUE.value();
  if (!cle) throw new HttpsError('failed-precondition', 'Les rappels ne sont pas encore activés sur le serveur.');
  return { cle };
});

export const rappelsTaches = onSchedule({ schedule: 'every 15 minutes', timeZone: FUSEAU, secrets: [VAPID_PRIVEE], retryCount: 0 }, async () => {
  const pub = VAPID_PUBLIQUE.value(), priv = String(VAPID_PRIVEE.value() || '').trim();
  if (!pub || !priv) { logger.warn('rappels: clés VAPID absentes'); return; }
  webpush.setVapidDetails(CONTACT, pub, priv);
  const r = await envoyerRappels({
    db: getFirestore(),
    push: (sub, charge) => webpush.sendNotification(sub, charge, { TTL: 3600, urgency: 'high' }),
    log: logger,
  });
  // le lundi matin : le rapport de la semaine pour l'administration (lib/rapport.js)
  try {
    await rapportHebdo({
      db: getFirestore(), log: logger,
      push: (sub, charge) => webpush.sendNotification(sub, charge, { TTL: 86400, urgency: 'normal' }),
      uidAdmins: async () => (await Promise.all(ADMIN_MAILS.map(x => getAuth().getUserByEmail(x).then(u => u.uid, () => null)))).filter(Boolean),
    });
  } catch (e) { logger.error('rapport: échec', { message: e && e.message }); }
  logger.info('rappels', r);   // à chaque passage, pour vérifier que le planificateur tourne
  // une fois par nuit, sur le même planificateur : transferts expirés, vieilles mesures (lib/mesures.js)
  if (r.creneau === '03:00') await menage({ db: getFirestore(), log: logger });
});

/* ---------- Mesure d'usage anonyme (22 décembre 2026) ----------
   Des totaux envoyés par l'appli (lib/mesures.js). La connexion sert seulement à écarter les envois extérieurs :
   l'identifiant de la personne n'est ni enregistré ni journalisé. */
const envoisRecents = new Map();   // en mémoire seulement : un envoi toutes les 20 secondes au plus par personne
export const mesurer = onCall({ cors: appels.cors, memory: '256MiB', maxInstances: 3 }, async request => {
  const { uid, admin } = qui(request), t = Date.now();
  if (t - (envoisRecents.get(uid) || 0) < 20000) throw new HttpsError('resource-exhausted', 'Trop tôt.');
  if (envoisRecents.size > 5000) envoisRecents.clear();
  envoisRecents.set(uid, t);
  return compter({ db: getFirestore(), plus: n => FieldValue.increment(n), data: request.data, admin, t });
});

// une notification d'essai, tout de suite, à tous mes téléphones (Réglages › Rappels des tâches)
export const notifEssai = onCall({ cors: appels.cors, secrets: [VAPID_PRIVEE] }, async request => {
  const { uid } = qui(request);
  const pub = VAPID_PUBLIQUE.value(), priv = String(VAPID_PRIVEE.value() || '').trim();
  if (!pub || !priv) throw new HttpsError('failed-precondition', 'Les rappels ne sont pas encore activés sur le serveur.');
  webpush.setVapidDetails(CONTACT, pub, priv);
  const app = await getFirestore().collection('utilisateurs').doc(uid).collection('appareils').get();
  const surs = appareilsSurs(app.docs);
  if (!surs.length) throw new HttpsError('failed-precondition', "Aucun téléphone n'est inscrit : touche d'abord « Activer sur ce téléphone ».");
  const charge = JSON.stringify({ title: 'EquiValdi · essai', body: 'Les rappels arrivent bien sur cet appareil.', tag: 'essai', url: './' });
  let ok = 0; const refus = [];
  for (const a of surs) {
    const sub = a.data().abonnement;
    try { await webpush.sendNotification(sub, charge, { TTL: 600, urgency: 'high' }); ok++; }
    catch (e) {
      const code = e && e.statusCode;
      refus.push(code || 'erreur');
      if (code === 404 || code === 410) await a.ref.delete();
      logger.warn('rappels: essai refusé', { code, message: e && e.message, corps: e && String(e.body || '').slice(0, 200) });
    }
  }
  return { appareils: surs.length, envoyes: ok, refus };
});
