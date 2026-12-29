#!/usr/bin/env node
// Lit et écrit un épisode dans le coffre en ligne, à partir d'une copie (git clone) du dépôt privé `ecran-mj-donnees`.
// L'appli relit le coffre dès qu'elle revient à l'écran : l'épisode déposé s'affiche sans import.
// Le coffre contient les notes du MJ : rien de ce qu'il contient ne va dans le dépôt de l'appli.
//
// Usage :
//   node outils/coffre.mjs liste   --coffre <copie>
//   node outils/coffre.mjs sortir  --coffre <copie> --id episode-13 --dossier <dossier vide>
//   node outils/coffre.mjs deposer --coffre <copie> --dossier <dossier> [--id episode-13] [--episode "Épisode 13"] [--pj "Nom1,Nom2"] [--chat <lien>]
//   node outils/coffre.mjs chat    --coffre <copie> --id episode-13 --chat <lien>   (le lien de la discussion Claude de l'épisode, seul)
//   (--site stable pour le site stable, sinon dev)
//
// Avant : git pull. Après : git add, commit, push, sans jamais forcer. Si le push est refusé, l'appli a écrit
// entre-temps : git reset --hard origin/<branche>, puis déposer à nouveau. Seuls l'épisode et la liste sont touchés ;
// la séance, le journal, la campagne et les images ne le sont jamais.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const A = createRequire(import.meta.url)('../js/analyse.js');

const [action, ...args] = process.argv.slice(2);
const opt = { site: 'dev' };
for (let i = 0; i < args.length; i += 2) opt[args[i].replace(/^--/, '')] = args[i + 1];
const arreter = (t) => { console.error(t); process.exit(1); };
if (!['liste', 'sortir', 'deposer', 'chat'].includes(action) || !opt.coffre || !['dev', 'stable'].includes(opt.site)) arreter('Il faut liste, sortir, deposer ou chat, et --coffre.');
if (['sortir', 'deposer'].includes(action) && !opt.dossier) arreter('Il faut --dossier.');
if ((action === 'chat' || opt.chat) && !A.lienChat(opt.chat)) arreter('Il faut --chat avec un lien https://claude.ai/…');

const fichier = (cle) => path.join(opt.coffre, opt.site, ...cle.split('/').map(encodeURIComponent)) + '.json';
const lire = (cle, defaut) => (fs.existsSync(fichier(cle)) ? JSON.parse(fs.readFileSync(fichier(cle), 'utf8')) : defaut);
const ecrire = (cle, v) => { fs.mkdirSync(path.dirname(fichier(cle)), { recursive: true }); fs.writeFileSync(fichier(cle), JSON.stringify(v)); };
const liste = lire('paquets', []);

if (action === 'liste') {
  liste.forEach((e) => console.log(`${e.id} · ${e.titre} · ${e.scenes} scènes, ${e.fiches} fiches`));
  const v = lire('verrou', null); if (v) console.log(`Séance ouverte sur ${v.nom} : ${v.ep || 'campagne'}`);
} else if (action === 'sortir') {
  const p = lire('paquet/' + opt.id, null); if (!p) arreter('Épisode absent du coffre : ' + opt.id);
  if (fs.existsSync(opt.dossier) && fs.readdirSync(opt.dossier).length) arreter('Le dossier de sortie n\'est pas vide.');
  const racine = path.resolve(opt.dossier);
  p.notes.forEach((n) => {
    const f = path.resolve(racine, n.chemin); if (!f.startsWith(racine + path.sep)) arreter('Chemin de note refusé : ' + n.chemin);
    fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, n.texte);
  });
  console.log(`${p.notes.length} notes sorties.`);
} else if (action === 'chat') {
  const p = lire('paquet/' + opt.id, null); if (!p) arreter('Épisode absent du coffre : ' + opt.id);
  p.chat = opt.chat; ecrire('paquet/' + opt.id, p); console.log('Lien de la discussion posé sur ' + opt.id + '.');
} else {
  const notes = fs.readdirSync(opt.dossier, { recursive: true }).map(String).filter((f) => /\.md$/i.test(f)).sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }))
    .map((f) => ({ chemin: f.split(path.sep).join('/'), texte: fs.readFileSync(path.join(opt.dossier, f), 'utf8') }));
  if (!notes.length) arreter('Aucune note .md dans ce dossier.');
  const id = opt.id || A.norm(opt.episode || '').replace(/\W+/g, '-'); if (!id) arreter('Il faut --id ou --episode.');
  const ancien = lire('paquet/' + id, null); if (!ancien && !opt.episode) arreter('Épisode absent du coffre : donne --episode pour le créer.');
  const p = Object.assign({ format: 'ecran-mj/paquet-1', id, pj: [] }, ancien, { cree: new Date().toISOString(), notes });
  if (opt.episode) p.episode = opt.episode; if (opt.pj) p.pj = opt.pj.split(',').map((s) => s.trim()).filter(Boolean);
  if (opt.chat) p.chat = opt.chat;
  const ep = A.episode(p); if (!ep.scenes.length) arreter('Aucune scène lue : rien n\'est déposé.');
  const e = A.entree(p, ep, ancien, 'Claude');
  ecrire('paquet/' + id, p); ecrire('paquets', [e].concat(liste.filter((x) => x.id !== id)));
  console.log(`${id} déposé : ${e.scenes} scènes, ${e.fiches} fiches.`);
  if (e.diff) Object.entries(e.diff).forEach(([k, l]) => { if (l.length) console.log(`  ${k} : ${l.join(', ')}`); });
  ep.avertissements.forEach((a) => console.log('  ⚠ ' + a.q + ' · ' + a.o));
}
