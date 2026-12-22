# Publication automatique (Facebook et Instagram)

GitHub lance `publier.mjs` toutes les 30 minutes (parfois avec du retard). Il publie ce qui est prévu dans
`calendrier.json` (heure de Paris), une seule fois, et jamais avec plus de 12 h de retard.

## Branchement (une seule fois)
1. Instagram en compte professionnel, relié à une **Page** Facebook (un profil ne suffit pas).
2. Sur developers.facebook.com : créer une application, avec les droits `pages_show_list`, `pages_read_engagement`,
   `pages_manage_posts`, `instagram_basic`, `instagram_content_publish`. Obtenir un jeton de Page longue durée.
3. GitHub › Settings › Secrets and variables › Actions › *Secrets* : `META_PAGE_ID` et `META_JETON`.
   Ne jamais écrire le jeton dans un fichier du dépôt (il est public).
4. Onglet Actions › *Publications réseaux sociaux* › *Run workflow*, case « tester la connexion » cochée.
5. Pour démarrer : même page de réglages, onglet *Variables* : `PUBLICATION_ACTIVE` = `oui`.
   Sans elle, tout est à blanc. La retirer arrête tout.

## Au quotidien
- Vidéos : déposer le MP4 dans `campagne/` sous le nom écrit au calendrier.
- Légendes avec `XX` : remplir `codes_restants` en tête du calendrier.
- Échec : GitHub envoie un e-mail ; le détail est dans le résumé du passage.
- « incertain » dans la branche `publications-etat` : vérifier sur le réseau avant d'effacer la ligne.

## Ce que l'outil ne fait pas
TikTok (application à faire auditer, sinon les vidéos restent privées), Stories avec autocollants,
groupes Facebook, publicités payantes. Le planning Claude n'est pas lu : le calendrier en est une copie.
