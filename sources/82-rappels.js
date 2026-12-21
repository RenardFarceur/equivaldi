/* ----- Rappels des tâches (21 décembre 2026) -----
   Dans la fiche d'une tâche, « Me rappeler à » : chacun choisit son heure (par quart d'heure). Le serveur envoie
   une notification à cette heure-là, seulement si la tâche est encore à faire ce jour-là, sur les téléphones où
   la personne a accepté les notifications. La tâche garde rappels = { uid: 'HH:MM' } et rappelH (les heures). */
const hhmmTxt = s => { const m = /^(\d{2}):(\d{2})$/.exec(s || ''); return m ? `${+m[1]}\u00a0h\u00a0${m[2]}` : ''; };
const quart = s => { const m = /^(\d{1,2}):(\d{2})/.exec(s || ''); return m ? `${m[1].padStart(2, '0')}:${String(Math.floor(+m[2] / 15) * 15).padStart(2, '0')}` : ''; };
const monRappel = tk => (window.EQ_MODE && moiUid() && tk && tk.rappels && tk.rappels[moiUid()]) || '';
const rappelsOuverts = () => !!(window.EQ_MODE && window.EQ && moiUid() && !sync.readOnly && !estProprio());
// iPhone ou iPad dans Safari : les notifications n'existent que depuis l'icône de l'écran d'accueil
const rappelIOSIcone = () => typeof IOS !== 'undefined' && IOS && !depuisIcone();

function rappelChamp(tk) {
  if (!rappelsOuverts()) return '';
  const v = monRappel(tk);
  const note = rappelIOSIcone()
    ? `Sur iPhone, les rappels arrivent seulement si EquiValdi est sur l'écran d'accueil. <button type="button" class="link" data-act="tuto-iphone">Voir comment</button>`
    : "Facultatif. Une notification sur ton téléphone à cette heure-là (au quart d'heure près), si la tâche n'est pas encore faite. Rien que pour toi.";
  return fld('Me rappeler à', `<div style="display:flex;gap:8px;align-items:center">${inp('f_rappel', v, 'type="time" step="900"')}${v ? '<button type="button" class="link" data-act="rappel-vider">Retirer</button>' : ''}</div>`, note);
}
ACT['rappel-vider'] = () => { const i = $('#f_rappel'); if (i) { i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); } };

// à l'enregistrement : met à jour tk et dit s'il faut activer les notifications (heure choisie) ou non
function rappelLire(tk) {
  const i = $('#f_rappel');
  if (!i || !rappelsOuverts()) return null;
  const uid = moiUid(), h = quart(i.value);
  const r = Object.assign({}, tk.rappels || {});
  if (h) r[uid] = h; else delete r[uid];
  tk.rappels = r;
  tk.rappelH = [...new Set(Object.values(r).filter(Boolean))].sort();
  return h || null;
}
// juste après l'appui sur Enregistrer (un geste : le téléphone peut demander l'autorisation)
function rappelActiver(h, tk) {
  if (!window.EQ || !EQ.activerRappels) return;
  const e = tk ? tacheEtat(tk) : null;
  const pasAujourdhui = e && (e.done || (tk.freq === 'une' && e.due && e.due > todayISO()));
  const quand = pasAujourdhui ? ` (pas aujourd'hui : elle n'est pas à faire, le rappel sonnera le jour où elle le sera)` : '';
  if (rappelIOSIcone()) { toast(`Rappel noté pour ${hhmmTxt(h)}. Sur iPhone, il arrivera une fois EquiValdi ajouté à l'écran d'accueil.`); return; }
  EQ.activerRappels().then(() => toast(`Rappel à ${hhmmTxt(h)} : ce téléphone te préviendra${quand}.`))
    .catch(e => toast(e && e.message === 'ios-icone' ? "Ce navigateur ne reçoit pas les notifications. Sur iPhone, ouvre EquiValdi depuis l'écran d'accueil."
      : eqMsg(e, "Les notifications n'ont pas pu être activées. Réessaie dans un moment."), { danger: true }));
}

// Réglages : l'état sur ce téléphone, et un bouton pour (ré)activer
function rappelsReglagesHtml() {
  if (!rappelsOuverts()) return '';
  const mes = taches().filter(tk => monRappel(tk));
  const liste = mes.length ? `${mes.length} ${pl(mes.length, 'tâche', 'tâches')} avec un rappel : ${mes.slice(0, 3).map(tk => `${tk.titre} (${hhmmTxt(monRappel(tk))})`).join(', ')}${mes.length > 3 ? '…' : ''}.`
    : "Aucun rappel pour l'instant : ouvre une tâche et choisis « Me rappeler à ».";
  const etat = rappelIOSIcone() ? `<button type="button" class="btn small" data-act="tuto-iphone">Ajouter à l'écran d'accueil</button>`
    : `<button type="button" class="btn small" data-act="rappels-activer" id="rapBtn">Activer sur ce téléphone</button><button type="button" class="btn small" data-act="rappels-essai">Envoyer une notification d'essai</button>`;
  setTimeout(majRappelsEtat, 0);
  return section('Rappels des tâches', `<p style="margin:0">${esc(liste)}</p><div class="btnrow" style="margin-top:8px">${etat}</div>
    <p class="note" id="rapEtat">${rappelIOSIcone() ? "Sur iPhone, les rappels n'arrivent que si EquiValdi est ouvert depuis l'icône de l'écran d'accueil." : 'Chaque téléphone qui doit sonner s\'active une fois.'}</p>`);
}
ACT['rappels-activer'] = () => {
  if (!window.EQ) return;
  EQ.activerRappels().then(() => { toast('Ce téléphone recevra tes rappels.'); majRappelsEtat(); })
    .catch(e => toast(e && e.message === 'ios-icone' ? 'Ce navigateur ne reçoit pas les notifications.' : eqMsg(e, "Les notifications n'ont pas pu être activées."), { danger: true }));
};
ACT['rappels-essai'] = (d, el) => {
  if (!window.EQ || !EQ.notifEssai) return;
  if (el) el.disabled = true;
  EQ.notifEssai().then(r => {
    if (el && el.isConnected) el.disabled = false;
    if (r.envoyes) toast(`Essai envoyé à ${r.envoyes} ${pl(r.envoyes, 'appareil', 'appareils')} : la notification arrive dans quelques secondes.`);
    else toast(`Aucun appareil n'a accepté l'essai (${(r.refus || []).join(', ')}). Touche « Activer sur ce téléphone », puis réessaie.`, { danger: true });
  }, e => { if (el && el.isConnected) el.disabled = false; toast(eqMsg(e, "L'essai n'a pas pu partir."), { danger: true }); });
};
function majRappelsEtat() {
  const b = $('#rapBtn');
  if (!b || !window.EQ || !EQ.rappelsActifs) return;
  EQ.rappelsActifs().then(ok => { if (ok && b.isConnected) { b.textContent = 'Activés sur ce téléphone ✓'; b.disabled = true; } });
}

// une notification touchée : la tâche s'ouvre (au démarrage avec ?tache=…, ou appli déjà ouverte)
function ouvrirTacheRappel(id) {
  if (!id) return;
  const essai = (n = 0) => {
    if (get('taches', id)) { nav.stack = []; ACT.tab({ tab: 'accueil' }); formTache(id); return; }
    if (n < 20) setTimeout(() => essai(n + 1), 500);   // le carnet arrive encore
  };
  essai();
}
(() => {
  try {
    const u = new URL(location.href), id = u.searchParams.get('tache');
    if (id) { u.searchParams.delete('tache'); history.replaceState(null, '', u.pathname + u.search + u.hash); window.addEventListener('eq-ecurie', () => ouvrirTacheRappel(id), { once: true }); }
  } catch (e) { /* adresse illisible : rien à ouvrir */ }
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', ev => {
    const d = ev.data || {};
    if (d.type === 'ouvrir') { try { ouvrirTacheRappel(new URL(d.url, location.href).searchParams.get('tache')); } catch (e) { /* rien */ } }
  });
})();
