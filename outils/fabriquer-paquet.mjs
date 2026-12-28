#!/usr/bin/env node
// Fabrique un paquet d'épisode (fichier .json) à partir des notes Obsidian.
// Le paquet contient les notes elles-mêmes : il ne doit JAMAIS être versé dans un dépôt.
//
// Usage :
//   node outils/fabriquer-paquet.mjs --episode "Épisode 12 ter" --dossier "<dossier de l'épisode>" \
//        --fiches "<dossier des fiches>" [--fiches "<autre dossier>"] [--boite "<note boîte aux lettres>"] \
//        [--pj "Nom1,Nom2"] --sortie paquet.json
//
// Seules les fiches liées par les notes de l'épisode (et, d'un cran, par ces fiches) sont gardées,
// plus le fil de la campagne (légendes, factions, artefacts, déguisements), la table des blessures, la note du fort et les notes des PJ.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const A = require('../js/analyse.js');
const F = require('../js/fil.js');
const W = require('../js/blessures.js');
const Fo = require('../js/fort.js');
const H = require('../js/histoire.js');
const Li = require('../js/lieux.js');

const args = process.argv.slice(2);
const opt = { fiches: [] };
for (let i = 0; i < args.length; i++) {
  const k = args[i].replace(/^--/, '');
  const v = args[i + 1];
  if (k === 'fiches') opt.fiches.push(v); else opt[k] = v;
  i++;
}
if (!opt.dossier || !opt.sortie) { console.error('Il faut --dossier et --sortie.'); process.exit(1); }

const lire = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return lire(p);
  return e.name.toLowerCase().endsWith('.md') ? [p] : [];
});
const notesEpisode = lire(opt.dossier).map((p) => ({ chemin: path.relative(path.dirname(opt.dossier), p).split(path.sep).join('/'), texte: fs.readFileSync(p, 'utf8') }));
const candidates = opt.fiches.flatMap((d) => lire(d).map((p) => ({ chemin: path.relative(path.dirname(d), p).split(path.sep).join('/'), texte: fs.readFileSync(p, 'utf8') })));
const citees = A.citees(notesEpisode, candidates);
const gardees = citees.concat(candidates.filter((n) => (F.concerne(n) || W.estTable(n) || Li.estTable(n) || Fo.estNote(n) || H.estNote(n)) && !citees.some((x) => A.norm(A.base(x.chemin)) === A.norm(A.base(n.chemin)))));

const notes = notesEpisode.concat(gardees);
if (opt.boite && fs.existsSync(opt.boite)) notes.push({ chemin: path.basename(opt.boite), texte: fs.readFileSync(opt.boite, 'utf8') });
const paquet = {
  format: 'ecran-mj/paquet-1',
  id: A.norm(opt.episode || path.basename(opt.dossier)).replace(/\W+/g, '-'),
  episode: opt.episode || path.basename(opt.dossier),
  cree: new Date().toISOString(),
  pj: opt.pj ? opt.pj.split(',').map((s) => s.trim()).filter(Boolean) : [],
  notes,
};
fs.writeFileSync(opt.sortie, JSON.stringify(paquet));
const ep = A.episode(paquet);
console.log(`Paquet « ${paquet.episode} » : ${notes.length} notes, ${ep.scenes.length} scènes, ${Object.keys(ep.fiches).length} fiches.`);
ep.avertissements.forEach((a) => console.log('  ⚠ ' + a.q + ' · ' + a.o));
