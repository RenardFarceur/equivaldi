/* ---------- Abonnement de l'écurie (version installable) ----------
   Version gratuite, pour toujours : tout le carnet, 2 chevaux au plus, avec un bandeau maison (pas de régie publicitaire).
   Les 2 premiers mois, les fonctions Pro sont ouvertes pour les découvrir (propriétaires en pension, cours, cavaliers).
   Trois formules, payées par la gérante, TTC (Stripe : paiement par carte ou prélèvement, renouvelé automatiquement ;
   paiement de démonstration tant que Stripe n'est pas ouvert à tous, voir PAIEMENT dans pwa/firebase.js) :
   « Sans pub » 1,99 €/mois (9,90 €/an) : la version gratuite sans le bandeau ;
   « À la maison » 4,99 €/mois : chevaux sans limite, carte des prés, points crottins ;
   « Pro » 19,99 €/mois : en plus, propriétaires en pension et relevés, cours et inscriptions, cavaliers de club.
   À l'année : dix mois payés pour douze (« Sans pub » : 9,90 €). Sans abonnement et avec plus de 2 chevaux : lecture seule.
   (Décidé le 15 novembre 2026, « Sans pub » à 1,99 €/mois le 3 décembre ; avant : essai de 2 mois puis lecture seule, 5 € et 20 €.)
   Écuries créées avant le 6 novembre 2026 à 12 h : Pro à vie. */
const ABO = { offres: { sanspub: { mois: 1.99, an: 9.9, nom: 'Sans pub' }, maison: { mois: 4.99, an: 49.9, nom: 'À la maison' }, pro: { mois: 19.99, an: 199.9, nom: 'Pro' } }, chevaux: 2, aVieAvant: 1793962800000, rappel: 14 };
const prixAbo = (offre, fo) => (ABO.offres[offre] || ABO.offres.maison)[fo === 'an' ? 'an' : 'mois'];
/* Les formules sont en euros : c'est ce que débite Stripe. prixTxt : le prix débité, exact (« 4,99 € ») ;
   prixMoi : pour comparer, dans la devise de la personne (« ≈ 4,30 £ ») ; prixDouble : les deux (« ≈ 4,30 £ (4,99 €) ») */
const prixTxt = v => montant(v, 'EUR');
const prixMoi = v => prixPourMoi(v, 'EUR');
const prixConverti = () => maDevise() !== 'EUR' && tauxDe(maDevise()) != null;
const prixDouble = v => prixConverti() ? `${prixMoi(v)} (${prixTxt(v)})` : prixTxt(v);
const moisOfferts = offre => Math.max(0, Math.round(12 - prixAbo(offre, 'an') / prixAbo(offre, 'mois')));
// paiement par Stripe (bac à sable pour l'administration d'abord, puis pour tout le monde) ou de démonstration
const stripeActif = () => !!(window.EQ && EQ.paiement === 'stripe');
const offreDe = a => a && ABO.offres[a.offre] ? a.offre : 'maison';   // abonnements payés avant les formules : « À la maison »
// « 6 janvier », avec l'année quand la date est loin (« 20 février 2028 »)
const dJour = ms => fmt(isoOf(new Date(ms)), Math.abs(ms - Date.now()) > 300 * 86400000 ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long' });

/* État d'une écurie : a_vie, abonnee, essai (gratuite, fonctions Pro en découverte), gratuit
   (inconnu tant que rien n'est chargé : on ne bloque rien) */
function aboEtat(e) {
  if (e === undefined) e = ecurieOuverte();
  if (!window.EQ_MODE) return { code: 'a_vie' };          // carnet partagé sur claude.ai : rien ne change
  if (!e || (!e.abonnement && !e.creeLe)) return { code: 'inconnu' };
  const a = e.abonnement || {}, now = Date.now();
  if (a.statut === 'fondatrice' || a.statut === 'a_vie' || (e.creeLe && e.creeLe < ABO.aVieAvant)) return { code: 'a_vie' };
  if (a.statut === 'abonnee' && a.fin > now) return { code: 'abonnee', formule: a.formule, offre: offreDe(a), fin: a.fin, paiement: a.paiement || null, stripe: a.source === 'stripe' ? (a.stripe || {}) : null };
  if (a.finEssai > now) return { code: 'essai', fin: a.finEssai, jours: Math.max(1, Math.ceil((a.finEssai - now) / 86400000)) };
  return { code: 'gratuit', fin: Math.max(a.finEssai || 0, a.fin || 0) };
}
/* Chevaux sans limite, carte des prés, crottins : à vie, « À la maison » ou « Pro ». L'administration n'est limitée par rien */
function premium() {
  const e = ecurieOuverte();
  if (e && e.fantome) return true;
  const st = aboEtat(e);
  return st.code === 'a_vie' || st.code === 'inconnu' || (st.code === 'abonnee' && st.offre !== 'sanspub');
}
/* Fonctions Pro (propriétaires en pension, relevés, cours et inscriptions, cavaliers) : à vie, abonnée Pro,
   ou pendant les 2 mois de découverte (même si une autre formule a été payée entre-temps) */
function offrePro() {
  const e = ecurieOuverte();
  if (!window.EQ_MODE || (e && (e.fantome || e.demo))) return true;
  const st = aboEtat(e);
  return st.code === 'a_vie' || st.code === 'essai' || st.code === 'inconnu' || (st.code === 'abonnee' && st.offre === 'pro')
    || ((e && e.abonnement && e.abonnement.finEssai) || 0) > Date.now();
}
/* Le bandeau maison : version gratuite seulement (aucune formule payée) */
function pubVisible() {
  const e = ecurieOuverte();
  if (!window.EQ_MODE || !e || e.fantome || e.demo) return false;
  return ['essai', 'gratuit'].includes(aboEtat(e).code);
}
/* Sans « À la maison » ni « Pro », plus de 2 chevaux : lecture seule, le temps de s'abonner ou de garder 2 chevaux */
const chevauxActifs = () => list('chevaux').filter(h => !h.archive && !h.ex).length;
function ecurieFigee() {
  const e = ecurieOuverte();
  return !!e && !!window.EQ_MODE && !e.fantome && !e.demo && !premium() && chevauxActifs() > ABO.chevaux;
}
function chevalPossible() { return premium() || chevauxActifs() < ABO.chevaux; }
function figeeMsg() {
  const e = ecurieOuverte() || {};
  return e.role === 'gerante' ? `La version gratuite compte ${ABO.chevaux} chevaux au plus : abonne l'écurie, ou garde ${ABO.chevaux} chevaux (les autres passent en archive). Tout reste consultable.`
    : `La version gratuite compte ${ABO.chevaux} chevaux au plus : la gérante peut abonner l'écurie pour continuer à noter. Tout reste consultable.`;
}
// l'écurie se sert-elle des fonctions Pro ? (pour prévenir avant la fin de la découverte)
const utilisePro = () => membres().some(m => ['proprio', 'cavalier'].includes(m.role)) || (typeof proprietairesPension === 'function' && proprietairesPension().length > 0)
  || (typeof list === 'function' && COLS.includes('activites') && list('activites').length > 0);
function aboResume(st) {
  if (st.code === 'a_vie') return { titre: 'Pro à vie', detail: 'Toutes les fonctions, pour toujours.', ic: 'rosette', ton: 'ok' };
  if (st.code === 'abonnee' && st.stripe) {
    const s = st.stripe, nom = `${ABO.offres[st.offre].nom} · ${st.formule === 'an' ? 'annuel' : 'mensuel'}`, prix = prixDouble(prixAbo(st.offre, st.formule));
    const limite = st.offre === 'sanspub' ? ` ${ABO.chevaux} chevaux au plus, sans bandeau.` : '';
    if (s.etat === 'past_due') return { titre: `${nom} · paiement refusé`, ic: 'alert', ton: 'danger', detail: "Le dernier prélèvement n'est pas passé : mets à jour ta carte ou ton IBAN. Stripe réessaie dans les prochains jours, l'écurie garde sa formule en attendant." };
    if (s.resilie) return { titre: `${nom} · résiliée`, ic: 'clock', ton: '', detail: `L'abonnement s'arrête le ${dJour(s.finPrevue || s.periodeFin || st.fin)}, sans nouveau prélèvement. Tu peux le reprendre d'ici là.${limite}` };
    if (s.essaiFin) return { titre: nom, ic: 'check', ton: 'ok', detail: `Premier prélèvement le ${dJour(s.essaiFin)} (${prix}), à la fin de la découverte. La formule est déjà ouverte.${limite}` };
    return { titre: nom, ic: 'check', ton: 'ok', detail: `Renouvelé automatiquement le ${dJour(s.periodeFin || st.fin)} (${prix}). Résiliable à tout moment.${limite}` };
  }
  if (st.code === 'abonnee') return {
    titre: `${ABO.offres[st.offre].nom} · ${st.formule === 'an' ? 'annuel' : 'mensuel'}`, ic: 'check', ton: 'ok',
    detail: `Payée jusqu'au ${dJour(st.fin)}${st.paiement && st.paiement.fournisseur === 'fictif' ? ' (paiement de démonstration)' : ''}.${st.offre === 'sanspub' ? ` ${ABO.chevaux} chevaux au plus, sans bandeau.` : ''}`
  };
  if (st.code === 'essai') return {
    titre: `Gratuit · fonctions Pro encore ${st.jours} ${pl(st.jours, 'jour')}`, ic: 'clock', ton: '',
    detail: `Jusqu'au ${dJour(st.fin)}, tu découvres les fonctions Pro (propriétaires en pension, cours et inscriptions). Ensuite l'écurie reste gratuite : ${ABO.chevaux} chevaux au plus, avec un bandeau. La carte des prés et les points crottins viennent avec « À la maison ».`
  };
  if (st.code === 'gratuit') return ecurieFigee()
    ? { titre: 'Version gratuite · lecture seule', detail: `Plus de ${ABO.chevaux} chevaux : abonne l'écurie, ou garde ${ABO.chevaux} chevaux. Tout reste consultable et exportable.`, ic: 'lock', ton: 'danger' }
    : { titre: 'Version gratuite', detail: `${ABO.chevaux} chevaux au plus, avec un bandeau. « Sans pub » ${prixDouble(ABO.offres.sanspub.mois)} par mois ; « À la maison » ${prixDouble(ABO.offres.maison.mois)} : chevaux sans limite, carte des prés, crottins.`, ic: 'info', ton: '' };
  return null;
}
const RAISONS = {
  chevaux: { t: 'Plus de 2 chevaux', p: "La version gratuite compte 2 chevaux au plus. Avec « À la maison », l'écurie en accueille autant que tu veux." },
  carte: { t: 'La carte des prés', p: "La carte en 3D, l'état des prés en couleur et les chevaux à faire glisser viennent avec « À la maison »." },
  crottins: { t: 'Les points crottins', p: "Les crottins, la boutique et le classement de l'équipe viennent avec « À la maison »." },
  fin: { t: 'Plus de 2 chevaux', p: "Abonne l'écurie pour continuer à noter, ou garde 2 chevaux. Tout reste consultable en attendant." },
  pub: { t: 'Enlever le bandeau', p: "« Sans pub » retire le bandeau de la version gratuite. Les autres formules l'enlèvent aussi." },
  pension: { t: 'Propriétaires en pension', p: "Le rôle « Propriétaire » (chaque propriétaire voit ses chevaux) et les relevés de pension viennent avec la formule Pro." },
  cours: { t: 'Cours et inscriptions', p: "Proposer des cours et des concours, recevoir les inscriptions, pointer les présents, inviter des cavaliers de club : avec la formule Pro." }
};

/* Réglages › Mon écurie : l'état de l'abonnement */
function aboHtml() {
  const e = ecurieOuverte();
  if (!window.EQ_MODE || !e) return '';
  const st = aboEtat(e), r = aboResume(st);
  if (!r) return '';
  const g = e.role === 'gerante' && !e.fantome, ouvert = st.code === 'essai' || st.code === 'gratuit';
  const btn = e.fantome ? `<button type="button" class="btn small" data-act="adm-ecurie" data-sid="${esc(idEcurie(e))}">Gérer</button>`
    : g && ouvert ? `<button type="button" class="btn small${ecurieFigee() ? ' primary' : ''}" data-act="abonner">Voir les formules</button>`
    : g && st.code === 'abonnee' && st.stripe ? `<button type="button" class="btn small${st.stripe.etat === 'past_due' ? ' primary' : ''}" data-act="abo-gerer" data-a="${st.stripe.etat === 'past_due' ? 'paiement' : 'portail'}">${st.stripe.etat === 'past_due' ? 'Mettre à jour' : 'Gérer'}</button>`
    : g && st.code === 'abonnee' ? `<button type="button" class="btn small" data-act="abonner">${st.offre === 'pro' ? 'Prolonger' : 'Prolonger ou changer'}</button>` : '';
  // abonnement Stripe : changer de formule, les factures, et la résiliation, toujours à portée (résiliation en ligne)
  const liens = g && st.code === 'abonnee' && st.stripe ? `<span class="btnrow"><button type="button" class="link" data-act="abonner">Changer de formule</button><button type="button" class="link" data-act="abo-gerer" data-a="portail">Factures</button>${st.stripe.resilie ? '' : `<button type="button" class="link" data-act="abo-gerer" data-a="resilier">Résilier l'abonnement</button>`}</span>` : '';
  return `<div class="abo-etat ${r.ton}">${ic(r.ic)}<div class="row-main"><b>${esc(r.titre)}</b><span class="small">${esc(r.detail)}</span>${!g && !e.fantome && ouvert && ecurieFigee() ? `<span class="small">Seule la gérante peut abonner l'écurie.</span>` : ''}${liens}</div>${btn}</div>`;
}
/* Accueil : mode administrateur, fin d'essai proche (gérante), essai terminé (tout le monde) */
function bandeauAbo() {
  const e = ecurieOuverte();
  if (!window.EQ_MODE || !e) return '';
  if (e.demo) return bandeauExemple();
  if (e.fantome) return `<div class="banner admin pile">${ic('lock')}<div class="row-main"><b>Mode administrateur · ${esc(e.nom || '')}</b><span class="small">Tu n'apparais pas dans l'équipe ; ce que tu notes est signé « EquiValdi ».</span></div><button type="button" class="btn small" data-act="adm-quitter">Quitter</button></div>`;
  const st = aboEtat(e), g = e.role === 'gerante';
  if (ecurieFigee()) return `<div class="banner ro pile">${ic('lock')}<div class="row-main"><b>Version gratuite · lecture seule</b><span class="small">${esc(figeeMsg())}</span></div>${g ? `<div class="btnrow"><button type="button" class="btn small primary" data-act="abonner" data-raison="fin">S'abonner</button><button type="button" class="btn small" data-act="garder-chevaux">Garder ${ABO.chevaux} chevaux</button></div>` : ''}</div>`;
  if (st.code === 'abonnee' && st.stripe && st.stripe.etat === 'past_due' && g) return `<div class="banner ro pile">${ic('alert')}<div class="row-main"><b>Le dernier prélèvement n'est pas passé</b><span class="small">Mets à jour ta carte ou ton IBAN : Stripe réessaie dans les prochains jours, l'écurie garde sa formule en attendant.</span></div><button type="button" class="btn small primary" data-act="abo-gerer" data-a="paiement">Mettre à jour</button></div>`;
  if (st.code === 'essai' && g && st.jours <= ABO.rappel && utilisePro()) return `<div class="banner pile">${ic('clock')}<div class="row-main"><b>Plus que ${st.jours} ${pl(st.jours, 'jour')} de fonctions Pro</b><span class="small">Jusqu'au ${dJour(st.fin)}. Ensuite l'écurie reste gratuite, sans les propriétaires en pension ni les cours.</span></div><button type="button" class="btn small" data-act="abonner" data-raison="pension">Passer Pro</button></div>`;
  return '';
}
/* Garder 2 chevaux : la gérante choisit, les autres passent en archive (rien n'est effacé) */
ACT['garder-chevaux'] = () => {
  const e = ecurieOuverte() || {}, hs = chevaux();
  if (e.role !== 'gerante' || hs.length <= ABO.chevaux) return;
  openSheet(`Garder ${ABO.chevaux} chevaux`, `<p class="note" style="color:var(--ink)">Choisis les ${ABO.chevaux} chevaux à garder dans le carnet. Les autres passent en archive : leurs fiches restent consultables, et tu les ressors en t'abonnant.</p>
    ${grp('Chevaux à garder', chips('garde', horseOpts(hs), [], { multi: true }))}`, {
    submit: 'Archiver les autres', local: true,
    onSubmit: f => {
      const garde = chipVals(f, 'garde');
      if (garde.length !== ABO.chevaux) return `Choisis ${ABO.chevaux} chevaux.`;
      hs.filter(h => !garde.includes(h.id)).forEach(h => put('chevaux', Object.assign(clone(h), { archive: true })));
      toast(`L'écurie garde ${ABO.chevaux} chevaux : tu peux de nouveau noter.`);
    }
  });
};
/* Le bandeau maison de la version gratuite : un message à la fois, qui change chaque jour.
   Pas de régie ni de traceur. Pour y mettre un partenaire plus tard : une entrée { t, s, lien }. */
const PUBS = [
  { t: 'Plus de 2 chevaux ?', s: '« À la maison » : chevaux sans limite, carte des prés, crottins.', raison: 'chevaux' },
  { t: 'Tes prés en 3D', s: 'Trace tes prés sur la vue aérienne et déplace tes chevaux du doigt, avec « À la maison ».', raison: 'carte' },
  { t: 'Des chevaux en pension ?', s: 'Formule Pro : chaque propriétaire voit ses chevaux, avec son relevé du mois.', raison: 'pension' },
  { t: 'Des cours à organiser ?', s: 'Formule Pro : les cavaliers s\'inscrivent, tu pointes les présents.', raison: 'cours' }
];
function pubHtml() {
  if (!pubVisible()) return '';
  const e = ecurieOuverte() || {}, g = e.role === 'gerante';
  const p = PUBS[(Math.floor(Date.now() / 86400000) + TABS.findIndex(t => t.id === nav.tab)) % PUBS.length];
  const corps = `<span class="pub-tag">EquiValdi</span><span class="row-main"><b>${esc(p.t)}</b><span class="small">${esc(p.s)}</span></span>`;
  if (p.lien) return `<aside class="pub" aria-label="Annonce"><a class="pub-corps" href="${esc(p.lien)}" target="_blank" rel="noopener sponsored">${corps}</a></aside>`;
  return `<aside class="pub" aria-label="Annonce EquiValdi">${g ? `<button type="button" class="pub-corps" data-act="abonner" data-raison="${p.raison}">${corps}</button>
    <button type="button" class="link pub-x" data-act="abonner" data-raison="pub">Enlever le bandeau · ${prixDouble(ABO.offres.sanspub.mois)} par mois</button>` : `<div class="pub-corps">${corps}</div>`}</aside>`;
}
/* Une fonction réservée aux écuries abonnées : ce qu'elle apporte, et le bouton pour s'abonner */
function verrouHtml(raison) {
  const r = RAISONS[raison], e = ecurieOuverte() || {};
  return `<div class="verrou-voile"><span class="qa-ic paille">${ic('lock')}</span><b>${esc(r.t)}</b><p class="small">${esc(r.p)}</p>
    ${e.role === 'gerante' ? `<button type="button" class="btn small primary" data-act="abonner" data-raison="${raison}">${['pension', 'cours'].includes(raison) ? 'Passer Pro' : "S'abonner"}</button>` : `<p class="small muted">Demande à la gérante d'abonner l'écurie.</p>`}</div>`;
}
/* La carte des prés, floutée sous le voile */
function carteVerrouHtml() { return `<div class="verrou-carte"><div class="carte" data-key="carte" data-garde></div>${verrouHtml('carte')}</div>`; }

/* S'abonner : la formule, puis le paiement (fictif pour l'instant) */
ACT.abonner = d => {
  const e = ecurieOuverte();
  if (!window.EQ || !e) return;
  if (e.fantome) { ACT['adm-ecurie']({ sid: idEcurie(e) }); return; }
  const r = RAISONS[d && d.raison] || null, st = aboEtat(e);
  const intro = r ? `<p class="note" style="color:var(--ink)">${esc(r.p)}</p>` : '';
  const M = ABO.offres.maison, P = ABO.offres.pro, SP = ABO.offres.sanspub;
  if (e.role !== 'gerante') {
    openSheet(r ? r.t : 'Abonnement', `${intro}<p class="note">Seule la gérante de ${esc(e.nom || "l'écurie")} peut l'abonner : « ${M.nom} » ${prixDouble(M.mois)} par mois, ou « ${P.nom} » ${prixDouble(P.mois)} par mois avec la pension et les cours.</p>`);
    return;
  }
  // la formule proposée : Pro si l'écurie s'en sert déjà ou si on vient pour ça ; « Sans pub » si on vient pour le bandeau
  const raison = d && d.raison;
  const defaut = ['pension', 'cours'].includes(raison) ? 'pro' : raison === 'pub' && chevauxActifs() <= ABO.chevaux ? 'sanspub'
    : st.code === 'abonnee' ? st.offre : utilisePro() ? 'pro' : 'maison';
  const offre = (v, o, plus) => ({ v, html: `<span class="abo-nom">${o.nom}</span><b>${prixMoi(o.mois)}</b><span>par mois</span>${prixConverti() ? `<small>${prixTxt(o.mois)}</small>` : ''}<small>${plus}</small>`, aria: `${o.nom}, ${prixDouble(o.mois)} par mois` });
  openSheet(st.code === 'abonnee' ? "Prolonger ou changer de formule" : "Les formules", `${intro}
    <div class="abo-plans">${chips('offre', [offre('maison', M, 'Tes chevaux, ton équipe'), offre('pro', P, 'Pension, cours, cavaliers'), offre('sanspub', SP, `La version gratuite, sans le bandeau`)], defaut)}</div>
    <ul class="abo-plus">
      <li>${ic('check', 'sm')}<span><b>Gratuit</b> : tout le carnet pour ${ABO.chevaux} chevaux, avec un bandeau</span></li>
      <li>${ic('check', 'sm')}<span><b>${M.nom}</b> : chevaux sans limite, carte des prés en 3D, points crottins</span></li>
      <li class="abo-pro">${ic('check', 'sm')}<span><b>Pro</b> : en plus, propriétaires en pension et relevés, cours et inscriptions, cavaliers de club</span></li></ul>
    ${grp('Paiement', chips('formule', [{ v: 'mois', l: 'Chaque mois' }, { v: 'an', l: "À l'année" }], 'an'))}
    <p class="note" id="abo-an">${esc(texteAnnee(defaut))}</p>
    ${prixConverti() ? `<p class="note"><b>Le paiement se fait en euros.</b> ${noteTaux()}</p>` : ''}
    ${st.code === 'abonnee' && st.stripe ? `<p class="note">L'abonnement se renouvelle tout seul. Une formule plus chère commence tout de suite, au prorata ; une formule moins chère, à la fin de la période payée. Tu confirmes le changement sur la page sécurisée de Stripe.</p>`
      : st.code === 'abonnee' ? `<p class="note">Payée jusqu'au ${dJour(st.fin)} (${ABO.offres[st.offre].nom}). En gardant la formule, la nouvelle période s'ajoute à la suite. En changeant de formule, elle commence tout de suite, et les jours qui restent sont convertis à leur valeur.</p>` : ''}
    ${stripeActif() && st.code === 'essai' ? `<p class="note">Ta carte ou ton IBAN est enregistré maintenant ; le premier prélèvement a lieu le ${dJour(st.fin)}, à la fin de la découverte.</p>` : ''}
    ${stripeActif() && EQ.admin && st.code === 'essai' ? `<label class="check"><input type="checkbox" id="f_sansdec"><span>Test (administration) : prélever tout de suite, sans attendre la fin de la découverte</span></label>` : ''}`, {
    submit: stripeActif() ? 'Continuer vers le paiement sécurisé' : 'Continuer vers le paiement', local: true,
    onMount: el => {
      // le prix à l'année suit la formule choisie
      el.addEventListener('click', ev => {
        const c = ev.target.closest && ev.target.closest('[data-chips="offre"] .chip');
        if (c) setTimeout(() => { const s = el.querySelector('#abo-an'); if (s) s.textContent = texteAnnee(c.dataset.v); }, 0);
      });
    },
    onSubmit: f => {
      const of = chipVal(f, 'offre'), fo = chipVal(f, 'formule');
      if (!of || !fo) return 'Choisis une formule.';
      if (of === 'sanspub' && chevauxActifs() > ABO.chevaux) return `« Sans pub » garde la limite de ${ABO.chevaux} chevaux : avec ${chevauxActifs()} chevaux, choisis « ${M.nom} » ou « Pro ».`;
      if (stripeActif()) return ouvrirPaiementStripe(fo, of, { sansDecouverte: !!($('#f_sansdec') && $('#f_sansdec').checked) });
      feuillePaiement(fo, of); return false;
    }
  });
};
// « À l'année : 49,90 € (2 mois offerts). »
const texteAnnee = offre => { const n = moisOfferts(offre); return `À l'année : ${prixDouble(prixAbo(offre, 'an'))}${n > 0 ? ` (${n} mois offerts)` : ''}.`; };
// la page de paiement sécurisée de Stripe (ou son portail, pour un changement de formule)
function ouvrirPaiementStripe(fo, of, options) {
  return envoi(EQ.payerStripe(fo, of, options), r => {
    if (!r || !r.url) { toast("Le paiement n'a pas pu s'ouvrir. Réessaie dans un moment.", { danger: true }); return; }
    toast('Ouverture du paiement sécurisé…');
    location.href = r.url;
  }, "Le paiement n'a pas pu s'ouvrir : vérifie ta connexion.");
}
/* Le portail client Stripe : factures, carte ou IBAN, changement de formule, résiliation */
ACT['abo-gerer'] = (d, el) => {
  if (!window.EQ || !EQ.gererStripe) return;
  if (el) el.disabled = true;
  toast(d && d.a === 'resilier' ? 'Ouverture de la résiliation…' : 'Ouverture de ton espace de paiement…');
  EQ.gererStripe((d && d.a) || 'portail').then(r => { if (r && r.url) location.href = r.url; },
    e => { if (el && el.isConnected) el.disabled = false; toast(eqMsg(e, "L'espace de paiement n'a pas pu s'ouvrir : vérifie ta connexion."), { danger: true }); });
};
// même calcul que l'enregistrement (firebase.js › periodeAbo) : à la suite de l'essai ou de la période en cours ;
// en changeant de formule, tout de suite, avec les jours restants convertis au prix de la nouvelle formule
function finPrevue(e, fo, of = 'maison') {
  const a = (e && e.abonnement) || {}, now = Date.now(), en = a.statut === 'abonnee' && (a.fin || 0) > now, change = en && offreDe(a) !== of;
  const d = new Date(Math.max(now, a.finEssai || 0, en && !change ? a.fin : 0)), j = d.getDate();
  d.setMonth(d.getMonth() + (fo === 'an' ? 12 : 1)); if (d.getDate() < j) d.setDate(0);
  let fin = d.getTime();
  if (change) fin += Math.round((a.fin - Math.max(now, a.finEssai || 0)) * prixAbo(offreDe(a), 'mois') / prixAbo(of, 'mois'));
  return Math.min(fin, now + 790 * 86400000);
}
function feuillePaiement(fo, of = 'maison') {
  const e = ecurieOuverte() || {}, m = prixTxt(prixAbo(of, fo)), st = aboEtat(e);
  const suite = st.code === 'essai' ? `<p class="note">La formule s'applique tout de suite, et tes 2 mois de découverte ne sont pas perdus : ${fo === 'an' ? "l'année payée commence" : 'le mois payé commence'} le ${dJour(st.fin)}.</p>`
    : st.code === 'abonnee' && st.offre === of ? `<p class="note">${fo === 'an' ? "L'année s'ajoute" : "Le mois s'ajoute"} à la suite de l'abonnement en cours (jusqu'au ${dJour(st.fin)}).</p>`
    : st.code === 'abonnee' ? `<p class="note">Changement de formule : « ${ABO.offres[of].nom} » commence tout de suite, et les jours qui restaient sont ajoutés à leur valeur.</p>` : '';
  openSheet('Paiement', `<div class="abo-demo"><span class="pill warn">Démo</span><p class="note" style="color:var(--ink)">Paiement fictif : aucun argent n'est débité. Le vrai paiement arrive bientôt (carte ou prélèvement, avec Stripe).</p></div>
    <div class="abo-recap"><div class="row-main"><b>${esc(e.nom || 'Écurie')}</b><span class="small muted">${ABO.offres[of].nom} · ${fo === 'an' ? 'annuel' : 'mensuel'}</span><span class="small muted">jusqu'au ${dJour(finPrevue(e, fo, of))}</span></div><b class="abo-prix">${m}</b></div>${suite}
    <p class="note">${m} TTC. Paiement de démonstration, sans renouvellement : à la fin de la période, l'écurie repasse en version gratuite (${ABO.chevaux} chevaux au plus, avec le bandeau).</p>
    <label class="check"><input type="checkbox" id="f_cgv"><span>J'ai lu et j'accepte les <a href="${esc(EQ.legal ? EQ.legal.conditions : './legal/conditions.html')}" target="_blank" rel="noopener">conditions de vente</a>.</span></label>`, {
    submit: `Payer ${m} (démo)`, local: true,
    onSubmit: () => !$('#f_cgv').checked ? 'Coche la case pour accepter les conditions de vente.' : envoi(EQ.payerFictif(fo, of), a => {
      closeSheet();
      toast(`Merci ! ${e.nom || "L'écurie"} est abonnée jusqu'au ${dJour(a.fin)}.`, { fete: true });
      render();
    }, "Le paiement n'a pas pu être enregistré : vérifie ta connexion.")
  });
}

/* ---------- Administration EquiValdi : toutes les écuries ---------- */
function adminSection() {
  if (!window.EQ_MODE || !window.EQ || !EQ.admin) return '';
  return section('Administration', `<p class="note">Compte d'administration EquiValdi : tu vois et gères toutes les écuries, sans apparaître dans leurs équipes.</p>
    <button type="button" class="btn" data-act="admin" style="align-self:flex-start">${ic('barn', 'sm')}Toutes les écuries</button>`);
}
let ADM = null, admEnCours = null;
function chargerAdmin() {
  if (admEnCours) return admEnCours;
  admEnCours = Promise.all([EQ.toutesEcuries(), EQ.tousRetours().catch(() => [])]).then(([l, r]) => { ADM = { t: Date.now(), liste: l, retours: r }; },
    () => { ADM = ADM || { t: Date.now(), liste: [], retours: [], erreur: true }; toast('Impossible de charger les écuries : vérifie ta connexion.', { danger: true }); })
    .then(() => { admEnCours = null; rerenderSoon(); });
  return admEnCours;
}
const admBadge = st => ({ a_vie: ['ok', 'À vie'], abonnee: [st.stripe && st.stripe.etat === 'past_due' ? 'warn' : 'ok', `${{ pro: 'Pro', sanspub: 'Sans pub' }[st.offre] || 'Maison'} · ${st.formule === 'an' ? 'an' : 'mois'}${st.stripe && st.stripe.etat === 'past_due' ? ' · impayé' : ''}`], essai: ['', `Découverte · ${st.jours} j`], gratuit: ['', 'Gratuite'] }[st.code] || ['', '?']);
VIEWS.admin = () => {
  const T = { title: 'Toutes les écuries', eyebrow: 'Administration', fab: null };
  if (!window.EQ || !EQ.admin) return Object.assign(T, { html: emptyH('Réservé', "Cette page est réservée à l'administration EquiValdi.") });
  if (!ADM) { chargerAdmin(); return Object.assign(T, { html: '<p class="note">Chargement des écuries…</p>' }); }
  const tous = ADM.liste.map(s => ({ s, st: aboEtat(s) }));
  const n = (...c) => tous.filter(x => c.includes(x.st.code)).length;
  const f = ['essai', 'abo', 'gratuit', 'calmes'].includes(ui.admFiltre) ? ui.admFiltre : 'toutes';
  // dernière ouverture notée par l'appli (structures.vu, depuis le 11 novembre 2026)
  const ilYa = s => Number.isFinite(s.vu) ? Math.max(0, Math.floor((Date.now() - s.vu) / 86400000)) : null;
  const calme = s => ilYa(s) == null || ilYa(s) > 14;
  const vis = tous.filter(x => f === 'toutes' || (f === 'abo' ? ['abonnee', 'a_vie'].includes(x.st.code) : f === 'calmes' ? calme(x.s) : x.st.code === f));
  const actives7 = tous.filter(x => ilYa(x.s) != null && ilYa(x.s) <= 7).length;
  // messages « Une idée, un souci ? » : les nouveaux d'abord
  const msgs = (ADM.retours || []).slice().sort((a, b) => ((a.statut === 'nouveau') ? 0 : 1) - ((b.statut === 'nouveau') ? 0 : 1) || (b.le || 0) - (a.le || 0));
  const nNouv = msgs.filter(r => r.statut === 'nouveau').length;
  const blocMsgs = msgs.length ? section(`Messages${nNouv ? ` <span class="count">${nNouv}</span>` : ''}`, `<div class="list">${msgs.slice(0, 12).map(r => {
    const T = RETOUR_TYPES.find(x => x.v === r.type) || RETOUR_TYPES[0];
    return `<button type="button" class="row" data-act="adm-msg" data-id="${esc(r.id)}">${lead(T.ic)}<div class="row-main"><div class="row-t trunc">${esc(r.texte)}</div><div class="row-s">${esc([r.nom, r.ecurie, dShort(isoOf(new Date(r.le || 0)))].filter(Boolean).join(' · '))}</div></div>
      <span class="pill ${r.statut === 'nouveau' ? 'warn' : r.statut === 'repondu' ? 'ok' : ''}">${r.statut === 'nouveau' ? 'Nouveau' : r.statut === 'repondu' ? 'Répondu' : 'Traité'}</span></button>`;
  }).join('')}</div>`) : '';
  const parMois = tous.filter(x => x.st.code === 'abonnee').reduce((t, x) => t + (x.st.formule === 'an' ? prixAbo(x.st.offre, 'an') / 12 : prixAbo(x.st.offre, 'mois')), 0);
  const ouv = idEcurie(ecurieOuverte());
  // les cartes des prés demandées à EquiValdi, les plus anciennes d'abord
  const cartes = tous.filter(x => x.s.carteDemande && x.s.carteDemande.statut === 'demandee').sort((a, b) => a.s.carteDemande.le - b.s.carteDemande.le);
  const aDessiner = cartes.length ? section(`Cartes à dessiner <span class="count">${cartes.length}</span>`, `<div class="list">${cartes.map(({ s }) => `<button type="button" class="row" data-act="adm-ecurie" data-sid="${esc(s.id)}"><span class="qa-ic paille">${ic('image')}</span>
      <div class="row-main"><div class="row-t">${esc(s.nom || 'Sans nom')}</div><div class="row-s">${esc(['demandée le ' + dJour(s.carteDemande.le), s.carteDemande.par && s.carteDemande.par.nom].filter(Boolean).join(' · '))}</div></div>
      <span class="pill warn">À dessiner</span></button>`).join('')}</div>`) : '';
  const rows = vis.map(({ s, st }) => {
    const b = admBadge(st), quand = s.creeLe ? 'créée le ' + dShort(isoOf(new Date(s.creeLe))) : '';
    return `<button type="button" class="row" data-act="adm-ecurie" data-sid="${esc(s.id)}"><span class="qa-ic menthe">${ic('barn')}</span>
      <div class="row-main"><div class="row-t">${esc(s.nom || 'Sans nom')}${s.id === ouv ? ' <span class="pill ok">Ouverte</span>' : ''}</div><div class="row-s">${esc([s.commune, quand, s.creePar && s.creePar.nom ? 'par ' + s.creePar.nom : '', ilYa(s) == null ? '' : ilYa(s) === 0 ? "ouverte aujourd'hui" : `ouverte il y a ${nJ(ilYa(s))}`].filter(Boolean).join(' · '))}</div></div>
      <span class="pill ${b[0]}">${esc(b[1])}</span></button>`;
  }).join('');
  return Object.assign(T, {
    html: `<div class="stats">
        <div class="stat"><b>${tous.length}</b><span>${pl(tous.length, 'écurie')}</span></div>
        <div class="stat"><b>${n('essai', 'gratuit')}</b><span>${pl(n('essai', 'gratuit'), 'gratuite')}</span></div>
        <div class="stat"><b>${n('abonnee', 'a_vie')}</b><span>${pl(n('abonnee', 'a_vie'), 'abonnée')}</span></div></div>
      <p class="note">${n('a_vie')} à vie · ${n('essai')} en découverte des fonctions Pro · ${actives7} ${pl(actives7, 'ouverte')} ces 7 derniers jours · environ ${prixTxt(parMois)} par mois d'abonnements en cours (paiements de démonstration compris).</p>
      ${blocMsgs}
      <div class="list"><button type="button" class="row" data-act="open-sondage">${lead('doc')}<div class="row-main"><div class="row-t">Questionnaire</div><div class="row-s">Les réponses au questionnaire public, en chiffres</div></div><span class="row-end">${ic('next', 'sm')}</span></button>
        <button type="button" class="row" data-act="open-rapport">${lead('cal')}<div class="row-main"><div class="row-t">Rapport de la semaine</div><div class="row-s">Un résumé chaque lundi matin, comparé à la semaine d'avant</div></div><span class="row-end">${ic('next', 'sm')}</span></button>
        <button type="button" class="row" data-act="open-usage">${lead('timer')}<div class="row-main"><div class="row-t">Utilisation</div><div class="row-s">Les boutons et les fonctionnalités qui servent le plus</div></div><span class="row-end">${ic('next', 'sm')}</span></button></div>
      ${aDessiner}
      ${segCtl('admFiltre', [['toutes', 'Toutes'], ['essai', 'Découverte'], ['gratuit', 'Gratuites'], ['abo', 'Abonnées'], ['calmes', 'Calmes']], f, 'scroll')}
      <div class="list">${rows || '<div class="row"><div class="row-s">Aucune écurie ici.</div></div>'}</div>
      <button type="button" class="link" data-act="adm-actualiser" style="align-self:flex-start">Actualiser</button>`
  });
};
ACT.admin = () => { ADM = null; const t = topView(); if (t && t.view === 'admin') { render(); return; } push('admin'); };
ACT['adm-actualiser'] = () => { ADM = null; render(); };
ACT['adm-ecurie'] = async d => {
  if (!window.EQ || !EQ.admin) return;
  if (!ADM || !ADM.liste.some(x => x.id === d.sid)) { ADM = null; await chargerAdmin(); }
  const s = ADM && ADM.liste.find(x => x.id === d.sid);
  if (!s) { toast('Écurie introuvable.', { danger: true }); return; }
  let eq = null;
  try { eq = await EQ.equipeDe(d.sid); } catch (e) { eq = null; }
  const st = aboEtat(s), r = aboResume(st) || { titre: '?', detail: '', ic: 'info', ton: '' }, a = s.abonnement || {};
  const g = eq && eq.find(m => m.role === 'gerante'), p = a.paiement;
  const ligne = (t, v) => `<div class="row"><div class="row-main"><div class="row-s">${t}</div><div class="row-t">${v}</div></div></div>`;
  const bt = (act, txt, x = '') => `<button type="button" class="btn small" data-act="adm-action" data-sid="${esc(s.id)}" data-a="${act}"${x}>${txt}</button>`;
  openSheet(s.nom || 'Écurie', `
    <div class="abo-etat ${r.ton}">${ic(r.ic)}<div class="row-main"><b>${esc(r.titre)}</b><span class="small">${esc(r.detail)}</span></div></div>
    <div class="list">
      ${ligne('Gérante', g ? `${esc(g.nom || '')} · ${esc(g.email || '')}` : '—')}
      ${ligne('Équipe', eq ? `${eq.length} ${pl(eq.length, 'personne')}` : 'inconnue')}
      ${ligne('Créée', `${s.creeLe ? esc(dJour(s.creeLe)) : '—'}${s.creePar && s.creePar.nom ? ' par ' + esc(s.creePar.nom) : ''}${s.commune ? ' · ' + esc(s.commune) : ''}`)}
      ${ligne('Dernier paiement', p ? `${eur(p.montant || 0)} · ${p.fournisseur === 'fictif' ? 'démonstration' : p.fournisseur === 'manuel' ? 'enregistré à la main' : p.fournisseur === 'stripe' ? 'Stripe' : esc(p.fournisseur || '')} · ${p.le ? esc(dJour(p.le)) : ''}` : 'Aucun')}
      ${a.source === 'stripe' && a.stripe ? ligne('Stripe', esc([{ active: 'actif', trialing: 'en découverte', past_due: 'paiement refusé', canceled: 'terminé', unpaid: 'impayé', incomplete: 'paiement en attente' }[a.stripe.etat] || a.stripe.etat, a.stripe.resilie ? 'résilié' : '', a.stripe.periodeFin ? "période jusqu'au " + dJour(a.stripe.periodeFin) : ''].filter(Boolean).join(' · '))) : ''}
    </div>
    ${carteAdm(s)}
    <button type="button" class="btn${s.carteDemande && s.carteDemande.statut === 'demandee' ? '' : ' primary'}" data-act="adm-ouvrir" data-sid="${esc(s.id)}">${ic('next', 'sm')}Ouvrir l'écurie</button>
    ${grp('Abonnement', `<div class="btnrow">
      ${bt('essai', "Prolonger la découverte d'un mois")}
      ${['sanspub', 'maison', 'pro'].map(o => bt('payer', `Reçu · ${ABO.offres[o].nom} 1 mois (${prixTxt(prixAbo(o, 'mois'))})`, ` data-f="mois" data-o="${o}"`) + bt('payer', `Reçu · ${ABO.offres[o].nom} 1 an (${prixTxt(prixAbo(o, 'an'))})`, ` data-f="an" data-o="${o}"`)).join('')}
      ${st.code !== 'a_vie' ? bt('a_vie', 'Passer à vie', ' data-confirm="Confirmer : à vie"') : ''}
      ${st.code === 'abonnee' ? `<button type="button" class="btn small danger" data-act="adm-action" data-sid="${esc(s.id)}" data-a="arreter" data-confirm="Confirmer l'arrêt">Arrêter l'abonnement</button>` : ''}
    </div>`)}
    <p class="note">Tu n'apparais pas dans l'équipe de cette écurie, même en l'ouvrant.</p>`);
};
ACT['adm-action'] = async (d, el) => {
  if (el) el.disabled = true;
  try {
    await EQ.gererAbonnement(d.sid, d.a, d.f, d.o);
    ADM = null;
    await chargerAdmin();
    toast('Abonnement mis à jour');
    ACT['adm-ecurie']({ sid: d.sid });
  } catch (e) {
    if (el && el.isConnected) el.disabled = false;
    toast(eqMsg(e, "La modification n'a pas pu être enregistrée : vérifie ta connexion."), { danger: true });
  }
};
ACT['adm-ouvrir'] = d => { toast('Ouverture…'); EQ.ouvrirAdmin(d.sid); };
/* La carte des prés demandée : la demande, la note de la gérante, et de quoi la dessiner */
function carteAdm(s) {
  const d = s.carteDemande;
  if (!d) return '';
  if (d.statut !== 'demandee') return `<p class="small muted">Carte des prés demandée le ${esc(dJour(d.le))}, faite le ${esc(dJour(d.faiteLe || d.le))}${d.faitePar === 'equivaldi' ? ' par EquiValdi' : ' par la gérante'}.</p>`;
  return `<div class="abo-etat warn">${ic('image')}<div class="row-main"><b>Carte des prés à dessiner</b><span class="small">Demandée le ${esc(dJour(d.le))}${d.par && d.par.nom ? ' par ' + esc(d.par.nom) : ''}.</span>${d.note ? `<span class="small">« ${esc(d.note)} »</span>` : ''}</div>
    <button type="button" class="btn small primary" data-act="adm-carte" data-sid="${esc(s.id)}">${ic('edit', 'sm')}Dessiner la carte</button></div>`;
}
ACT['adm-carte'] = d => { toast('Ouverture du plan…'); EQ.ouvrirAdmin(d.sid, 'carte'); };
ACT['adm-quitter'] = () => { if (window.EQ) EQ.quitterAdmin(); };
/* Un message « Une idée, un souci ? » : le texte, d'où il vient, et la réponse (lue par la personne dans ses réglages) */
ACT['adm-msg'] = d => {
  const r = ADM && (ADM.retours || []).find(x => x.id === d.id);
  if (!r) return;
  const T = RETOUR_TYPES.find(x => x.v === r.type) || RETOUR_TYPES[0];
  const ligne = (t, v) => v ? `<div class="row"><div class="row-main"><div class="row-s">${t}</div><div class="row-t">${esc(v)}</div></div></div>` : '';
  const majListe = msg => { ADM = null; chargerAdmin().then(() => toast(msg)); };
  openSheet(T.l, `<div class="box"><p class="msg-texte">${esc(r.texte)}</p></div>
    <div class="list">${ligne('De', [r.nom, r.email].filter(Boolean).join(' · '))}${ligne('Écurie', [r.ecurie, ROLE_LABEL[r.role]].filter(Boolean).join(' · '))}${ligne('Envoyé le', jourHeure(r.le || 0))}${ligne('Téléphone', r.appareil)}${ligne('Version', r.version)}</div>
    ${r.reponse ? `<div class="box ok"><p class="small muted">Ta réponse · ${esc(jourHeure(r.reponse.le))} · ${r.vuLe ? 'lue' : 'pas encore lue'}</p><p class="msg-texte">${esc(r.reponse.texte)}</p></div>` : ''}
    ${fld(r.reponse ? 'Nouvelle réponse' : 'Réponse', area('f_arep', '', 'rows="5" maxlength="2000"'), 'Elle apparaît dans les réglages de la personne, avec une notification à sa prochaine ouverture.')}
    <button type="button" class="btn small" data-act="adm-msg-classer" data-id="${esc(r.id)}" data-s="${r.statut === 'traite' ? (r.reponse ? 'repondu' : 'nouveau') : 'traite'}" style="align-self:flex-start">${r.statut === 'traite' ? 'Rouvrir' : 'Marquer traité'}</button>`, {
    submit: 'Envoyer la réponse', local: true,
    onSubmit: () => {
      if (!val('f_arep')) return 'Écris la réponse.';
      return envoi(EQ.repondreRetour(r.id, val('f_arep')), () => { closeSheet(); majListe('Réponse envoyée'); }, "La réponse n'a pas pu partir : vérifie ta connexion.");
    }
  });
};
ACT['adm-msg-classer'] = (d, el) => {
  if (el) el.disabled = true;
  EQ.classerRetour(d.id, d.s).then(() => { closeSheet(); ADM = null; chargerAdmin(); toast(d.s === 'traite' ? 'Message classé' : 'Message rouvert'); },
    () => { if (el && el.isConnected) el.disabled = false; toast("Ça n'a pas marché : vérifie ta connexion.", { danger: true }); });
};
