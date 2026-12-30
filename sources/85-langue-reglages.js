
/* ---------- Réglages › Langue et devise ----------
   Par défaut, tout suit le téléphone (05-langue.js). Trois choix possibles :
   - ma langue et ma devise : pour moi, sur ce téléphone ;
   - la devise du carnet (cfg().devise), par la gérante : celle dans laquelle l'équipe note ses montants. Un carnet en
     euros lu par quelqu'un qui compte en francs suisses s'affiche converti (« ≈ »), mais les montants notés ne changent pas. */
const nomDevise = d => { try { const n = new Intl.DisplayNames([LOCALE], { type: 'currency' }).of(d); return `${n.charAt(0).toUpperCase()}${n.slice(1)} (${signeDevise(d)})`; } catch (e) { return d; } };
const selectHtml = (id, opts, val, aria) => `<select class="rinput rselect" id="${id}" aria-label="${esc(aria)}">${opts.map(([v, l]) => `<option value="${esc(v)}"${v === val ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
const devisesTriees = () => DEVISES.map(d => [d, nomDevise(d)]).sort((a, b) => a[1].localeCompare(b[1], LANGUE));
const dateTaux = () => TAUX && validISO(TAUX.date) ? dFull(TAUX.date) : '';
const noteTaux = () => `Les prix marqués « ≈ » sont convertis à titre indicatif${dateTaux() ? `, au taux du ${dateTaux()}` : ''}.`;
const gereDevise = () => (window.EQ_MODE ? (ecurieOuverte() || {}).role === 'gerante' : me.owner !== false) && !sync.readOnly;
function langueHtml() {
  const lg = lsTexte('equivaldi:langue:v1'), auto = choisirLangue(PREFS), dv = deviseChoisie(), tel = deviseDuTelephone(PREFS), livre = deviseCarnet(), moi = maDevise();
  const ligne = (t, s, champ) => `<div class="row row-choix"><div class="row-main"><div class="row-t">${t}</div><div class="row-s">${s}</div></div>${champ}</div>`;
  const note = moi === livre && moi === 'EUR' ? '' : tauxDe(moi) == null || tauxDe(livre) == null
    ? '<p class="note">Le taux de change n\'est pas encore arrivé : les prix restent dans leur devise d\'origine.</p>' : `<p class="note">${noteTaux()}</p>`;
  return section('Langue et devise', `<div class="list">
    ${ligne('Langue', "Pour toi, sur ce téléphone", selectHtml('lg_langue', [['', `Automatique · ${LANGUES[auto]}`], ...Object.entries(LANGUES)], LANGUES[lg] ? lg : '', 'Langue'))}
    ${ligne('Devise des prix', "Pour toi, sur ce téléphone", selectHtml('lg_devise', [['', `Automatique · ${nomDevise(tel)}`], ...devisesTriees()], dv, 'Devise des prix'))}
    ${gereDevise() ? ligne('Devise du carnet', "Celle dans laquelle l'équipe note les montants", selectHtml('lg_livre', devisesTriees(), livre, 'Devise du carnet')) : ''}
  </div>${note}`);
}
function choisirDeviseCarnet(d) {
  const poser = () => { putCfg(Object.assign({}, S.cfg || {}, { devise: d })); toast('Devise du carnet enregistrée'); };
  if (!montantsNotes()) { poser(); return; }
  openSheet('Changer la devise du carnet', `<p class="note">Les montants déjà notés gardent leur chiffre : <b>${montant(50, deviseCarnet())}</b> devient <b>${montant(50, d)}</b>, sans conversion.</p>
    <p class="note">Choisis cette devise si tes montants sont déjà notés ainsi. Pour seulement lire les prix dans une autre devise, change plutôt « Devise des prix ».</p>`, {
    submit: 'Changer la devise', onSubmit: poser
  });
  render();   // la liste revient sur la devise actuelle tant que rien n'est confirmé
}
/* Un montant a-t-il déjà été noté dans ce carnet ? */
const montantsNotes = () => depenses().length > 0 || ['soins', 'seances', 'concours', 'foin', 'stocks'].some(c => list(c).some(o => Number(o.cout || o.frais || o.prix) > 0))
  || chevaux(true).some(h => pensionDe(h) || dpsDe(h).some(x => Number(x.part) > 0));
document.addEventListener('change', e => {
  const t = e.target;
  if (!t || !/^lg_/.test(t.id || '')) return;
  if (t.id === 'lg_livre') { choisirDeviseCarnet(t.value); return; }
  try {
    const cle = t.id === 'lg_langue' ? 'equivaldi:langue:v1' : 'equivaldi:devise:v1';
    if (t.value) localStorage.setItem(cle, t.value); else localStorage.removeItem(cle);
  } catch (x) { /* stockage indisponible */ }
  if (t.id === 'lg_langue') location.reload(); else render();
});

/* Une écurie toute neuve note ses montants dans la devise du téléphone de sa gérante. Les écuries d'avant cette
   version restent en euros, comme toute écurie où un montant est déjà noté. */
const DEVISE_DEPUIS = Date.UTC(2026, 11, 30);
let deviseVue = false;
function deviseNouvelleEcurie() {
  const e = ecurieOuverte() || {};
  if (deviseVue || !window.EQ_MODE || e.demo || e.fantome || e.role !== 'gerante' || !(e.creeLe >= DEVISE_DEPUIS) || !sync.loaded.has('config/reglages') || !COLS.every(c => sync.loaded.has(c))) return;
  deviseVue = true;
  if (!(S.cfg && S.cfg.devise) && maDevise() !== 'EUR' && !montantsNotes()) putCfg(Object.assign({}, S.cfg || {}, { devise: maDevise() }));
}

/* Taux de change : taux.json, sur notre site (mis à jour chaque semaine par GitHub). Le dernier reçu sert sans réseau. */
poserTaux(lsGet('equivaldi:taux:v1'));
if (window.EQ_MODE) fetch('./taux.json').then(r => r.ok ? r.json() : null).then(t => {
  if (!t || !t.taux) return;
  poserTaux(t); lsSet('equivaldi:taux:v1', t);
  if (maDevise() !== 'EUR' || deviseCarnet() !== 'EUR') rerenderSoon();
}).catch(() => { /* hors ligne : on garde le dernier taux */ });
