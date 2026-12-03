/* Un abonnement Stripe, traduit pour l'appli : ce que le serveur écrit dans structures/{sid}.abonnement.
   L'appli ne lit que ce champ (61-abonnement.js › aboEtat) ; les identifiants Stripe restent côté serveur
   (collections stripe_*), car toute l'équipe d'une écurie peut lire la fiche de l'écurie. */
import { lireCle, FORMULES } from './offres.js';

const JOUR = 86400000;
/** Marge après la fin d'une période payée : le renouvellement arrive par webhook, parfois avec retard. */
export const GRACE = 2 * JOUR;
/** États où l'écurie garde sa formule (past_due : paiement refusé, Stripe relance). */
export const VIVANTS = ['active', 'trialing', 'past_due'];

/** L'identifiant d'un objet Stripe, qu'il soit déplié ou non */
export const idDe = x => (x && typeof x === 'object' ? x.id : x) || null;

/** Fin de la période en cours, en millisecondes (depuis l'API 2025-03-31, elle est sur chaque élément) */
export function finPeriode(sub) {
  const fins = ((sub.items && sub.items.data) || []).map(i => Number(i.current_period_end) || 0);
  return fins.length ? Math.max(...fins) * 1000 : 0;
}

/** La formule d'un abonnement, d'après la clé de son prix (ou, en secours, les métadonnées du produit et l'intervalle) */
export function formuleDe(sub) {
  const item = sub.items && sub.items.data && sub.items.data[0];
  const prix = item && item.price;
  if (!prix) return null;
  const parCle = lireCle(prix.lookup_key);
  if (parCle) return parCle;
  const offre = prix.product && typeof prix.product === 'object' && prix.product.metadata ? prix.product.metadata.offre : null;
  const formule = Object.keys(FORMULES).find(k => FORMULES[k] === (prix.recurring && prix.recurring.interval));
  return offre && formule ? { offre, formule } : null;
}

/**
 * Les champs à écrire dans structures/{sid}, sous forme de chemins (« abonnement.statut »…) pour un update()
 * qui garde le reste de l'abonnement (fin de la découverte, début…).
 * - active, trialing, past_due : abonnée jusqu'à la fin de la période (plus la marge) ;
 * - incomplete : paiement de départ en attente, rien ne change pour l'appli ;
 * - canceled, unpaid, incomplete_expired, paused : terminé (l'écurie repasse en gratuit ou en découverte).
 */
export function champsAbonnement(sub, maintenant = Date.now()) {
  const periodeFin = finPeriode(sub);
  const f = formuleDe(sub);
  const stripe = {
    etat: sub.status,
    periodeFin: periodeFin || null,
    essaiFin: sub.status === 'trialing' && sub.trial_end ? sub.trial_end * 1000 : null,
    // résiliée par la personne : l'abonnement s'arrête à la fin de la période, sans renouvellement
    resilie: !!(sub.cancel_at_period_end || sub.cancel_at),
    finPrevue: sub.cancel_at ? sub.cancel_at * 1000 : (sub.cancel_at_period_end ? periodeFin : null),
    maj: maintenant
  };
  if (sub.status === 'incomplete') return { 'abonnement.stripe': stripe };
  const champs = { 'abonnement.source': 'stripe', 'abonnement.stripe': stripe };
  if (VIVANTS.includes(sub.status)) {
    champs['abonnement.statut'] = 'abonnee';
    champs['abonnement.fin'] = (periodeFin || maintenant) + GRACE;
    if (f) { champs['abonnement.offre'] = f.offre; champs['abonnement.formule'] = f.formule; }
  } else {
    champs['abonnement.statut'] = 'termine';
    champs['abonnement.fin'] = sub.ended_at ? sub.ended_at * 1000 : maintenant;
  }
  return champs;
}

/** L'abonnement à l'origine d'une facture (API 2025-03-31 et suivantes : invoice.parent.subscription_details) */
export function abonnementDeFacture(inv) {
  const p = inv && inv.parent;
  return p && p.type === 'subscription_details' && p.subscription_details ? idDe(p.subscription_details.subscription) : null;
}

/**
 * Premier prélèvement pendant la découverte des fonctions Pro : à la fin de la découverte.
 * Stripe demande une fin d'essai au moins 48 heures plus tard ; en deçà, l'abonnement commence tout de suite.
 * Rend un horodatage Stripe (secondes) ou null.
 */
export function finEssaiStripe(abonnement, maintenant = Date.now()) {
  const fin = Number(abonnement && abonnement.finEssai) || 0;
  return fin > maintenant + 49 * 3600 * 1000 ? Math.floor(fin / 1000) : null;
}
