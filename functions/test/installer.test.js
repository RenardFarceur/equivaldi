import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installer, EVENEMENTS, URL_WEBHOOK, API_STRIPE } from '../outils/installer.mjs';

/* Un compte Stripe en mémoire, juste ce que l'installation lit et écrit */
function compte({ registrations = [], taxe = 'active' } = {}) {
  const c = { produits: [], prix: [], configs: [], webhooks: [], appels: [] };
  let n = 0;
  const note = (nom, args) => c.appels.push({ nom, args: JSON.parse(JSON.stringify(args)) });
  c.stripe = {
    products: {
      list: async p => { note('products.list', [p]); return { data: c.produits.slice(), has_more: false }; },
      create: async p => { note('products.create', [p]); const x = Object.assign({ id: 'prod_' + (++n), active: true }, p); c.produits.push(x); return x; },
      update: async (id, p) => { note('products.update', [id, p]); const x = c.produits.find(y => y.id === id); Object.assign(x, p); return x; }
    },
    prices: {
      list: async p => { note('prices.list', [p]); return { data: c.prix.filter(x => x.active && p.lookup_keys.includes(x.lookup_key)) }; },
      create: async p => {
        note('prices.create', [p]);
        if (p.transfer_lookup_key) c.prix.filter(x => x.lookup_key === p.lookup_key).forEach(x => { x.lookup_key = null; });
        const x = Object.assign({ id: 'price_' + (++n), active: true }, p); c.prix.push(x); return x;
      },
      update: async (id, p) => { note('prices.update', [id, p]); const x = c.prix.find(y => y.id === id); Object.assign(x, p); return x; }
    },
    billingPortal: {
      configurations: {
        list: async p => { note('billingPortal.configurations.list', [p]); return { data: c.configs.slice() }; },
        create: async p => { note('billingPortal.configurations.create', [p]); const x = Object.assign({ id: 'bpc_' + (++n), active: true }, p); c.configs.push(x); return x; },
        update: async (id, p) => { note('billingPortal.configurations.update', [id, p]); const x = c.configs.find(y => y.id === id); Object.assign(x, p); return x; }
      }
    },
    webhookEndpoints: {
      list: async p => { note('webhookEndpoints.list', [p]); return { data: c.webhooks.map(({ secret, ...w }) => w) }; },
      create: async p => { note('webhookEndpoints.create', [p]); const x = Object.assign({ id: 'we_' + (++n), status: 'enabled', secret: 'whsec_' + n }, p); c.webhooks.push(x); return x; },
      update: async (id, p) => { note('webhookEndpoints.update', [id, p]); const x = c.webhooks.find(y => y.id === id); Object.assign(x, p); return x; },
      del: async id => { note('webhookEndpoints.del', [id]); c.webhooks = c.webhooks.filter(y => y.id !== id); return { deleted: true }; }
    },
    tax: {
      settings: { retrieve: async () => ({ status: taxe }) },
      registrations: { list: async () => ({ data: registrations.map(country => ({ country })) }) }
    }
  };
  return c;
}
const silence = () => {};
const ecritures = c => c.appels.filter(a => /\.(create|update|del)$/.test(a.nom));

test('installation sur un compte vide : 3 produits, 6 prix TTC, portail, webhook', async () => {
  const c = compte();
  const r = await installer({ stripe: c.stripe, log: silence });
  assert.equal(c.produits.length, 3);
  assert.deepEqual(c.produits.map(p => [p.name, p.tax_code, p.metadata.offre]), [
    ['EquiValdi Sans pub', 'txcd_10103000', 'sanspub'], ['EquiValdi À la maison', 'txcd_10103000', 'maison'], ['EquiValdi Pro', 'txcd_10103001', 'pro']]);
  assert.deepEqual(c.prix.map(p => [p.lookup_key, p.unit_amount, p.recurring.interval, p.tax_behavior, p.currency]), [
    ['sanspub_mois', 199, 'month', 'inclusive', 'eur'], ['sanspub_an', 990, 'year', 'inclusive', 'eur'],
    ['maison_mois', 499, 'month', 'inclusive', 'eur'], ['maison_an', 4990, 'year', 'inclusive', 'eur'],
    ['pro_mois', 1999, 'month', 'inclusive', 'eur'], ['pro_an', 19990, 'year', 'inclusive', 'eur']]);
  const conf = c.configs[0];
  assert.equal(conf.metadata.equivaldi, 'portail');
  assert.equal(conf.features.subscription_update.products.length, 3);
  assert.deepEqual(conf.features.subscription_update.products[2], { product: c.produits[2].id, prices: [r.prix.pro_mois.id, r.prix.pro_an.id] });
  assert.equal(conf.features.subscription_cancel.mode, 'at_period_end');
  assert.equal(conf.features.subscription_update.trial_update_behavior, 'continue_trial');
  assert.equal(conf.default_return_url, 'https://equivaldi.fr/?abo=portail');
  assert.equal(c.webhooks[0].url, URL_WEBHOOK);
  assert.equal(c.webhooks[0].api_version, API_STRIPE);
  assert.deepEqual(c.webhooks[0].enabled_events, EVENEMENTS);
  assert.equal(r.secret, c.webhooks[0].secret);
});

test('relancée : rien n\'est créé ni modifié', async () => {
  const c = compte({ registrations: ['FR'] });
  await installer({ stripe: c.stripe, log: silence });
  const n = ecritures(c).length;
  const r = await installer({ stripe: c.stripe, log: silence });
  assert.equal(r.actions.length, 1, 'seule la configuration du portail est réécrite (elle ne se compare pas)');
  assert.equal(ecritures(c).length, n + 1);
  assert.equal(r.secret, null);
  assert.deepEqual(r.taxe.enregistrements, ['FR']);
});

test('icônes des produits : posées à la création, remises si elles changent', async () => {
  const c = compte();
  await installer({ stripe: c.stripe, log: silence });
  assert.deepEqual(c.produits.map(p => p.images), [
    ['https://equivaldi.fr/icons/stripe/sanspub.png'], ['https://equivaldi.fr/icons/stripe/maison.png'], ['https://equivaldi.fr/icons/stripe/pro.png']]);
  const avant = ecritures(c).filter(a => a.nom === 'products.update').length;
  c.produits[1].images = [];                        // quelqu'un les retire dans le Dashboard
  await installer({ stripe: c.stripe, log: silence });
  assert.equal(ecritures(c).filter(a => a.nom === 'products.update').length, avant + 1, 'un seul produit est remis à jour');
  assert.deepEqual(c.produits[1].images, ['https://equivaldi.fr/icons/stripe/maison.png']);
});

test('un montant changé : nouveau prix avec la même clé, l\'ancien désactivé', async () => {
  const c = compte();
  await installer({ stripe: c.stripe, log: silence });
  const ancien = c.prix.find(p => p.lookup_key === 'sanspub_mois');
  ancien.unit_amount = 99;   // l'ancien prix à 0,99 €
  await installer({ stripe: c.stripe, log: silence });
  const actifs = c.prix.filter(p => p.active && p.lookup_key === 'sanspub_mois');
  assert.equal(actifs.length, 1);
  assert.equal(actifs[0].unit_amount, 199);
  assert.equal(c.prix.find(p => p.id === ancien.id).active, false);
  assert.equal(c.appels.find(a => a.nom === 'prices.create' && a.args[0].lookup_key === 'sanspub_mois' && c.appels.indexOf(a) > 10).args[0].transfer_lookup_key, true);
});

test('essai : tout est lu, rien n\'est écrit', async () => {
  const c = compte();
  const r = await installer({ stripe: c.stripe, essai: true, log: silence });
  assert.equal(ecritures(c).length, 0);
  assert.ok(r.actions.length >= 11);
});

test('nouveau webhook : l\'ancien est supprimé, un nouveau secret est donné', async () => {
  const c = compte();
  const r1 = await installer({ stripe: c.stripe, log: silence });
  const r2 = await installer({ stripe: c.stripe, nouveauWebhook: true, log: silence });
  assert.equal(c.webhooks.length, 1);
  assert.notEqual(r2.secret, r1.secret);
  assert.ok(r2.secret);
});
