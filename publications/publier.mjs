// Publie sur la page Facebook et le compte Instagram les éléments de calendrier.json arrivés à échéance.
// Sans PUBLICATION_ACTIVE=oui : essai à blanc, rien n'est envoyé. « node publier.mjs verifier » teste le jeton.
import { readFileSync, writeFileSync, existsSync, appendFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const RETARD_MAX_H = 12;   // au-delà, on ne publie plus : pas de rattrapage en rafale

export function heureParis(d) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Paris', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(d).map(x => [x.type, x.value]));
  return Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}Z`);
}

export function aPublier(calendrier, etat, maintenant) {
  const ici = heureParis(maintenant);
  return calendrier.publications.flatMap(pub => {
    const retard = (ici - Date.parse(`${pub.date}T${pub.heure}Z`)) / 3600e3;
    if (!(retard >= 0 && retard <= RETARD_MAX_H)) return [];
    return pub.reseaux.filter(r => !etat[`${pub.id}:${r}`]).map(reseau => ({ pub, reseau }));
  });
}

export function legendeFinale(pub, codes) {
  const texte = codes == null ? pub.legende : pub.legende.replaceAll('XX', String(codes));
  return pub.hashtags ? `${texte}\n\n${pub.hashtags}` : texte;
}

export function probleme(pub, reseau, legende, existe) {
  if (!['image', 'reel'].includes(pub.type)) return `type inconnu : ${pub.type}`;
  if (!existe(pub.fichier)) return `fichier absent : campagne/${pub.fichier}`;
  if (reseau === 'instagram' && pub.type === 'image' && !/\.jpe?g$/i.test(pub.fichier)) return 'Instagram n’accepte que le JPEG';
  if (/\bXX\b/.test(legende)) return 'le nombre de codes restants (XX) n’est pas rempli';
  if (legende.includes('BIENVENUE50') && !/100 premières utilisations/.test(legende)
      && !/100 premières écuries/.test(legende)) return 'BIENVENUE50 cité sans ses conditions';
  return null;
}

export function client({ pageId, jeton, version = 'v26.0', base = 'https://equivaldi.fr/campagne/', fetch = globalThis.fetch,
  attendre = ms => new Promise(r => setTimeout(r, ms)) }) {
  async function appel(chemin, params = {}, methode = 'POST') {
    const url = new URL(`https://graph.facebook.com/${version}/${chemin}`);
    const options = { method: methode, headers: { Authorization: `Bearer ${jeton}` } };
    if (methode === 'GET') url.search = new URLSearchParams(params);
    else options.body = new URLSearchParams(params);
    const r = await fetch(url, options);
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new Error(`${chemin} : ${j.error?.message || `HTTP ${r.status}`}`);
    return j;
  }
  async function compteInstagram() {
    const j = await appel(pageId, { fields: 'name,instagram_business_account{id,username}' }, 'GET');
    return { page: j.name, ig: j.instagram_business_account };
  }
  // Chaque fonction prépare l'envoi puis renvoie le geste final, seul à rendre la publication visible.
  async function preparer(reseau, pub, legende) {
    const media = base + encodeURIComponent(pub.fichier);
    if (reseau === 'instagram') {
      const { ig } = await compteInstagram();
      if (!ig) throw new Error('aucun compte Instagram professionnel relié à la page Facebook');
      const boite = await appel(`${ig.id}/media`, pub.type === 'reel'
        ? { media_type: 'REELS', video_url: media, caption: legende }
        : { image_url: media, caption: legende });
      for (let i = 0; ; i++) {
        const { status_code } = await appel(boite.id, { fields: 'status_code' }, 'GET');
        if (status_code === 'FINISHED') break;
        if (status_code === 'ERROR' || status_code === 'EXPIRED' || i >= 40) throw new Error(`Instagram n'a pas traité le fichier (${status_code})`);
        await attendre(10000);
      }
      return async () => (await appel(`${ig.id}/media_publish`, { creation_id: boite.id })).id;
    }
    if (pub.type === 'image') return async () => (await appel(`${pageId}/photos`, { url: media, caption: legende })).post_id;
    const { video_id, upload_url } = await appel(`${pageId}/video_reels`, { upload_phase: 'start' });
    const r = await fetch(upload_url, { method: 'POST', headers: { Authorization: `OAuth ${jeton}`, file_url: media } });
    if (!r.ok) throw new Error(`envoi de la vidéo à Facebook : HTTP ${r.status}`);
    return async () => {
      await appel(`${pageId}/video_reels`, { upload_phase: 'finish', video_id, video_state: 'PUBLISHED', description: legende });
      return video_id;
    };
  }
  return { preparer, compteInstagram };
}

export async function publier({ calendrier, etat, maintenant, api, actif, existe, sauver, dire }) {
  let echecs = 0;
  for (const { pub, reseau } of aPublier(calendrier, etat, maintenant)) {
    const cle = `${pub.id}:${reseau}`, nom = `${pub.date} ${pub.heure} ${reseau} (${pub.fichier})`;
    const legende = legendeFinale(pub, calendrier.codes_restants);
    const souci = probleme(pub, reseau, legende, existe);
    if (souci) {
      dire(`⚠️ Non publié, ${nom} : ${souci}`);
      // un seul e-mail par publication bloquée ; elle repart toute seule si c'est corrigé à temps
      if (actif && !etat[`${cle}:alerte`]) { echecs++; etat[`${cle}:alerte`] = maintenant.toISOString(); await sauver(etat); }
      continue;
    }
    if (!actif) { dire(`Essai à blanc, serait publié : ${nom}`); continue; }
    let geste;
    try { geste = await api.preparer(reseau, pub, legende); }
    catch (e) { dire(`⚠️ Échec, ${nom} : ${e.message} (nouvel essai au prochain passage)`); echecs++; continue; }
    // noté AVANT le geste final : en cas de coupure, on préfère un oubli signalé à un doublon
    etat[cle] = { statut: 'incertain', le: maintenant.toISOString() };
    await sauver(etat);
    try {
      etat[cle] = { statut: 'publié', le: maintenant.toISOString(), ref: await geste() };
      dire(`✅ Publié : ${nom}`);
    } catch (e) { dire(`⚠️ À vérifier à la main, ${nom} : ${e.message}`); echecs++; }
    await sauver(etat);
  }
  return echecs;
}

function dire(ligne) {
  console.log(ligne);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `- ${ligne}\n`);
}

async function main() {
  const api = client({ pageId: process.env.META_PAGE_ID, jeton: process.env.META_JETON });
  if (process.argv[2] === 'verifier') {
    const { page, ig } = await api.compteInstagram();
    dire(`Page Facebook : ${page}. Instagram relié : ${ig ? '@' + ig.username : 'AUCUN'}`);
    if (!ig) process.exitCode = 1;
    return;
  }
  const dossier = process.env.DOSSIER_ETAT;
  const actif = process.env.PUBLICATION_ACTIVE === 'oui';
  if (actif && !(dossier && process.env.META_PAGE_ID && process.env.META_JETON)) throw new Error('DOSSIER_ETAT, META_PAGE_ID et META_JETON sont nécessaires');
  const fichier = dossier && path.join(dossier, 'etat.json');
  const git = (...a) => execFileSync('git', ['-C', dossier, ...a], { stdio: 'inherit' });
  const echecs = await publier({
    calendrier: JSON.parse(readFileSync(path.join(ICI, 'calendrier.json'), 'utf8')),
    etat: fichier && existsSync(fichier) ? JSON.parse(readFileSync(fichier, 'utf8')) : {},
    maintenant: new Date(), api, actif, dire,
    existe: f => existsSync(path.join(ICI, '..', 'campagne', f)),
    sauver: etat => {
      writeFileSync(fichier, JSON.stringify(etat, null, 2) + '\n');
      git('add', 'etat.json'); git('commit', '-qm', 'État des publications'); git('push', '-q', 'origin', 'HEAD:publications-etat');
    },
  });
  if (echecs) process.exitCode = 1;   // GitHub envoie alors un e-mail
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
