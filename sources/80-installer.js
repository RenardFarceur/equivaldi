/* ----- Mettre EquiValdi sur l'écran d'accueil de l'iPhone (8 décembre 2026) -----
   À la première connexion d'un compte sur un iPhone ou un iPad ouvert dans le navigateur (pas depuis l'icône),
   un tutoriel en 3 étapes explique «&nbsp;Partager › Sur l'écran d'accueil&nbsp;». Une fois par compte sur ce téléphone ;
   toujours accessible dans Réglages tant que l'appli n'est pas installée. */
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const depuisIcone = () => window.navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
// navigateurs intégrés (Facebook, Instagram, Messenger…) : l'ajout à l'écran d'accueil n'y existe pas
const dansAppli = () => /FBAN|FBAV|FB_IAB|Instagram|Messenger|Line\/|Snapchat|TikTok/i.test(navigator.userAgent);
const aInstaller = () => IOS && !depuisIcone();
const TUTO_KEY = 'equivaldi:tuto-iphone:v1';

// le bouton Partager d'iOS, dessiné comme sur le téléphone
const icPartageIOS = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-5px"><path d="M8 9H6.5A1.5 1.5 0 0 0 5 10.5v9A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-9A1.5 1.5 0 0 0 17.5 9H16"/><path d="M12 3v12M8.5 6.5 12 3l3.5 3.5"/></svg>`;
const icPlusCarre = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-5px"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/></svg>`;

function tutoIphoneHtml() {
  if (dansAppli()) return `<p>Tu es dans le navigateur d'une autre appli (Facebook, Instagram…) : l'ajout à l'écran d'accueil n'y existe pas.</p>
    <ol class="tuto-etapes">
      <li><span class="tuto-n">1</span><span>Touche les <b>trois points «&nbsp;⋯&nbsp;»</b> en haut ou en bas de l'écran.</span></li>
      <li><span class="tuto-n">2</span><span>Choisis <b>«&nbsp;Ouvrir dans le navigateur&nbsp;»</b> (ou «&nbsp;Ouvrir dans Safari&nbsp;»).</span></li>
      <li><span class="tuto-n">3</span><span>Connecte-toi : ce tutoriel s'affichera à nouveau dans Safari.</span></li>
    </ol>`;
  return `<p>Mets EquiValdi sur ton écran d'accueil : l'appli s'ouvre alors d'un geste, en plein écran, comme une vraie appli.</p>
    <ol class="tuto-etapes">
      <li><span class="tuto-n">1</span><span>Touche le bouton <b>Partager</b> ${icPartageIOS} dans la barre de Safari. Tu ne le vois pas ? Touche d'abord les <b>trois points «&nbsp;⋯&nbsp;»</b> à côté de l'adresse.</span></li>
      <li><span class="tuto-n">2</span><span>Fais défiler et choisis <b>«&nbsp;Sur l'écran d'accueil&nbsp;»</b> ${icPlusCarre}. Pas dans la liste ? Touche <b>«&nbsp;Afficher plus&nbsp;»</b>.</span></li>
      <li><span class="tuto-n">3</span><span>Touche <b>Ajouter</b>, puis ouvre EquiValdi depuis la nouvelle icône du cheval vert et connecte-toi une fois.</span></li>
    </ol>
    <p class="note">L'icône garde sa propre connexion, séparée de Safari : il faut se connecter une fois de plus, c'est normal.</p>`;
}

function ouvrirTutoIphone() {
  openSheet("Ajouter EquiValdi à l'écran d'accueil", tutoIphoneHtml(), { submit: "C'est noté", local: true, onSubmit: () => true });
}
ACT['tuto-iphone'] = () => ouvrirTutoIphone();

// Réglages : la carte reste tant que l'appli n'est pas ouverte depuis l'icône
function installerHtml() {
  if (!aInstaller() || !window.EQ_MODE) return '';
  return section("Sur l'écran d'accueil", `<div class="row" style="align-items:center;gap:12px">
      <span style="flex:1">Ouvre EquiValdi d'un geste, en plein écran, depuis une icône sur ton iPhone.</span>
      <button type="button" class="btn small" data-act="tuto-iphone">Voir comment</button>
    </div>`);
}

// une fois par compte et par téléphone, après la connexion, quand une écurie est ouverte et que rien d'autre n'est affiché
function tutoIphoneAuto() {
  if (!aInstaller() || !window.EQ_MODE || !window.EQ || !EQ.email || !EQ.ecurie || !EQ.ecurie.id) return;
  const vus = lsGet(TUTO_KEY) || {};
  if (vus[EQ.email]) return;
  if (!$('#sheet').hidden) return;   // une autre fenêtre est ouverte : on attendra la prochaine fois
  vus[EQ.email] = Date.now();
  try { localStorage.setItem(TUTO_KEY, JSON.stringify(vus)); } catch (e) { /* stockage indisponible : il reviendra */ }
  ouvrirTutoIphone();
}
window.addEventListener('eq-ecurie', () => setTimeout(tutoIphoneAuto, 1500));
