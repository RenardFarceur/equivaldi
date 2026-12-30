
/* ---------- Prés : rotation, repos, entretien ---------- */
/* Surface par cheval dans un pré occupé ; sous le minimum choisi dans les réglages, le pré est signalé chargé */
const haTxt = v => v >= 1 ? `${num(v, v >= 10 ? 0 : 1)} ha` : `${num(Math.round(v * 100), 0)} ares`;
const haParCheval = (p, s) => `${haTxt(p.surface / s.horses.length)} par cheval`;
const preCharge = (p, s) => { const m = cfg().haMin; return !!(m && s.occupe && !s.sansRotation && p.surface > 0 && s.horses.length && p.surface / s.horses.length < m - 1e-9); };
function statusPill(s) {
  if (s.sansRotation) return `<span class="pill sable">${s.occupe ? 'Occupée' : 'Libre'}</span>`;
  if (s.occupe) return s.over ? '<span class="pill warn">À changer</span>' : '<span class="pill hay">En pâture</span>';
  if (s.jamais) return '<span class="pill info">Libre</span>';
  return s.pret ? '<span class="pill ok">Prêt</span>' : '<span class="pill">Au repos</span>';
}
function pcard({ p, s }, detail = false) {
  const sub = s.sansRotation ? [typeEspace(p).label, p.surface ? `${num(p.surface, 2)} ha` : ''].filter(Boolean).join(' · ')
    : (p.surface ? `${num(p.surface, 2)} ha` : 'Surface non renseignée') + (s.occupe && p.surface && s.horses.length ? ` · ${preCharge(p, s) ? `<b class="charge">${haParCheval(p, s)}</b>` : haParCheval(p, s)}` : '');
  const inner = `<div class="row-main"><div class="row-t">${esc(p.nom)} ${exTag(p)}</div><div class="row-s">${sub}</div></div>${statusPill(s)}`;
  const head = detail ? `<div class="pcard-h">${inner}</div>` : `<button type="button" class="pcard-h" data-act="open-pre" data-id="${p.id}">${inner}</button>`;
  if (s.sansRotation) {
    // piste, carrière : on suit seulement qui y est, sans repos ni durée de pâture
    if (s.occupe) return `<article class="pcard">${head}
      <div class="pnums"><span class="big">${s.days}</span><span class="unit">${pl(s.days, 'jour')} ${p.type === 'piste' ? 'sur la piste' : 'en carrière'}</span></div>
      <div class="wrap">${s.horses.map(id => hchip(cheval(id))).join('')}</div>
      ${suiviBoutons(p, s)}
      <button type="button" class="btn small" data-act="move-from" data-id="${p.id}">${ic('move', 'sm')}Déplacer</button></article>`;
    return `<article class="pcard">${head}<p class="note">Pas de temps de repos ni de pâture à suivre ici.</p>
      <button type="button" class="btn small" data-act="move-to" data-id="${p.id}">${ic('plus', 'sm')}Y mettre des chevaux</button></article>`;
  }
  if (s.occupe) {
    const pct = Math.min(100, Math.round(s.days / s.max * 100));
    return `<article class="pcard">${head}
      <div class="pnums"><span class="big">${s.days}</span><span class="unit">${pl(s.days, 'jour')} de pâture · max ${s.max}</span></div>
      <div class="gauge graze${s.over ? ' over' : ''}" role="img" aria-label="${s.days} jours de pâture sur ${s.max}"><i style="width:${pct}%"></i></div>
      <div class="wrap">${s.horses.map(id => hchip(cheval(id))).join('')}</div>
      ${suiviBoutons(p, s)}
      <button type="button" class="btn small" data-act="move-from" data-id="${p.id}">${ic('move', 'sm')}Déplacer</button></article>`;
  }
  const add = `<button type="button" class="btn small" data-act="move-to" data-id="${p.id}">${ic('plus', 'sm')}Y mettre des chevaux</button>`;
  if (s.jamais) return `<article class="pcard">${head}<p class="note">Pas encore pâturé dans le carnet.</p>${add}</article>`;
  const pct = Math.min(100, Math.round(s.repos / s.cible * 100));
  return `<article class="pcard">${head}
    <div class="pnums"><span class="big">${s.repos}</span><span class="unit">${pl(s.repos, 'jour')} de repos · objectif ${s.cible}</span></div>
    <div class="gauge" role="img" aria-label="${s.repos} jours de repos sur ${s.cible}"><i style="width:${pct}%"></i></div>${add}</article>`;
}
const col = html => `<div style="display:flex;flex-direction:column;gap:12px">${html}</div>`;

VIEWS.pres = () => {
  // la carte du plan (3D ou vue de dessus), ou la liste des prés
  const vue = (ui.presVue || (window.EQ_MODE && premium() ? 'carte' : 'liste')) === 'carte' ? 'carte' : 'liste';
  const seg = segCtl('presVue', [['carte', premium() ? 'Carte' : `${ic('lock', 'sm')}Carte`], ['liste', 'Liste']], vue);
  // la carte est réservée aux écuries abonnées : sinon, aperçu flouté et de quoi s'abonner
  // une écurie sans carte (elle se crée à partir d'un plan) voit l'invitation à la créer
  if (vue === 'carte') return { title: 'Prés', eyebrow: 'Carte des prés', html: seg + (!premium() ? carteVerrouHtml() : prepPlan('ecurie') ? carteHtml() : carteAFaireHtml()), fab: menuPres, fabLabel: 'Ajouter' };
  if (!pres().length) return { title: 'Prés', eyebrow: 'Rotation de pâture', html: seg + emptyH('Aucun pré', 'Ajoute tes parcelles avec le bouton +, ou relie-les depuis la carte. Le carnet comptera les jours de pâture et de repos de chacune.'), fab: () => formPre(null), fabLabel: 'Nouveau pré' };
  return { title: 'Prés', eyebrow: 'Rotation de pâture', html: seg + presListe(), fab: menuPres, fabLabel: 'Ajouter' };
};
/* La liste : prés en rotation (pâture, prêts, repos), puis piste et carrière, puis le box */
function presListe() {
  const ps = paturages().map(p => ({ p, s: preStatus(p) }));
  const esp = pres().filter(sansRotation).map(p => ({ p, s: preStatus(p) }));
  const occ = ps.filter(x => x.s.occupe).sort((a, b) => b.s.days - a.s.days);
  const prets = ps.filter(x => !x.s.occupe && x.s.pret).sort((a, b) => (b.s.repos ?? -1) - (a.s.repos ?? -1));
  const repos = ps.filter(x => !x.s.occupe && !x.s.pret).sort((a, b) => (b.s.repos / b.s.cible) - (a.s.repos / a.s.cible));
  const surf = ps.reduce((a, x) => a + (Number(x.p.surface) || 0), 0);
  let html = `<div class="stats">
    <div class="stat"><b>${occ.length}</b><span>${pl(occ.length, 'pré occupé', 'prés occupés')}</span></div>
    <div class="stat"><b>${prets.length}</b><span>${pl(prets.length, 'prêt', 'prêts')} à pâturer</span></div>
    <div class="stat"><b>${num(surf, 1)}</b><span>ha au total</span></div></div>`;
  if (occ.length) html += section('En pâture', col(occ.map(x => pcard(x)).join('')));
  if (prets.length) html += section('Prêts à pâturer', col(prets.map(x => pcard(x)).join('')));
  if (repos.length) html += section('Au repos', col(repos.map(x => pcard(x)).join('')));
  if (esp.length) {
    const types = new Set(esp.map(x => x.p.type));
    html += section(types.size > 1 ? 'Piste et carrière' : typeEspace(esp[0].p).label, col(esp.map(x => pcard(x)).join('')));
  }
  const box = chevaux().filter(h => !openPlace(h.id));
  if (box.length) html += section('Au box', `<div class="list"><div class="row">${lead('barn')}<div class="row-main"><div class="wrap">${box.map(hchip).join('')}</div></div><button type="button" class="btn small" data-act="new" data-what="move">Placer</button></div></div>`);
  const arch = list('pres').filter(p => p.archive).sort(byName);
  if (arch.length) html += `<div class="sec"><button type="button" class="link" data-act="toggle-arch-pres" style="align-self:flex-start">${ui.showArchPres ? 'Masquer' : 'Afficher'} les prés archivés (${arch.length})</button>${ui.showArchPres ? `<div class="list">${arch.map(p => `<button type="button" class="row" data-act="open-pre" data-id="${p.id}">${lead('fence')}<div class="row-main"><div class="row-t">${esc(p.nom)}</div></div></button>`).join('')}</div>` : ''}</div>`;
  return html;
}
ACT['toggle-arch-pres'] = () => { ui.showArchPres = !ui.showArchPres; saveUi(); render(); };

VIEWS.pre = p => {
  const pre = get('pres', p.id);
  if (!pre) return { title: 'Pré', html: empty('Pré introuvable', 'Ce pré a été supprimé.') };
  const s = preStatus(pre), t = todayISO(), yr = t.slice(0, 4);
  const segs = segments(pre.id).slice().reverse();
  let html = pcard({ p: pre, s }, true);
  html += s.sansRotation ? `<div class="stats">
    <div class="stat"><b>${joursPatures(pre.id, yr + '-01-01')}</b><span>jours occupés en ${yr}</span></div></div>`
    : `<div class="stats">
    <div class="stat"><b>${joursPatures(pre.id, yr + '-01-01')}</b><span>jours pâturés en ${yr}</span></div>
    <div class="stat"><b>${s.cible}</b><span>jours de repos visés</span></div>
    <div class="stat"><b>${s.max}</b><span>jours de pâture max</span></div></div>`;
  html += suiviSection(pre);   // eau et foin (79-eau-foin.js)
  const tks = tachesTriees(tk => tk.preId === pre.id);
  html += section('Tâches', tks.length ? tachesListe(tks) : "<p class=\"note\">Crottins, clôture, abri… Ajoute les tâches de ce pré : chacun les coche quand c'est fait.</p>",
    sync.readOnly ? '' : `<button type="button" class="link" data-act="new" data-what="tache" data-pid="${pre.id}">${ic('plus', 'sm')}Ajouter</button>`);
  const ents = list('entretiens').filter(e => e.preId === pre.id).sort((a, b) => b.date.localeCompare(a.date));
  html += section('Entretien', ents.length ? `<div class="list">${ents.map(e =>
    `<button type="button" class="row" data-act="edit-entretien" data-id="${e.id}">${lead('tool')}<div class="row-main"><div class="row-t">${esc(tv(e.type))}</div><div class="row-s">${esc([dFull(e.date), e.notes].filter(Boolean).join(' · '))}</div></div></button>`).join('')}</div>`
    : '<p class="note">Hersage, fauche des refus, amendement, clôtures… Note-les avec le bouton +.</p>',
    `<button type="button" class="link" data-act="new" data-what="entretien" data-pid="${pre.id}">${ic('plus', 'sm')}Ajouter</button>`);
  html += section('Historique de pâture', segs.length ? `<div class="list">${segs.map(g =>
    `<div class="row">${lead(g.open ? 'leaf' : 'clock')}<div class="row-main"><div class="row-t">${dShort(g.a)} → ${g.open ? "aujourd'hui" : dShort(g.b)}</div><div class="row-s">${esc([...g.horses].map(hNom).join(', '))}</div></div><span class="row-end num">${nJ(diffDays(g.a, g.b))}</span></div>`).join('')}</div>`
    : "<p class=\"note\">Aucun passage enregistré pour l'instant.</p>");
  if (pre.notes) html += `<div class="card"><div class="eyebrow">Notes</div><div style="white-space:pre-wrap">${esc(pre.notes)}</div></div>`;
  html += `<div class="btnrow"><button type="button" class="btn" data-act="edit-pre" data-id="${pre.id}">${ic('edit', 'sm')}Modifier le pré</button></div>`;
  const eyebrow = [sansRotation(pre) ? typeEspace(pre).label : '', pre.surface ? `${num(pre.surface, 2)} ha` : '', pre.archive ? 'archivé' : ''].filter(Boolean).join(' · ') || 'Pré';
  // étiquette à fixer à l'entrée du pré (73-etiquettes.js)
  html += `<div class="list"><button type="button" class="row" data-act="etiquettes" data-genre="pres" data-id="${pre.id}">${lead('qr')}<div class="row-main"><div class="row-t">Étiquette du pré</div><div class="row-s">Avec un QR code, à fixer à l'entrée</div></div><span class="row-end">${ic('next', 'sm')}</span></button></div>`;
  return { title: pre.nom, eyebrow, html, fab: () => formEntretien(null, { pid: pre.id }), fabLabel: 'Ajouter un entretien' };
};

function menuPres() {
  const mi = (what, icon, t, s) => `<button type="button" class="row" data-act="new" data-what="${what}">${lead(icon)}<div class="row-main"><div class="row-t">${t}</div><div class="row-s">${s}</div></div></button>`;
  openSheet('Prés', `<div class="list">
    ${mi('move', 'move', 'Déplacer des chevaux', 'Changer de pré ou rentrer au box')}
    ${mi('entretien', 'tool', 'Entretien de pré', 'Hersage, fauche des refus, clôtures…')}
    ${mi('pre', 'fence', 'Nouveau pré', 'Ajouter une parcelle')}</div>`);
}

function formMove(pre = {}) {
  const hs = chevaux(), ps = pres();
  if (!hs.length) { toast("Ajoute d'abord un cheval."); formCheval(null); return; }
  if (!ps.length) { toast("Ajoute d'abord un pré."); formPre(null); return; }
  let dest = pre.to || null, sel = [];
  if (pre.from) {
    sel = list('places').filter(x => x.preId === pre.from && !x.fin).map(x => x.horseId);
    const nx = prePret(pre.from);
    if (!dest && nx) dest = nx.p.id;
  }
  if (pre.hid) sel = [pre.hid];
  const destOpts = ps.filter(p => p.id !== pre.from).map(p => {
    const s = preStatus(p);
    const sub = s.sansRotation ? `${enBas(typeEspace(p).label)} · ${s.occupe ? 'occupée' : $t('libre')}`
      : s.occupe ? `occupé · ${nJ(s.days)}` : s.jamais ? $t('libre') : `repos ${nJ(s.repos)}${s.pret ? ' · prêt' : ''}`;
    return { v: p.id, html: `<span class="two"><span>${esc(p.nom)}</span><small>${esc(sub)}</small></span>` };
  });
  destOpts.push({ v: '__box', html: `${ic('barn', 'sm')}<span>Box / écurie</span>` });
  const from = pre.from ? get('pres', pre.from) : null;
  const body = `
    ${from ? `<p class="note">Depuis <b>${esc(from.nom)}</b></p>` : ''}
    ${grp('Vers', chips('dest', destOpts, dest ? [dest] : []))}
    ${grp('Chevaux', chips('h', horseOpts(hs, h => horseWhere(h.id).txt), sel, { multi: true }) + (hs.length > 2 ? '<button type="button" class="link" data-act="all-h" style="align-self:flex-start">Tout le monde</button>' : ''))}
    ${fld('Date', inp('f_date', todayISO(), 'type="date" required'), 'Change la date si le déplacement a eu lieu avant.')}`;
  openSheet('Déplacer des chevaux', body, {
    submit: 'Déplacer',
    onSubmit: f => {
      const d = chipVal(f, 'dest');
      if (!d) return 'Choisis où vont les chevaux.';
      const hids = chipVals(f, 'h');
      if (!hids.length) return 'Choisis au moins un cheval.';
      const date = val('f_date');
      if (!validISO(date)) return 'Indique la date.';
      if (date > todayISO()) return 'La date ne peut pas être dans le futur.';
      const preId = d === '__box' ? null : d;
      const r = moveHorses(hids, preId, date);
      if (r.err) return r.err;
      const destName = preId ? get('pres', preId).nom : 'au box';
      toast(`${hids.length > 1 ? hids.length + ' chevaux' : hNom(hids[0])} → ${destName}`, { undo: r.undo });
    }
  });
}
ACT['move-from'] = d => formMove({ from: d.id });
ACT['move-to'] = d => formMove({ to: d.id });

function formPre(id, pre = {}, opts = {}) {
  const ex = id ? get('pres', id) : null;
  if (id && !ex) return;
  const p = ex ? clone(ex) : Object.assign({ nom: '' }, pre);
  const C = cfg();
  const body = `
    ${grp('Type', chips('type', TYPES_ESPACE.map(t => ({ v: t.id, l: t.label })), p.type || 'pre'), 'Piste et carrière : on suit qui y est, sans temps de repos ni de pâture.')}
    ${fld('Nom', inp('f_nom', p.nom, 'required autocomplete="off" autocapitalize="sentences" placeholder="ex. Pré du bas"'))}
    ${fld('Surface (ha)', inp('f_surf', p.surface != null ? decTxt(p.surface) : '', numAttr + ' placeholder="ex. 1,5"'))}
    <div id="w_rot"${sansRotation(p) ? ' hidden' : ''}><div class="grid2">${fld('Repos visé (jours)', inp('f_repos', p.repos, `inputmode="numeric" autocomplete="off" placeholder="${C.repos}"`))}${fld('Pâture max (jours)', inp('f_pat', p.paturage, `inputmode="numeric" autocomplete="off" placeholder="${C.paturage}"`))}</div>
    <p class="hint">Laisse vide pour garder les valeurs des réglages : ${C.repos} jours de repos, ${C.paturage} jours de pâture.</p></div>
    ${zonesOpts(p).length ? grp('Sur la carte', chips('carte', zonesOpts(p), (p.carte || (p.id && zoneDuPre(p))) ? [p.carte || zoneDuPre(p)] : [], { optional: true }), "Le numéro de la parcelle sur le plan (ou la piste, la carrière).") : ''}
    ${fld('Notes', area('f_notes', p.notes, 'rows="3" placeholder="Abreuvoir, abri, type d\'herbe, clôture…"'))}
    ${ex ? `<label class="check"><input type="checkbox" id="f_arch"${p.archive ? ' checked' : ''}> Archiver ce pré</label>` : ''}`;
  openSheet(ex ? 'Modifier' : 'Nouveau pré', body, {
    focus: ex || p.nom ? null : '#f_nom',
    onMount: f => f.addEventListener('chipchange', e => { if (e.detail.name === 'type') $('#w_rot').hidden = (chipVal(f, 'type') || 'pre') !== 'pre'; }),
    onSubmit: f => {
      const nom = val('f_nom');
      if (!nom) return 'Indique le nom du pré.';
      const surface = parseNum(val('f_surf'));
      if (val('f_surf') && (surface == null || surface <= 0)) return 'La surface doit être un nombre positif, en hectares.';
      const repos = parseNum(val('f_repos')), pat = parseNum(val('f_pat'));
      if ((val('f_repos') && (repos == null || repos < 1)) || (val('f_pat') && (pat == null || pat < 1))) return "Les durées doivent être d'au moins 1 jour.";
      const type = chipVal(f, 'type') || 'pre';
      Object.assign(p, { type, nom, surface, repos: type === 'pre' && repos ? Math.round(repos) : null, paturage: type === 'pre' && pat ? Math.round(pat) : null, notes: val('f_notes') });
      if (document.querySelector('[data-chips="carte"]')) {
        p.carte = chipVal(f, 'carte');
        // une parcelle du plan ne va qu'à un seul espace
        if (p.carte) list('pres').filter(o => o.id !== p.id && o.carte === p.carte).forEach(o => put('pres', Object.assign({}, o, { carte: null })));
      }
      if (ex) p.archive = $('#f_arch').checked;
      const saved = put('pres', p);
      toast(ex ? `${nom} ${type === 'pre' ? 'enregistré' : 'enregistrée'}` : `${nom} ${type === 'pre' ? 'ajouté' : 'ajoutée'}`);
      if (opts.apres) opts.apres(saved);
    },
    onDelete: ex ? () => deletePre(id) : null,
    delConfirm: 'Supprimer aussi son historique ?'
  });
}
function deletePre(id) {
  const p = get('pres', id);
  ['places', 'entretiens'].forEach(k => list(k).filter(o => o.preId === id).forEach(o => del(k, o.id)));
  list('taches').filter(tk => tk.preId === id).forEach(tk => put('taches', Object.assign({}, tk, { preId: null })));
  del('pres', id);
  const t = topView();
  if (t && t.view === 'pre' && t.id === id) nav.stack.pop();
  render();
  toast(`${p ? p.nom : 'Pré'} supprimé`);
}
ACT['edit-pre'] = d => formPre(d.id);

function formEntretien(id, pre = {}) {
  const ex = id ? get('entretiens', id) : null;
  if (id && !ex) return;
  const ps = pres(true).filter(p => !p.archive || (ex && ex.preId === p.id));
  if (!ps.length) { toast("Ajoute d'abord un pré."); formPre(null); return; }
  const e = ex ? clone(ex) : { preId: pre.pid || (ps.length === 1 ? ps[0].id : null), type: null, date: todayISO() };
  const body = `
    ${grp('Pré', chips('pre', ps.map(p => ({ v: p.id, l: p.nom })), e.preId ? [e.preId] : []))}
    ${grp('Travail', chips('type', ENTRETIENS.map(x => ({ v: x, l: tv(x) })), e.type ? [e.type] : []))}
    ${fld('Date', inp('f_date', e.date, 'type="date" required'))}
    ${fld('Notes', area('f_notes', e.notes, 'rows="2" placeholder="Produit, quantité, prestataire…"'))}`;
  openSheet(ex ? 'Entretien' : 'Entretien de pré', body, {
    onSubmit: f => {
      const preId = chipVal(f, 'pre');
      if (!preId) return 'Choisis le pré.';
      const type = chipVal(f, 'type');
      if (!type) return 'Choisis le travail effectué.';
      const date = val('f_date');
      if (!validISO(date)) return 'Indique la date.';
      put('entretiens', Object.assign(e, { preId, type, date, notes: val('f_notes') }));
      toast('Entretien noté');
    },
    onDelete: ex ? () => { del('entretiens', id); toast('Entretien supprimé'); } : null
  });
}
ACT['edit-entretien'] = d => formEntretien(d.id);
