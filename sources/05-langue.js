/* ---------- Langue et devise du téléphone ----------
   Langue : celle du téléphone si elle est traduite, sinon l'anglais. Le dictionnaire (langues/xx.js) remplit
   window.EQ_TEXTES avant l'appli ; un texte sans traduction reste en français.
   Devise : celle choisie dans Réglages, sinon celle de la région du téléphone. */
const LANGUES = { fr: 'Français', en: 'English', de: 'Deutsch', es: 'Español', it: 'Italiano', nl: 'Nederlands' };
const lsTexte = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
function choisirLangue(prefs, choix = '') {
  if (LANGUES[choix]) return choix;
  for (const p of prefs) { const l = String(p).slice(0, 2).toLowerCase(); if (LANGUES[l]) return l; }
  return prefs.length ? 'en' : 'fr';
}
const PREFS = typeof navigator === 'undefined' ? [] : Array.from(navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]).filter(Boolean);
const LANGUE = choisirLangue(PREFS, lsTexte('equivaldi:langue:v1'));
// format des dates et des nombres : la variante du téléphone (en-US, de-CH…) quand elle va avec la langue
const LOCALE = PREFS.find(p => p.length > 2 && p.slice(0, 2).toLowerCase() === LANGUE) || { fr: 'fr-FR', en: 'en-GB', de: 'de-DE', es: 'es-ES', it: 'it-IT', nl: 'nl-NL' }[LANGUE];
const VIRGULE = new Intl.NumberFormat(LOCALE).format(1.5).replace(/\d/g, '') || ',';   // « , » ou « . »
const TEXTES = LANGUE !== 'fr' && typeof window !== 'undefined' && window.EQ_TEXTES || {};
const traduction = s => Object.prototype.hasOwnProperty.call(TEXTES, s) ? TEXTES[s] : null;
/* Texte de l'appli, avec ses valeurs : $t('Pré {0}', nom) */
const $t = (s, ...v) => { const t = traduction(s) ?? s; return v.length ? t.replace(/\{(\d+)\}/g, (m, i) => i < v.length ? v[i] : m) : t; };
/* Singulier ou pluriel : le français compte 0 et 1 au singulier, les autres langues seulement 1 */
const $pl = (n, s, p) => {
  const t = traduction(s + '|' + p);
  if (t == null) return Math.abs(n) >= 2 ? p : s;
  const [un, des] = t.split('|');
  return Math.abs(n) === 1 ? un : (des ?? un);
};
/* Un mot français à laisser tel quel (valeur de la base) : ignoré par le compilateur */
const $brut = s => s;
/* Valeur rangée en français dans la base (race, robe, aliment…) : traduite à l'affichage seulement */
const tv = s => traduction(s) ?? s;

/* ---------- Devise ---------- */
const DEVISE_PAYS = { US: 'USD', GB: 'GBP', CH: 'CHF', LI: 'CHF', CA: 'CAD', AU: 'AUD', NZ: 'NZD', MA: 'MAD', DZ: 'DZD', TN: 'TND', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', CZ: 'CZK', HU: 'HUF', RO: 'RON', MX: 'MXN', BR: 'BRL', AR: 'ARS', CL: 'CLP', CO: 'COP', ZA: 'ZAR', AE: 'AED', JP: 'JPY', IN: 'INR', TR: 'TRY', IS: 'ISK' };
const DEVISES = ['EUR', ...new Set(Object.values(DEVISE_PAYS))];
function deviseDuTelephone(prefs) {
  for (const p of prefs) { const m = /[-_]([A-Za-z]{2})(?=$|[-_])/.exec(p); if (m) return DEVISE_PAYS[m[1].toUpperCase()] || 'EUR'; }
  return 'EUR';
}
const deviseChoisie = () => { const d = lsTexte('equivaldi:devise:v1'); return DEVISES.includes(d) ? d : ''; };
const maDevise = () => deviseChoisie() || deviseDuTelephone(PREFS);
let TAUX = null;   // { date, taux: { USD: 1.1, … } }, pour 1 euro
const poserTaux = t => { if (t && t.taux && typeof t.taux === 'object') TAUX = t; };
const tauxDe = d => d === 'EUR' ? 1 : (TAUX && Number(TAUX.taux[d]) > 0 ? Number(TAUX.taux[d]) : null);
/* Montant converti ; null quand le taux manque : on affiche alors le montant d'origine, jamais un chiffre faux */
function convertir(v, de, vers) {
  if (de === vers) return Number(v) || 0;
  const a = tauxDe(de), b = tauxDe(vers);
  return a && b ? (Number(v) || 0) / a * b : null;
}
const FMT_DEVISE = {};
function montant(v, devise) {
  const n = Number(v) || 0, rond = Math.abs(n * 100 - Math.round(n) * 100) < 0.5, k = devise + rond;
  const f = FMT_DEVISE[k] ||= new Intl.NumberFormat(LOCALE, Object.assign({ style: 'currency', currency: devise }, rond ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}));
  return f.format(n);
}
const signeDevise = d => (new Intl.NumberFormat(LOCALE, { style: 'currency', currency: d }).formatToParts(0).find(p => p.type === 'currency') || { value: d }).value;
/* « 12 € », ou « ≈ 10,40 £ » quand le montant est noté dans une autre devise que la mienne */
function prixPourMoi(v, de = 'EUR') {
  const moi = maDevise(), c = convertir(v, de, moi);
  return de === moi || c == null ? montant(v, de) : '≈ ' + montant(c, moi);
}

/* La page arrive en français (en-tête, présentation sous la connexion) : ses textes sont traduits une fois, avant l'appli */
function traduirePage(racine) {
  const w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode, s = n.nodeValue.trim(), t = s && n.parentNode.nodeName !== 'SCRIPT' && n.parentNode.nodeName !== 'STYLE' ? traduction(s) : null;
    if (t) n.nodeValue = n.nodeValue.replace(s, () => t);
  }
  racine.querySelectorAll('[aria-label]').forEach(e => { const t = traduction(e.getAttribute('aria-label')); if (t) e.setAttribute('aria-label', t); });
}
if (typeof document !== 'undefined' && LANGUE !== 'fr') {
  document.documentElement.lang = LANGUE;
  traduirePage(document.body);
}
