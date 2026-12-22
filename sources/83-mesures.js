/* ---------- Mesure d'usage anonyme (22 décembre 2026) ----------
   Quels boutons, quels écrans et quelles fonctionnalités servent, pour décider quoi améliorer.
   Le téléphone compte, puis envoie des totaux au serveur (functions/lib/mesures.js) : aucun nom, aucun texte saisi,
   ni écurie, ni cheval, ni identifiant. Rien dans l'écurie d'exemple, rien si la personne l'a coupé dans les réglages.
   Clés : b:bouton, e:écran, c:ajout (collection), f:fonctionnalité. */
const MES_KEY = 'equivaldi:mesures:v1', MES_NON = 'equivaldi:mesures:non';

/* Fonctionnalités : leur nom, et ce qui en fait partie (écrans, ajouts). Les boutons portent la leur dans MES_BOUTONS. */
const MES_FONCTIONS = {
  accueil: 'Accueil', chevaux: 'Fiches des chevaux', rations: 'Rations', soins: 'Soins et rendez-vous', sante: 'Pesées, documents, carnet de santé',
  seances: 'Séances de travail', pres: 'Prés et rotation', eaufoin: 'Eau et foin au pré', carte: 'Carte des prés', foin: 'Stock de foin', stocks: 'Autres stocks',
  concours: 'Concours', cours: 'Cours et inscriptions', taches: 'Tâches', rappels: 'Rappels et notifications', equipe: 'Équipe et invitations', depenses: 'Dépenses',
  pension: 'Pension et relevés', messages: 'Consignes et messages', crottins: 'Crottins et boutique', materiel: 'Matériel et couvertures',
  imprimer: 'Étiquettes et agenda', transfert: 'Transfert de cheval', formules: 'Formules et abonnement', ecuries: 'Mes écuries', reglages: 'Réglages et sauvegarde', aide: 'Aide et messages à EquiValdi', admin: 'Administration'
};
const MES_ECRANS = {
  accueil: ['Accueil', 'accueil'], chevaux: ['Chevaux', 'chevaux'], cheval: ["Fiche d'un cheval", 'chevaux'], pres: ['Prés', 'pres'], pre: ["Fiche d'un pré", 'pres'],
  foin: ['Foin', 'foin'], concours: ['Concours', 'concours'], reglages: ['Réglages', 'reglages'], equipe: ['Équipe', 'equipe'], membre: ["Fiche d'une personne", 'equipe'],
  admin: ['Administration', 'admin'], boutique: ['Boutique des crottins', 'crottins'], carteEd: ['Éditeur de carte', 'carte'], releve: ["Relevé d'un propriétaire", 'pension'],
  releves: ['Relevés de pension', 'pension'], relProprio: ['Relevé (vu par le propriétaire)', 'pension'], carnet: ['Carnet de santé', 'sante'], stock: ["Fiche d'un article en stock", 'stocks'],
  etiquettes: ['Étiquettes', 'imprimer'], sondage: ['Questionnaire', 'admin'], fil: ['Messages', 'messages'], activite: ["Fiche d'un cours ou concours", 'cours'], usage: ['Utilisation', 'admin'], rapport: ['Rapport de la semaine', 'admin']
};
const MES_AJOUTS = {
  chevaux: ['Cheval', 'chevaux'], soins: ['Soin ou rendez-vous', 'soins'], pres: ['Pré', 'pres'], places: ['Changement de pré', 'pres'], entretiens: ['Entretien de pré', 'pres'],
  foin: ['Mouvement de foin', 'foin'], concours: ['Concours', 'concours'], seances: ['Séance', 'seances'], taches: ['Tâche', 'taches'], stocks: ['Article ou mouvement de stock', 'stocks'],
  consignes: ['Consigne', 'messages'], messages: ['Message', 'messages'], activites: ['Cours ou concours proposé', 'cours'], inscriptions: ['Inscription', 'cours']
};
/* Les boutons : fonctionnalité, puis nom affiché dans l'administration */
const MES_BOUTONS = {
  fab: ['accueil', 'Bouton + (ajouter)'], reglages: ['reglages', 'Ouvrir les réglages'], 'agenda-30': ['accueil', 'Voir les 30 prochains jours'], 'alertes-tout': ['accueil', 'Afficher toutes les alertes'],
  'clear-ex': ['reglages', 'Effacer les exemples'], 'dem-masquer': ['aide', 'Masquer les premiers pas'], 'dem-fini': ['aide', 'Fermer les premiers pas'], exemple: ['aide', "Visiter l'écurie d'exemple"],
  'open-cheval': ['chevaux', 'Ouvrir un cheval'], 'edit-cheval': ['chevaux', 'Modifier un cheval'], 'new-cheval': ['chevaux', 'Nouveau cheval'], photo: ['chevaux', 'Photo du cheval'], 'toggle-arch': ['chevaux', 'Chevaux archivés'],
  'edit-prop': ['chevaux', 'Propriétaire du cheval'], 'new-dp': ['chevaux', 'Nouvelle demi-pension'], 'edit-dp': ['chevaux', 'Modifier une demi-pension'],
  'new-ration': ['rations', 'Ajouter à la ration'], 'edit-ration': ['rations', 'Modifier une ration'], 'copy-ration': ['rations', 'Copier une ration'], fill: ['soins', 'Suggestion dans un formulaire'],
  'new-soin': ['soins', 'Nouveau soin ou rendez-vous'], 'edit-soin': ['soins', 'Modifier un soin'], 'all-h': ['soins', 'Tous les chevaux'],
  'new-pesee': ['sante', 'Nouvelle pesée'], 'edit-pesee': ['sante', 'Modifier une pesée'], 'new-doc': ['sante', 'Nouveau document'], 'edit-doc': ['sante', 'Modifier un document'], carnet: ['sante', 'Carnet de santé'], 'carnet-imprimer': ['sante', 'Imprimer le carnet de santé'],
  'new-seance': ['seances', 'Nouvelle séance'], 'edit-seance': ['seances', 'Modifier une séance'],
  'open-pre': ['pres', 'Ouvrir un pré'], 'new-pre': ['pres', 'Nouveau pré'], 'edit-pre': ['pres', 'Modifier un pré'], 'new-move': ['pres', 'Changer de pré'], 'move-from': ['pres', 'Sortir du pré'], 'move-to': ['pres', 'Mettre dans ce pré'], 'toggle-arch-pres': ['pres', 'Prés archivés'],
  'new-entretien': ['pres', 'Nouvel entretien de pré'], 'edit-entretien': ['pres', 'Modifier un entretien'], 'pre-eau': ['eaufoin', 'Eau faite'], 'pre-foin': ['eaufoin', 'Foin mis au pré'], 'pre-suivi-regler': ['eaufoin', "Régler le suivi eau et foin"],
  'carte-filtre': ['carte', 'Filtre de la carte'], 'carte-sel': ['carte', 'Toucher une parcelle'], 'carte-reduire': ['carte', 'Réduire la fiche de parcelle'], 'carte-relier': ['carte', 'Relier une parcelle'], 'carte-creer': ['carte', 'Créer un pré depuis la carte'], 'carte-editer': ['carte', 'Créer ou modifier la carte'],
  'ed-publier': ['carte', 'Éditeur : publier la carte'], 'ed-demander': ['carte', 'Éditeur : EquiValdi la dessine'], 'ed-chercher': ['carte', 'Éditeur : chercher une adresse'], 'ed-ign-ok': ['carte', 'Éditeur : utiliser cette vue'], 'ed-apercu': ['carte', 'Éditeur : voir la maquette'],
  'new-foin': ['foin', 'Nouveau mouvement de foin'], 'edit-foin': ['foin', 'Modifier un mouvement de foin'], 'foin-out': ['foin', 'Balle entamée'], 'foin-out-pick': ['foin', 'Balle entamée (choix du type)'], 'add-balle': ['foin', 'Ajouter un type de balle'], 'del-balle': ['foin', 'Retirer un type de balle'],
  'open-stock': ['stocks', 'Ouvrir un article'], 'new-article': ['stocks', 'Nouvel article'], 'edit-article': ['stocks', 'Modifier un article'], 'stock-in': ['stocks', 'Entrée en stock'], 'stock-out': ['stocks', 'Sortie de stock'], 'edit-mvt': ['stocks', 'Modifier un mouvement'], 'stock-sugg': ['stocks', 'Article proposé'], 'stock-compter': ['stocks', 'Recompter le stock'],
  'new-concours': ['concours', 'Nouveau concours'], 'edit-concours': ['concours', 'Modifier un concours'],
  'open-activite': ['cours', 'Ouvrir un cours ou concours'], 'new-activite': ['cours', 'Proposer un cours ou concours'], 'edit-activite': ['cours', 'Modifier un cours'], 'act-copier': ['cours', 'Copier un cours'], 'act-annuler': ['cours', 'Annuler un cours'], 'act-rouvrir': ['cours', 'Rouvrir un cours'], 'act-cr': ['cours', 'Compte rendu'], 'act-tous-presents': ['cours', 'Tous présents'], 'act-sorties': ['cours', 'Ajouter les sorties au carnet'],
  'insc-moi': ['cours', "M'inscrire"], 'insc-modifier': ['cours', 'Modifier mon inscription'], 'insc-annuler': ['cours', 'Me désinscrire'], 'insc-fiche': ['cours', "Fiche d'une inscription"], 'insc-ajouter': ['cours', "Inscrire quelqu'un"],
  tick: ['taches', 'Cocher une tâche'], 'new-tache': ['taches', 'Nouvelle tâche'], 'edit-tache': ['taches', 'Modifier une tâche'], 'tache-qui': ['taches', 'Qui a fait la tâche'], 'taches-faites': ['taches', 'Voir les tâches faites'], 'add-sugg': ['taches', 'Ajouter les tâches proposées'],
  'rappels-activer': ['rappels', 'Activer les rappels'], 'rappels-essai': ['rappels', "Notification d'essai"], 'rappel-vider': ['rappels', 'Retirer un rappel'], 'notif-onoff': ['rappels', 'Choix des notifications'], 'notif-tel': ['rappels', 'Notifications sur ce téléphone'],
  equipe: ['equipe', 'Inviter, gérer les accès'], 'eq-role': ['equipe', "Changer le rôle d'une personne"], 'eq-del': ['equipe', 'Retirer une personne'], 'eq-inv-del': ['equipe', 'Annuler une invitation'], 'eq-mail': ['equipe', 'Inviter par e-mail'], 'eq-lien': ['equipe', "Créer un lien d'invitation"], 'eq-partager': ['equipe', "Partager le lien d'invitation"], 'eq-copier': ['equipe', "Copier l'invitation"],
  'open-membre': ['equipe', "Ouvrir la fiche d'une personne"], 'ma-fiche': ['equipe', 'Ma fiche'], 'edit-profil': ['equipe', 'Modifier une fiche'], 'edit-profil-moi': ['equipe', 'Modifier ma fiche'], 'new-contact': ['equipe', 'Nouveau contact'], 'edit-contact': ['equipe', 'Modifier un contact'],
  'dep-cheval': ['depenses', "Dépenses d'un cheval"], 'dep-na': ['depenses', 'Dépenses sans payeur'],
  releve: ['pension', 'Ouvrir un relevé'], 'rel-mois': ['pension', 'Relevé : changer de mois'], 'rel-voir': ['pension', 'Voir un relevé'], 'rel-tog': ['pension', 'Relevé : garder ou retirer une ligne'], 'rel-del': ['pension', 'Relevé : supprimer une ligne'], 'rel-ajout': ['pension', 'Relevé : ajouter une ligne'], 'rel-copier': ['pension', 'Copier le relevé'], 'rel-envoyer': ['pension', 'Envoyer le relevé'], 'rel-regle': ['pension', 'Relevé réglé'], 'rel-proprio': ['pension', 'Mes relevés (propriétaire)'], 'rel-pdf': ['pension', 'Relevé en PDF'], 'rel-pdf-p': ['pension', 'Relevé en PDF (propriétaire)'],
  'cons-new': ['messages', 'Nouvelle consigne'], 'cons-edit': ['messages', 'Modifier une consigne'], 'cons-vu': ['messages', "Consigne : j'ai vu"], 'open-fil': ['messages', 'Ouvrir les messages'], 'fil-envoyer': ['messages', 'Envoyer un message'],
  boutique: ['crottins', 'Ouvrir la boutique'], 'crot-regles': ['crottins', 'Comment gagner des crottins'], echanger: ['crottins', 'Échanger des crottins'], 'bon-annuler': ['crottins', 'Annuler un bon'], 'bon-offert': ['crottins', 'Bon offert'], 'crot-onoff': ['crottins', 'Activer les crottins'], 'bq-edit': ['crottins', 'Modifier la boutique'], 'bq-look': ['crottins', "Icône d'une récompense"], 'bq-add': ['crottins', 'Ajouter une récompense'], 'bq-del': ['crottins', 'Retirer une récompense'], 'bq-reset': ['crottins', 'Remettre la liste de départ'],
  'new-mat': ['materiel', 'Nouveau matériel'], 'edit-mat': ['materiel', 'Modifier du matériel'], 'couv-changer': ['materiel', 'Changer de couverture'], 'couv-autre': ['materiel', 'Une autre couverture'],
  etiquettes: ['imprimer', 'Ouvrir les étiquettes'], 'etq-sel': ['imprimer', 'Choisir une étiquette'], 'etq-tous': ['imprimer', 'Toutes les étiquettes'], 'etq-taille': ['imprimer', "Taille d'étiquette"], 'etq-imprimer': ['imprimer', 'Imprimer les étiquettes'], 'agenda-ics': ['imprimer', 'Vers mon agenda'],
  'cheval-retirer': ['transfert', 'Retirer un cheval'], 'cheval-archiver': ['transfert', 'Archiver un cheval'], 'cheval-transferer': ['transfert', 'Transférer un cheval'], 'cheval-recevoir': ['transfert', 'Recevoir un cheval'],
  abonner: ['formules', 'Voir les formules'], 'abo-gerer': ['formules', "Gérer l'abonnement"], 'garder-chevaux': ['formules', 'Garder 2 chevaux'],
  'mon-ecurie': ['ecuries', 'Mon écurie'], 'ecu-ouvrir': ['ecuries', "Changer d'écurie"], 'ecu-creer': ['ecuries', 'Créer une autre écurie'], 'ecu-code': ['ecuries', 'Rejoindre avec un code'], 'ecu-renommer': ['ecuries', "Renommer l'écurie"], 'ecu-gerance': ['ecuries', 'Passer la gérance'], 'ecu-quitter': ['ecuries', "Quitter l'écurie"], 'ecu-supprimer': ['ecuries', "Supprimer l'écurie"],
  'save-cfg': ['reglages', 'Enregistrer les réglages'], export: ['reglages', 'Exporter la sauvegarde'], 'copy-exp': ['reglages', 'Copier la sauvegarde'], wipe: ['reglages', 'Tout effacer'], rubriques: ['reglages', 'Choisir les rubriques'], 'rub-onoff': ['reglages', 'Afficher ou masquer une rubrique'], 'rub-tog': ['reglages', 'Cocher une rubrique'], 'save-moi': ['reglages', 'Enregistrer mon prénom'], deconnexion: ['reglages', 'Se déconnecter'], 'mes-donnees': ['reglages', 'Télécharger mes données'], 'supprimer-compte': ['reglages', 'Supprimer mon compte'],
  'lien-facebook': ['aide', 'Page Facebook'], 'lien-instagram': ['aide', 'Compte Instagram'],
  'retour-ecrire': ['aide', 'Écrire à EquiValdi'], 'retour-voir': ['aide', 'Lire une réponse'], 'cgu-ok': ['aide', 'Accepter les conditions'], 'tuto-iphone': ['aide', 'Installer sur iPhone : voir comment'],
  'seg-sub-ration': ['rations', 'Cheval : ration'], 'seg-sub-soins': ['soins', 'Cheval : soins'], 'seg-sub-entrainement': ['seances', 'Cheval : entraînement'], 'seg-sub-concours': ['concours', 'Cheval : concours'], 'seg-sub-fiche': ['chevaux', 'Cheval : fiche'],
  'seg-chevSeg-fiches': ['chevaux', 'Chevaux : fiches'], 'seg-chevSeg-rations': ['rations', 'Chevaux : rations du jour'], 'seg-chevSeg-couv': ['materiel', 'Chevaux : couvertures'], 'seg-presVue-carte': ['carte', 'Prés : carte'], 'seg-presVue-liste': ['pres', 'Prés : liste'],
  'seg-foinVue-foin': ['foin', 'Foin : le foin'], 'seg-foinVue-stocks': ['stocks', 'Foin : autres stocks'], 'seg-concSeg-avenir': ['concours', 'Concours : à venir'], 'seg-concSeg-resultats': ['concours', 'Concours : résultats'], 'seg-entSeg-cours': ['cours', 'Activités : cours'], 'seg-entSeg-concours': ['cours', 'Activités : concours']
};
const MES_ROLES = { gerante: 'Gérantes', equipe: 'équipe', lecture: 'lecture seule', proprio: 'propriétaires', cavalier: 'cavaliers' };
/* Navigation pure : déjà comptée par les écrans */
const MES_IGNORES = new Set(['tab', 'back', 'close-sheet', 'go', 'sync-info', 'mes-onoff', 'mes-ok', 'mes-refus', 'open-usage', 'open-rapport', 'rap-choix', 'use-csv', 'use-actualiser', 'exemple-quitter', 'exemple-compte']);

const mesuresCoupees = () => {
  if (navigator.globalPrivacyControl === true) return true;   // réglage « ne pas suivre » du navigateur
  try { return localStorage.getItem(MES_NON) === '1'; } catch (e) { return true; }
};
const mesuresPossibles = () => !!(window.EQ_MODE && ECURIE && !ECURIE.demo);
// lues à la première utilisation (« var » : put() peut être appelé avant que ce fichier soit lu)
var MES = null, mesT = null, mesEnvoi = false;
const mesVide = () => ({ jour: todayISO(), n: {}, vus: [], premier: false });
function mesLire() {
  if (MES) return MES;
  const v = lsGet(MES_KEY);
  MES = v && v.c && v.c.n && Array.isArray(v.c.vus) && Array.isArray(v.file) ? v : { c: mesVide(), file: [] };
  return MES;
}
function mesGarder() { clearTimeout(mesT); mesT = setTimeout(() => lsSet(MES_KEY, MES), 800); }
function mesPaquet(c) { return { jour: c.jour, n: Object.assign({}, c.n), d: Object.keys(c.n).filter(k => !c.vus.includes(k)), premier: !c.premier }; }
function mesJour() {
  const M = mesLire();
  if (M.c.jour !== todayISO()) {
    if (Object.keys(M.c.n).length) M.file = M.file.concat([mesPaquet(M.c)]).slice(-7);
    M.c = mesVide();
  }
  return M;
}
function mesure(genre, cle) {
  try {
    if (!mesuresPossibles() || mesuresCoupees()) return;
    const M = mesJour(), plus = k => { if (/^[a-z0-9][a-z0-9:_-]{0,59}$/i.test(k)) M.c.n[k] = (M.c.n[k] || 0) + 1; };
    plus(genre + ':' + cle);
    const f = genre === 'b' ? (MES_BOUTONS[cle] || [])[0] : genre === 'e' ? (MES_ECRANS[cle] || [])[1] : (MES_AJOUTS[cle] || [])[1];
    if (f) plus('f:' + f);
    mesGarder();
  } catch (e) { /* la mesure ne gêne jamais l'appli */ }
}
function mesureBouton(d) {
  if (!d || MES_IGNORES.has(d.act)) return;
  let k = d.act;
  if (k === 'new') k = 'new-' + d.what;
  if (k === 'seg') { k = `seg-${d.k}-${d.v}`; if (!MES_BOUTONS[k]) return; }
  // l'administration et le détail de l'éditeur de carte n'encombrent pas les chiffres
  if (/^(adm|sdg)-|^(admin|open-sondage)$/.test(k) || (/^ed-/.test(k) && !MES_BOUTONS[k])) return;
  mesure('b', k);
}
/* Les liens qui sortent de l'appli (data-mes) : pas d'action ACT, on compte seulement l'appui */
document.addEventListener('click', e => { const a = e.target.closest('a[data-mes]'); if (a) mesure('b', a.dataset.mes); });
/* Envoi : le plus ancien paquet d'abord, un seul à la fois ; sans réseau, tout attend sur le téléphone */
async function mesEnvoyer() {
  if (mesEnvoi || !mesuresPossibles() || mesuresCoupees() || navigator.onLine === false || !window.EQ || !EQ.ecurie || !EQ.mesurer) return;
  const M = mesJour(), vieux = M.file[0], c = M.c, p = vieux || mesPaquet(c);
  if (!Object.keys(p.n).length) return;
  mesEnvoi = true;
  try {
    await EQ.mesurer(Object.assign({}, p, { role: EQ.ecurie.fantome ? '' : EQ.role || '' }));
    if (vieux) M.file = M.file.filter(x => x !== vieux);
    else {
      // ce qui a été touché pendant l'envoi reste à envoyer
      Object.entries(p.n).forEach(([k, v]) => { c.n[k] = (c.n[k] || 0) - v; if (c.n[k] <= 0) delete c.n[k]; });
      c.vus = [...new Set(c.vus.concat(p.d))]; c.premier = true;
    }
    lsSet(MES_KEY, M);
  } catch (e) { /* on réessaiera */ }
  finally { mesEnvoi = false; }
}
if (mesuresPossibles()) {
  mesure('e', nav.tab);
  setTimeout(mesEnvoyer, 25000);
  setInterval(() => { if (!document.hidden) mesEnvoyer(); }, 10 * 60000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (MES) lsSet(MES_KEY, MES); mesEnvoyer(); } });
}

/* Accueil : prévenir une fois sur chaque téléphone que des totaux sont comptés, et comment refuser */
const MES_DIT = 'equivaldi:mesures:dit';
function bandeauMesures() {
  if (!compteOk() || ecurieOuverte().fantome || mesuresCoupees()) return '';
  try { if (localStorage.getItem(MES_DIT)) return ''; } catch (e) { return ''; }
  return `<div class="banner pile">${ic('info')}<div class="row-main"><b>Pour améliorer EquiValdi</b><span class="small">L'appli compte maintenant les boutons utilisés : des totaux anonymes, sans ton nom, ton écurie ni ce que tu écris. <a href="${esc(EQ.legal.confidentialite)}" target="_blank" rel="noopener">En savoir plus</a></span></div>
    <div class="btnrow"><button type="button" class="btn small primary" data-act="mes-ok">D'accord</button><button type="button" class="btn small" data-act="mes-refus">Refuser</button></div></div>`;
}
const mesDit = () => { try { localStorage.setItem(MES_DIT, '1'); } catch (e) { /* rien */ } };
ACT['mes-ok'] = () => { mesDit(); render(); };
ACT['mes-refus'] = () => { mesDit(); if (!mesuresCoupees()) ACT['mes-onoff'](); else render(); };
/* Réglages : chacun peut couper la mesure sur son téléphone */
function mesuresReglageHtml() {
  if (!mesuresPossibles()) return '';
  const on = !mesuresCoupees();
  return section("Améliorer EquiValdi", `<div class="list"><button type="button" class="row sw-row" role="switch" aria-checked="${on}" data-act="mes-onoff">${lead('timer')}<div class="row-main"><div class="row-t">Compter les boutons utilisés</div><div class="row-s">Des totaux anonymes, pour savoir quoi améliorer. Ni ton nom, ni ton écurie, ni ce que tu écris.</div></div><span class="sw-t" aria-hidden="true"></span></button></div>`);
}
ACT['mes-onoff'] = () => {
  if (navigator.globalPrivacyControl === true) { toast('Ton navigateur demande déjà de ne rien mesurer : rien n\'est compté.'); return; }
  const non = !mesuresCoupees();
  try { if (non) localStorage.setItem(MES_NON, '1'); else localStorage.removeItem(MES_NON); } catch (e) { /* stockage indisponible */ }
  if (non) { MES = null; clearTimeout(mesT); try { localStorage.removeItem(MES_KEY); } catch (e) { /* rien */ } }
  render();
  toast(non ? 'Plus rien n\'est compté sur ce téléphone.' : 'Merci ! Les totaux anonymes nous aident.');
};

/* ---------- Administration › Utilisation ---------- */
let USE = null, useEnCours = null;
const usePer = () => [7, 30, 90].includes(Number(ui.usePer)) ? Number(ui.usePer) : 30;
function chargerUsage() {
  if (useEnCours) return useEnCours;
  useEnCours = EQ.mesures(addDays(todayISO(), -89)).then(l => { USE = { l }; }, e => { USE = { l: [], erreur: true }; toast(eqMsg(e, 'Impossible de charger les chiffres : vérifie ta connexion.'), { danger: true }); })
    .then(() => { useEnCours = null; rerenderSoon(); });
  return useEnCours;
}
ACT['open-usage'] = () => { USE = null; push('usage'); };
ACT['use-actualiser'] = () => { USE = null; render(); };
function useTotaux(jours, equipe) {
  const debut = addDays(todayISO(), 1 - jours), r = { n: {}, d: {}, roles: {}, appareils: 0, jours: 0 };
  const plus = (o, x) => Object.entries(x || {}).forEach(([k, v]) => { if (Number.isFinite(v)) o[k] = (o[k] || 0) + v; });
  ((USE && USE.l) || []).filter(x => !!x.equipe === equipe && x.jour >= debut).forEach(x => { plus(r.n, x.n); plus(r.d, x.d); plus(r.roles, x.roles); r.appareils += Number(x.appareils) || 0; r.jours = Math.max(r.jours, diffDays(x.jour, todayISO()) + 1); });
  return r;
}
const mesNom = k => {
  const [g, c] = [k.slice(0, 1), k.slice(2)];
  return g === 'b' ? (MES_BOUTONS[c] || [])[1] || c : g === 'e' ? (MES_ECRANS[c] || [])[0] || c : g === 'c' ? (MES_AJOUTS[c] || [])[0] || c : MES_FONCTIONS[c] || c;
};
const useLignes = (T, g, src = 'n') => Object.entries(T[src]).filter(([k, v]) => k.startsWith(g + ':') && v > 0 && k !== 'f:admin').map(([k, v]) => ({ k, l: mesNom(k), v })).sort((a, b) => b.v - a.v || a.l.localeCompare(b.l, 'fr'));
function useBarres(l, max, txt) {
  if (!l.length) return '<p class="note">Rien pour le moment.</p>';
  return `<div class="sdg-barres">${l.map(x => `<div class="sdg-l"><span class="sdg-t">${esc(x.l)}</span><span class="sdg-b"><i style="width:${Math.max(2, Math.min(100, Math.round(x.v / (max || 1) * 100)))}%"></i></span><span class="sdg-n num">${esc(txt(x.v))}</span></div>`).join('')}</div>`;
}
VIEWS.usage = () => {
  const T = { title: 'Utilisation', eyebrow: 'Administration', back: true, fab: null };
  if (!window.EQ || !EQ.admin) return Object.assign(T, { html: emptyH('Réservé', "Cette page est réservée à l'administration EquiValdi.") });
  if (!USE) { chargerUsage(); return Object.assign(T, { html: '<p class="note">Chargement des chiffres…</p>' }); }
  const jours = usePer(), equipe = ui.useQui === 'equipe', t = useTotaux(jours, equipe);
  const tete = segCtl('usePer', [['7', '7 jours'], ['30', '30 jours'], ['90', '90 jours']], String(jours)) + segCtl('useQui', [['tous', 'Utilisateurs'], ['equipe', 'Comptes EquiValdi']], equipe ? 'equipe' : 'tous');
  const pied = '<button type="button" class="link" data-act="use-actualiser" style="align-self:flex-start">Actualiser</button>';
  if (!t.appareils) return Object.assign(T, { html: tete + emptyH(USE.erreur ? 'Chiffres indisponibles' : 'Pas encore de chiffres', USE.erreur ? 'Vérifie ta connexion, puis touche « Actualiser ».' : "Les téléphones envoient leurs totaux au fil de la journée. Reviens demain.") + pied });
  const boutons = useLignes(t, 'b'), ecrans = useLignes(t, 'e'), ajouts = useLignes(t, 'c'), fonctions = useLignes(t, 'f', 'd');
  const appuis = boutons.reduce((s, x) => s + x.v, 0), part = v => Math.round(v / t.appareils * 100) + ' %';
  const vus = new Set(useLignes(t, 'f').map(x => x.k));
  const jamais = Object.keys(MES_FONCTIONS).filter(f => f !== 'admin' && !vus.has('f:' + f)).map(f => MES_FONCTIONS[f]);
  const roles = Object.entries(t.roles).filter(([k]) => MES_ROLES[k]).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${MES_ROLES[k]} ${part(v)}`).join(' · ');
  const html = tete + `<div class="stats">
      <div class="stat"><b>${num(t.appareils / Math.max(1, t.jours), 1)}</b><span>téléphones par jour</span></div>
      <div class="stat"><b>${num(appuis, 0)}</b><span>${pl(appuis, 'appui')}</span></div>
      <div class="stat"><b>${num(appuis / t.appareils, 0)}</b><span>par téléphone et par jour</span></div></div>
    <p class="note">Totaux anonymes : aucune personne ni écurie n'est reconnaissable. L'écurie d'exemple et les personnes qui ont coupé la mesure ne comptent pas.${roles ? ` ${esc(roles)}.` : ''}</p>`
    + section('Fonctionnalités les plus utilisées', useBarres(fonctions, t.appareils, part) + `<p class="note">Part des journées d'utilisation où la fonctionnalité a servi : 50 %, c'est un téléphone sur deux ce jour-là.</p>`)
    + (jamais.length ? section('Pas utilisées sur la période', `<p class="note" style="color:var(--ink)">${esc(jamais.join(', '))}.</p>`) : '')
    + section('Boutons les plus touchés', useBarres(boutons.slice(0, 20), (boutons[0] || {}).v, v => num(v, 0)))
    + section('Écrans les plus ouverts', useBarres(ecrans.slice(0, 12), (ecrans[0] || {}).v, v => num(v, 0)))
    + section("Ce qu'ils ajoutent au carnet", useBarres(ajouts, (ajouts[0] || {}).v, v => num(v, 0)))
    + section('Exporter', `<div class="btnrow"><button type="button" class="btn" data-act="use-csv">${ic('download', 'sm')}Télécharger le CSV</button></div><p class="note">Tous les boutons, écrans et ajouts de la période, à ouvrir dans un tableur.</p>`) + pied;
  return Object.assign(T, { html });
};
ACT['use-csv'] = async () => {
  const t = useTotaux(usePer(), ui.useQui === 'equipe'), genre = { b: 'Bouton', e: 'Écran', c: 'Ajout', f: 'Fonctionnalité' };
  const cel = v => { const s = String(v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const lignes = ['genre;nom;code;fois;telephones-jours'].concat(Object.keys(genre).flatMap(g => useLignes(t, g).map(x => [genre[g], x.l, x.k, x.v, t.d[x.k] || 0].map(cel).join(';'))));
  try { const dl = await window.claude.use('downloads'); await dl.save({ filename: `equivaldi-utilisation-${usePer()}j-${todayISO()}.csv`, data: new Blob(['\ufeff' + lignes.join('\r\n')], { type: 'text/csv;charset=utf-8' }) }); toast('Tableau téléchargé'); }
  catch (e) { toast("Le téléchargement n'a pas pu se faire.", { danger: true }); }
};
