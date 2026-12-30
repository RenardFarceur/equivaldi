/* Langue de l'appli : celle choisie dans Réglages, sinon celle du téléphone si elle est traduite, sinon l'anglais.
   Ce script passe avant l'appli et charge son dictionnaire (langues/xx.js, construit par build-pwa.py). */
const LANGUES = { fr: 'Français', en: 'English', de: 'Deutsch', es: 'Español', it: 'Italiano', nl: 'Nederlands' };
const lsTexte = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
function choisirLangue(prefs, choix = '') {
  if (LANGUES[choix]) return choix;
  for (const p of prefs) { const l = String(p).slice(0, 2).toLowerCase(); if (LANGUES[l]) return l; }
  return prefs.length ? 'en' : 'fr';
}
// les robots de recherche se disent anglophones : ils lisent la page dans sa langue de référence, le français
const PREFS = /bot\b|crawl|spider/i.test(navigator.userAgent) ? ['fr-FR'] : Array.from(navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]).filter(Boolean);
const LANGUE = choisirLangue(PREFS, lsTexte('equivaldi:langue:v1'));
if (LANGUE !== 'fr') document.write('<script src="./langues/' + LANGUE + '.js?v=__VERSION__"><\/script>');
// le service worker (rappels, mode hors ligne) ne voit pas localStorage : la langue lui est laissée ici
if (window.caches) caches.open('equivaldi-langue').then(c => c.put('./langue', new Response(LANGUE))).catch(() => { /* navigation privée */ });
