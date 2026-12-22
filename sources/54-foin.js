
/* ---------- Foin : stock, autonomie, mouvements ---------- */
const balleNom = (id, n = 1) => {
  const b = cfg().balles.find(x => x.id === id);
  const nom = b ? b.nom : (id || 'balle');
  return n > 1 ? plWords(nom) : nom.toLowerCase();
};
function rowFoin(m) {
  const isIn = m.sens === 'in';
  const sub = [dFull(m.date), m.origine, isIn && Number(m.prix) > 0 ? `${num(Number(m.prix), 2)} € la balle` : ''].filter(Boolean).join(' · ');
  return `<button type="button" class="row" data-act="edit-foin" data-id="${m.id}"><span class="lead ${isIn ? 'in' : 'out'}">${ic(isIn ? 'plus' : 'minus')}</span><div class="row-main"><div class="row-t">${isIn ? 'Entrée' : 'Sortie'} · ${esc(m.nb)} ${esc(balleNom(m.balle, m.nb))} ${exTag(m)}</div><div class="row-s">${esc(sub)}</div></div></button>`;
}
VIEWS.foin = () => {
  // deux vues : les balles de foin, et les autres stocks (aliments, litière, produits : 72-stocks.js)
  const seg = segCtl('foinVue', [['foin', 'Foin'], ['stocks', 'Autres stocks']], ui.foinVue === 'stocks' ? 'stocks' : 'foin');
  if (ui.foinVue === 'stocks') return { title: 'Stock', eyebrow: 'Aliments, litière, produits', html: seg + stocksHtml(),
    fab: sync.readOnly ? null : () => (articles().length ? formMvt(null, { sens: 'in' }) : formArticle(null)), fabLabel: 'Entrée de stock' };
  const A = autonomie(), st = A.st, t = todayISO();
  const types = Object.values(st.by).filter(x => !x.orphan || x.n !== 0);
  let html = seg + `<div class="hero"><div class="eyebrow">Stock estimé</div><div><span class="big">${num(st.kg / 1000, 1)}</span><span class="unit"> t de foin</span></div>
    ${types.map(x => `<div class="bale-row" data-key="b-${esc(x.b.id)}"><div class="row-main"><div class="row-t">${esc(x.b.nom)}</div><div class="row-s">≈ ${num(x.poidsMoy, 0)} kg la balle</div></div>
      <span class="big" aria-label="${x.n} en stock">${x.n}</span>
      <button type="button" class="stepbtn out" data-act="foin-out" data-balle="${esc(x.b.id)}" aria-label="Entamer une balle : ${esc(x.b.nom)}">${ic('minus')}</button>
      <button type="button" class="stepbtn" data-act="new" data-what="foin" data-balle="${esc(x.b.id)}" data-sens="in" aria-label="Entrée : ${esc(x.b.nom)}">${ic('plus')}</button></div>`).join('')}
    <p class="note" style="margin-top:6px">Touche − à chaque balle entamée : le carnet en déduit ta consommation réelle.</p></div>`;
  if (A.rate) {
    const jours = Math.floor(A.days), pct = A.besoin ? Math.min(100, Math.round(A.kg / A.besoin * 100)) : 0, ref = balleRef(st);
    const solde = A.solde >= 0
      ? `<span class="pill ok">${ic('check')}Excédent ≈ ${num(A.solde / 1000, 1)} t</span>`
      : `<span class="pill danger">Manque ≈ ${num(-A.solde / 1000, 1)} t${ref ? ` · ${Math.ceil(-A.solde / ref.poidsMoy)} ${esc(plWords(ref.b.nom))}` : ''}</span>`;
    const ratelier = A.enCours >= 5 ? ` En comptant ≈ ${num(A.enCours, 0)} kg encore au râtelier.` : '';
    let card = `<div class="card">
      <div class="pnums"><span class="big">${num(jours, 0)}</span><span class="unit">${pl(jours, 'jour')} · jusqu'au ${dFull(addDays(t, jours))}</span></div>
      <div class="row-s">À ${num(A.rate, 0)} kg par jour, ${A.src === 'reel' ? `d'après la tendance des balles entamées depuis le ${fmt(A.T.depuis, { day: 'numeric', month: 'long' })}.${ratelier}` : "d'après le foin des rations."}</div>
      ${courbeFoin(A)}
      <div class="gauge graze" role="img" aria-label="Le stock couvre ${pct} % du besoin"><i style="width:${pct}%"></i></div>
      <div class="wrap"><span class="small">Besoin jusqu'au ${dShort(A.finSaison)} : <b>${num(A.besoin / 1000, 1)} t</b></span>${solde}</div>`;
    if (A.reel != null && A.rat > 0) {
      const ecart = Math.abs(A.reel - A.rat) / A.rat > 0.25;
      card += `<p class="note">Rations : ${num(A.rat, 0)} kg/j · balles entamées : ${num(A.reel, 0)} kg/j.${ecart ? " Un écart important vient souvent du gaspillage ou d'une ration à mettre à jour." : ''}</p>`;
    }
    html += section('Autonomie', card + '</div>');
  } else {
    html += section('Autonomie', '<p class="note">Pour savoir combien de jours tu tiens, note le foin des rations en kg (fiche cheval, onglet Ration) ou touche − à chaque balle entamée.</p>');
  }
  const since = addDays(t, -365);
  const buys = list('foin').filter(m => m.sens === 'in' && m.date > since && Number(m.prix) > 0);
  if (buys.length) {
    const eur = buys.reduce((a, m) => a + m.nb * Number(m.prix), 0);
    const kg = buys.reduce((a, m) => a + m.nb * (Number(m.poids) || (st.by[m.balle] ? st.by[m.balle].b.poids : 0)), 0);
    html += section('Achats sur 12 mois', `<div class="stats"><div class="stat"><b>${num(eur, 0)} €</b><span>dépensés</span></div><div class="stat"><b>${kg ? num(eur / kg * 1000, 0) : '–'}</b><span>€ la tonne</span></div><div class="stat"><b>${num(kg / 1000, 1)}</b><span>t achetées</span></div></div>`);
  }
  const mv = list('foin').sort((a, b) => b.date.localeCompare(a.date) || (b.maj || 0) - (a.maj || 0)).slice(0, 40);
  html += section('Mouvements', mv.length ? `<div class="list">${mv.map(rowFoin).join('')}</div>` : emptyH('Aucun mouvement', 'Ajoute ta première livraison ou récolte avec le bouton +.'),
    `<button type="button" class="link" data-act="new" data-what="foin" data-sens="in">${ic('plus', 'sm')}Entrée</button>`);
  return { title: 'Stock', eyebrow: 'Foin et autonomie', html, fab: () => formFoin(null, { sens: 'in' }), fabLabel: 'Entrée de foin' };
};

/* Courbe du foin : les balles en stock ces dernières semaines (en marches : une balle entamée sort d'un coup),
   puis la prévision, une droite qui part du stock d'aujourd'hui (râtelier compris) et descend au rythme de la tendance. */
function courbeFoin(A) {
  const t = todayISO(), st = A.st, fin = A.finSaison;
  const mvts = list('foin').filter(m => validISO(m.date) && m.date <= t);
  if (!mvts.length || !A.rate) return '';
  const d0 = [addDays(t, -TENDANCE_JOURS), mvts.reduce((a, m) => (m.date < a ? m.date : a), t)].sort()[1];
  const nPas = diffDays(d0, t);
  if (nPas < 7) return '';
  const kgDe = m => (Number(m.nb) || 0) * (st.by[m.balle] ? st.by[m.balle].poidsMoy : 0) * (m.sens === 'in' ? 1 : -1);
  let kg0 = 0; mvts.forEach(m => { if (m.date < d0) kg0 += kgDe(m); });
  const parJour = {}; mvts.forEach(m => { if (m.date >= d0) parJour[m.date] = (parJour[m.date] || 0) + kgDe(m); });
  const pas = []; let k = kg0;
  for (let i = 0; i <= nPas; i++) { k += parJour[addDays(d0, i)] || 0; pas.push(Math.max(0, Math.round(k))); }
  const js = diffDays(t, fin), vide = A.kg / A.rate;   // jours avant le râtelier vide
  const W = 320, H = 144, gx = 38, dx = 10, hy = 24, by = 26, n = nPas + js;
  const hi = Math.max(1, A.kg, ...pas) * 1.08;
  const X = i => gx + i / n * (W - gx - dx), Y = v => hy + (1 - v / hi) * (H - hy - by);
  const marches = pas.map((v, i) => `${i ? `L${X(i).toFixed(1)},${Y(pas[i - 1]).toFixed(1)} ` : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const iFin = Math.min(js, vide), vFin = Math.max(0, A.kg - A.rate * js);
  const tonnes = v => `${num(v / 1000, v < 1000 ? 2 : 1)} t`;
  const dVide = addDays(t, Math.floor(vide));
  const manque = vide < js;
  const xT = X(nPas), xV = X(nPas + iFin);
  const lab = (x, txt, anchor) => `<text x="${x.toFixed(1)}" y="${H - 8}" class="c-txt" text-anchor="${anchor}">${esc(txt)}</text>`;
  const resume = `Balles en stock depuis le ${dShort(d0)}, puis prévision à ${num(A.rate, 0)} kg par jour : ${manque ? `plus de foin vers le ${dShort(dVide)}, avant le ${dShort(fin)}` : `il resterait ${tonnes(vFin)} le ${dShort(fin)}`}.`;
  return `<div class="cfoin"><svg class="courbe courbe-foin" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(resume)}"
      data-d0="${d0}" data-n="${n}" data-npas="${nPas}" data-kg="${Math.round(A.kg)}" data-rate="${A.rate.toFixed(2)}" data-pas="${pas.join(',')}" data-hi="${hi.toFixed(0)}" data-geo="${gx},${dx},${hy},${by},${W},${H}">
    <line x1="${gx}" x2="${W - dx}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}" class="c-axe"/>
    <line x1="${gx}" x2="${W - dx}" y1="${Y(hi / 1.08).toFixed(1)}" y2="${Y(hi / 1.08).toFixed(1)}" class="c-grille"/>
    <text x="${gx - 6}" y="${(Y(hi / 1.08) + 4).toFixed(1)}" class="c-txt" text-anchor="end">${tonnes(hi / 1.08)}</text><text x="${gx - 6}" y="${(Y(0) + 4).toFixed(1)}" class="c-txt" text-anchor="end">0</text>
    <line x1="${xT.toFixed(1)}" x2="${xT.toFixed(1)}" y1="${hy - 4}" y2="${Y(0).toFixed(1)}" class="c-auj"/>
    ${manque ? `<rect x="${xV.toFixed(1)}" y="${(Y(0) - 3).toFixed(1)}" width="${Math.max(0, X(n) - xV).toFixed(1)}" height="6" rx="3" class="c-manque"/>` : ''}
    <path d="${marches}" class="c-marches"/>
    <line x1="${xT.toFixed(1)}" y1="${Y(A.kg).toFixed(1)}" x2="${xV.toFixed(1)}" y2="${Y(manque ? 0 : vFin).toFixed(1)}" class="c-prev"/>
    <circle cx="${xT.toFixed(1)}" cy="${Y(A.kg).toFixed(1)}" r="4.5" class="c-pt dern"/>
    ${manque ? `<circle cx="${xV.toFixed(1)}" cy="${Y(0).toFixed(1)}" r="4" class="c-vide"/>` : `<circle cx="${xV.toFixed(1)}" cy="${Y(vFin).toFixed(1)}" r="3.5" class="c-pt"/>`}
    ${lab(gx, dShort(d0), 'start')}${lab(W - dx, dShort(fin), 'end')}
    <text x="${Math.min(W - dx - 32, Math.max(gx + 32, xT)).toFixed(1)}" y="${hy - 7}" class="c-txt" text-anchor="middle">aujourd'hui</text>
    ${manque ? `<text x="${(xV + 90 < W ? xV + 7 : xV - 7).toFixed(1)}" y="${(Y(0) - 9).toFixed(1)}" class="c-txt c-fort" text-anchor="${xV + 90 < W ? 'start' : 'end'}">vide ≈ ${esc(dShort(dVide))}</text>`
      : `<text x="${(W - dx).toFixed(1)}" y="${(Y(vFin) - 10).toFixed(1)}" class="c-txt c-fort" text-anchor="end">reste ≈ ${tonnes(vFin)}</text>`}
    <g class="c-curseur" style="display:none"><line class="c-guide" y1="${hy - 4}" y2="${Y(0).toFixed(1)}"/><circle class="c-pt c-pt-cur" r="4"/><rect class="c-bulle" rx="7" height="22"/><text class="c-bulle-t"></text></g>
  </svg>
  <div class="cfoin-leg"><span><i class="l-marches"></i>Balles en stock</span><span><i class="l-prev"></i>Prévision (tendance)</span></div></div>`;
}
/* au doigt ou à la souris : le stock du jour pointé */
(function () {
  const montre = e => {
    const svg = e.target.closest && e.target.closest('.courbe-foin');
    if (!svg) return;
    const D = svg.dataset, [gx, dx, hy, by, W, H] = D.geo.split(',').map(Number), n = +D.n, nPas = +D.npas, hi = +D.hi;
    const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W;
    const i = Math.max(0, Math.min(n, Math.round((x - gx) / (W - gx - dx) * n)));
    const pas = D.pas.split(',').map(Number);
    const v = i <= nPas ? pas[i] : Math.max(0, +D.kg - +D.rate * (i - nPas));
    const X = gx + i / n * (W - gx - dx), Y = hy + (1 - v / hi) * (H - hy - by);
    const g = svg.querySelector('.c-curseur'), txt = g.querySelector('.c-bulle-t'), bulle = g.querySelector('.c-bulle');
    g.style.display = '';
    g.querySelector('.c-guide').setAttribute('x1', X.toFixed(1)); g.querySelector('.c-guide').setAttribute('x2', X.toFixed(1));
    g.querySelector('.c-pt-cur').setAttribute('cx', X.toFixed(1)); g.querySelector('.c-pt-cur').setAttribute('cy', Y.toFixed(1));
    txt.textContent = `${i > nPas ? '≈ ' : ''}${num(v / 1000, v < 1000 ? 2 : 1)} t · ${dShort(addDays(D.d0, i))}`;
    const lw = txt.getComputedTextLength() + 16, bx = Math.max(2, Math.min(W - lw - 2, X - lw / 2)), byy = Math.max(1, Math.min(Y - 30, H - by - 24));
    bulle.setAttribute('x', bx.toFixed(1)); bulle.setAttribute('y', byy.toFixed(1)); bulle.setAttribute('width', lw.toFixed(1));
    txt.setAttribute('x', (bx + lw / 2).toFixed(1)); txt.setAttribute('y', (byy + 15).toFixed(1));
  };
  const cache = e => { const svg = e.target.closest && e.target.closest('.courbe-foin'); if (svg) svg.querySelector('.c-curseur').style.display = 'none'; };
  document.addEventListener('pointermove', montre);
  document.addEventListener('pointerdown', montre);
  document.addEventListener('pointerout', e => { if (e.pointerType === 'mouse') cache(e); });
  document.addEventListener('pointercancel', cache);
})();

function quickOut(balle) {
  const x = stock().by[balle];
  if (!x || x.n <= 0) { toast('Plus de balle de ce type en stock.'); return; }
  const m = put('foin', { date: todayISO(), sens: 'out', balle, nb: 1 });
  render();
  // le compteur de balles fait un petit bond
  $$(`.bale-row[data-key="b-${CSS.escape(balle)}"] .big`).forEach(el => fxOnce(el, 'fx-pop', 450));
  toast(`Sortie : 1 ${balleNom(balle)} · reste ${x.n - 1}`, { undo: () => del('foin', m.id) });
}
ACT['foin-out'] = d => { closeSheet(); quickOut(d.balle); };
ACT['foin-out-pick'] = () => {
  const xs = Object.values(stock().by).filter(x => x.n > 0);
  if (!xs.length) { toast('Aucune balle en stock : ajoute une entrée de foin.'); formFoin(null, { sens: 'in' }); return; }
  if (xs.length === 1) { quickOut(xs[0].b.id); return; }
  openSheet('Quelle balle entames-tu ?', `<div class="list">${xs.map(x =>
    `<button type="button" class="row" data-act="foin-out" data-balle="${esc(x.b.id)}">${lead('bale')}<div class="row-main"><div class="row-t">${esc(x.b.nom)}</div><div class="row-s">${x.n} en stock</div></div><span class="row-end">${ic('minus')}</span></button>`).join('')}</div>`);
};

function formFoin(id, pre = {}) {
  const ex = id ? get('foin', id) : null;
  if (id && !ex) return;
  const C = cfg();
  const m = ex ? clone(ex) : { sens: pre.sens === 'out' ? 'out' : 'in', balle: pre.balle || C.balles[0].id, nb: 1, date: todayISO() };
  const bOpts = C.balles.map(b => ({ v: b.id, l: b.nom }));
  if (ex && !C.balles.some(b => b.id === ex.balle)) bOpts.push({ v: ex.balle, l: ex.balle });
  const origines = Array.from(new Set([...pres(true).map(p => 'Récolte ' + p.nom), ...historyValues('foin', 'origine')]));
  const defW = b => (C.balles.find(x => x.id === b) || {}).poids || '';
  const body = `
    ${grp('Mouvement', chips('sens', [{ v: 'in', l: 'Entrée : achat, récolte' }, { v: 'out', l: 'Sortie : balle entamée' }], m.sens))}
    ${grp('Type de balle', chips('balle', bOpts, m.balle), 'Types et poids moyens se règlent dans les réglages.')}
    <div class="grid2">${fld('Nombre', inp('f_nb', m.nb, 'inputmode="numeric" autocomplete="off" required'))}${fld('Date', inp('f_date', m.date, 'type="date" required'))}</div>
    <div id="w_in" style="display:flex;flex-direction:column;gap:16px"${m.sens === 'in' ? '' : ' hidden'}>
      <div class="grid2">${fld('Poids par balle (kg)', inp('f_poids', m.poids, `${numAttr} placeholder="${defW(m.balle)}"`))}${fld('Prix par balle (€)', inp('f_prix', m.prix != null ? String(m.prix).replace('.', ',') : '', numAttr + ' placeholder="vide si récolte"'))}</div>
      ${payeField(m.payePar, 'f_prix', Number(m.prix) || 0)}
      ${fld('Provenance', inp('f_orig', m.origine, `list="dl-orig" autocomplete="off" placeholder="Récolte d'un pré, fournisseur…"`))}
    </div>
    ${fld('Notes', area('f_notes', m.notes, 'rows="2" placeholder="Qualité, coupe, humidité…"'))}
    ${dlist('dl-orig', origines)}`;
  openSheet(ex ? 'Mouvement de foin' : 'Foin', body, {
    onMount: f => {
      f.addEventListener('chipchange', e => {
        if (e.detail.name === 'sens') $('#w_in').hidden = chipVal(f, 'sens') !== 'in';
        if (e.detail.name === 'balle') $('#f_poids').placeholder = defW(chipVal(f, 'balle'));
      });
    },
    onSubmit: f => {
      const sens = chipVal(f, 'sens') || 'in', balle = chipVal(f, 'balle');
      if (!balle) return 'Choisis le type de balle.';
      const nb = parseNum(val('f_nb'));
      if (!nb || nb <= 0 || !Number.isInteger(nb)) return 'Le nombre de balles doit être un entier positif.';
      const date = val('f_date');
      if (!validISO(date)) return 'Indique la date.';
      if (sens === 'out') {
        const x = stock().by[balle];
        let dispo = x ? x.n : 0;
        if (ex && ex.balle === balle) dispo += ex.sens === 'out' ? ex.nb : -ex.nb;
        if (nb > dispo) return `Il ne reste que ${Math.max(0, dispo)} ${balleNom(balle, 2)} en stock. Enregistre d'abord l'entrée correspondante.`;
      }
      const poids = sens === 'in' ? parseNum(val('f_poids')) : null;
      if (sens === 'in' && val('f_poids') && (poids == null || poids <= 0)) return 'Le poids doit être un nombre positif.';
      const prix = sens === 'in' ? parseNum(val('f_prix')) : null;
      if (sens === 'in' && val('f_prix') && (prix == null || prix < 0)) return 'Le prix doit être un nombre.';
      const saved = put('foin', Object.assign(m, { sens, balle, nb, date, poids, prix, payePar: sens === 'in' ? lirePaye(prix) : null, origine: sens === 'in' ? val('f_orig') : '', notes: val('f_notes') }));
      toast(ex ? 'Mouvement enregistré' : `${sens === 'in' ? 'Entrée' : 'Sortie'} : ${nb} ${balleNom(balle, nb)}`, ex ? {} : { undo: () => del('foin', saved.id) });
    },
    onDelete: ex ? () => { del('foin', id); toast('Mouvement supprimé'); } : null
  });
}
ACT['edit-foin'] = d => formFoin(d.id);
