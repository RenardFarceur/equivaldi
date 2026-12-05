#!/usr/bin/env python3
"""Dessine les trois icônes des produits Stripe d'EquiValdi (Sans pub, À la maison, Pro).

Même cheval que l'icône de l'appli (sources/brand-mark.svg), blanc sur le vert écurie, et une pastille
« autocollant » en bas à droite qui dit la formule. Sortie : icons/stripe/<offre>.png, 1024 × 1024 px,
carrées, sans transparence (Stripe les affiche en petit sur la page de paiement, d'où les aplats francs).

    python3 functions/outils/icones-produits.py          # depuis la racine du dépôt
Demande rsvg-convert (paquet librsvg2-bin).
"""
import re, subprocess, sys
from pathlib import Path

RACINE = Path(__file__).resolve().parents[2]
SORTIE = RACINE / 'icons' / 'stripe'
MARQUE = (RACINE / 'sources' / 'brand-mark.svg').read_text(encoding='utf-8')

# couleurs de la charte (sources/01-head.html)
VERT, VERT_FONCE, MENTHE = '#2B6340', '#1B4229', '#9FD6AE'
ENCRE, BLANC = '#16211A', '#FFFFFF'
DANGER, DANGER_PALE = '#A33A26', '#F5DDD6'
PRAIRIE_PALE = '#CDEBD5'
PAILLE, PAILLE_ENCRE, PAILLE_PALE = '#B07D22', '#7A5410', '#F2E6CB'

def trace(classe):
    m = re.search(r'class="[^"]*\b%s\b[^"]*" d="([^"]+)"' % classe, MARQUE)
    if not m:
        sys.exit('brand-mark.svg : trait « %s » introuvable' % classe)
    return m.group(1)

CHEVAL = f'''<g transform="translate(92 118) scale(6.2)">
  <path d="{trace('lg-queue')}" fill="{MENTHE}"/>
  <path d="{trace('lg-criniere')}" fill="{MENTHE}"/>
  <path d="{trace('lg-corps')}" fill="{BLANC}"/>
</g>'''

# ----- les dessins des pastilles, dans une boîte de -100 à 100 -----
SANS_PUB = f'''
  <g fill="{ENCRE}" stroke="{ENCRE}" stroke-width="10" stroke-linejoin="round">
    <rect x="-82" y="-26" width="46" height="52" rx="8"/>
    <path d="M-36 -26 L50 -68 L50 68 L-36 26 Z"/>
    <path d="M-66 28 L-52 28 L-44 76 L-62 76 Z"/>
  </g>
  <g fill="none" stroke="{ENCRE}" stroke-width="10" stroke-linecap="round">
    <path d="M72 -34 Q90 0 72 34"/>
  </g>
  <path d="M-86 -86 L86 86" stroke="{BLANC}" stroke-width="40" stroke-linecap="round"/>
  <path d="M-86 -86 L86 86" stroke="{DANGER}" stroke-width="22" stroke-linecap="round"/>'''

MAISON = f'''
  <path d="M0 -88 L96 -4 L72 -4 L72 82 L-72 82 L-72 -4 L-96 -4 Z" fill="{VERT}" stroke="{VERT}" stroke-width="14" stroke-linejoin="round"/>
  <rect x="-20" y="20" width="40" height="62" rx="6" fill="{PRAIRIE_PALE}"/>
  <rect x="38" y="-62" width="22" height="42" fill="{VERT}" stroke="{VERT}" stroke-width="10" stroke-linejoin="round"/>'''

def rosette():
    boucles = ''.join(
        f'<circle cx="{58 * __import__("math").cos(__import__("math").radians(a)):.1f}" '
        f'cy="{-16 + 58 * __import__("math").sin(__import__("math").radians(a)):.1f}" r="19" fill="{PAILLE}"/>'
        for a in range(0, 360, 36))
    return f'''
  <path d="M-42 30 L-70 98 L-40 84 L-22 106 L-8 36 Z" fill="{PAILLE_ENCRE}" stroke="{PAILLE_ENCRE}" stroke-width="8" stroke-linejoin="round"/>
  <path d="M42 30 L70 98 L40 84 L22 106 L8 36 Z" fill="{PAILLE_ENCRE}" stroke="{PAILLE_ENCRE}" stroke-width="8" stroke-linejoin="round"/>
  {boucles}
  <circle cx="0" cy="-16" r="58" fill="{PAILLE}"/>
  <circle cx="0" cy="-16" r="38" fill="{PAILLE_PALE}"/>
  <circle cx="0" cy="-16" r="15" fill="{PAILLE}"/>'''

OFFRES = {
    'sanspub': (DANGER_PALE, SANS_PUB),
    'maison':  (PRAIRIE_PALE, MAISON),
    'pro':     (PAILLE_PALE, rosette()),
}

def svg(fond_pastille, dessin):
    cx, cy, r = 772, 758, 196
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
<rect width="1024" height="1024" fill="{VERT}"/>
{CHEVAL}
<circle cx="{cx}" cy="{cy + 14}" r="{r}" fill="{VERT_FONCE}"/>
<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fond_pastille}" stroke="{BLANC}" stroke-width="18"/>
<g transform="translate({cx} {cy}) scale(1.25)">{dessin}</g>
</svg>'''

if __name__ == '__main__':
    SORTIE.mkdir(parents=True, exist_ok=True)
    for nom, (fond, dessin) in OFFRES.items():
        src = SORTIE / f'{nom}.svg'
        src.write_text(svg(fond, dessin), encoding='utf-8')
        subprocess.run(['rsvg-convert', '-w', '1024', '-h', '1024', '-b', VERT, '-o', str(SORTIE / f'{nom}.png'), str(src)], check=True)
        src.unlink()
        print('écrit', SORTIE / f'{nom}.png')
