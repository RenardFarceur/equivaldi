/* Met à jour taux.json (combien vaut 1 euro dans chaque devise proposée). Lancé chaque semaine par
   .github/workflows/taux.yml. Source : github.com/fawazahmed0/exchange-api (domaine public, sans clé ni compte).
   node sources/langues/outils/taux.mjs [fichier eur.json déjà téléchargé] */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SORTIE = fileURLToPath(new URL('../../../taux.json', import.meta.url));
const SOURCES = ['https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.min.json', 'https://latest.currency-api.pages.dev/v1/currencies/eur.min.json'];
const app = readFileSync(fileURLToPath(new URL('../../05-langue.js', import.meta.url)), 'utf8');
const devises = [...new Set([.../DEVISE_PAYS = \{([^}]*)\}/.exec(app)[1].matchAll(/'([A-Z]{3})'/g)].map(m => m[1]))].sort();

async function lire() {
  if (process.argv[2]) return JSON.parse(readFileSync(process.argv[2], 'utf8'));
  for (const u of SOURCES) { try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.json(); } catch (e) { console.warn(u, e.message); } }
  throw new Error('Aucune source de taux ne répond.');
}
export function preparer(d, avant) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) throw new Error('Date absente.');
  const taux = {};
  for (const c of devises) {
    const v = Number(d.eur[c.toLowerCase()]), a = avant && avant.taux[c];
    if (!(v > 0)) throw new Error(`Taux absent : ${c}`);
    // un écart énorme en une semaine est plus sûrement une erreur de la source : on garde l'ancien fichier
    if (a && Math.abs(v / a - 1) > 0.25) throw new Error(`Écart suspect pour ${c} : ${a} puis ${v}`);
    taux[c] = Number(v.toPrecision(6));
  }
  return { date: d.date, base: 'EUR', taux };
}
const avant = existsSync(SORTIE) ? JSON.parse(readFileSync(SORTIE, 'utf8')) : null;
writeFileSync(SORTIE, JSON.stringify(preparer(await lire(), avant), null, 1) + '\n');
console.log('taux.json à jour');
