# Paiement des abonnements avec Stripe

Les fonctions Firebase d'EquiValdi ouvrent la page de paiement Stripe, ouvrent le portail client (factures, carte, changement de formule, résiliation) et suivent les webhooks de Stripe pour mettre à jour l'abonnement de chaque écurie. Le plan complet est dans le projet claude.ai (`claude/plan-stripe.md`).

- `index.js` : les trois fonctions (`abonnementPayer`, `abonnementGerer`, `stripeWebhook`), région `europe-west1`.
- `lib/` : la logique, testée sans réseau (`npm test`).
- `outils/installer.mjs` : crée chez Stripe les produits, les prix, le portail et le webhook. On peut le relancer sans risque.

Aucune clé n'est dans le dépôt : il est public. Les clés vont dans Google Secret Manager, et on ne les colle jamais dans une conversation.

## 1. Une fois : préparer Firebase et Stripe

**Firebase**
- Console Firebase › roue dentée › Utilisation et facturation › passer en formule **Blaze**.
- Ajouter une alerte de budget, par exemple 5 €.

**Stripe**, d'abord dans un **bac à sable** (« EquiValdi dev » ; en haut à gauche du Dashboard › Bacs à sable) :
1. Paramètres › Informations publiques : adresse des conditions d'utilisation : `https://equivaldi.fr/legal/conditions.html`. La page de paiement demande d'accepter les conditions et refuse de s'ouvrir sans cette adresse.
2. Paramètres › Moyens de paiement : carte, prélèvement SEPA, Apple Pay et Google Pay.
3. Tax › Paramètres : adresse du siège, prix « taxes comprises » par défaut. Tax › Lieux : ajouter la **France** avec le numéro de TVA. L'option « petit vendeur » ou le guichet unique (OSS) est à choisir avec le comptable. Sans enregistrement, Stripe ne collecte aucune TVA, et sans le signaler.
4. Paramètres › Facturation › Factures : numérotation et mentions légales de la société (dénomination, forme, capital, RCS, SIREN, numéro de TVA, siège), logo.
5. Paramètres › E-mails clients : envoyer les factures et les reçus. Facturation › Récupération des revenus : relances automatiques (Smart Retries) et e-mails en cas d'échec.
6. Développeurs › Clés API › **Créer une clé restreinte**, deux fois :
   - **« equivaldi-installation »** (temporaire, à supprimer après l'installation) : Products écriture, Prices écriture, Customer portal écriture, Webhook Endpoints écriture, Tax Settings et Tax Registrations lecture.
   - **« equivaldi-fonctions »** (utilisée par le serveur) : Checkout Sessions écriture, Customers écriture, Customer portal écriture, Subscriptions écriture, Prices lecture, Invoices lecture, Charges lecture.

   Si un droit manque, l'erreur dans les journaux dit lequel : on l'ajoute à la clé.

## 2. Installer (Google Cloud Shell)

Ouvrir **https://shell.cloud.google.com** avec le compte Google du projet Firebase, puis coller les lignes une par une :

```sh
git clone https://github.com/RenardFarceur/equivaldi.git
cd equivaldi/functions
npm ci

# Stripe : on regarde d'abord, puis on installe (coller la clé « equivaldi-installation », elle ne s'affiche pas)
node outils/installer.mjs --essai
node outils/installer.mjs

# Firebase : connexion (ouvrir le lien, autoriser, recoller le code)
npx firebase-tools login --no-localhost

# les deux secrets, rangés dans Google Secret Manager
npx firebase-tools functions:secrets:set STRIPE_WEBHOOK --data-file ~/stripe-webhook-secret.txt --project equivaldi && rm ~/stripe-webhook-secret.txt
npx firebase-tools functions:secrets:set STRIPE_CLE --project equivaldi     # coller la clé « equivaldi-fonctions »

# mise en ligne des fonctions
npx firebase-tools deploy --only functions --project equivaldi
```

Le premier déploiement active quelques services Google (Cloud Functions, Cloud Build, Artifact Registry, Cloud Run, Secret Manager). S'il échoue sur un droit, attendre 5 minutes et relancer la dernière ligne.

Ensuite, supprimer la clé « equivaldi-installation » dans Stripe.

## 3. Tester (bac à sable)

Dans l'appli, le paiement Stripe n'est montré qu'aux comptes d'administration (`PAIEMENT = 'test'` dans `sources/pwa/firebase.js`). Les autres comptes gardent le paiement de démonstration.

1. Créer une écurie de test : Mes écuries › Créer. Une écurie « à vie » ne paie rien.
2. Réglages › Mon écurie › Voir les formules › choisir › **Continuer vers le paiement sécurisé**.
   - Carte qui passe : `4242 4242 4242 4242`, date future, n'importe quel code.
   - Authentification 3D Secure : `4000 0025 0000 3155`. Carte refusée : `4000 0000 0000 0002`.
   - Prélèvement SEPA : IBAN `FR1420041010050500013M02606`.
3. Pendant la découverte, le premier prélèvement a lieu à la fin des 2 mois. La case « Test (administration) » prélève tout de suite.
4. Au retour dans l'appli, l'abonnement s'affiche en quelques secondes. Ensuite, essayer Gérer, Changer de formule, Factures et Résilier.
5. Pour vérifier :
   - Stripe › Développeurs › Webhooks : chaque envoi doit être en 200.
   - Console Firebase › Functions › Journaux.
   - Stripe › Facturation › Horloges de test : simuler un renouvellement ou un échec de paiement.

## 4. Mettre à jour les fonctions

```sh
cd ~/equivaldi && git pull && cd functions && npm ci && npx firebase-tools deploy --only functions --project equivaldi
```

## 5. Passer en réel

1. Activer le compte Stripe : société, compte bancaire, double authentification par clé d'accès ou application.
2. Refaire en mode réel les étapes 1 (2 à 6) et 2 avec des clés `rk_live_…` : `installer.mjs` voit le mode à la clé. Puis `functions:secrets:set` pour `STRIPE_CLE` et `STRIPE_WEBHOOK`, et redéployer.
3. Dans l'appli, `PAIEMENT = 'stripe'`. Dans `firestore.rules`, retirer le paiement fictif (`paiementFictif`) : sinon une gérante pourrait se donner un abonnement sans payer.
4. Pages légales : la société, la TVA, le renouvellement automatique, la résiliation en ligne, le droit de rétractation.

Le bac à sable et le réel ne se mélangent pas : les fonctions ignorent les événements de l'autre mode, et chaque mode a ses collections (`stripe_test_*`, `stripe_live_*`).


## Rappels des tâches (notifications, 21 décembre 2026)

Une seule fois, dans Google Cloud Shell :

```sh
cd ~/equivaldi && git pull && cd functions && npm ci
node outils/vapid.mjs
npx firebase-tools functions:secrets:set VAPID_PRIVEE --data-file ~/vapid-privee.txt --project equivaldi && rm ~/vapid-privee.txt
cd .. && npx firebase-tools deploy --only firestore:rules,firestore:indexes,functions --project equivaldi
```

- `outils/vapid.mjs` crée les clés des notifications : la publique va dans `functions/.env.equivaldi`, la privée dans un fichier à ranger dans le coffre puis à effacer. Ne pas le relancer ensuite (les téléphones devraient se réactiver) ; il refuse sans `--nouvelles`.
- Le déploiement crée une tâche planifiée Cloud Scheduler (`rappelsTaches`, toutes les 15 minutes) ; 3 tâches planifiées sont gratuites par compte.
- L'index `taches.rappelH` (groupe de collections) peut mettre quelques minutes à se construire : les premiers rappels peuvent manquer pendant ce temps.
- Journal : `npx firebase-tools functions:log --only rappelsTaches --project equivaldi -n 30`.

## Mesure d'usage et ménage (22 décembre 2026)

- `mesurer` : reçoit les totaux anonymes de l'appli et les additionne dans `mesures/{jour}` (`lib/mesures.js`). L'identifiant de la personne n'est ni enregistré ni journalisé.
- Rapport de la semaine : le lundi entre 8 h et midi, une seule fois, dans `rappelsTaches` (`lib/rapport.js`).
- Ménage chaque nuit à 3 h, dans `rappelsTaches` : transferts de chevaux expirés depuis une semaine, mesures de plus de 25 mois.
- Déploiement : `npx firebase-tools deploy --only firestore:rules,firestore:indexes,functions --project equivaldi`.
