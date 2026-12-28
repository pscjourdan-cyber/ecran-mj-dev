// Essai de l'import d'un épisode avec ses fiches (dossier entier, zip, fichiers, fiches manquantes), avec un coffre inventé.
// Usage : SORTIE=/dossier/captures [PAQUET=/chemin/vers/paquet.json] node tests/import.js [url]
// Avec PAQUET (privé, jamais dans le dépôt), le même essai est refait sur un épisode réel, remis en dossiers.
const { chromium } = require('./navigateur');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { execFileSync } = require('child_process');
const A = require('../js/analyse.js');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
const note = (type, titre, corps, plus) => `---\ntype: ${type}\n${plus || ''}---\n# ${titre}\n\n${corps}\n`;

const EPISODE = {
  'Épisode 1/0. Fiche de route - Épisode 1.md': note('fiche de route', 'Épisode 1 — Le moulin', '**[[1. Le Pont]]** · 15 min\nUn pont.\n\n**[[2. La Nuit]]** · 10 min\nUne nuit.', 'episode: 1\n'),
  'Épisode 1/1. Le Pont.md': note('scène', '1. Le Pont', '[[Odile]] : « Halte ! »\n\n**COMBAT** : 3 × [[Loups gris]]\n\nLes [[loups gris]] rôdent près du [[Vieux Moulin]].', 'episode: 1\n'),
  'Épisode 1/2. La Nuit.md': note('scène', '2. La Nuit', '[[Odile]] dort. **COMBAT** ailleurs.\n\n[[La cour]]', 'episode: 1\n'),
  'Épisode 1/La cour.md': note('lieu', 'La cour', 'Une cour.', 'episode: 1\n'),
};
const FICHES = {
  'Général/PNJ/Odile.md': note('pnj', 'Odile', '**Voix** : cassée. Sœur de [[Berthe]], vue dans [[1. La Crypte]].'),
  'Général/PNJ/Berthe.md': note('pnj', 'Berthe', 'Amie de [[Gaspard]].'),
  'Général/PNJ/Gaspard.md': note('pnj', 'Gaspard', 'Trop loin : deux crans.'),
  'Général/PNJ/Inconnu.md': note('pnj', 'Inconnu', 'Jamais cité.'),
  'Général/MONSTRES/Loups gris.md': note('créature', 'Loups gris', '**Force** : 3 / 3'),
  'Général/LIEUX/Le moulin.md': note('lieu', 'Le moulin', 'Un moulin.', 'alias:\n  - Vieux Moulin\n'),
  'Général/Rencontres forêt.md': note('rencontres', 'Rencontres forêt', '| d6 | Rencontre |\n| - | - |\n| 1 | 2 × [[Loups gris]] |\n| 2 | Rien |'),
};
const AUTRE = {
  'Épisode 2/0. Fiche de route - Épisode 2.md': note('fiche de route', 'Épisode 2 — La crypte', '**[[1. La Crypte]]** · 15 min', 'episode: 2\n'),
  'Épisode 2/1. La Crypte.md': note('scène', '1. La Crypte', 'Noir.', 'episode: 2\n'),
  'Épisode 2/Odile.md': note('pnj', 'Odile (vieille version)', 'Ancienne.'),
};

function coffreReel(p) {
  const f = {}; p.notes.forEach((n) => { f[n.chemin] = n.texte; });
  return { ep: Object.fromEntries(Object.entries(f).filter(([k]) => !k.startsWith('Général/'))), fiches: Object.fromEntries(Object.entries(f).filter(([k]) => k.startsWith('Général/'))) };
}
// Petit fabricant de zip pour les cas particuliers. o : cp850 (vieux Windows), stocke (sans compression), code (mot de passe)
const CP = { É: 0x90, é: 0x82, ê: 0x88, à: 0x85 };
function zip(contenu, o = {}) {
  const locaux = []; const table = []; let place = 0;
  for (const [nom, texte] of Object.entries(contenu)) {
    const n = o.cp850 ? Buffer.from([...nom].map((c) => CP[c] || c.charCodeAt(0))) : Buffer.from(nom);
    const brut = Buffer.from(texte); const d = o.stocke ? brut : zlib.deflateRawSync(brut);
    const h = Buffer.alloc(26); h.writeUInt16LE(20, 0); h.writeUInt16LE((o.cp850 ? 0 : 0x800) | (o.code ? 1 : 0), 2); h.writeUInt16LE(o.stocke ? 0 : 8, 4);
    h.writeUInt32LE(zlib.crc32 ? zlib.crc32(brut) : 0, 10); h.writeUInt32LE(d.length, 14); h.writeUInt32LE(brut.length, 18); h.writeUInt16LE(n.length, 22);
    const fin = Buffer.alloc(14); fin.writeUInt32LE(place, 10);
    locaux.push(Buffer.from('PK\x03\x04'), h, n, d); table.push(Buffer.from('PK\x01\x02\x14\x00'), h, fin, n);
    place += 30 + n.length + d.length;
  }
  const t = Buffer.concat(table); const e = Buffer.alloc(22); const nb = Object.keys(contenu).length;
  e.write('PK\x05\x06', 'latin1'); e.writeUInt16LE(nb, 8); e.writeUInt16LE(nb, 10); e.writeUInt32LE(t.length, 12); e.writeUInt32LE(place, 16);
  return Buffer.concat([...locaux, t, e]);
}
const fichierZip = (nom, buffer) => ({ name: nom, mimeType: 'application/zip', buffer });
// Un vrai zip, fait par la commande du système
function vraiZip(contenu) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'zip-'));
  Object.entries(contenu).forEach(([k, t]) => { const f = path.join(d, 'c', k); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); });
  execFileSync('zip', ['-qr', '../c.zip', '.'], { cwd: path.join(d, 'c') });
  return fs.readFileSync(path.join(d, 'c.zip'));
}
const plats = (o) => Object.entries(o).map(([k, t]) => ({ name: k.split('/').pop(), mimeType: 'text/markdown', buffer: Buffer.from(t) }));

async function page(b, vue, sansSelecteur) {
  const p = await (await b.newContext({ viewport: vue, hasTouch: true })).newPage();
  p.erreurs = []; p.on('pageerror', (e) => p.erreurs.push(e.message));
  if (sansSelecteur) await p.addInitScript(() => { delete window.showDirectoryPicker; });
  await p.goto(URL_APPLI);
  return p;
}
// Le prochain dossier choisi : de vrais fichiers, dans le système de fichiers privé du navigateur
const poser = (p, nom, contenu) => p.evaluate(async ([nom, contenu]) => {
  const racine = await navigator.storage.getDirectory();
  const d = await racine.getDirectoryHandle(nom, { create: true });
  for (const [chemin, texte] of Object.entries(contenu)) {
    const m = chemin.split('/'); let x = d;
    for (const s of m.slice(0, -1)) x = await x.getDirectoryHandle(s, { create: true });
    const w = await (await x.getFileHandle(m[m.length - 1], { create: true })).createWritable(); await w.write(texte); await w.close();
  }
  window.showDirectoryPicker = async () => d;
}, [nom, contenu]);
const message = async (p) => { await p.waitForSelector('.message:not(.attente)'); return (await p.textContent('.message')).replace(/\s+/g, ' '); };
const gardees = (p) => p.evaluate(() => { const id = JSON.parse(localStorage.getItem('ecran-mj/paquets'))[0].id; return JSON.parse(localStorage.getItem('ecran-mj/paquet/' + id)).notes.map((n) => n.chemin.split('/').pop().replace('.md', '')).sort(); });
const debords = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

async function essai(nom, vue) {
  console.log('== ' + nom);
  const b = await chromium.launch();

  let p = await page(b, vue);
  await p.screenshot({ path: path.join(SORTIE, nom + '-import-vide.png') });
  await poser(p, 'Coffre', Object.assign({ '.obsidian/x.md': 'non', 'image.png': 'non' }, EPISODE, FICHES, AUTRE));
  await p.click('[data-a="dossier"]');
  await p.waitForSelector('[data-a="choisir-episode"]');
  ok((await p.$$eval('[data-a="choisir-episode"]', (x) => x.map((e) => e.textContent).join())) === 'Épisode 2,Épisode 1', 'coffre entier : l\'appli demande quel épisode');
  await p.screenshot({ path: path.join(SORTIE, nom + '-import-choix.png') });
  await p.click('text="Épisode 1"');
  await p.waitForSelector('.message.ok');
  ok(/Aucune fiche ne manque/.test(await message(p)), await message(p));
  let g = await gardees(p);
  ok(['Odile', 'Berthe', 'Loups gris', 'Le moulin', 'La cour', 'Rencontres forêt', '1. Le Pont'].every((x) => g.includes(x)) && !['Inconnu', 'Gaspard', '1. La Crypte'].some((x) => g.includes(x)), 'seules les notes utiles sont gardées : ' + g.join(', '));
  ok(await p.evaluate(() => !/vieille version/.test(JSON.stringify(localStorage))), 'à nom égal, la fiche générale passe avant celle d\'un autre épisode');
  ok(!p.erreurs.length, 'aucune erreur JavaScript ' + p.erreurs.join(' / '));

  p = await page(b, vue);
  await poser(p, 'A', EPISODE); await p.click('[data-a="dossier"]');
  const m = await message(p);
  ok(/Il manque 3 fiches/.test(m), 'épisode seul : ' + m);
  const l = await p.$$eval('.message li', (x) => x.map((e) => e.textContent));
  ok(l.length === 3 && l.includes('Loups gris · scène 1 (combat)'), 'une seule ligne par fiche : ' + l.join(' | '));
  ok(await debords(p), 'rien ne déborde en largeur');
  await p.screenshot({ path: path.join(SORTIE, nom + '-import-manque.png') });
  await p.click('.reprendre'); await p.waitForSelector('main.scene');
  await p.click(vue.width < 1000 ? 'button.outil[data-p="route"]' : 'nav.route .sc >> nth=1'); // une séance en cours
  if (vue.width < 1000) await p.click('nav.route .sc >> nth=1');
  await p.goto(URL_APPLI); await p.click('[data-a="verifier"]');
  await p.waitForSelector('.panneau .message.alerte');
  await p.screenshot({ path: path.join(SORTIE, nom + '-verifier-manque.png') });
  await poser(p, 'B', Object.fromEntries(Object.entries(FICHES).map(([k, t]) => [k.replace('Général/', ''), t])));
  await p.click('.panneau .message.alerte [data-a="dossier"]');
  await p.waitForFunction(() => !document.querySelector('.panneau .message.alerte') && document.querySelector('.panneau .message.ok'));
  ok(true, 'fiches ajoutées depuis « Vérifier » : ' + await message(p));
  g = await gardees(p);
  ok(g.includes('Odile') && !g.includes('Inconnu'), 'le tri se fait aussi à l\'ajout');
  ok(/La Nuit/.test(await p.textContent('nav.route [aria-current]')), 'la séance en cours n\'a pas bougé');
  await p.screenshot({ path: path.join(SORTIE, nom + '-verifier-ok.png') });
  await p.click('.panneau .retour'); await p.click('main.scene .lien, main.scene button.nom');
  ok(await p.textContent('aside.fiche h2') === 'Odile', 'la fiche ajoutée s\'ouvre tout de suite');
  ok(!p.erreurs.length, 'aucune erreur JavaScript ' + p.erreurs.join(' / '));

  p = await page(b, vue);
  await p.setInputFiles('input[data-a="importer"]', plats(EPISODE));
  ok(/Il manque 3 fiches/.test(await message(p)), 'fichiers choisis un par un : fiches manquantes signalées');
  await p.setInputFiles('input[data-a="importer-fiches"]', plats(FICHES));
  await p.waitForSelector('.message.ok');
  ok(/2 autres notes laissées/.test(await message(p)), await message(p));
  await p.click('[data-a="garder-laissees"]');
  await p.waitForFunction(() => !document.querySelector('[data-a="garder-laissees"]'));
  ok((await gardees(p)).includes('Inconnu'), '« Garder aussi » ajoute les notes laissées de côté');
  await p.setInputFiles('input[data-a="importer"]', { name: 'Odile.md', mimeType: 'text/markdown', buffer: Buffer.from(note('pnj', 'Odile', 'Nouvelle.')) });
  await p.waitForFunction(() => /1 note ajoutée/.test(document.querySelector('.message').textContent));
  ok((await gardees(p)).filter((x) => x === 'Odile').length === 1, 'une fiche réimportée remplace l\'ancienne');
  ok(!p.erreurs.length, 'aucune erreur JavaScript ' + p.erreurs.join(' / '));

  p = await page(b, vue, true); // navigateur sans sélecteur de dossier récent
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'coffre-'));
  Object.entries(Object.assign({}, EPISODE, FICHES)).forEach(([k, t]) => { const f = path.join(tmp, A.norm(k).replace('general', 'fiches')); // sans accents : le navigateur d'essai lit mal les chemins accentués
    fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); });
  const [choix] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-a="dossier"]')]);
  await choix.setFiles(tmp);
  const ma = await message(p); ok(/Aucune fiche ne manque/.test(ma), 'ancienne méthode de choix d\'un dossier : ' + ma);
  p = await page(b, vue);
  await p.evaluate(() => { window.showDirectoryPicker = async () => { throw new DOMException('x', 'SecurityError'); }; });
  await p.click('[data-a="dossier"]');
  ok(/Choisir des fichiers/.test(await message(p)), 'dossier refusé : l\'appli propose les fichiers');

  // Zips
  const IMPORT = 'input[data-a="importer-zip"]';
  p = await page(b, vue);
  await p.setInputFiles(IMPORT, fichierZip('Coffre.zip', vraiZip(Object.assign({ '.obsidian/x.md': 'non', '__MACOSX/._1. Le Pont.md': 'non', 'image.png': 'non' }, EPISODE, FICHES, AUTRE))));
  await p.waitForSelector('[data-a="choisir-episode"]');
  ok(/Ce zip en contient 2/.test(await message(p)), 'zip du coffre entier : l\'appli demande quel épisode');
  await p.click('text="Épisode 1"'); await p.waitForSelector('.message.ok');
  const gz = await gardees(p);
  ok(['Odile', 'Berthe', 'Loups gris', 'Le moulin', 'La cour', 'Rencontres forêt'].every((x) => gz.includes(x)) && !['Inconnu', 'Gaspard', '1. La Crypte', 'x'].some((x) => gz.includes(x)), 'zip du coffre : mêmes notes gardées qu\'avec le dossier : ' + await message(p));
  ok(!p.erreurs.length, 'aucune erreur JavaScript ' + p.erreurs.join(' / '));

  p = await page(b, vue);
  const nu = Object.fromEntries(Object.entries(EPISODE).map(([k, t]) => [k.replace('Épisode 1/', ''), t]));
  await p.setInputFiles(IMPORT, fichierZip('Archive (1).zip', zip(nu, { stocke: true })));
  ok(/Il manque 3 fiches/.test(await message(p)), 'notes zippées sans dossier : épisode importé, 3 fiches manquantes');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('ecran-mj/paquets'))[0].id) === 'episode-1', 'son nom vient de la fiche de route, pas de « Archive (1) »');
  await p.screenshot({ path: path.join(SORTIE, nom + '-zip-manque.png') });
  await p.setInputFiles('input[data-a="importer-fiches"]', { name: 'document', mimeType: 'application/octet-stream', buffer: zip(FICHES, { cp850: true }) });
  await p.waitForSelector('.message.ok');
  ok((await gardees(p)).includes('Rencontres forêt'), 'zip de fiches sans extension, vieux Windows, accents compris : ' + await message(p));
  await p.setInputFiles(IMPORT, fichierZip('Épisode 1.zip', zip(EPISODE)));
  await p.waitForFunction(() => /est importé/.test(document.querySelector('.message').textContent));
  ok((await gardees(p)).includes('Odile') && await p.evaluate(() => JSON.parse(localStorage.getItem('ecran-mj/paquets')).length) === 1, 'réimporter le zip de l\'épisode garde les fiches déjà là, sans doublon');

  // Épisode sans fiche de route, notes sans en-tête
  const SEUL = { 'Le gué.md': '# Le gué\n\n> Épisode 3, ouverture. À fusionner.\n> Pages : aucune.\n\n**Où :** au bord de [[La cour]]\n**Déclencheur :** la nuit tombe.\n\n## Texte à lire\n\n> *Il fait noir.*\n\nMUSIQUE : à choisir', 'Continuité.md': '# Continuité\n\n> Proposition.\n\nVoir [[Le gué]].' };
  const epSeul = () => p.evaluate(() => { const l = JSON.parse(localStorage.getItem('ecran-mj/paquets')); return l.map((x) => x.titre + ' ' + x.scenes + '/' + x.fiches).join(' | '); });
  for (const avec of [false, true]) {
    p = await page(b, vue);
    if (avec) { await p.setInputFiles(IMPORT, fichierZip('Épisode 1.zip', zip(EPISODE))); await message(p); }
    await p.setInputFiles(IMPORT, fichierZip('Episode 3 - Le gué 1.zip', zip(SEUL)));
    await p.waitForFunction(() => /Episode 3.*est importé/.test(document.querySelector('.message').textContent));
    ok(await epSeul() === 'Episode 3 - Le gué 1/1' + (avec ? ' | Épisode 1 — Le moulin 2/1' : ''), 'sans fiche de route' + (avec ? ', un autre épisode déjà là' : '') + ' : ' + await epSeul());
  }
  await p.click('.carte-ep'); await p.waitForSelector('main.scene');
  ok(await p.$$eval('main.scene .b-lire', (x) => x.length) === 1 && /au bord de/.test(await p.textContent('main.scene')), 'la note de travail en tête n\'est pas un texte à lire');
  await p.screenshot({ path: path.join(SORTIE, nom + '-sans-route.png') });
  await p.goto(URL_APPLI);
  await p.setInputFiles(IMPORT, fichierZip('Episode 3 - Le gué 2.zip', zip(SEUL))); await message(p);
  ok(/^Episode 3 - Le gué 1\/1 \|/.test(await epSeul()), 'réimporté : pas de doublon');
  await p.click('[data-a="verifier"]'); await p.waitForSelector('.panneau');
  await p.setInputFiles('.panneau input[data-a="importer"]', plats({ '2. La rive.md': '# La rive\n\nSuite.' }));
  await p.waitForFunction(() => /2 scènes/.test(document.querySelector('.panneau').textContent));
  ok(/^Episode 3 - Le gué 2\/1/.test(await epSeul()), 'une scène ajoutée plus tard rejoint l\'épisode');
  await p.setInputFiles('.panneau input[data-a="importer"]', plats({ 'Fiche de route.md': note('fiche de route', 'Le vrai titre', '**[[Le gué]]** · 10 min\n\n**[[2. La rive]]** · 5 min') }));
  await p.waitForFunction(() => /Le vrai titre/.test(document.body.textContent));
  ok(/^Le vrai titre 2\/1/.test(await epSeul()) && !(await gardees(p)).includes('Fiche de route provisoire'), 'la vraie fiche de route remplace la provisoire : ' + await epSeul());
  ok(!p.erreurs.length, 'aucune erreur JavaScript ' + p.erreurs.join(' / '));

  const refus = async (quoi, buffer, re) => { p = await page(b, vue); await p.setInputFiles(IMPORT, fichierZip('x.zip', buffer)); const t = await message(p); ok(re.test(t) && !p.erreurs.length, quoi + ' : ' + t); };
  await refus('zip coupé', zip(EPISODE).subarray(0, 900), /incomplet ou abîmé/);
  await refus('faux zip', Buffer.from('Rar! ceci n\'est pas un zip, malgré son nom'), /incomplet ou abîmé/);
  await refus('zip avec mot de passe', zip(EPISODE, { code: true }), /mot de passe/);
  await refus('zip sans note', zip({ 'image.png': 'non' }), /ni note .md ni paquet/);
  const petit = { format: 'ecran-mj/paquet-1', id: 'episode-1', episode: 'Épisode 1', pj: [], notes: Object.entries(EPISODE).map(([chemin, texte]) => ({ chemin, texte })) };
  await refus('paquet .json zippé', zip({ 'episode-1.json': JSON.stringify(petit) }), /est importé : 2 scènes/);

  // Les tables communes suivent d'un épisode à l'autre ; celle d'un épisode reste chez lui ; la fiche du coffre l'emporte.
  p = await page(b, vue);
  await p.setInputFiles(IMPORT, fichierZip('Épisode 1.zip', zip(Object.assign({}, EPISODE, FICHES, { 'Général/Rencontres du pont.md': note('rencontres', 'Rencontres du pont', '| d6 | Rencontre |\n| - | - |\n| 1 | 1 × [[Odile]] |', 'episode: 1\n'), 'Général/Incidents.md': note('incidents', 'Incidents', '## Chasse\n\n| D6 | Incident | Effet |\n| - | - | - |\n| 1 | Chute | Aïe. |') })))); await message(p);
  await p.setInputFiles(IMPORT, fichierZip('Épisode 2.zip', zip(AUTRE))); await p.waitForFunction(() => /crypte/i.test((document.querySelector('.message') || {}).textContent || ''));
  const deux = async () => p.evaluate(() => JSON.parse(localStorage.getItem('ecran-mj/paquet/episode-2')).notes.map((n) => [n.chemin.split('/').pop(), n.texte]));
  let suite = (await deux()).map((x) => x[0]);
  ok(['Rencontres forêt.md', 'Loups gris.md', 'Incidents.md'].every((x) => suite.includes(x)) && !suite.includes('Rencontres du pont.md') && !suite.includes('Berthe.md'), 'épisode suivant : tables communes et leurs adversaires, rien d\'autre (' + suite.join(', ') + ')');
  await p.setInputFiles(IMPORT, fichierZip('Épisode 2.zip', zip(Object.assign({}, AUTRE, { 'Général/Rencontres forêt.md': note('rencontres', 'Rencontres forêt', '| d6 | Rencontre |\n| - | - |\n| 1 | 5 × [[Loups gris]] |'), 'Général/Loups gris.md': note('créature', 'Loups gris', '**Force** : 9 / 9') })))); await p.waitForFunction(() => /9 \/ 9/.test(localStorage.getItem('ecran-mj/paquet/episode-2')));
  suite = await deux(); ok(suite.filter((x) => x[0] === 'Rencontres forêt.md').length === 1 && suite.some((x) => /5 × /.test(x[1])), 'les tables apportées remplacent celles qui suivaient');

  if (process.env.PAQUET) {
    const reel = JSON.parse(fs.readFileSync(process.env.PAQUET, 'utf8')); const c = coffreReel(reel);
    p = await page(b, vue);
    await poser(p, 'A', c.ep); await p.click('[data-a="dossier"]');
    console.log('  · réel, sans les fiches : ' + (await message(p)).slice(0, 200));
    await p.screenshot({ path: path.join(SORTIE, nom + '-reel-manque.png') });
    await poser(p, 'B', c.fiches); await p.click('.message [data-a="dossier"]');
    await p.waitForSelector('.message.ok');
    ok(true, 'réel, fiches ajoutées : ' + await message(p));
    p = await page(b, vue);
    await poser(p, 'C', Object.assign({}, c.ep, c.fiches)); await p.click('[data-a="dossier"]'); await p.waitForSelector('.message.ok');
    const mesure = () => p.evaluate(() => { const l = JSON.parse(localStorage.getItem('ecran-mj/paquets'))[0]; return [l.id, l.scenes, l.fiches]; });
    const n = await mesure();
    const att = A.episode(reel);
    ok(n[0] === reel.id && n[1] === att.scenes.length && n[2] === Object.keys(att.fiches).length, 'réel, en une fois : même épisode que le paquet (' + n.join(', ') + ')');
    p = await page(b, vue);
    await p.setInputFiles(IMPORT, fichierZip('Coffre.zip', vraiZip(Object.assign({}, c.ep, c.fiches)))); await p.waitForSelector('.message.ok');
    ok((await mesure()).join() === n.join(), 'réel, en zip : même résultat qu\'avec le dossier');
  }
  await b.close();
}
(async () => {
  await essai('tablette', { width: 1280, height: 800 });
  await essai('telephone', { width: 390, height: 844 });
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon.');
  process.exit(echecs ? 1 : 0);
})();
