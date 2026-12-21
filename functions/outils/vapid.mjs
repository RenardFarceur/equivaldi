#!/usr/bin/env node
/* Crée les clés des notifications (VAPID), une seule fois, dans Google Cloud Shell :
     node outils/vapid.mjs
   - la clé publique est ajoutée à functions/.env.equivaldi (VAPID_PUBLIQUE), lue par les fonctions ;
   - la clé privée est écrite dans ~/vapid-privee.txt, à ranger dans Secret Manager puis à effacer :
       npx firebase-tools functions:secrets:set VAPID_PRIVEE --data-file ~/vapid-privee.txt --project equivaldi && rm ~/vapid-privee.txt
   Relancer ce script change les clés : tous les téléphones devront réactiver les rappels. Il refuse donc de
   remplacer des clés existantes, sauf avec --nouvelles. */
import * as webpushNs from 'web-push';
const webpush = webpushNs.default || webpushNs;
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ENV = join(dirname(fileURLToPath(import.meta.url)), '..', '.env.equivaldi');
const PRIVEE = join(homedir(), 'vapid-privee.txt');
const avant = existsSync(ENV) ? readFileSync(ENV, 'utf8') : '';

if (/^VAPID_PUBLIQUE=.+$/m.test(avant) && !process.argv.includes('--nouvelles')) {
  console.log('Les clés des notifications existent déjà (VAPID_PUBLIQUE dans functions/.env.equivaldi).');
  console.log('Pour les remplacer (tous les téléphones devront réactiver les rappels) : node outils/vapid.mjs --nouvelles');
  process.exit(0);
}
const k = webpush.generateVAPIDKeys();
const lignes = avant.split('\n').filter(l => l && !l.startsWith('VAPID_PUBLIQUE='));
lignes.push(`VAPID_PUBLIQUE=${k.publicKey}`);
writeFileSync(ENV, lignes.join('\n') + '\n');
writeFileSync(PRIVEE, k.privateKey, { mode: 0o600 });
console.log('Clé publique ajoutée à functions/.env.equivaldi');
console.log(`Clé privée écrite dans ${PRIVEE}. Pour la ranger dans le coffre de Firebase :`);
console.log(`  npx firebase-tools functions:secrets:set VAPID_PRIVEE --data-file ${PRIVEE} --project equivaldi && rm ${PRIVEE}`);
