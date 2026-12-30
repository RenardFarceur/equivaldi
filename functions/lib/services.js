/* Le paiement des abonnements avec Stripe : ouvrir le paiement, ouvrir le portail client, suivre les webhooks.
   Écrit sans Firebase autour (Stripe et Firestore sont passés en paramètres) pour être testé tel quel. */
import { HttpsError } from 'firebase-functions/v2/https';
import { OFFRES, offreValide, formuleValide, cleDe } from './offres.js';
import { VIVANTS, idDe, champsAbonnement, abonnementDeFacture, finEssaiStripe } from './etat.js';

/* Forme du parcours donnée par le planificateur Stripe (3/12) : page Stripe hébergée, depuis le web */
export const ETIQUETTE = 'hosted_web_0001';
/* Écuries « à vie » : créées avant le 6 novembre 2026 à 12 h (comme dans l'appli) */
const A_VIE_AVANT = 1793962800000;
/* Texte de la case à cocher des conditions, dans la page de paiement Stripe (projet : à faire valider) */
export const TEXTE_CGV = "J'accepte les [conditions de vente](https://equivaldi.fr/legal/conditions.html) et je demande que l'abonnement commence tout de suite. Il se renouvelle automatiquement et se résilie à tout moment depuis l'appli.";

const SID_OK = /^[A-Za-z0-9_-]{1,80}$/;
const err = (code, message) => new HttpsError(code, message);

/**
 * @param {object} o
 * @param {import('stripe').Stripe} o.stripe   client Stripe (clé restreinte)
 * @param {FirebaseFirestore.Firestore} o.db   Firestore (SDK d'administration)
 * @param {boolean} o.modeLive                 clé réelle (rk_live_) ou de bac à sable
 * @param {string} o.urlAppli                  https://equivaldi.fr
 */
export function creerServices({ stripe, db, modeLive, urlAppli, maintenant = () => Date.now(), log = console }) {
  // bac à sable et réel ne se mélangent pas : chaque mode a ses collections
  const mode = modeLive ? 'live' : 'test';
  const col = nom => db.collection(`stripe_${mode}_${nom}`);
  const ecurieRef = sid => db.collection('structures').doc(sid);

  /* ----- Contrôles ----- */
  async function gerante(uid, sid) {
    if (typeof sid !== 'string' || !SID_OK.test(sid)) throw err('invalid-argument', 'Écurie inconnue.');
    const [s, m] = await Promise.all([ecurieRef(sid).get(), ecurieRef(sid).collection('membres').doc(uid).get()]);
    if (!s.exists) throw err('not-found', "Cette écurie n'existe plus.");
    const e = s.data() || {};
    if (e.gerante !== uid || !m.exists || (m.data() || {}).role !== 'gerante') throw err('permission-denied', "Seule la gérante de l'écurie peut gérer l'abonnement.");
    return e;
  }

  /* ----- Prix, client, portail ----- */
  const prixCache = new Map();
  async function prixPour(offre, formule) {
    const cle = cleDe(offre, formule), c = prixCache.get(cle);
    if (c && maintenant() - c.t < 10 * 60000) return c.prix;
    const r = await stripe.prices.list({ lookup_keys: [cle], active: true, limit: 1 });
    const prix = r.data && r.data[0];
    if (!prix) throw err('failed-precondition', "Cette formule n'est pas encore en vente.");
    prixCache.set(cle, { prix, t: maintenant() });
    return prix;
  }
  let portailCache = null;
  async function configPortail() {
    if (portailCache && maintenant() - portailCache.t < 10 * 60000) return portailCache.id;
    const r = await stripe.billingPortal.configurations.list({ active: true, limit: 100 });
    const c = (r.data || []).find(x => x.metadata && x.metadata.equivaldi === 'portail');
    portailCache = { id: c ? c.id : undefined, t: maintenant() };
    return portailCache.id;
  }
  // un client Stripe par écurie (c'est l'écurie qui est abonnée, pas la personne)
  async function clientDe(sid, e, email) {
    const ref = col('ecuries').doc(sid), lien = (await ref.get()).data() || {};
    if (lien.cus) return lien.cus;
    const cus = await stripe.customers.create(
      { email: email || undefined, name: e.nom || undefined, preferred_locales: ['fr'], metadata: { sid } },
      { idempotencyKey: `equivaldi-client-${mode}-${sid}` }
    );
    await col('clients').doc(cus.id).set({ sid, le: maintenant() });
    await ref.set({ cus: cus.id, maj: maintenant() }, { merge: true });
    return cus.id;
  }
  async function portail(cus, flow) {
    const s = await stripe.billingPortal.sessions.create(Object.assign(
      { customer: cus, return_url: `${urlAppli}/?abo=portail`, locale: 'auto' },
      await configPortail().then(id => (id ? { configuration: id } : {})),
      flow ? { flow_data: flow } : {}
    ));
    return s.url;
  }
  const lienDe = async sid => (await col('ecuries').doc(sid).get()).data() || {};

  /* ----- Ouvrir le paiement (fonction abonnementPayer) ----- */
  async function payer(auth, data) {
    const { sid, offre, formule } = data || {};
    if (!offreValide(offre) || !formuleValide(formule)) throw err('invalid-argument', 'Choisis une formule.');
    const e = await gerante(auth.uid, sid);
    const ab = e.abonnement || {};
    if (['fondatrice', 'a_vie'].includes(ab.statut) || (e.creeLe && e.creeLe < A_VIE_AVANT)) throw err('failed-precondition', 'Cette écurie est Pro à vie : il n\'y a rien à payer.');
    const prix = await prixPour(offre, formule);
    // déjà abonnée : le changement de formule se confirme dans le portail (au prorata, ou à la fin de la période)
    const lien = await lienDe(sid);
    if (lien.cus && lien.sub && VIVANTS.includes(lien.etat)) {
      const sub = await stripe.subscriptions.retrieve(lien.sub);
      if (VIVANTS.includes(sub.status)) {
        const item = sub.items.data[0];
        if (item.price.id === prix.id) return { url: await portail(lien.cus), portail: true, deja: true };
        return {
          url: await portail(lien.cus, { type: 'subscription_update_confirm', subscription_update_confirm: { subscription: sub.id, items: [{ id: item.id, price: prix.id, quantity: 1 }] } }),
          portail: true
        };
      }
    }
    const cus = await clientDe(sid, e, auth.email);
    // pendant la découverte des fonctions Pro : premier prélèvement à la fin de la découverte
    // (l'administration peut s'en passer pour tester un paiement immédiat)
    const essai = auth.admin && data.sansDecouverte ? null : finEssaiStripe(ab, maintenant());
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: cus,
      client_reference_id: sid,
      line_items: [{ price: prix.id, quantity: 1 }],
      // facturation « flexible » : le mode par défaut recommandé par Stripe pour les nouveaux abonnements
      subscription_data: Object.assign({ metadata: { sid }, billing_mode: { type: 'flexible' } }, essai ? { trial_end: essai } : {}),
      // TVA : adresse et numéro de TVA demandés au paiement, gardés sur le client Stripe
      automatic_tax: { enabled: true },
      tax_id_collection: { enabled: true },
      customer_update: { address: 'auto', name: 'auto' },
      billing_address_collection: offre === 'pro' ? 'required' : 'auto',
      consent_collection: { terms_of_service: 'required' },
      allow_promotion_codes: true,   // champ « code promo » sur la page de paiement (codes créés dans le Dashboard)
      custom_text: { terms_of_service_acceptance: { message: TEXTE_CGV } },
      locale: 'auto',
      success_url: `${urlAppli}/?abo=ok`,
      cancel_url: `${urlAppli}/?abo=annule`,
      integration_identifier: ETIQUETTE,
      ui_mode: 'hosted_page',
      origin_context: 'web',
      metadata: { sid, offre, formule }
    });
    return { url: session.url, essai: essai ? essai * 1000 : null };
  }

  /* ----- Ouvrir le portail client (fonction abonnementGerer) ----- */
  async function gerer(auth, data) {
    const { sid, action = 'portail' } = data || {};
    await gerante(auth.uid, sid);
    const lien = await lienDe(sid);
    // écurie supprimée sans client Stripe dans ce mode (jamais payé, ou payé dans le bac à sable) : rien à arrêter
    if (!lien.cus && action === 'resilier-maintenant') return { resilie: false };
    if (!lien.cus) throw err('failed-precondition', "Cette écurie n'a pas encore d'abonnement payé par carte ou prélèvement.");
    const vivant = lien.sub && VIVANTS.includes(lien.etat);
    if (action === 'resilier-maintenant') {
      // l'écurie va être supprimée (suppression du compte) : l'abonnement s'arrête tout de suite
      if (vivant) {
        await stripe.subscriptions.cancel(lien.sub, { prorate: false });
        await col('ecuries').doc(sid).set({ etat: 'canceled', maj: maintenant(), supprimee: true }, { merge: true });
      }
      return { resilie: !!vivant };
    }
    const flow = action === 'resilier' && vivant ? { type: 'subscription_cancel', subscription_cancel: { subscription: lien.sub } }
      : action === 'paiement' ? { type: 'payment_method_update' } : null;
    return { url: await portail(lien.cus, flow) };
  }

  /* ----- Webhooks ----- */
  // l'écurie d'un client Stripe : la correspondance gardée par le serveur ; les métadonnées ne servent qu'en secours
  async function ecurieDuClient(cus, secours) {
    const m = cus ? (await col('clients').doc(cus).get()).data() : null;
    return (m && m.sid) || secours || null;
  }

  // l'état de l'abonnement, relu chez Stripe : l'ordre et les doublons des événements ne comptent pas
  async function synchroniser(subId, secours) {
    const sub = await stripe.subscriptions.retrieve(subId);
    const cus = idDe(sub.customer);
    const sid = await ecurieDuClient(cus, (sub.metadata && sub.metadata.sid) || secours);
    if (!sid) { log.warn('stripe: abonnement sans écurie', { sub: sub.id, cus }); return { sid: null, ignore: 'sans-ecurie' }; }
    const lienRef = col('ecuries').doc(sid), lien = (await lienRef.get()).data() || {};
    if (lien.cus && lien.cus !== cus) { log.error('stripe: client inattendu pour l\'écurie', { sid, cus, attendu: lien.cus }); return { sid, ignore: 'client' }; }
    const vivant = VIVANTS.includes(sub.status);
    // un ancien abonnement qui se termine ne touche pas à l'abonnement en cours
    if (lien.sub && lien.sub !== sub.id && !vivant) return { sid, ignore: 'ancien' };
    try {
      await ecurieRef(sid).update(champsAbonnement(sub, maintenant()));
    } catch (e) {
      if (e && (e.code === 5 || e.code === 'not-found')) {
        // l'écurie a été supprimée : l'abonnement ne doit plus rien prélever
        if (vivant) { await stripe.subscriptions.cancel(sub.id, { prorate: false }); log.error('stripe: écurie supprimée, abonnement arrêté', { sid, sub: sub.id }); }
        await lienRef.set({ cus, sub: sub.id, etat: vivant ? 'canceled' : sub.status, supprimee: true, maj: maintenant() }, { merge: true });
        return { sid, ignore: 'ecurie-supprimee' };
      }
      throw e;
    }
    await lienRef.set({ cus, sub: sub.id, etat: sub.status, prix: idDe(sub.items.data[0] && sub.items.data[0].price), maj: maintenant() }, { merge: true });
    if (!lien.cus) await col('clients').doc(cus).set({ sid, le: maintenant() }, { merge: true });
    return { sid, etat: sub.status };
  }

  // le dernier paiement, montré à l'administration (montant TTC)
  async function noterPaiement(sid, inv) {
    if (!sid || !inv.amount_paid) return;
    const paye = inv.status_transitions && inv.status_transitions.paid_at ? inv.status_transitions.paid_at * 1000 : maintenant();
    try {
      await ecurieRef(sid).update({ 'abonnement.paiement': { fournisseur: 'stripe', montant: inv.amount_paid / 100, le: paye, ref: inv.number || inv.id } });
    } catch (e) { if (!(e && (e.code === 5 || e.code === 'not-found'))) throw e; }
  }

  // remboursement, litige, alerte de fraude : noté pour l'écurie concernée, sans action automatique
  async function noterRisque(event) {
    const o = event.data.object;
    let pi = idDe(o.payment_intent), charge = event.type === 'charge.refunded' ? o.id : idDe(o.charge);
    if (!pi && charge) pi = idDe((await stripe.charges.retrieve(charge)).payment_intent);
    const ecuries = new Set();
    if (pi) {
      const paiements = await stripe.invoicePayments.list({ payment: { type: 'payment_intent', payment_intent: pi }, status: 'paid', limit: 100 });
      for (const p of paiements.data || []) {
        const inv = await stripe.invoices.retrieve(idDe(p.invoice));
        if (!abonnementDeFacture(inv)) continue;
        const sid = await ecurieDuClient(idDe(inv.customer));
        if (sid) ecuries.add(sid);
      }
    }
    if (!ecuries.size && o.customer) { const sid = await ecurieDuClient(idDe(o.customer)); if (sid) ecuries.add(sid); }
    const note = { type: event.type, id: o.id, montant: (o.amount_refunded || o.amount || 0) / 100, le: maintenant() };
    for (const sid of ecuries) {
      const ref = col('ecuries').doc(sid), lien = (await ref.get()).data() || {};
      await ref.set({ risques: [...(lien.risques || []).slice(-19), note], maj: maintenant() }, { merge: true });
    }
    log.warn('stripe: ' + event.type, { id: o.id, ecuries: [...ecuries] });
    return { sid: [...ecuries][0] || null };
  }

  async function traiterEvenement(event) {
    // un événement du bac à sable n'agit pas sur le réel, et inversement
    if (!!event.livemode !== modeLive) { log.warn('stripe: événement d\'un autre mode, ignoré', { id: event.id, livemode: event.livemode }); return { ignore: 'mode' }; }
    const ref = col('evenements').doc(event.id), deja = await ref.get();
    if (deja.exists && (deja.data() || {}).ok) return { ignore: 'deja' };
    const o = event.data.object;
    let r = { ignore: 'type' };
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded':
      case 'checkout.session.async_payment_failed':
        if (o.mode === 'subscription' && o.subscription) r = await synchroniser(idDe(o.subscription), o.client_reference_id);
        break;
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
      case 'customer.subscription.paused':
      case 'customer.subscription.resumed':
        r = await synchroniser(o.id);
        break;
      case 'invoice.paid':
      case 'invoice.payment_failed':
      case 'invoice.payment_action_required': {
        const subId = abonnementDeFacture(o);
        if (subId) {
          r = await synchroniser(subId);
          if (event.type === 'invoice.paid' && !r.ignore) await noterPaiement(r.sid, o);
        }
        break;
      }
      case 'invoice.finalization_failed': {
        // souvent une adresse insuffisante pour calculer la TVA : à voir dans le Dashboard
        const sid = await ecurieDuClient(idDe(o.customer));
        log.error('stripe: facture non finalisée', { facture: o.id, sid, raison: o.last_finalization_error && o.last_finalization_error.message, taxe: o.automatic_tax && o.automatic_tax.status });
        if (sid) {
          const lref = col('ecuries').doc(sid), lien = (await lref.get()).data() || {};
          await lref.set({ risques: [...(lien.risques || []).slice(-19), { type: event.type, id: o.id, le: maintenant() }], maj: maintenant() }, { merge: true });
        }
        r = { sid };
        break;
      }
      case 'charge.refunded':
      case 'charge.dispute.created':
      case 'radar.early_fraud_warning.created':
        r = await noterRisque(event);
        break;
      default:
        break;
    }
    await ref.set({ type: event.type, le: maintenant(), ok: true, sid: (r && typeof r.sid === 'string') ? r.sid : null });
    return r;
  }

  return { payer, gerer, traiterEvenement, synchroniser, prixPour, configPortail };
}

/** Pour les tests et l'installation */
export { OFFRES };
