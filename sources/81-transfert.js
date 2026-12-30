/* ----- Départ d'un cheval (17 décembre 2026) -----
   Dans la fiche du cheval, rubrique « Départ du cheval » :
   - Transférer : vers une de mes écuries (copie directe) ou vers une autre écurie EquiValdi (code de 8 caractères,
     valable 30 jours). Identité, ration, pesées, documents, soins, concours et séances suivent ; le séjour dans
     les prés, les tâches, consignes et messages restent à l'écurie. Ici, le cheval passe en archive.
   - Retirer : supprime la fiche et son historique.
   Chaque action demande une confirmation (second appui). Côté arrivée : Chevaux › « Recevoir un cheval ». */
const COLS_CHEVAL = ['soins', 'concours', 'seances'];
const peutGererChevaux = () => !sync.readOnly && !estProprio() && !estCavalier();

function paquetCheval(hid) {
  const h = clone(cheval(hid));
  // ce qui ne vaut que dans cette écurie : compte du propriétaire, pension, archive
  ['propUid', 'pension', 'archive', 'transfere', 'creePar', 'maj'].forEach(k => delete h[k]);
  const elements = [];
  COLS_CHEVAL.forEach(col => list(col).filter(o => o.horseId === hid).forEach(o => {
    const d = clone(o);
    ['activite', 'cavalierUid', 'creePar', 'maj'].forEach(k => delete d[k]);
    elements.push({ col, data: d });
  }));
  return { cheval: h, elements };
}
const resumePaquet = p => {
  const n = c => p.elements.filter(e => e.col === c).length;
  const bouts = [[n('soins'), pl(n('soins'), 'soin')], [n('concours'), pl(n('concours'), 'concours', 'concours')], [n('seances'), pl(n('seances'), 'séance')]].filter(x => x[0]).map(x => `${x[0]} ${x[1]}`);
  return bouts.length ? bouts.join(', ') : 'pas encore de soin, concours ni séance';
};

// rubrique en bas de la fiche
function departChevalHtml(h) {
  if (!peutGererChevaux()) return '';
  const row = (act, icn, t, s) => `<button type="button" class="row" data-act="${act}" data-id="${h.id}">${lead(icn)}<div class="row-main"><div class="row-t">${t}</div><div class="row-s">${s}</div></div><span class="row-end">${ic('next', 'sm')}</span></button>`;
  const tr = window.EQ_MODE && window.EQ ? row('cheval-transferer', 'move', 'Transférer vers une autre écurie', 'Vendu, en pension ailleurs… Son carnet le suit dans EquiValdi.') : '';
  return section('Départ du cheval', `<div class="list">${tr}${row('cheval-retirer', 'trash', "Retirer de l'écurie", 'Supprimer la fiche et tout son historique')}</div>`);
}

// ---------- Retirer ----------
ACT['cheval-retirer'] = d => {
  const h = cheval(d.id);
  if (!h || !peutGererChevaux()) return;
  const p = paquetCheval(h.id);
  let arme = false;
  openSheet(`Retirer ${h.nom}`, `<div class="box danger"><div class="issue danger">${ic('alert', 'sm')}<span><b>${esc(h.nom)}</b> et tout son historique seront supprimés : ${esc(resumePaquet(p))}, pesées, documents et séjours au pré. C'est définitif.</span></div></div>
    <p class="note">Les tâches liées à ${esc(h.nom)} sont gardées, sans cheval. Les crottins gagnés avec ses soins et séances disparaissent avec eux.</p>
    <p class="note"><b>Pour garder une trace</b>, archive-le plutôt : la fiche reste consultable et ne compte plus dans tes chevaux.${window.EQ_MODE ? ' Pour qu\'il garde son carnet dans sa nouvelle écurie, choisis « Transférer ».' : ''}</p>
    <div class="btnrow"><button type="button" class="btn small" data-act="cheval-archiver" data-id="${h.id}">${ic('download', 'sm')}Archiver plutôt</button></div>`, {
    submit: `Retirer ${h.nom}`, local: false,
    onSubmit: () => {
      const b = $('#sfOk');
      if (!arme) { arme = true; b.textContent = 'Confirmer : tout supprimer'; b.classList.add('armed'); return false; }
      deleteHorse(h.id);
      return true;
    }
  });
};
ACT['cheval-archiver'] = d => {
  const h = cheval(d.id);
  if (!h) return;
  closeSheet();
  put('chevaux', Object.assign(clone(h), { archive: true }));
  const t = topView();
  if (t && t.view === 'cheval' && t.id === h.id) nav.stack.pop();
  render();
  toast(`${h.nom} archivé : retrouve-le dans Chevaux › Archives.`);
};

// ---------- Transférer ----------
ACT['cheval-transferer'] = d => {
  const h = cheval(d.id);
  if (!h || !peutGererChevaux() || !window.EQ) return;
  const ouv = ecurieOuverte() || {};
  const miennes = (EQ.ecuries || []).filter(e => e.id !== ouv.id && (e.role === 'gerante' || e.role === 'equipe'));
  const opts = miennes.map(e => ({ v: e.id, l: e.nom || 'Écurie' })).concat([{ v: '_code', l: 'Une autre écurie (avec un code)' }]);
  const p = paquetCheval(h.id);
  let arme = false;
  openSheet(`Transférer ${h.nom}`, `${grp('Vers quelle écurie ?', chips('dest', opts, miennes.length ? [] : ['_code']))}
    <p class="note" id="trHint">${miennes.length ? "Une de tes écuries : le cheval y est ajouté tout de suite." : ''} Une autre écurie : tu reçois un code à lui transmettre ; elle le tape dans Chevaux › « Recevoir un cheval » (valable 30 jours).</p>
    <div class="box"><p style="margin:0"><b>Ce qui part avec ${esc(h.nom)} :</b> identité, photo, ration, pesées, documents, ${esc(resumePaquet(p))}.</p>
    <p class="note" style="margin:6px 0 0">Restent ici : les séjours au pré, les tâches, consignes et messages, le propriétaire inscrit et la pension. Ici, ${esc(h.nom)} passe en archive.</p></div>`, {
    submit: 'Transférer', local: true,
    onMount: f => f.addEventListener('chipchange', () => { arme = false; const e = $('#sfErr'); if (e) e.hidden = true; const b = $('#sfOk'); if (b) { b.textContent = 'Transférer'; b.classList.remove('armed'); } }),
    onSubmit: f => {
      const dest = chipVal(f, 'dest');
      if (!dest) return "Choisis l'écurie qui accueille le cheval.";
      const b = $('#sfOk');
      if (!arme) {
        arme = true; b.classList.add('armed');
        b.textContent = dest === '_code' ? `Confirmer : créer le code pour ${h.nom}` : `Confirmer : vers ${(miennes.find(e => e.id === dest) || {}).nom || 'cette écurie'}`;
        return false;
      }
      const archiver = () => { put('chevaux', Object.assign(clone(cheval(h.id) || h), { archive: true, transfere: { le: Date.now(), vers: dest === '_code' ? '' : ((miennes.find(e => e.id === dest) || {}).nom || '') } })); const t = topView(); if (t && t.view === 'cheval' && t.id === h.id) nav.stack.pop(); render(); };
      if (dest === '_code') return envoi(EQ.creerTransfert(p), r => { archiver(); codeTransfertSheet(h, r); }, "Le transfert n'a pas pu être préparé : vérifie ta connexion, puis réessaie.");
      return envoi(EQ.transfererVersMienne(p, dest), r => { closeSheet(); archiver(); toast(`${h.nom} est maintenant dans ${r.nom || 'ton autre écurie'}. Ici, il passe en archive.`); }, "Le transfert n'a pas pu se faire : vérifie ta connexion, puis réessaie.");
    }
  });
};
function codeTransfertSheet(h, r) {
  const fin = new Date(r.expire).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  const txt = `Voici le code pour recevoir ${h.nom} dans EquiValdi : ${r.code}\nDans l'appli : Chevaux › « Recevoir un cheval ». Valable jusqu'au ${fin}.`;
  openSheet(`Code de transfert de ${h.nom}`, `<p>Transmets ce code à l'écurie qui accueille ${esc(h.nom)}. Elle le tape dans <b>Chevaux › « Recevoir un cheval »</b>.</p>
    <p class="code-transfert" style="font:700 32px/1.2 var(--mono,monospace);letter-spacing:.08em;text-align:center;margin:14px 0">${esc(r.code)}</p>
    <p class="note">Valable jusqu'au ${esc(fin)}, une seule fois. Ici, ${esc(h.nom)} est archivé : tu peux le ressortir des archives si le transfert ne se fait pas.</p>`, {
    submit: 'Envoyer le code', local: true,
    onSubmit: () => { partager(txt).then(x => { if (x === 'copie') toast('Message copié : colle-le dans un SMS ou un e-mail.'); }); return false; }
  });
}

// ---------- Recevoir ----------
ACT['cheval-recevoir'] = () => {
  if (!window.EQ || !peutGererChevaux()) return;
  openSheet('Recevoir un cheval', `<p>L'écurie qui te confie le cheval t'a donné un code de 8 caractères.</p>
    ${fld('Code de transfert', inp('f_trcode', '', 'autocomplete="off" autocapitalize="characters" placeholder="ABCD-2345" style="text-transform:uppercase;letter-spacing:.06em"'))}`, {
    submit: 'Voir le cheval', local: true, focus: '#f_trcode',
    onSubmit: () => envoi(EQ.lireTransfert(val('f_trcode')), t => recevoirSheet(t), "Le code n'a pas pu être vérifié : vérifie ta connexion, puis réessaie.")
  });
};
function recevoirSheet(t) {
  // le carnet vient d'une autre écurie : nettoyé avant d'être affiché ou enregistré
  t = saine(clone(t));
  if (!t.cheval || !idOk(t.cheval.id)) { closeSheet(); toast('Ce transfert est illisible : demande un nouveau code.', { danger: true }); return false; }
  t.elements = (t.elements || []).filter(e => e && COLS_CHEVAL.includes(e.col) && e.data && idOk(e.data.id));
  const h = t.cheval || {}, ouv = ecurieOuverte() || {};
  const limite = !premium() && chevauxActifs() >= ABO.chevaux;
  let arme = false;
  openSheet(`Recevoir ${h.nom || 'le cheval'}`, `<p><b>${esc(h.nom || 'Cheval')}</b>${t.deNom ? ` arrive de ${esc(t.deNom)}` : ''}${t.parNom ? ` (transfert par ${esc(t.parNom)})` : ''}.</p>
    <div class="box"><p style="margin:0">Avec lui : identité, ration, pesées, documents, ${esc(resumePaquet(t))}.</p></div>
    ${limite ? `<div class="box warn"><div class="issue warn">${ic('alert', 'sm')}<span>La version gratuite compte ${ABO.chevaux} chevaux au plus : avec ${esc(h.nom || 'ce cheval')}, l'écurie passera en lecture seule jusqu'à un abonnement, ou jusqu'à ce que tu archives un cheval.</span></div></div>` : ''}`, {
    submit: `Ajouter à ${ouv.nom || "l'écurie"}`, local: false,
    onSubmit: () => {
      const b = $('#sfOk');
      if (!arme) { arme = true; b.classList.add('armed'); b.textContent = `Confirmer : ajouter ${h.nom || 'le cheval'}`; return false; }
      if (cheval(h.id)) return 'Ce cheval est déjà dans cette écurie.';
      return envoi(EQ.transfertRecu(t.code), () => {
        put('chevaux', Object.assign({}, h, { recuLe: Date.now(), recuDe: t.deNom || '' }));
        t.elements.forEach(e => { if (COLS_CHEVAL.includes(e.col) && e.data && e.data.id && !get(e.col, e.data.id)) put(e.col, e.data); });
        closeSheet();
        render();
        toast(`${h.nom || 'Le cheval'} est arrivé, avec tout son carnet.`);
        setTimeout(() => push('cheval', { id: h.id, sub: 'fiche' }), 60);
      }, "Le cheval n'a pas pu être ajouté : vérifie ta connexion, puis réessaie.");
    }
  });
}
