/* Prépare le code de l'appli pour la traduction, sans toucher aux sources : chaque texte français devient un
   appel $t("texte") (voir ../../05-langue.js), que l'appli remplace par la langue du téléphone.
   Le français reste la seule langue écrite dans sources/*.js ; les autres sont dans langues/{en,de,es,it,nl}.json.

   node compiler.mjs            lit { "fichier": "code", … } sur l'entrée, rend le même objet compilé sur la sortie
   node compiler.mjs --textes   rend la liste des textes trouvés : { "fichier": ["texte", …] } */
import { parse } from './acorn.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const conf = JSON.parse(readFileSync(fileURLToPath(new URL('../reglages.json', import.meta.url)), 'utf8'));
const IGNORE = new Set(conf.ignorer), DONNEES = new Set(conf.donnees), HORS = new Set(conf.fichiersFrancais);
const APPELS = new Set(conf.appelsTechniques), MOTS = new Set(conf.mots), LIENS = new Set(conf.liens);
// règles de style, animations, lignes d'agenda : ce n'est pas du texte
const TECHNIQUE = /translate[XY]?\(|scale\(|rotate\(|\((?:prefers|display)-|^(?:cf cf-|qa-ic|btn (?:primary|small)|PRODID|DTSTART|DTEND|ex-)|^<\{0\}|^\{\d\}px$/;
const A = '\u0001', B = '\u0002';   // entourent le numéro d'une valeur ${…} pendant le découpage
const ATTR = /((?:aria-label|placeholder|title|alt|data-confirm)=")([^"]*)(")/g;
const LETTRES = /[A-Za-zÀ-ÿŒœ]{2}/;

// un texte à lire (et pas un identifiant, une classe, un attribut…)
function lisible(t, dansBalises) {
  const nu = t.replace(/\{\d+\}/g, ' ');
  if (!LETTRES.test(nu) || IGNORE.has(t) || TECHNIQUE.test(t)) return false;
  if (MOTS.has(t)) return true;
  if (dansBalises) return true;
  if (/^[a-z-]+(=|:)|[;{}]|^[.#[]|^\s*[MmLlHhVvCcZz][\d.\s-]|^https?:|="|^\.?\//.test(nu.trim())) return false;
  return /[À-ÿŒœ]/.test(nu) || /[A-Za-zÀ-ÿ’',.:] +[A-Za-zÀ-ÿ«(]/.test(nu) || /^[^A-Za-z]*[A-Z][a-zà-ÿ]/.test(nu) || / [a-z]{2,}|[a-z]{2,} /.test(nu);
}

/* Renumérote les valeurs d'un morceau : « {0} de {1} » et la liste des expressions correspondantes */
function num(s) {
  const e = [];
  const cle = s.replace(/\u0001(\d+)\u0002/g, (_, n) => { e.push(+n); return `{${e.length - 1}}`; });
  return { cle, e };
}

/* Découpe un texte (avec ses balises) en morceaux : [{ s, txt }], txt : à traduire */
function morceaux(s) {
  const out = [], avecBalises = /<\/?[a-z][^>]*>|<\/?[a-z][^>]*$|^[^<]*">/i.test(s);
  const texte = x => {
    // de part et d'autre : les espaces, et les valeurs collées au texte (une icône, un compteur)
    const m = /^((?:[\s\u00a0]|\u0001\d+\u0002(?=[A-Za-zÀ-ÿ]))*)([\s\S]*?)((?:(?<=[A-Za-zÀ-ÿ])\u0001\d+\u0002|[\s\u00a0])*)$/.exec(x);
    if (m[1]) out.push({ s: m[1], esp: m[1] === ' ' && /^[:;!?]/.test(m[2]) });
    if (m[2]) out.push({ s: m[2], txt: lisible(num(m[2]).cle, avecBalises) || ((/\s$/.test(m[1]) || /^\s/.test(m[3])) && LIENS.has(m[2])), lu: true });
    if (m[3]) out.push({ s: m[3] });
  };
  const balise = x => {
    let i = 0;
    for (const m of x.matchAll(ATTR)) {
      const d = m.index + m[1].length, cle = num(m[2]).cle;
      out.push({ s: x.slice(i, d) });
      out.push({ s: m[2], txt: LETTRES.test(cle.replace(/\{\d+\}/g, '')) && !IGNORE.has(cle) });
      i = d + m[2].length;
    }
    out.push({ s: x.slice(i) });
  };
  let r = s;
  const debut = /^[^<>]*="[^<>]*">/.exec(r);   // le morceau commence au milieu d'une balise : « data-id="x"> texte »
  if (debut) { balise(debut[0]); r = r.slice(debut[0].length); }
  if (!r) return out;
  if (!avecBalises && r.search(ATTR) >= 0) { balise(r); return out; }
  let i = 0;
  for (const m of r.matchAll(/<!--[\s\S]*?-->|<\/?[a-z!][^>]*(?:>|$)/gi)) {
    if (m.index > i) texte(r.slice(i, m.index));
    balise(m[0]); i = m.index + m[0].length;
  }
  if (i < r.length) texte(r.slice(i));
  return out;
}

const js = s => JSON.stringify(s).replace(/<\//g, '<\\/').replace(/\u2028|\u2029/g, '');
const brut = s => s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${').replace(/\u00a0/g, '\\u00a0').replace(/\u200b/g, '\\u200b');

// littéral technique : clé d'objet, comparaison, argument d'une fonction qui attend un identifiant
function horsTexte(p, role) {
  if (p.type === 'Property' && role === 'key' && !p.computed) return true;
  if (p.type === 'BinaryExpression' && ['===', '!==', '==', '!=', 'in'].includes(p.operator)) return true;
  if ((p.type === 'SwitchCase' && role === 'test') || (p.type === 'MemberExpression' && role === 'property')) return true;
  if ((p.type === 'CallExpression' || p.type === 'NewExpression') && role === 'arguments') {
    const c = p.callee, f = c.type === 'Identifier' ? c.name : c.property && c.property.name;
    return APPELS.has(f);
  }
  return false;
}
function enfants(n) {
  const l = [];
  for (const k of Object.keys(n)) {
    const v = n[k];
    if (Array.isArray(v)) v.forEach(x => x && x.type && l.push([x, k])); else if (v && v.type) l.push([v, k]);
  }
  return l.sort((a, b) => a[0].start - b[0].start);
}

const VALEURS = new Set();   // les textes des listes « donnees », gardés en français aussi dans l'écurie d'exemple
export function traiter(nom, code, textes) {
  if (nom.endsWith('.html')) { if (textes) morceaux(code).filter(m => m.txt).forEach(m => (textes[nom] ||= new Set()).add(m.s)); return code; }
  if (HORS.has(nom)) return code;
  const ast = parse(code, { ecmaVersion: 'latest', sourceType: nom.endsWith('firebase.js') ? 'module' : 'script' });
  const note = t => { if (textes) (textes[nom] ||= new Set()).add(t); };
  // reconstruit le code entre deux positions en remplaçant les nœuds transformés
  function gen(d, f, kids, parent) {
    let out = '', i = d;
    for (const [k, role] of kids) {
      if (k.start < i) continue;   // { a } : clé et valeur au même endroit
      out += code.slice(i, k.start) + visite(k, role, parent); i = k.end;
    }
    return out + code.slice(i, f);
  }
  function assemble(s, exprs) {
    const ms = morceaux(s);
    if (!ms.some(m => m.txt || (m.lu && /\u0002 : /.test(m.s)))) return null;   // « {0} : {1} » : l'espace change selon la langue
    const val = x => { const { cle, e } = num(x); note(cle); return `$t(${[js(cle), ...e.map(n => exprs[n])].join(', ')})`; };
    if (ms.length === 1 && ms[0].txt) return val(ms[0].s);
    return '`' + ms.map(m => m.txt ? '${' + val(m.s) + '}'
      : m.esp ? '${ESPACE}' : m.s.split(/(\u0001\d+\u0002)/).map(x => x[0] === A ? '${' + exprs[+x.slice(1, -1)] + '}' : m.lu ? brut(x).replace(/^ : /, '${ESPACE}: ') : brut(x)).join('')).join('') + '`';
  }
  function visite(n, role, parent) {
    const copie = () => code.slice(n.start, n.end);
    const f = n.type === 'CallExpression' && n.callee.name, arg = n.arguments || [];
    // valeurs rangées dans la base (races, aliments…) : traduites à l'affichage seulement, par tv()
    if (n.type === 'VariableDeclarator' && DONNEES.has(n.id.name)) {
      if (n.id.name !== 'ICONS') copie().replace(/'((?:[^'\\]|\\.)*)'/g, (_, x) => { if (/^[A-ZÀ-Ý]/.test(x)) { VALEURS.add(x); if (textes) (textes.valeurs ||= new Set()).add(x); } });
      return copie();
    }
    if (n.type === 'Literal' && n.value === 'fr-FR') return 'LOCALE';
    if (n.type === 'Literal' && n.value === 'fr' && parent && parent.type === 'AssignmentExpression') return 'LANGUE';
    if (n.type === 'Literal' && nom.startsWith('68-') && VALEURS.has(n.value)) return copie();
    if (['ImportDeclaration', 'ImportExpression', 'TaggedTemplateExpression'].includes(n.type) || n.directive || f === '$brut') return copie();
    if (f === '$t' && arg[0] && arg[0].type === 'Literal') { note(arg[0].value); return gen(n.start, n.end, enfants(n).filter(([k]) => k !== arg[0]), n); }
    if (f === 'pl' && arg[1] && arg[1].type === 'Literal' && (!arg[2] || arg[2].type === 'Literal')) {
      const s = arg[1].value, p = arg[2] ? arg[2].value : s + 's';
      note(`${s}|${p}`);
      return `$pl(${visite(arg[0], 'arguments', n)}, ${js(s)}, ${js(p)})`;
    }
    if (n.type === 'Literal' && typeof n.value === 'string') {
      if (n.value === '' || (parent && horsTexte(parent, role))) return copie();
      return assemble(n.value, []) ?? copie();
    }
    if (n.type === 'TemplateLiteral') {
      const exprs = n.expressions.map(x => visite(x, 'expressions', n));
      const s = n.quasis.map((q, i) => q.value.cooked + (i < exprs.length ? A + i + B : '')).join('');
      const r = parent && horsTexte(parent, role) ? null : assemble(s, exprs);
      return r ?? '`' + n.quasis.map((q, i) => q.value.raw + (i < exprs.length ? '${' + exprs[i] + '}' : '')).join('') + '`';
    }
    return gen(n.start, n.end, enfants(n), n);
  }
  return gen(0, code.length, enfants(ast), ast);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const entree = JSON.parse(readFileSync(0, 'utf8')), textes = {}, sortie = {};
  for (const [f, c] of Object.entries(entree)) sortie[f] = traiter(f, c, textes);
  textes.valeurs = new Set([...(textes.valeurs || []), ...conf.enPlus]);
  process.stdout.write(JSON.stringify(process.argv.includes('--textes')
    ? Object.fromEntries(Object.entries(textes).map(([f, s]) => [f, [...s]])) : sortie));
}
