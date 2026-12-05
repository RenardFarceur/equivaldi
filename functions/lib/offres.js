/* Les formules d'EquiValdi dans Stripe : un produit par formule, deux prix (au mois, à l'année), en euros TTC.
   Les mêmes montants que l'appli (sources/61-abonnement.js et sources/pwa/firebase.js), décidés par Célia
   le 3 décembre 2026 : « Sans pub » 1,99 €/mois ou 9,90 €/an, « À la maison » 4,99 € ou 49,90 €,
   « Pro » 19,99 € ou 199,90 €. Toutes les formules sont TTC (tax_behavior « inclusive »).

   Le serveur retrouve chaque prix par sa clé (lookup_key, par exemple « maison_an ») : le même code marche
   dans le bac à sable et en réel, et changer un montant ne demande que de relancer le script d'installation. */

/* Les icônes des produits (1024 × 1024 px, dessinées par icones-produits.py) sont servies par le site lui-même :
   Stripe les affiche sur la page de paiement, dans le portail client et sur les factures. */
export const URL_ICONES = 'https://equivaldi.fr/icons/stripe';

export const OFFRES = {
  sanspub: {
    nom: 'EquiValdi Sans pub',
    image: `${URL_ICONES}/sanspub.png`,
    description: 'La version gratuite d\'EquiValdi (2 chevaux) sans le bandeau.',
    // code de taxe Stripe (SaaS, usage personnel) : à confirmer avec le comptable
    codeTaxe: 'txcd_10103000',
    prix: { mois: 199, an: 990 }
  },
  maison: {
    nom: 'EquiValdi À la maison',
    image: `${URL_ICONES}/maison.png`,
    description: 'Chevaux sans limite, carte des prés en 3D, points crottins.',
    codeTaxe: 'txcd_10103000',
    prix: { mois: 499, an: 4990 }
  },
  pro: {
    nom: 'EquiValdi Pro',
    image: `${URL_ICONES}/pro.png`,
    description: 'En plus : propriétaires en pension et relevés, cours et inscriptions, cavaliers de club.',
    // SaaS, usage professionnel
    codeTaxe: 'txcd_10103001',
    prix: { mois: 1999, an: 19990 }
  }
};

export const FORMULES = { mois: 'month', an: 'year' };

export const offreValide = o => typeof o === 'string' && Object.prototype.hasOwnProperty.call(OFFRES, o);
export const formuleValide = f => f === 'mois' || f === 'an';

/** « maison_an » */
export const cleDe = (offre, formule) => `${offre}_${formule}`;

/** « maison_an » → { offre: 'maison', formule: 'an' } ; null pour une clé inconnue */
export function lireCle(cle) {
  const m = /^(sanspub|maison|pro)_(mois|an)$/.exec(String(cle || ''));
  return m ? { offre: m[1], formule: m[2] } : null;
}

export const TOUTES_LES_CLES = Object.keys(OFFRES).flatMap(o => Object.keys(FORMULES).map(f => cleDe(o, f)));
