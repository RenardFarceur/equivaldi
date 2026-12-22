# EquiValdi · Carnet d'écurie

Application pour téléphone : chevaux, rations, soins, entraînement, prés, foin, concours, tâches partagées, équipe (qui fait quoi, dépenses, propriétaires et demi-pensions) et points crottins à échanger contre des récompenses.
Elle s'installe depuis le navigateur, fonctionne sans réseau et se partage entre plusieurs personnes. Chaque écurie a son propre espace ; une même personne peut appartenir à plusieurs écuries, avec un rôle différent dans chacune.

## Mise en route (une seule fois)

1. **Publier le site** : dans ce dépôt, ouvrir *Settings* › *Pages*. Sous *Build and deployment*, choisir *Deploy from a branch*, la branche `main` et le dossier `/ (root)`, puis *Save*. Après une à deux minutes, l'adresse du carnet s'affiche. Le domaine personnalisé `equivaldi.fr` est dans le fichier `CNAME` (généré par `build-pwa.py`) : vérifié dans *Settings* › *Pages*, puis cocher *Enforce HTTPS*.
2. **Autoriser cette adresse dans Firebase** : console Firebase › *Authentication* › *Paramètres* › *Domaines autorisés* › *Ajouter un domaine* : `equivaldi.fr` et `www.equivaldi.fr`.
3. **Coller les règles d'accès** : console Firebase › *Firestore Database* › *Règles*. Remplacer tout le contenu par celui du fichier [`firestore.rules`](firestore.rules), puis *Publier*. Ce sont elles qui empêchent quiconque de lire ou d'écrire dans une écurie dont il n'est pas membre (vérification cas par cas : [`sources/pwa/regles-verification.md`](sources/pwa/regles-verification.md)).
4. **Créer son compte** : ouvrir l'adresse du carnet, *Créer un compte* (prénom, adresse e-mail, mot de passe), puis cliquer sur le lien de confirmation reçu par e-mail. Aucune gérante n'est inscrite d'avance : la personne qui crée une écurie en devient la gérante.
5. **Créer son écurie** : à la première connexion, *Créer mon écurie* (nom, commune facultative). Pour reprendre un carnet sauvegardé : *Réglages* › *Restaurer* et choisir le fichier.

## Installer sur le téléphone

- **iPhone** : ouvrir l'adresse dans Safari, bouton *Partager*, puis *Sur l'écran d'accueil*.
- **Android** : ouvrir l'adresse dans Chrome, menu ⋮, puis *Installer l'application* (ou *Ajouter à l'écran d'accueil*).

## Inviter l'équipe

La gérante ouvre *Réglages* › *L'équipe et les invitations* (ou l'onglet *Équipe* › *Inviter, gérer les accès*) et choisit les droits : *Peut modifier* ou *Lecture seule*. Puis, au choix :

- **Partager un lien d'invitation** : l'appli prépare un lien valable 7 jours, pour une seule personne, et ouvre le partage du téléphone (sinon, le lien est copié). La personne ouvre le lien, crée son compte, confirme son adresse et rejoint l'écurie.
- **Le code du lien** (8 lettres et chiffres, affiché `ABCD-EF23`) se tape aussi à la main : *J'ai un code d'invitation* à la connexion, ou *Réglages* › *Rejoindre avec un code*. Utile sur iPhone, où l'appli installée ne voit pas un lien ouvert dans Safari.
- **Par adresse e-mail** : l'invitation attend la personne ; quand elle se connecte avec cette adresse, l'appli lui propose de rejoindre l'écurie.

Les invitations en attente s'affichent dans la même feuille (« Lien · expire le 10 nov. » ou l'adresse), avec *Annuler*. Dans l'onglet *Équipe*, chacun tient sa fiche (téléphone, jours de présence, matériel) et voit qui a fait quoi. Le propriétaire et les demi-pensions se notent dans la fiche de chaque cheval, rubrique *Propriété*.

## Plusieurs écuries

*Réglages* commence par **Mon écurie** : son nom, sa commune et ton rôle. La gérante peut *Modifier le nom* et *Passer la gérance* à une personne qui a le droit *Peut modifier* (une écurie a toujours une seule gérante). Les autres peuvent *Quitter cette écurie*. Dessous : tes autres écuries avec *Ouvrir*, puis *Créer une autre écurie* et *Rejoindre avec un code*.

Quand tu as au moins deux écuries, le nom court de celle qui est ouverte s'affiche en haut, à côté de la date : un repère pour ne pas noter dans la mauvaise écurie (le toucher ouvre *Mon écurie*). Changer d'écurie recharge l'appli. Une modification faite sans réseau reste rangée avec son écurie et ne part jamais vers une autre.

## Abonnement

Décidé le 15 novembre 2026 (avant : essai de 2 mois puis lecture seule, 5 € et 20 €).

- **Version gratuite, sans limite de durée et sans carte bancaire** : tout le carnet, avec 2 chevaux au plus, et un **bandeau maison** (des messages EquiValdi, sans régie publicitaire ni traceur ; la liste est `PUBS` dans `sources/61-abonnement.js`, et une entrée `{ t, s, lien }` y met un partenaire). La carte des prés et les points crottins viennent avec « À la maison ».
- **Découverte des fonctions Pro** : les 2 premiers mois d'une nouvelle écurie, les fonctions Pro sont ouvertes (toujours 2 chevaux). Ensuite l'écurie reste gratuite.
- **Formules**, payées par la gérante dans *Réglages* › *Mon écurie* › *Voir les formules* (à l'année : dix mois payés pour douze) :
  - « Sans pub » 1,99 € par mois (9,90 € par an, depuis le 3 décembre 2026) : la version gratuite sans le bandeau ;
  - « À la maison » 4,99 € par mois (49,90 € par an) : chevaux sans limite, carte des prés, points crottins ;
  - « Pro » 19,99 € par mois (199,90 € par an) : en plus, propriétaires en pension et relevés, messages avec les propriétaires, cours et concours proposés avec inscriptions, rôle « Cavalier ».
- Paiement de démonstration : changer de formule prend effet tout de suite, les jours restants convertis au prix de la nouvelle ; à la fin d'une période payée, l'écurie repasse en version gratuite. Avec Stripe : une formule plus chère commence tout de suite, au prorata ; une moins chère, à la fin de la période payée. Dans les deux cas, payer pendant la découverte ne fait rien perdre : la période payée commence à sa fin.
- **Plus de 2 chevaux sans « À la maison » ni « Pro »** : lecture seule. La gérante s'abonne, ou touche *Garder 2 chevaux* (les autres passent en archive).
- **Paiement avec Stripe** (3 décembre 2026, en bac à sable pour l'administration ; `PAIEMENT` dans `sources/pwa/firebase.js`) :
  - la gérante choisit sa formule, puis paie sur la page sécurisée de Stripe (carte, prélèvement SEPA, Apple Pay, Google Pay), TVA calculée par Stripe Tax ;
  - l'abonnement se renouvelle automatiquement ; *Gérer* ouvre le portail Stripe (factures, carte ou IBAN, changement de formule, résiliation à la fin de la période) ;
  - pendant la découverte, le premier prélèvement a lieu à la fin des 2 mois ; un paiement refusé s'affiche sur l'accueil de la gérante, et l'écurie garde sa formule pendant les relances de Stripe.
  - Le serveur est dans `functions/` (fonctions Firebase, formule Blaze) ; son mode d'emploi, avec l'installation dans Google Cloud Shell, est `functions/LISEZMOI.md`. Il écrit seul l'abonnement de l'écurie (`structures/{id}.abonnement`, avec `source: 'stripe'`) ; les identifiants Stripe restent dans des collections que l'appli ne lit pas (`stripe_test_*`, `stripe_live_*`).
- **Paiement de démonstration** pour les autres comptes, jusqu'à la mise en ligne de Stripe (« Payer 4,99 € (démo) », rien n'est débité). À la mise en ligne : `PAIEMENT = 'stripe'`, et retirer des règles la ligne du paiement de démonstration (`paiementFictif`).
- **À vie** (formule Pro) : l'écurie fondatrice et toutes celles créées avant le 6 novembre 2026 à 12 h.

## Administration

Le compte **bennizdu03@gmail.com** est l'administration EquiValdi : *Réglages* › *Administration* › *Toutes les écuries* (ou, s'il n'a pas d'écurie à lui, le bouton sur l'écran d'accueil). Pour chaque écurie : l'état de l'abonnement, la gérante, l'équipe, le dernier paiement, et *Ouvrir l'écurie*, *Prolonger l'essai d'un mois*, *Paiement reçu* (1 mois ou 1 an), *Passer à vie*, *Arrêter l'abonnement*.

Les cartes des prés demandées par les gérantes apparaissent en tête (*Cartes des prés à dessiner*, avec leur note) : *Dessiner la carte* ouvre l'écurie directement sur l'outil de tracé, avec le plan envoyé ; une fois la carte publiée, la demande passe à « faite ».

Une écurie ouverte par l'administration affiche « Admin » en haut et un bandeau. L'administration n'apparaît dans aucune équipe, aucun classement, aucune liste de personnes ; ce qu'elle note est signé « EquiValdi » dans le fil de l'équipe. Pour changer de compte d'administration : modifier l'adresse dans `firestore.rules` (fonction `admin`) et dans `sources/pwa/firebase.js` (`ADMIN_MAIL`), reconstruire, puis recoller les règles.

## Carte des prés

Onglet *Prés* › *Carte* : la maquette des prés de l'écurie, en 3D isométrique ou en vue de dessus (bouton 3D / 2D, gardé sur chaque téléphone). La couleur de chaque parcelle dit où en est la rotation ; les chevaux y sont posés et changent de pré quand on les fait glisser (ou vont au box). Une parcelle se relie à un pré du carnet en la touchant (ou dans la fiche du pré, *Sur la carte*). La piste et la carrière sont des espaces sans temps de repos ni de pâture. La carte est réservée aux écuries abonnées (ou à vie).

**Créer la carte de son écurie** (la gérante : *Créer ma carte*, puis *Modifier la carte* sous la carte) :

1. **Le plan** : une vue du dessus de tous les prés (capture de Géoportail conseillée, vue satellite ou plan à l'échelle), avec une échelle visible, le nord en haut si possible. L'image est réduite (2 000 px au plus) et rangée dans l'écurie.
2. **L'échelle** : toucher les deux bouts de la barre d'échelle (ou d'une longueur connue), indiquer sa longueur, *Valider l'échelle*.
3. **Les espaces** : *Pré* (numéroté ; *Pré suivant* pour enchaîner), *Carrière*, *Piste* (le milieu, de point en point ; une boucle se ferme sur le premier point ; largeur réglable), *Verger*, *Abri* (deux coins opposés), *Abreuvoir*. On touche les coins ; ceux des prés voisins s'attrapent tout seuls. Toucher un espace le choisit : coins à faire glisser, points du milieu pour en ajouter, numéro, *Supprimer*.
4. **La maquette** : l'appli remet le parcellaire d'équerre et ajoute le socle, les pommiers du verger et les obstacles de la carrière ; *Tourner* change l'angle de vue, la vue de dessus reste orientée comme le plan. *Publier la carte* la montre à toute l'équipe, et peut ajouter au carnet les espaces qui n'y sont pas encore (Pré 1, Pré 2…).

Le tracé s'enregistre au fil de l'eau : on peut s'arrêter et reprendre plus tard. L'écurie fondatrice garde sa carte d'origine (elle peut la refaire à partir d'un plan).

**Ou EquiValdi la dessine** : une fois le plan envoyé, *EquiValdi la dessine pour moi*, avec une note (numéros des prés, où sont la piste, la carrière, les abris et les abreuvoirs ; le plus sûr est d'annoter la capture avant de l'envoyer). L'onglet *Prés* affiche « Ta carte est en préparation » jusqu'à ce qu'elle soit publiée.


**Depuis une adresse (12 novembre 2026)** : à la première étape, la gérante cherche l'adresse de l'écurie (géocodage de la Géoplateforme de l'IGN) ou prend sa position. La vue aérienne de l'IGN (photographies aériennes, 4 × 4 tuiles, ≈ 420 m de côté au niveau 18) s'affiche nord en haut ; on la décale d'une tuile avec les flèches, *Plus large* / *Plus près*, puis *Utiliser cette vue* : l'échelle est posée toute seule (barre de 50 m) et on passe directement au tracé des prés. Le plan enregistré (`config/plan`, `source: 'ign'`) ne garde que les coordonnées des tuiles, relues chez l'IGN. L'envoi d'une image reste possible.

## Démarrer, exemple, rubriques (11 novembre 2026)

- **Bien démarrer** : sur l'accueil d'une écurie de moins de 2 mois, une liste de premiers pas qui se cochent toute seule (rubriques, chevaux, prés, tâches, soins, équipe). *Masquer* la range sur ce téléphone.
- **Écurie d'exemple** : *Visiter l'écurie d'exemple* sur l'écran de connexion (sans compte), dans *Bien démarrer*, ou par le lien `https://equivaldi.fr/?exemple` (site, QR code). Cinq chevaux, la carte des prés, une rotation, des soins, des concours et une équipe inventés. On visite en tant que Camille, la gérante ; tout se touche, rien ne part en ligne, tout repart à zéro en sortant (*Créer mon compte*, *Quitter l'exemple* ou *Revenir à mon écurie*). Le contenu est fabriqué par `sources/68-exemple.js`.
- **Rubriques** : la gérante masque Prés, Stock, Concours ou Entraînement pour toute l'écurie (*Réglages* › *Rubriques*). Onglets, actions rapides, alertes, agenda, fiches et barème des crottins suivent. Rien n'est effacé.

## Messages, conditions et compte

- **Une idée, un souci ?** (*Réglages*) : le message part chez EquiValdi avec le prénom, l'adresse, l'écurie, le rôle et le modèle du téléphone. L'administration le lit en tête de son écran (ou de la console) et répond ; la réponse apparaît dans les réglages de la personne, avec une notification à l'ouverture.
- **Dernière activité** : l'appli note sur l'écurie la date de la dernière ouverture (une fois par 12 h au plus). La console d'administration affiche « ouverte il y a N j », le nombre d'écuries ouvertes sur 7 jours et un filtre *Calmes* (rien depuis 14 jours).
- **Pages légales** : `legal/mentions-legales.html`, `legal/conditions.html` (utilisation et vente), `legal/confidentialite.html`, liées depuis la connexion, la création de compte, le paiement et *Réglages* › À propos. Les coordonnées viennent de `sources/legal/identite.json` : un champ vide s'affiche en jaune « à compléter ». À faire relire par un juriste avant le vrai paiement.
- **Acceptation** : case obligatoire à la création du compte, et une fois pour les comptes d'avant (bandeau sur l'accueil) ; notée dans `utilisateurs/{uid}.conditions`. Case des conditions de vente avant de payer.
- **Mes données, supprimer mon compte** (*Réglages* › *Ton compte*) : téléchargement JSON (compte, fiches, messages) ; suppression avec le mot de passe. Une gérante seule dans son écurie la supprime avec tout son carnet ; avec une équipe, elle passe d'abord la gérance.
- **Polices** : Outfit et Barlow Condensed sont hébergées avec l'appli (`fonts/`, licence SIL OFL) : plus rien n'est chargé chez Google Fonts.

## Propriétaires en pension (formule Pro)

- **Rôle « Propriétaire »** : à choisir en invitant quelqu'un (lien, code ou e-mail) ou en changeant son rôle dans *L'équipe*. La personne voit seulement ses chevaux (fiche, ration, soins, séances, concours, pré du moment) et ses relevés : trois onglets, *Accueil*, *Chevaux*, *Relevés*. Rien d'autre de l'écurie (autres chevaux, tâches, dépenses, équipe) n'est lisible, même en interrogeant la base directement.
- **Fiches partagées** : pour chaque cheval dont le propriétaire a ce rôle, l'appli de l'équipe tient à jour `structures/{id}/partages/{cheval}` dès que le carnet change ; le propriétaire ne lit que ces fiches-là.
- **Pension** : montant par mois dans la fiche du cheval (*Propriété* › propriétaire). *Équipe* › *Pension* liste chaque propriétaire avec le total du mois : la pension, plus les soins, cours et engagements avancés par l'écurie (payés par quelqu'un d'autre que le propriétaire). La gérante écarte une ligne, en ajoute une, puis *Envoyer à …* (le propriétaire le voit dans *Relevés*), *Copier le texte* (pour un propriétaire sans compte) et *Marquer réglé*. Relevés dans `structures/{id}/releves/{proprio}_{mois}`.

## Santé du cheval

- **Poids et état** (onglet Soins de chaque cheval) : une pesée note le poids, le tour de poitrine et l'état corporel (0 à 5, grille de l'IFCE). Sans balance, le tour de poitrine suffit : le poids est estimé avec les formules de l'INRA (chevaux de selle, poneys, traits ; à 25 kg près, il faut la taille dans la fiche). Une courbe montre l'évolution, et le poids de la fiche suit la dernière pesée.
- **Documents** (onglet Fiche) : assurance, livret, carte d'immatriculation, certificat sanitaire, contrat… avec numéro et échéance. L'accueil prévient un mois avant, puis signale le document échu.
- **Carnet de santé** (onglet Soins) : identité, rappels, vaccins, vermifuges, soins et visites, poids, ration, documents, sur une page à montrer au vétérinaire, à imprimer ou à enregistrer en PDF.
- **Surface par cheval** : chaque pré occupé affiche la surface par cheval. Dans les réglages (Alertes et prés), un minimum par cheval (par exemple 0,5 ha) fait signaler un pré trop chargé ; vide, pas d'alerte.
- Tout est rangé dans la fiche du cheval : la propriétaire en pension le voit, la sauvegarde l'emporte.

## Autres stocks et relevé en PDF

- **Autres stocks** (onglet Stock › *Autres stocks*) : granulés, CMV, luzerne, copeaux, paille, produits de soin… Chaque article a son conditionnement (sac de 25 kg, seau de 10 kg…). Touche − à chaque sac ouvert, + à chaque livraison (prix et fournisseur facultatifs), *Recompter* pour corriger le stock.
- **Durée du stock** : un aliment lié aux rations (en kg, g ou litres) calcule tout seul combien de jours il reste ; sinon, la droite de tendance des sacs ouverts donne le rythme (voir « Prévision du foin »). L'accueil prévient quand le stock tient moins de 14 jours, passe sous le seuil choisi ou est épuisé.
- Les livraisons avec un prix comptent dans les dépenses de l'onglet Équipe. L'onglet et la rubrique s'appellent « Stock » (foin et autres stocks) ; masquer la rubrique masque les deux.
- **Relevé de pension en PDF** : bouton *PDF* sur chaque relevé (gérante), et *Imprimer ou enregistrer en PDF* côté propriétaire. Le relevé rappelle qu'il ne tient pas lieu de facture.
- Base : nouvelle collection `structures/{id}/stocks` (articles et mouvements) : **les règles Firestore sont à recoller**.

## Étiquettes à imprimer (QR codes)

- **Fiche de box** (fiche du cheval › *Fiche de box*, ou Réglages › *Étiquettes à imprimer*) : nom, race, ration repas par repas, « À savoir » et un QR code. Grande (2 par page A4) ou petite (4 par page). À glisser dans une pochette sur la porte du box ; réimprimer quand la ration change.
- **Étiquettes des prés** (fiche du pré › *Étiquette du pré*) : nom, surface et QR code, 4 par page.
- **Le QR code** contient seulement l'adresse de l'appli avec les identifiants de l'écurie et du cheval (`?cheval=écurie.cheval`, `?pre=écurie.pré`), aucune donnée du carnet. Scanné par un membre de l'écurie, il ouvre la fiche (après connexion si besoin, et en ouvrant la bonne écurie quand on en a plusieurs) ; pour les autres, un message dit de demander une invitation. Sur iPhone, le lien s'ouvre dans Safari, où il faut se connecter une fois.
- Le QR code est fabriqué dans l'appli (aucun service extérieur), et vérifié par un lecteur indépendant dans les tests.

## Agenda du téléphone

- **Mon agenda** (accueil, à côté des 30 prochains jours, ou Réglages › *À imprimer, à exporter*) : crée un fichier `.ics` avec les soins et rendez-vous prévus, les rappels à prévoir (vaccins, vermifuge, maréchal…), les concours et leurs clôtures d'engagement, les séances prévues (à l'heure) et les échéances des documents, sur douze mois. Choix des chevaux et de l'alarme (la veille à 18 h, le jour même à 8 h, ou aucune) ; une échéance de document prévient aussi un mois avant.
- Sur iPhone, le fichier s'ouvre et l'agenda propose « Ajouter tout » ; ailleurs il est téléchargé (ou partagé avec *Partager le fichier*).
- Ce n'est pas un abonnement (il faudrait un serveur) : on refait l'export quand de nouveaux rendez-vous sont notés. Le téléphone retient ce qu'il a déjà exporté : *Seulement les nouveautés* évite les doublons.

## Questionnaire public

- `questionnaire.html` : 3 minutes, sans compte, pour l'étude de marché (profil, nombre de chevaux, soucis, outils, temps passé, intérêt, prix jugés justes, remarque, e-mail facultatif pour l'essai avec accord). `?s=facebook` au bout du lien note d'où vient la réponse.
- Depuis le 17/11 : plusieurs profils peuvent être cochés (« mes chevaux et des chevaux en pension »), et « 2 » et « 3 » chevaux sont deux réponses. Le champ `profils` demande les règles du 17/11 ; sans elles, la réponse part quand même, avec le premier profil seulement.
- Les réponses vont dans la collection `sondage` : n'importe qui peut en créer une, seule l'administration les lit (**règles Firestore à recoller**). Administration › *Questionnaire* : chiffres, médianes de prix par profil, remarques, e-mails pour l'essai, export CSV.

## Consignes et messages

- **Consignes** (accueil, et fiche du cheval) : une info courte pour toute l'équipe, pour un cheval ou pour l'écurie, jusqu'à une date (aujourd'hui, 3 jours, une semaine, un mois ou sans fin). Chacun touche « J'ai vu » ; la consigne affiche qui l'a vue. Les consignes pas encore vues ont une pastille. Le propriétaire en pension ne les voit pas.
- **Messages avec le propriétaire** (formule Pro) : un fil par cheval entre l'écurie et son propriétaire inscrit, dans la fiche du cheval. Les messages non lus apparaissent sur l'accueil, des deux côtés.
- Pas de notification sur le téléphone tant qu'il n'y a pas de serveur : on voit les nouveautés en ouvrant l'appli. Collections `consignes` et `messages`.

## Couvertures et matériel (15 novembre 2026)

- **Fiche du cheval › Matériel** : couvertures et chemises avec leur grammage et leur taille, selle, filet, tapis, protections, licol… (`chevaux.materiel`).
- **Couverture portée** : en haut de la fiche, ce que le cheval porte et depuis quand. *Changer* coche une ou plusieurs épaisseurs (le total des grammages s'affiche), ou rien : « Sans couverture ». Les poses précédentes restent dans l'historique (`chevaux.couv`, `chevaux.couvHist`).
- **Onglet Chevaux › Couvertures** : qui porte quoi, pour toute l'écurie ; toucher un cheval change sa couverture. La vue apparaît dès qu'un cheval a une couverture dans sa fiche.
- La propriétaire en pension voit le matériel de son cheval. Aucune règle Firestore nouvelle.

## Cours, concours proposés et cavaliers (formule Pro, 15 novembre 2026)

- **L'onglet « Activités »** (appelé « Entraînements » jusqu'au 4 décembre 2026) remplace « Concours » : en haut, *Cours* (les cours proposés, puis les séances de travail des chevaux sur 14 jours) et *Concours* (les sorties proposées, puis le carnet des concours comme avant). Il reste affiché tant qu'une des deux rubriques (Entraînement, Concours) est gardée.
- **Proposer un cours** (bouton +) : intitulé, date, heure, durée, lieu, enseignant, niveau, places, prix, fin des inscriptions ; *Répéter* le crée chaque semaine pendant 4, 8 ou 12 semaines. **Proposer une sortie en concours** : lieu, dates, discipline, épreuves, clôture des engagements, places, frais.
- **S'inscrire** : chaque membre de l'écurie (équipe, propriétaire, cavalier) s'inscrit depuis la fiche du cours ou de la sortie, avec son cheval s'il en a un, son épreuve pour un concours, et un mot pour l'écurie. Complet : liste d'attente. Il peut modifier ou se désinscrire.
- **L'équipe** voit qui vient, inscrit quelqu'un elle-même (même sans compte), attribue le cheval monté, pointe les présents (*Tous présents*), note ce que chacun a fait, écrit un compte rendu lu par les inscrits, annule ou repropose. Un cours suivi avec un cheval devient une séance dans la fiche de ce cheval ; *Ajouter ces sorties au carnet* crée les concours « à engager » des chevaux inscrits.
- **Rôle « Cavalier »** (invitation, *L'équipe*) : pour un élève. Il ne voit rien du carnet : seulement les cours et concours proposés, et ses inscriptions (accueil et onglet Activités).
- **Notifications dans l'appli** : sur l'accueil et par une pastille sur l'onglet. L'équipe est prévenue des inscriptions et désinscriptions, tout le monde des nouveaux cours et concours. Chacun règle les siennes dans *Réglages* › *Notifications* ; « Aussi sur ce téléphone » affiche une vraie notification tant que l'appli est ouverte (même en arrière-plan). Appli fermée, rien n'arrive : il faudra un serveur (Firebase Blaze).
- Collections `activites` et `inscriptions` : **règles Firestore à recoller**. Les cavaliers ne lisent que leurs inscriptions ; le nombre de places prises qu'ils voient est tenu à jour par l'appli de l'équipe.

## Prévision du foin (28 novembre 2026)

- **Le rythme suit une droite de tendance.** Une balle entamée n'est pas mangée le jour même : on l'entame quand la précédente est finie. Le jour où une balle sort, ce qui a été mangé jusque-là vaut donc tout ce qui était sorti avant. Le carnet trace la droite qui passe au plus près de ces points sur les 45 derniers jours (les jours récents comptent davantage) : sa pente est le rythme en kg par jour.
- **La balle au râtelier compte encore.** La droite dit aussi ce qui a été mangé jusqu'à aujourd'hui ; la différence avec ce qui est sorti reste au râtelier et s'ajoute au stock pour le nombre de jours, le besoin et le manque.
- Avant, le rythme était « kg sortis sur 30 jours ÷ jours », et la balle entamée sortait d'un coup du stock : la prévision plongeait à chaque balle entamée et remontait juste avant la suivante. Sur des simulations (une balle tous les 5 à 10 jours, deux prés décalés, appétit irrégulier), l'écart sur les jours de stock passe d'environ −38 à +17 jours à −8 à +2 jours.
- **Courbe** dans Stock › Foin › Autonomie : les balles en stock des dernières semaines, puis la prévision en pointillés jusqu'à la fin de la saison de foin, avec le jour où le stock serait vide. Au doigt, le stock du jour pointé.
- Après un vrai changement (chevaux rentrés au box), la droite met environ trois semaines à suivre ; la ligne « Rations / balles entamées » montre l'écart en attendant.
- Les autres stocks (sacs ouverts) utilisent la même droite (`tendance()` dans `30-logic.js`).

## Rappels des tâches (21 décembre 2026)

- Dans une tâche, **« Me rappeler à »** : chacun choisit son heure (au quart d'heure près). C'est un rappel personnel, gardé dans la tâche (`rappels = { uid: 'HH:MM' }`, `rappelH` pour la requête).
- Le serveur (`rappelsTaches`, toutes les 15 minutes, heure de Paris) envoie une notification Web Push aux téléphones de la personne si la tâche est **encore à faire ce jour-là** et si elle fait toujours partie de l'écurie. Toucher la notification ouvre la tâche.
- Chaque téléphone s'active une fois (autorisation des notifications) : automatiquement en enregistrant un rappel, ou dans Réglages › Rappels des tâches. Abonnements dans `utilisateurs/{uid}/appareils`.
- **iPhone** : seulement depuis l'icône de l'écran d'accueil (iOS 16.4 et plus) ; l'appli le dit et renvoie vers le tutoriel.
- Mise en route (une fois, Cloud Shell) : clés VAPID (`node outils/vapid.mjs`, privée dans Secret Manager `VAPID_PRIVEE`), règles et index Firestore, déploiement des fonctions. Détail dans `functions/LISEZMOI.md`.

## Départ d'un cheval : transférer ou retirer (17 décembre 2026)

- Fiche du cheval › **Départ du cheval** (équipe qui peut modifier) :
  - **Transférer vers une autre écurie** : vers une de mes écuries (copie directe), ou vers une autre écurie EquiValdi avec un **code de 8 caractères** valable 30 jours, à transmettre. Partent avec le cheval : identité, photo, ration, pesées, documents, soins, concours et séances. Restent : séjours au pré, tâches, consignes, messages, propriétaire inscrit et pension. Ici, le cheval passe en archive (on peut le ressortir si le transfert ne se fait pas).
  - **Retirer de l'écurie** : supprime la fiche et son historique ; propose d'archiver plutôt.
  - Chaque action demande un second appui de confirmation.
- Chevaux › **Recevoir un cheval d'une autre écurie** : on tape le code, on voit le cheval et ce qui l'accompagne, puis on confirme. Avertissement si la version gratuite dépasse 2 chevaux.
- Firestore : collection `transferts/{code}` (+ `elements`) ; **règles à republier** (`npx firebase-tools deploy --only firestore:rules --project equivaldi`).

## Écran d'accueil de l'iPhone (8 décembre 2026)

- À la première connexion d'un compte sur iPhone ou iPad, dans le navigateur (pas depuis l'icône), un tutoriel en 3 étapes explique comment ajouter EquiValdi à l'écran d'accueil (Partager › Sur l'écran d'accueil › Ajouter). Il s'affiche une fois par compte sur ce téléphone.
- Depuis Facebook, Instagram ou Messenger, il explique d'abord comment ouvrir la page dans Safari.
- Tant que l'appli n'est pas ouverte depuis l'icône, Réglages garde une carte « Sur l'écran d'accueil » avec « Voir comment ».

## Supprimer une écurie (6 décembre 2026)

- Réglages › Mon écurie › **Supprimer cette écurie** (gérante seulement). Il faut taper le nom de l'écurie, puis appuyer une seconde fois.
- L'abonnement Stripe est arrêté tout de suite (sans remboursement de la période en cours), l'équipe est retirée, puis le carnet, les invitations et l'écurie sont effacés. Le compte de la gérante et ses autres écuries restent.
- Les membres de l'équipe peuvent toujours **quitter** une écurie ; la gérante doit d'abord passer la gérance si elle veut partir sans la supprimer.

## Revue du design (4 décembre 2026)

- **Accueil : l'urgent d'abord.** *À traiter* (soins en retard, prés à changer, stocks, concours à engager) passe juste sous les touches rapides, avec le nombre d'alertes. Les alertes rouges s'affichent toujours ; au-delà de 4 lignes, *Afficher les N autres*. Rien d'urgent : la rubrique reste plus bas, après les tâches.
- **Tâches faites repliées** sous *Afficher les N tâches faites* (*Masquer les tâches faites* pour les ranger). Une tâche cochée reste à sa place le temps de l'animation, puis rejoint les tâches faites. Tout coché : « Tout est fait pour aujourd'hui. »
- **Agenda sur 7 jours** (*Les 7 prochains jours*), les 30 jours sur demande (*Voir les 30 prochains jours*), aussi sur l'accueil du propriétaire. Ces trois choix restent sur le téléphone.
- **L'onglet « Entraînements » s'appelle « Activités »** : tous les libellés de la barre du bas tiennent en 12 px, colonnes égales, même sur un petit téléphone.
- **Carte des prés** : les boutons 3D et 2D se touchent sur 44 px de haut (40 px dessinés). Le bouton de l'écurie en haut et la légende de la carte avaient déjà une zone élargie.
- Accueil de l'écurie d'exemple : environ 3 400 px de haut au lieu de 4 950.

## Eau et foin des prés (17 novembre 2026)

- **Sur chaque pré occupé** (liste des prés et fiche du pré) : deux boutons, *Eau* et *Foin*, avec la dernière fois (« à 8 h 12 », « hier », « il y a 3 j »). Vert : fait aujourd'hui. Orange : en retard.
- **Eau** : un toucher, avec *Annuler*. **Foin** : un toucher s'il n'y a pas de stock de foin suivi ; sinon une petite feuille demande quelle balle sort du stock et combien (la même que la dernière fois est proposée), ou *Sans toucher au stock*. La sortie apparaît dans l'onglet Stock (« Mis au pré : … »).
- **Fiche du pré › Eau et foin** : qui l'a fait, quand, les balles, les derniers passages. *Régler* : abreuvoir automatique (le bouton Eau disparaît), rappel pour l'eau et pour le foin (chaque jour, tous les 2 ou 3 jours, chaque semaine).
- **Accueil** : une alerte quand le rappel d'un pré occupé est dépassé.
- Gérante et « Peut modifier » notent ; la lecture seule voit sans noter. Rangé dans la fiche du pré (`pres.suivi`, `pres.suiviHist`, `pres.eauJours`, `pres.foinJours`, `pres.eauAuto`) : aucune règle Firestore nouvelle.

## Utilisation, sécurité, référencement (22 décembre 2026)

- **Mesure d'usage** (`sources/83-mesures.js`, fonction `mesurer`, `functions/lib/mesures.js`) : le téléphone compte les boutons, écrans et ajouts, puis envoie des totaux. Un document par jour dans `mesures/{jour}` (comptes d'administration à part : `{jour}_equipe`), sans nom, écurie ni contenu, gardé 25 mois. Rien dans l'écurie d'exemple. Chacun peut refuser (bandeau, puis Réglages › *Améliorer EquiValdi*). Lecture : Administration › *Utilisation*. Un nouveau bouton (`data-act`) se nomme dans `MES_BOUTONS`.
- **Rapport de la semaine** (`functions/lib/rapport.js`, `sources/84-rapport.js`) : chaque lundi vers 8 h, le serveur range la semaine écoulée dans `rapports/{lundi}` et envoie une notification aux comptes d'administration (il faut avoir activé les rappels sur le téléphone). Lecture : Administration › *Rapport de la semaine*.
- **Liens des e-mails** (`sources/compte.html`) : page EquiValdi pour « mot de passe oublié » et la confirmation d'adresse, prête mais **pas encore branchée** : le 22/12/2026, Google refuse de changer l'URL d'action de ce projet (`EMAIL_TEMPLATE_UPDATE_NOT_ALLOWED`, console et API). Les liens ouvrent donc la page standard de Google. Autre voie : créer les liens avec le SDK Admin et envoyer les e-mails depuis notre propre adresse.
- **Politique de sécurité du contenu (CSP)** : calculée par `build-pwa.py`. La page n'exécute que ses scripts et ceux de Firebase, et ne contacte que les adresses listées. **Tout nouveau service extérieur doit y être ajouté**, sinon le navigateur le bloque. Ne jamais modifier `index.html` à la main.
- **Données reçues** : `saine()` et `idOk()` (`10-utils.js`) nettoient ce qui vient de la base, d'une sauvegarde ou d'un transfert ; les textes passent par `esc()`.
- **Rappels** : le serveur n'envoie qu'aux services de notification connus (Google, Apple, Mozilla, Microsoft), 10 appareils au plus par personne.
- **Clés** : la clé `AIza…` de Firebase est publique par nature (elle désigne le projet, les règles protègent les données). Les clés Stripe et VAPID restent dans Secret Manager, les jetons Meta dans les secrets GitHub.
- **Référencement** : présentation sous la connexion (`sources/site/vitrine.html`), pages `carnet-de-sante-cheval`, `gestion-paturage-chevaux`, `stock-de-foin-chevaux`, `gestion-ecurie-pension`, `tarifs` (`sources/site/`), `sitemap.xml`, `robots.txt`, image de partage `icons/partage.jpg`. Un changement de prix se reporte dans `site/tarifs.html`, `site/vitrine.html`, `site/gestion-ecurie-pension.html` et `build-pwa.py`.

## Points crottins

Chaque coup de main rapporte des crottins (compteur en haut de l'écran, qui ouvre la boutique) : tâches cochées (une tâche rare rapporte plus qu'une quotidienne), rendez-vous gérés, concours et podiums, séances, entretien des prés, foin. Annuler une action retire ses crottins. Les récompenses s'échangent dans la boutique ; la gérante marque le bon *offert* une fois la récompense donnée.

Chaque écurie a ses crottins : ils comptent à partir de sa création, et la gérante règle sa boutique dans *Réglages* › *Crottins* › *Modifier les récompenses* (nom, prix, icône et couleur ; ajouter, retirer, ou *Remettre la liste de départ*). L'interrupteur *Points crottins dans cette écurie* les coupe (plus de compteur, de boutique, d'animations ni de classement). Les bons déjà pris gardent leur nom et leur prix.

## Fichiers

- `index.html` : l'application (construite à partir des sources du carnet, dossier `sources/`)
- `sw.js` : fonctionnement sans réseau
- `manifest.webmanifest`, `icons/` : installation et icônes Cheval-feuille
- `firestore.rules` : règles d'accès à coller dans Firebase
- `legal/` : mentions légales, conditions d'utilisation et de vente, confidentialité ; `fonts/` : polices
