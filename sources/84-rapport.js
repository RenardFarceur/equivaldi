/* ---------- Administration › Rapport de la semaine (22 décembre 2026) ----------
   Préparé par le serveur chaque lundi vers 8 h (functions/lib/rapport.js) ; la notification ouvre ?rapport=AAAA-MM-JJ.
   Les phrases « En bref » sont écrites ici à partir des chiffres : rien n'est deviné. */
let RAP = null, rapEnCours = null;
function chargerRapports() {
  if (rapEnCours) return rapEnCours;
  rapEnCours = EQ.rapports().then(l => { RAP = { l }; }, e => { RAP = { l: [], erreur: true }; toast(eqMsg(e, 'Impossible de charger les rapports : vérifie ta connexion.'), { danger: true }); })
    .then(() => { rapEnCours = null; rerenderSoon(); });
  return rapEnCours;
}
ACT['open-rapport'] = d => { RAP = null; push('rapport', { sem: (d && d.sem) || '' }); };
ACT['rap-choix'] = d => { const t = topView(); if (t && t.view === 'rapport') { t.sem = d.sem; render(); window.scrollTo(0, 0); } };
const rapSem = r => `du ${dShort(r.du)} au ${dShort(r.au)}`;
// évolution en clair ; sous 5 de chaque côté, un pourcentage ne veut rien dire
function rapEvo(v, avant) {
  if (avant == null) return '';
  if (v === avant) return 'comme la semaine d\'avant';
  const n = v - avant, s = n > 0 ? '+' : '−';
  return avant >= 5 ? `${s}${num(Math.abs(n) / avant * 100, 0)} % sur une semaine` : `${s}${num(Math.abs(n), 0)} sur une semaine`;
}
function rapBref(r) {
  const L = [], F = r.fonctions || [], E = r.ecuries || {}, nom = k => MES_FONCTIONS[k] || k;
  if (!r.appareils) return ["Aucune utilisation n'a été mesurée cette semaine."];
  if (r.appareils < 30) L.push('Encore peu de téléphones : prends ces chiffres comme une indication, pas comme une tendance.');
  const top = F.filter(x => x.k !== 'accueil' && x.part > 0).slice(0, 3).map(x => nom(x.k));
  if (top.length) L.push(`Le plus utilisé : ${etListe(top)}.`);
  // une hausse ou une baisse n'est citée qu'à partir de 10 points, avec assez de téléphones des deux côtés
  const cmp = r.appareils >= 30 && (r.appareilsAvant || 0) >= 30 ? F.filter(x => x.avant != null).map(x => ({ k: x.k, e: x.part - x.avant })) : [];
  const h = cmp.filter(x => x.e >= 10).sort((a, b) => b.e - a.e)[0], b = cmp.filter(x => x.e <= -10).sort((a, c) => a.e - c.e)[0];
  if (h) L.push(`En hausse : ${nom(h.k)} (+${h.e} points).`);
  if (b) L.push(`En baisse : ${nom(b.k)} (−${-b.e} points).`);
  if (E.nouvelles) L.push(`${E.nouvelles} ${pl(E.nouvelles, 'écurie créée', 'écuries créées')} dans la semaine.`);
  if (E.total) L.push(`${E.ouvertes || 0} ${pl(E.ouvertes || 0, 'écurie ouverte', 'écuries ouvertes')} sur ${E.total} en 7 jours.`);
  return L;
}
VIEWS.rapport = p => {
  const T = { title: 'La semaine en chiffres', eyebrow: 'Administration', back: true, fab: null };
  if (!window.EQ || !EQ.admin) return Object.assign(T, { html: emptyH('Réservé', "Cette page est réservée à l'administration EquiValdi.") });
  if (!RAP) { chargerRapports(); return Object.assign(T, { html: '<p class="note">Chargement du rapport…</p>' }); }
  if (!RAP.l.length) return Object.assign(T, { html: emptyH(RAP.erreur ? 'Rapport indisponible' : 'Pas encore de rapport', RAP.erreur ? 'Vérifie ta connexion, puis reviens ici.' : "Le premier arrive lundi matin, vers 8 h. Pour les chiffres du moment, ouvre « Utilisation ».") });
  const r = RAP.l.find(x => x.id === p.sem) || RAP.l[0], E = r.ecuries || {}, F = r.fonctions || [];
  const stat = (v, l, evo) => `<div class="stat"><b>${v}</b><span>${l}${evo ? `<br>${esc(evo)}` : ''}</span></div>`;
  const vues = new Set(F.filter(x => x.part > 0).map(x => x.k)), jamais = Object.keys(MES_FONCTIONS).filter(k => k !== 'admin' && !vues.has(k)).map(k => MES_FONCTIONS[k]);
  const evoPt = x => x.avant == null || x.avant === x.part ? '' : ` (${x.part > x.avant ? '+' : '−'}${Math.abs(x.part - x.avant)})`;
  const barre = (l, w, t) => `<div class="sdg-l"><span class="sdg-t">${esc(l)}</span><span class="sdg-b"><i style="width:${Math.max(2, Math.min(100, Math.round(w)))}%"></i></span><span class="sdg-n num">${esc(t)}</span></div>`;
  const B = r.boutons || [], maxB = (B[0] || {}).n || 1, autres = RAP.l.filter(x => x !== r).slice(0, 12);
  const html = `<p class="note">Semaine ${esc(rapSem(r))}${r.jours && r.jours < 7 ? `, avec des chiffres sur ${nJ(r.jours)} seulement` : ''}</p>
    <div class="box"><ul class="abo-plus">${rapBref(r).map(x => `<li>${ic('check', 'sm')}<span>${esc(x)}</span></li>`).join('')}</ul></div>
    <div class="stats">${stat(num(r.appareils / 7, 1), 'téléphones par jour', rapEvo(r.appareils, r.appareilsAvant))}${stat(num(r.appuis, 0), pl(r.appuis, 'appui'), rapEvo(r.appuis, r.appuisAvant))}</div>
    <div class="stats">${stat(num(E.nouvelles || 0, 0), pl(E.nouvelles || 0, 'nouvelle écurie', 'nouvelles écuries'))}${stat(num(E.ouvertes || 0, 0), pl(E.ouvertes || 0, 'écurie ouverte', 'écuries ouvertes'))}${stat(num(E.abonnees || 0, 0), pl(E.abonnees || 0, 'abonnée Stripe', 'abonnées Stripe'))}</div>`
    + (F.length ? section('Fonctionnalités', `<div class="sdg-barres">${F.filter(x => x.part > 0).slice(0, 12).map(x => barre(MES_FONCTIONS[x.k] || x.k, x.part, `${x.part} %${evoPt(x)}`)).join('')}</div><p class="note">Part des journées d'utilisation où la fonctionnalité a servi.${r.appareilsAvant != null ? " Entre parenthèses, l'écart en points avec la semaine d'avant." : ''}</p>`) : '')
    + (B.length ? section('Boutons les plus touchés', `<div class="sdg-barres">${B.map(x => barre(mesNom('b:' + x.k), x.n / maxB * 100, num(x.n, 0))).join('')}</div>`) : '')
    + (r.appareils && jamais.length ? section('Pas utilisées cette semaine', `<p class="note" style="color:var(--ink)">${esc(jamais.join(', '))}.</p>`) : '')
    + (autres.length ? section('Autres semaines', `<div class="list">${autres.map(x => `<button type="button" class="row" data-act="rap-choix" data-sem="${esc(x.id)}">${lead('cal')}<div class="row-main"><div class="row-t">Semaine ${esc(rapSem(x))}</div><div class="row-s">${num(x.appareils / 7, 1)} téléphones par jour</div></div><span class="row-end">${ic('next', 'sm')}</span></button>`).join('')}</div>`) : '');
  return Object.assign(T, { html });
};
// la notification du lundi : au démarrage (?rapport=…) ou appli déjà ouverte
(() => {
  const ok = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  const ouvrir = (s, n = 0) => { if (window.EQ && EQ.admin) { nav.stack = []; ACT['open-rapport']({ sem: s }); } else if (n < 20) setTimeout(() => ouvrir(s, n + 1), 500); };
  try {
    const u = new URL(location.href), s = u.searchParams.get('rapport');
    if (s) { u.searchParams.delete('rapport'); history.replaceState(null, '', u.pathname + u.search + u.hash); if (ok(s)) ouvrir(s); }
  } catch (e) { /* adresse illisible */ }
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', ev => {
    const d = ev.data || {};
    if (d.type === 'ouvrir') { try { const s = new URL(d.url, location.href).searchParams.get('rapport'); if (ok(s)) ouvrir(s); } catch (e) { /* rien */ } }
  });
})();
