"""Construit la version installable d'EquiValdi dans le dépôt GitHub (/home/claude/equivaldi)."""
import base64, glob, hashlib, html as H, json, os, re, shutil, subprocess, time

HERE = os.path.dirname(os.path.abspath(__file__))
SRC, OUT = HERE, os.path.dirname(HERE)
src = lambda p: open(os.path.join(SRC, p), encoding='utf-8').read()

head = src('01-head.html')
# --- Sécurité : la page n'exécute que ses propres scripts (empreintes calculées ici) et ceux de Firebase, et ne parle qu'aux
# services utilisés. Un nouveau service (reCAPTCHA, App Check, autre carte…) doit être ajouté ici, sinon le navigateur le bloque.
FB = 'https://www.gstatic.com/firebasejs/'
def csp(scripts=(), connect='', img="'self' data:", extra='', propre=''):
    h = ' '.join("'sha256-" + base64.b64encode(hashlib.sha256(s.encode()).digest()).decode() + "'" for s in scripts)
    src_js = f"script-src {h} {propre}{FB}" if scripts else "script-src 'none'"
    return ('<meta http-equiv="Content-Security-Policy" content="' + f"default-src 'none'; {src_js}; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src {img}; "
            f"connect-src {connect or chr(39) + 'none' + chr(39)}; manifest-src 'self'; {extra}base-uri 'none'; form-action 'self'" + '">')
# --- Référencement
SITE = 'https://equivaldi.fr/'
def partage(titre, desc, url):
    t, d = H.escape(titre), H.escape(desc)
    return f'''<link rel="canonical" href="{url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="EquiValdi"><meta property="og:locale" content="fr_FR">
<meta property="og:title" content="{t}"><meta property="og:description" content="{d}"><meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}icons/partage.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="EquiValdi, le carnet d'écurie sur téléphone">
<meta name="twitter:card" content="summary_large_image">'''
def jsonld(o): return '<script type="application/ld+json">' + json.dumps(o, ensure_ascii=False).replace('<', '\\u003c') + '</script>'
TITRE = "EquiValdi · Carnet d'écurie : chevaux, soins, prés et foin"
DESC = "Le carnet d'écurie sur téléphone : vaccins et rappels, rations, rotation des prés, stock de foin, concours et tâches de l'équipe. Gratuit jusqu'à 2 chevaux."
offre = lambda n, p, u: {'@type': 'Offer', 'name': n, 'price': p, 'priceCurrency': 'EUR', 'description': u}
APPLI = {'@context': 'https://schema.org', '@graph': [
    {'@type': 'Organization', '@id': SITE + '#org', 'name': 'EquiValdi', 'url': SITE, 'logo': SITE + 'icons/icon-512.png', 'email': 'contact@equivaldi.fr',
     'sameAs': ['https://www.facebook.com/profile.php?id=61597685873390', 'https://www.instagram.com/equivaldi_app/']},
    {'@type': 'WebSite', '@id': SITE + '#site', 'name': 'EquiValdi', 'url': SITE, 'inLanguage': 'fr', 'publisher': {'@id': SITE + '#org'}},
    {'@type': 'WebApplication', 'name': 'EquiValdi', 'url': SITE, 'description': DESC, 'inLanguage': 'fr', 'image': SITE + 'icons/partage.jpg',
     'applicationCategory': 'BusinessApplication', 'operatingSystem': 'iOS, Android, Web', 'publisher': {'@id': SITE + '#org'},
     'offers': [offre('Gratuit', '0', "Jusqu'à 2 chevaux"), offre('Sans pub', '1.99', 'Par mois'), offre('À la maison', '4.99', 'Par mois, chevaux sans limite'), offre('Pro', '19.99', 'Par mois, pensions et cours')]}]}

title = re.search(r'<title>.*?</title>', head).group(0)
head = head.replace(title, '').replace('<meta name="claude:viewport-fit-sides" content="cover">', '')
# polices hébergées avec l'appli (rien n'est chargé chez Google Fonts : voir la politique de confidentialité)
head = re.sub(r'<link rel="preconnect" href="https://fonts\.g[^>]*>\s*', '', head)
head = re.sub(r'<link rel="stylesheet" href="https://fonts\.googleapis\.com[^>]*>', '', head)
FONTES = [('Outfit', 400, 'outfit-latin-400-normal'), ('Outfit', 500, 'outfit-latin-500-normal'), ('Outfit', 600, 'outfit-latin-600-normal'),
          ('Barlow Condensed', 500, 'barlow-condensed-latin-500-normal'), ('Barlow Condensed', 600, 'barlow-condensed-latin-600-normal')]
fontes_css = ''.join(f'@font-face{{font-family:"{f}";font-style:normal;font-weight:{w};font-display:swap;src:url(./fonts/{n}.woff2) format("woff2")}}\n' for f, w, n in FONTES)
VERSION = time.strftime('%Y%m%d%H%M%S')
mark, logo = src('brand-mark.svg'), src('brand-logo.svg')
shell = src('02-shell.html').replace('{{MARK}}', mark).replace('{{LOGO}}', logo)
auth = f'<div id="auth" class="auth" hidden><div class="auth-in">{logo}<div id="authBody"></div></div>{src("site/vitrine.html")}</div>'
# --- Langues : les sources sont en français ; langues/outils/compiler.mjs (Node) prépare chaque texte pour la traduction
LANGUES = ['en', 'de', 'es', 'it', 'nl']
FICHIERS = [os.path.basename(p) for p in sorted(glob.glob(os.path.join(SRC, '[0-9]*.js')))]
def compiler(fichiers, *options):
    r = subprocess.run(['node', os.path.join(SRC, 'langues/outils/compiler.mjs'), *options], input=json.dumps(fichiers), capture_output=True, text=True, encoding='utf-8')
    if r.returncode: raise SystemExit('Traduction impossible :\n' + r.stderr[-3000:])
    return json.loads(r.stdout)
a_traduire = {f: src(f) for f in FICHIERS + ['pwa/firebase.js']}
compile_ = compiler(a_traduire)
textes = {t for l in compiler(a_traduire, '--textes').values() for t in l}
dicos = {l: json.loads(src(f'langues/{l}.json')) for l in LANGUES}
app_js = ''.join(compile_[f] for f in FICHIERS)

js_pont, js_base = src('pwa/bridge.js').replace('__VERSION__', VERSION), compile_['pwa/firebase.js']
js_langue = src('pwa/langue.js').replace('__VERSION__', VERSION)
CSP_APPLI = csp([js_pont, js_langue, app_js, js_base], propre="'self' ",   # 'self' : les dictionnaires langues/xx.js
    connect="'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://europe-west1-equivaldi.cloudfunctions.net https://data.geopf.fr",
    img="'self' data: blob: https://data.geopf.fr", extra="worker-src 'self'; ")
html = f"""<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
{CSP_APPLI}
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{TITRE}</title>
<meta name="description" content="{H.escape(DESC)}">
{partage(TITRE, DESC, SITE)}
{jsonld(APPLI)}
<link rel="modulepreload" href="{FB}11.0.2/firebase-app.js"><link rel="modulepreload" href="{FB}11.0.2/firebase-auth.js"><link rel="modulepreload" href="{FB}11.0.2/firebase-firestore.js">
<noscript><style>.auth[hidden]{{display:block!important}}.vitrine{{display:block!important}}</style></noscript>
<meta name="theme-color" content="#EEF1EB" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0D1611" media="(prefers-color-scheme: dark)">
<link rel="manifest" href="./manifest.webmanifest">
<link rel="icon" type="image/png" sizes="32x32" href="./icons/favicon-32.png?v=c">
<link rel="apple-touch-icon" href="./icons/apple-touch-icon.png?v=c">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="EquiValdi">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
{head.replace('<style>', '<style>' + fontes_css, 1).replace('</style>', src('pwa/extra.css') + '</style>')}
</head>
<body>
{shell}
{auth}
<script>{js_pont}</script>
<script>{js_langue}</script>
<script>{app_js}</script>
<script type="module">{js_base}</script>
</body>
</html>
"""
os.makedirs(os.path.join(OUT, 'icons'), exist_ok=True)
open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(html)
os.makedirs(os.path.join(OUT, 'langues'), exist_ok=True)
for l, d in dicos.items():
    # seuls les textes encore dans l'appli partent en ligne ; un texte sans traduction s'affiche en français
    utiles = {k: v for k, v in sorted(d.items()) if k in textes}
    open(os.path.join(OUT, 'langues', l + '.js'), 'w', encoding='utf-8').write('window.EQ_TEXTES=' + json.dumps(utiles, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print(f'langues/{l}.js', len(utiles), 'textes,', len(textes - set(d)), 'restent en français')
# les mots des rappels envoyés par le serveur (functions/lib/rappels.js), traduits par le service worker
RAPPELS = {l: {k: d[k] for k in ('Rappel', "À faire aujourd'hui")} for l, d in dicos.items()}
open(os.path.join(OUT, 'sw.js'), 'w', encoding='utf-8').write(src('pwa/sw.js').replace('__VERSION__', VERSION).replace('__RAPPELS__', json.dumps(RAPPELS, ensure_ascii=False)))
shutil.copy(os.path.join(SRC, 'pwa/firestore.rules'), os.path.join(OUT, 'firestore.rules'))
open(os.path.join(OUT, '.nojekyll'), 'w').write('')
# domaine personnalisé pour GitHub Pages (le fichier reste à la racine du dépôt)
open(os.path.join(OUT, 'CNAME'), 'w').write('equivaldi.fr')
# polices (licence SIL OFL jointe)
os.makedirs(os.path.join(OUT, 'fonts'), exist_ok=True)
for f in glob.glob(os.path.join(SRC, 'fonts', '*')):
    shutil.copy(f, os.path.join(OUT, 'fonts', os.path.basename(f)))
# pages légales : gabarit + contenu, coordonnées tirées de legal/identite.json (champ vide : « à compléter » en jaune)
ident = json.loads(src('legal/identite.json'))
MANQUE = {'immatriculation': 'numéro SIREN et registre d\'immatriculation', 'adresse': 'adresse postale', 'telephone': 'téléphone',
          'email': 'adresse e-mail de contact', 'mediateur': 'nom, adresse et site du médiateur de la consommation choisi'}
def remplir(t):
    def val(m):
        k = m.group(1)
        v = str(ident.get(k, '')).strip()
        if v:
            v = v.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
            return f'<a href="mailto:{v}">{v}</a>' if k == 'email' else v
        return f'<mark class="manque">[à compléter : {MANQUE.get(k, k)}]</mark>'
    return re.sub(r'\{\{(\w+)\}\}', val, t)
PAGES = [('mentions-legales', 'Mentions légales'), ('conditions', 'Conditions'), ('confidentialite', 'Confidentialité')]
gabarit = src('legal/gabarit.html')
os.makedirs(os.path.join(OUT, 'legal'), exist_ok=True)
for nom, court in PAGES:
    frag = src(f'legal/{nom}.html')
    titre = re.match(r'<!-- titre: (.*?) -->', frag).group(1)
    maj = re.search(r'<!-- maj: (.*?) -->', frag)   # date propre à la page, sinon celle d'identite.json
    if maj: frag = frag.replace(maj.group(0) + '\n', '')
    nav = ''.join(f'<a href="{n}.html"{" aria-current=\"page\"" if n == nom else ""}>{c}</a>' for n, c in PAGES)
    page = gabarit.replace('{{titre}}', titre).replace('{{nav}}', nav).replace('{{contenu}}', frag.split('-->', 1)[1].strip()).replace('{{csp}}', csp()).replace('{{nom_page}}', nom)
    if maj: page = page.replace('{{maj}}', maj.group(1))
    open(os.path.join(OUT, 'legal', nom + '.html'), 'w', encoding='utf-8').write(remplir(page))
# questionnaire public : page autonome, réponses dans la collection « sondage »
q = src('questionnaire.html')
js_q = re.search(r'<script type="module">(.*?)</script>', q, re.S).group(1)
open(os.path.join(OUT, 'questionnaire.html'), 'w', encoding='utf-8').write(q.replace('{{csp}}', csp([js_q], connect='https://firestore.googleapis.com')))
# page des liens reçus par e-mail (mot de passe oublié, adresse à confirmer) : réglée dans Firebase › Authentication › Modèles
cpt = src('compte.html')
js_c = re.search(r'<script type="module">(.*?)</script>', cpt, re.S).group(1)
open(os.path.join(OUT, 'compte.html'), 'w', encoding='utf-8').write(cpt.replace('{{csp}}', csp([js_c], connect='https://identitytoolkit.googleapis.com https://securetoken.googleapis.com')))
# pages de présentation (site/*.html) : menu, titre et description dans les commentaires en tête
ORDRE = ['carnet-de-sante-cheval', 'gestion-paturage-chevaux', 'stock-de-foin-chevaux', 'gestion-ecurie-pension', 'tarifs']
site = {}
for n in ORDRE:
    s = src(f'site/{n}.html')
    m = {k: re.search(rf'<!-- {k}: (.*?) -->', s).group(1) for k in ('menu', 'titre', 'description')}
    site[n] = dict(m, contenu=re.sub(r'^(<!-- \w+: .*? -->\n)+', '', s).strip())
gab = src('site/gabarit.html')
for n, m in site.items():
    url = f'{SITE}{n}.html'
    nav = ''.join(f'<a href="./{k}.html"{" aria-current=" + chr(34) + "page" + chr(34) if k == n else ""}>{v["menu"]}</a>' for k, v in site.items())
    fil = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': 1, 'name': 'EquiValdi', 'item': SITE}, {'@type': 'ListItem', 'position': 2, 'name': m['menu'], 'item': url}]}
    p = gab
    for k, v in {'csp': csp(), 'titre': H.escape(m['titre']), 'description': H.escape(m['description']), 'partage': partage(m['titre'], m['description'], url), 'jsonld': jsonld(fil), 'nav': nav, 'contenu': m['contenu']}.items():
        p = p.replace('{{' + k + '}}', v)
    open(os.path.join(OUT, n + '.html'), 'w', encoding='utf-8').write(p)
os.makedirs(os.path.join(OUT, 'images'), exist_ok=True)
for f in glob.glob(os.path.join(SRC, 'site', 'img', '*.webp')):
    shutil.copy(f, os.path.join(OUT, 'images', os.path.basename(f)))
urls = [SITE] + [f'{SITE}{n}.html' for n in ORDRE] + [SITE + 'questionnaire.html']
open(os.path.join(OUT, 'sitemap.xml'), 'w', encoding='utf-8').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>{u}</loc></url>\n' for u in urls) + '</urlset>\n')
open(os.path.join(OUT, 'robots.txt'), 'w', encoding='utf-8').write(f'User-agent: *\nDisallow: /sources/\nDisallow: /functions/\n\nSitemap: {SITE}sitemap.xml\n')
manifest = {
    'name': "EquiValdi · Carnet d'écurie", 'short_name': 'EquiValdi', 'lang': 'fr',
    'description': "Chevaux, rations, soins, entraînement, prés, foin, concours, tâches partagées, équipe et demi-pensions.",
    'start_url': './', 'scope': './', 'display': 'standalone', 'orientation': 'portrait',
    'background_color': '#EEF1EB', 'theme_color': '#2B6340',
    'icons': [
        {'src': 'icons/icon-192.png?v=c', 'sizes': '192x192', 'type': 'image/png'},
        {'src': 'icons/icon-512.png?v=c', 'sizes': '512x512', 'type': 'image/png'},
        {'src': 'icons/icon-maskable-512.png?v=c', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}
    ]
}
open(os.path.join(OUT, 'manifest.webmanifest'), 'w', encoding='utf-8').write(json.dumps(manifest, ensure_ascii=False, indent=2))
print('index.html', len(html), 'octets')
