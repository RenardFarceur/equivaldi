/* Faux Firestore et faux Stripe pour les tests : juste ce que lib/services.js utilise. */

const copie = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
function fusion(a, b) {
  const out = Object.assign({}, a);
  for (const [k, v] of Object.entries(b)) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k]) ? fusion(out[k], v) : copie(v);
  }
  return out;
}

// comme Firestore : une valeur undefined est refusée
function sansUndefined(v, chemin = '') {
  if (v === undefined) throw new Error('Valeur undefined refusée par Firestore : ' + chemin);
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) sansUndefined(x, chemin + '.' + k);
}

export function fauxFirestore(initial = {}) {
  const docs = new Map(Object.entries(initial).map(([k, v]) => [k, copie(v)]));
  const ecritures = [];
  const ref = chemin => ({
    path: chemin,
    collection: nom => col(`${chemin}/${nom}`),
    async get() { const d = docs.get(chemin); return { exists: d !== undefined, id: chemin.split('/').pop(), data: () => copie(d) }; },
    async set(data, opts) {
      sansUndefined(data, chemin);
      ecritures.push({ op: 'set', chemin, data: copie(data), merge: !!(opts && opts.merge) });
      docs.set(chemin, opts && opts.merge ? fusion(docs.get(chemin) || {}, data) : copie(data));
    },
    async update(champs) {
      if (!docs.has(chemin)) throw Object.assign(new Error('NOT_FOUND: ' + chemin), { code: 5 });
      sansUndefined(champs, chemin);
      ecritures.push({ op: 'update', chemin, data: copie(champs) });
      const d = copie(docs.get(chemin));
      for (const [k, v] of Object.entries(champs)) {
        const parts = k.split('.');
        let o = d;
        parts.slice(0, -1).forEach(p => { if (!o[p] || typeof o[p] !== 'object') o[p] = {}; o = o[p]; });
        o[parts[parts.length - 1]] = copie(v);
      }
      docs.set(chemin, d);
    }
  });
  const col = chemin => ({ doc: id => ref(`${chemin}/${id}`) });
  return { collection: nom => col(nom), doc: chemin => ref(chemin), docs, ecritures, lire: chemin => copie(docs.get(chemin)) };
}

/* Un faux client Stripe : chaque appel est noté dans `appels` ; `abonnements`, `factures`… se remplissent dans le test */
export function fauxStripe({ prix = {}, abonnements = {}, factures = {}, paiementsFacture = {}, charges = {}, portail = [] } = {}) {
  const appels = [];
  const note = (nom, args) => { appels.push({ nom, args: copie(args) }); };
  let n = 0;
  return {
    appels,
    abonnements,
    prices: {
      list: async p => { note('prices.list', [p]); const cle = p.lookup_keys[0]; return { data: prix[cle] ? [prix[cle]] : [] }; }
    },
    customers: {
      create: async (p, o) => { note('customers.create', [p, o]); return { id: 'cus_' + (++n), object: 'customer' }; }
    },
    checkout: {
      sessions: { create: async p => { note('checkout.sessions.create', [p]); return { id: 'cs_test_' + (++n), url: 'https://checkout.stripe.com/c/pay/cs_test_' + n }; } }
    },
    billingPortal: {
      configurations: { list: async p => { note('billingPortal.configurations.list', [p]); return { data: portail }; } },
      sessions: { create: async p => { note('billingPortal.sessions.create', [p]); return { url: 'https://billing.stripe.com/p/session/test_' + (++n) }; } }
    },
    subscriptions: {
      retrieve: async id => { note('subscriptions.retrieve', [id]); if (!abonnements[id]) throw Object.assign(new Error('No such subscription'), { type: 'StripeInvalidRequestError' }); return copie(abonnements[id]); },
      cancel: async (id, p) => { note('subscriptions.cancel', [id, p]); if (abonnements[id]) abonnements[id].status = 'canceled'; return copie(abonnements[id] || { id, status: 'canceled' }); }
    },
    invoices: { retrieve: async id => { note('invoices.retrieve', [id]); return copie(factures[id]); } },
    invoicePayments: { list: async p => { note('invoicePayments.list', [p]); return { data: copie(paiementsFacture[p.payment.payment_intent] || []), has_more: false }; } },
    charges: { retrieve: async id => { note('charges.retrieve', [id]); return copie(charges[id]); } }
  };
}

/* Un abonnement Stripe (forme de l'API 2026-11-18) */
export function abonnement({ id = 'sub_1', cus = 'cus_1', status = 'active', cle = 'maison_an', prixId = 'price_maison_an', fin = 1800000000, essai = null, annule = false, sid = 'e1', finLe = null } = {}) {
  return {
    id, object: 'subscription', customer: cus, status, metadata: { sid },
    cancel_at_period_end: annule, cancel_at: null, ended_at: finLe, trial_end: essai,
    items: { data: [{ id: 'si_' + id, current_period_end: fin, current_period_start: fin - 31536000, price: { id: prixId, lookup_key: cle, product: 'prod_x', recurring: { interval: cle.endsWith('_an') ? 'year' : 'month' } } }] }
  };
}

export const silencieux = { info() {}, warn() {}, error() {}, log() {} };
