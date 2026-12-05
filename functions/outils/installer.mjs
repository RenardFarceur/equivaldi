#!/usr/bin/env node
/* Installation de Stripe pour EquiValdi, à relancer sans risque (rien n'est créé deux fois) :
   1. les trois produits (Sans pub, À la maison, Pro) et leurs six prix TTC, avec leur clé (lookup_key) ;
   2. la configuration du portail client (changement de formule, résiliation, factures, carte) ;
   3. le point d'arrivée des webhooks (la fonction stripeWebhook) ;
   4. une vérification de Stripe Tax (siège et enregistrements), sans rien modifier.

   Depuis Google Cloud Shell, dans le dossier functions :
     node outils/installer.mjs --essai     montre ce qui serait fait, sans rien changer
     node outils/installer.mjs             installe (bac à sable ou réel selon la clé donnée)
   La clé (restreinte, « rk_… ») est demandée sans s'afficher ; elle n'est enregistrée nulle part.
   Le secret du webhook, donné une seule fois par Stripe, est écrit dans un fichier à part (--secret-fichier). */
import { writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import readline from 'node:readline';
import { OFFRES, FORMULES, cleDe } from '../lib/offres.js';

export const API_STRIPE = '2026-11-18.endive';
export const URL_WEBHOOK = 'https://europe-west1-equivaldi.cloudfunctions.net/stripeWebhook';
export const EVENEMENTS = [
  'checkout.session.completed', 'checkout.session.async_payment_succeeded', 'checkout.session.async_payment_failed',
  'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted',
  'customer.subscription.paused', 'customer.subscription.resumed',
  'invoice.paid', 'invoice.payment_failed', 'invoice.payment_action_required', 'invoice.finalization_failed',
  'charge.refunded', 'charge.dispute.created', 'radar.early_fraud_warning.created'
];
const SITE = 'https://equivaldi.fr';

const euros = c => (c / 100).toFixed(2).replace('.', ',') + ' €';
const memes = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

/**
 * @param {object} o
 * @param {import('stripe').Stripe} o.stripe
 * @param {boolean} [o.essai]           rien n'est modifié, tout est annoncé
 * @param {string} [o.urlWebhook]
 * @param {boolean} [o.nouveauWebhook]  supprime et recrée le webhook (pour obtenir un nouveau secret)
 * @param {(s: string) => void} [o.log]
 * @returns {Promise<{produits, prix, portail, webhook, secret, taxe, actions}>}
 */
export async function installer({ stripe, essai = false, urlWebhook = URL_WEBHOOK, nouveauWebhook = false, log = console.log }) {
  const actions = [];
  const faire = async (texte, fn) => { actions.push(texte); log((essai ? '  [essai] ' : '  ') + texte); return essai ? null : fn(); };

  /* 1. Produits */
  log('Produits');
  const tous = [];
  for (let page = await stripe.products.list({ limit: 100 }); ; page = await stripe.products.list({ limit: 100, starting_after: page.data[page.data.length - 1].id })) {
    tous.push(...page.data);
    if (!page.has_more || !page.data.length) break;
  }
  const produits = {};
  for (const [offre, o] of Object.entries(OFFRES)) {
    const p = tous.find(x => x.metadata && x.metadata.offre === offre);
    const voulu = { name: o.nom, description: o.description, tax_code: o.codeTaxe, images: [o.image], metadata: { offre } };
    if (!p) {
      produits[offre] = await faire(`créer le produit « ${o.nom} »`, () => stripe.products.create(voulu)) || { id: `(nouveau ${offre})` };
    } else {
      const tc = p.tax_code && typeof p.tax_code === 'object' ? p.tax_code.id : p.tax_code;
      const memeImage = JSON.stringify(p.images || []) === JSON.stringify([o.image]);
      if (p.name !== o.nom || p.description !== o.description || tc !== o.codeTaxe || !memeImage || !p.active) {
        produits[offre] = await faire(`mettre à jour le produit « ${o.nom} »`, () => stripe.products.update(p.id, Object.assign({ active: true }, voulu))) || p;
      } else { produits[offre] = p; log(`  ok « ${o.nom} »`); }
    }
  }

  /* 2. Prix (un prix ne change pas de montant chez Stripe : un nouveau prix reprend la clé, l'ancien est désactivé) */
  log('Prix');
  const cles = Object.keys(OFFRES).flatMap(o => Object.keys(FORMULES).map(f => cleDe(o, f)));
  const existants = (await stripe.prices.list({ lookup_keys: cles, active: true, limit: 100 })).data;
  const prix = {};
  for (const [offre, o] of Object.entries(OFFRES)) {
    for (const [formule, intervalle] of Object.entries(FORMULES)) {
      const cle = cleDe(offre, formule), montant = o.prix[formule];
      const x = existants.find(p => p.lookup_key === cle);
      const prodId = produits[offre].id, xProd = x && (typeof x.product === 'object' ? x.product.id : x.product);
      const bon = x && x.unit_amount === montant && x.currency === 'eur' && x.recurring && x.recurring.interval === intervalle
        && x.tax_behavior === 'inclusive' && xProd === prodId;
      if (bon) { prix[cle] = x; log(`  ok ${cle} : ${euros(montant)} TTC`); continue; }
      prix[cle] = await faire(`${x ? 'remplacer' : 'créer'} le prix ${cle} : ${euros(montant)} TTC par ${formule === 'an' ? 'an' : 'mois'}${x ? ` (était ${euros(x.unit_amount)})` : ''}`, async () => {
        const n = await stripe.prices.create({
          product: prodId, currency: 'eur', unit_amount: montant, recurring: { interval: intervalle },
          tax_behavior: 'inclusive', lookup_key: cle, transfer_lookup_key: true,
          nickname: `${o.nom} · ${formule === 'an' ? 'annuel' : 'mensuel'}`, metadata: { offre, formule }
        });
        if (x) await stripe.prices.update(x.id, { active: false });
        return n;
      }) || { id: `(nouveau ${cle})` };
    }
  }

  /* 3. Portail client */
  log('Portail client');
  const configs = (await stripe.billingPortal.configurations.list({ active: true, limit: 100 })).data;
  const config = configs.find(c => c.metadata && c.metadata.equivaldi === 'portail');
  const reglages = {
    business_profile: { headline: 'EquiValdi · mon abonnement', privacy_policy_url: `${SITE}/legal/confidentialite.html`, terms_of_service_url: `${SITE}/legal/conditions.html` },
    default_return_url: `${SITE}/?abo=portail`,
    features: {
      customer_update: { enabled: true, allowed_updates: ['email', 'name', 'address', 'tax_id'] },
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: {
        enabled: true, mode: 'at_period_end', proration_behavior: 'none',
        cancellation_reason: { enabled: true, options: ['too_expensive', 'missing_features', 'switched_service', 'unused', 'too_complex', 'other'] }
      },
      subscription_update: {
        enabled: true, default_allowed_updates: ['price'], proration_behavior: 'create_prorations',
        products: Object.keys(OFFRES).map(offre => ({ product: produits[offre].id, prices: Object.keys(FORMULES).map(f => prix[cleDe(offre, f)].id) })),
        // passer à une formule moins chère, ou du mois à l'année inverse : à la fin de la période payée
        schedule_at_period_end: { conditions: [{ type: 'decreasing_item_amount' }, { type: 'shortening_interval' }] },
        // pendant la découverte des fonctions Pro, changer de formule ne fait pas payer plus tôt
        trial_update_behavior: 'continue_trial'
      }
    },
    metadata: { equivaldi: 'portail' }
  };
  const portail = config
    ? await faire(`mettre à jour la configuration du portail ${config.id}`, () => stripe.billingPortal.configurations.update(config.id, reglages)) || config
    : await faire('créer la configuration du portail', () => stripe.billingPortal.configurations.create(reglages)) || { id: '(nouvelle configuration)' };

  /* 4. Webhook */
  log('Webhook');
  const points = (await stripe.webhookEndpoints.list({ limit: 100 })).data;
  let point = points.find(w => w.url === urlWebhook), secret = null;
  if (point && nouveauWebhook) { await faire(`supprimer le webhook ${point.id} (pour en recréer un, avec un nouveau secret)`, () => stripe.webhookEndpoints.del(point.id)); point = null; }
  if (!point) {
    const cree = await faire(`créer le webhook ${urlWebhook} (${EVENEMENTS.length} événements, API ${API_STRIPE})`, () => stripe.webhookEndpoints.create({
      url: urlWebhook, enabled_events: EVENEMENTS, api_version: API_STRIPE, description: 'EquiValdi : abonnements des écuries'
    }));
    point = cree || { id: '(nouveau webhook)' };
    secret = cree ? cree.secret : null;
  } else if (!memes(point.enabled_events || [], EVENEMENTS) || point.status !== 'enabled') {
    point = await faire(`mettre à jour les événements du webhook ${point.id}`, () => stripe.webhookEndpoints.update(point.id, { enabled_events: EVENEMENTS, disabled: false })) || point;
  } else log(`  ok ${point.id} (${urlWebhook})`);
  if (point && point.api_version && point.api_version !== API_STRIPE) log(`  attention : le webhook est en API ${point.api_version}, les fonctions en ${API_STRIPE}. Relance avec --nouveau-webhook.`);

  /* 5. TVA (lecture seule) */
  log('Stripe Tax');
  const taxe = { statut: null, enregistrements: [] };
  try {
    const s = await stripe.tax.settings.retrieve();
    taxe.statut = s.status;
    const r = await stripe.tax.registrations.list({ status: 'active', limit: 100 });
    taxe.enregistrements = r.data.map(x => x.country);
    log(`  réglages : ${s.status === 'active' ? 'actifs' : 'à compléter (adresse du siège dans Dashboard › Tax › Settings)'}`);
    log(taxe.enregistrements.length ? `  enregistrements actifs : ${taxe.enregistrements.join(', ')}`
      : '  aucun enregistrement actif : Stripe ne collectera aucune TVA (Dashboard › Tax › Locations › Ajouter, avec le numéro de TVA)');
  } catch (e) {
    log(`  lecture impossible (${e && e.message}) : vérifie dans Dashboard › Tax`);
  }
  return { produits, prix, portail, webhook: point, secret, taxe, actions };
}

/* ---------- En ligne de commande ---------- */
function demanderCle() {
  if (process.env.STRIPE_CLE_INSTALLATION) return Promise.resolve(process.env.STRIPE_CLE_INSTALLATION.trim());
  return new Promise(ok => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    let muet = false;
    rl._writeToOutput = s => { if (!muet || s.includes('\n')) rl.output.write(muet ? '\n' : s); };
    rl.question('Clé restreinte Stripe (rk_…, elle ne s\'affiche pas) : ', r => { rl.close(); ok(String(r || '').trim()); });
    muet = true;
  });
}

async function principal() {
  const args = process.argv.slice(2);
  const option = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
  const essai = args.includes('--essai');
  const cle = await demanderCle();
  if (!/^(rk|sk)_(test|live)_/.test(cle)) { console.error('Ce n\'est pas une clé Stripe (rk_test_…, rk_live_…).'); process.exit(1); }
  if (cle.startsWith('sk_')) console.log('Conseil : préfère une clé restreinte (rk_…) avec seulement les droits nécessaires.');
  const live = /_live_/.test(cle);
  console.log(`\nMode : ${live ? 'RÉEL (live)' : 'bac à sable (test)'}${essai ? ' · essai, rien ne sera modifié' : ''}\n`);
  const { default: Stripe } = await import('stripe');
  const stripe = new Stripe(cle, { apiVersion: API_STRIPE, maxNetworkRetries: 2 });
  const r = await installer({ stripe, essai, urlWebhook: option('--url-webhook') || URL_WEBHOOK, nouveauWebhook: args.includes('--nouveau-webhook') });
  console.log('\nRésumé');
  for (const [k, p] of Object.entries(r.prix)) console.log(`  ${k.padEnd(13)} ${p.id}`);
  console.log(`  portail       ${r.portail.id}`);
  console.log(`  webhook       ${r.webhook.id}`);
  if (r.secret) {
    const f = option('--secret-fichier') || join(homedir(), 'stripe-webhook-secret.txt');
    writeFileSync(f, r.secret, { mode: 0o600 });
    console.log(`\nSecret du webhook écrit dans ${f} (Stripe ne le redonnera pas). Pour le ranger dans le coffre de Firebase :`);
    console.log(`  npx firebase-tools functions:secrets:set STRIPE_WEBHOOK --data-file ${f} --project equivaldi && rm ${f}`);
  }
  if (!r.taxe.enregistrements.length) console.log('\nÀ faire : enregistrement TVA dans Dashboard › Tax › Locations, sinon aucune TVA n\'est collectée.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  principal().catch(e => { console.error('\nÉchec :', e && (e.message || e)); if (e && e.type === 'StripePermissionError') console.error('La clé n\'a pas tous les droits : voir functions/LISEZMOI.md.'); process.exit(1); });
}
