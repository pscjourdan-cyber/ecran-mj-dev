// Essai des images et des plans : import (dossier, zip, fichiers), vignettes, vue en grand, plan à côté du texte, portrait,
// images manquantes, sauvegarde, hors ligne et suppression, avec un épisode et des images inventés.
// Usage : SORTIE=/dossier/captures node tests/images.js [url]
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
const note = (type, titre, corps) => `---\ntype: ${type}\n---\n# ${titre}\n\n${corps}\n`;

// Une image PNG : un quadrillage de couleur, sans fichier d'exemple dans le dépôt
function png(l, h, [r, v, b]) {
  const crc = (o) => { let c = ~0; for (const x of o) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return ~c >>> 0; };
  const bloc = (t, d) => { const x = Buffer.concat([Buffer.from(t), d]); const n = Buffer.alloc(4); n.writeUInt32BE(d.length); const c = Buffer.alloc(4); c.writeUInt32BE(crc(x)); return Buffer.concat([n, x, c]); };
  const e = Buffer.alloc(13); e.writeUInt32BE(l, 0); e.writeUInt32BE(h, 4); e[8] = 8; e[9] = 2;
  const o = Buffer.alloc((l * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { const p = y * (l * 3 + 1) + 1 + x * 3; const t = x % 100 < 4 || y % 100 < 4 ? 0.4 : 1; o[p] = r * t; o[p + 1] = v * t; o[p + 2] = b * t; }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', e), bloc('IDAT', zlib.deflateSync(o, { level: 1 })), bloc('IEND', Buffer.alloc(0))]);
}
const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#e0cc9f"/><circle cx="400" cy="300" r="120" fill="#7a2f22"/></svg>');

const NOTES = {
  'Épisode 1/0. Fiche de route.md': note('fiche de route', 'Le moulin', '**[[1. Le Pont]]** · 15 min\n\n**[[2. La Nuit]]** · 10 min'),
  'Épisode 1/1. Le Pont.md': note('scène', '1. Le Pont', `**Présents** : [[Odile]]

## L'arrivée

> *Le pont s'arrête net.*

![[Vue du moulin.png]]

Le [[plan-moulin.png|plan]] est sur la table.

## Dedans

![[Cartes/plan-moulin.png|Plan du moulin 🔒|400]]

${Array.from({ length: 30 }, (_, i) => 'Ligne ' + i + ' du texte de la scène.\n').join('\n')}
### Si : ils descendent

![La cave](images/cave%20basse.svg)`),
  'Épisode 1/2. La Nuit.md': note('scène', '2. La Nuit', '![[absente.jpg]]\n\nRien.'),
  'Général/Odile.md': note('pnj', 'Odile', '![[odile.png]]\n\n> *Une vieille femme.*\n\n**Voix** : cassée\n\n**Force** : 3 / 3'),
  'Général/Moulin.md': note('lieu', 'Moulin', 'Jamais cité. ![[jamais.png]]'),
};
const IMAGES = {
  'Pièces jointes/Vue du moulin.png': png(1200, 760, [70, 110, 130]),
  'Pièces jointes/Cartes/plan-moulin.png': png(4000, 3000, [220, 200, 150]),
  'Autre/plan-moulin.png': png(50, 50, [255, 0, 0]),
  'Pièces jointes/images/cave basse.svg': SVG,
  'Pièces jointes/odile.png': png(600, 720, [160, 110, 70]),
  'Pièces jointes/jamais.png': png(60, 60, [0, 0, 0]),
  '.trash/odile.png': png(10, 10, [0, 0, 0]),
};
const fichier = (name, buffer, mimeType) => ({ name, mimeType: mimeType || 'application/octet-stream', buffer: Buffer.from(buffer) });
function vraiZip(contenu) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'zip-'));
  Object.entries(contenu).forEach(([k, t]) => { const f = path.join(d, 'c', k); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); });
  execFileSync('zip', ['-qr', '../c.zip', '.'], { cwd: path.join(d, 'c') });
  return fs.readFileSync(path.join(d, 'c.zip'));
}
const texte = async (p, s) => (await p.textContent(s)).replace(/\s+/g, ' ');
const message = async (p) => { await p.waitForSelector('.message:not(.attente)'); return texte(p, '.message'); };
const gardees = (p, id = 'episode-1') => p.evaluate((x) => window.Images.lister(x).then((l) => l.map((i) => ({ cle: i.cle, l: i.l, h: i.h, poids: i.blob.size, mini: i.mini.size, type: i.blob.type }))), id);
const boite = (p, s) => p.$eval(s, (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, l: r.width, h: r.height, d: r.right, b: r.bottom }; });

function lecture() {
  console.log('== lecture des notes');
  const s = A.scene('1. X.md', '# 1. X\n\n![[Le-Plan.PNG]]\n🔒 ![[a/Été.jpg|300]]\n\nVoir [[plan.png|le plan]] et [[Odile]].\n\n> ![[q.svg]]\n\n![w](https://x.y/z.png)\n\n![[Note]]');
  ok(s.blocs.filter((b) => b.t === 'image').map((b) => b.cle + '/' + b.titre + '/' + !!b.mj).join() === 'le-plan.png/Le Plan/false,a/ete.jpg/Été/true,q.svg/Q/false', 'titres, tailles, cadenas et images citées');
  ok(A.imagesDe(s.blocs).map((x) => x.cle).join() === 'le-plan.png,a/ete.jpg,plan.png,q.svg', 'une image dans une phrase compte ; une adresse Internet et une note, non');
  ok(A.liens('[[plan.png]] ![[a.jpg]] [[Odile]]').join() === 'Odile', 'une image n\'est plus prise pour une fiche');
}

async function essai(nom, vue) {
  const large = vue.width >= 1000;
  const b = await chromium.launch();
  const ouvrir = async () => { const c = await b.newContext({ viewport: vue, hasTouch: true, acceptDownloads: true }); const p = await c.newPage(); p.setDefaultTimeout(10000); p.erreurs = []; p.on('pageerror', (e) => p.erreurs.push(e.message)); await p.goto(URL_APPLI); return p; };
  const photo = (p, n) => p.screenshot({ path: path.join(SORTIE, nom + '-images-' + n + '.png') });
  const dit = (c, m) => ok(c, nom + ' : ' + m);
  const p = await ouvrir();

  // Import d'un zip du coffre : seules les images citées sont lues
  await p.setInputFiles('input[data-a="importer-zip"]', fichier('Coffre.zip', vraiZip(Object.assign({}, NOTES, IMAGES)), 'application/zip'));
  let m = await message(p);
  dit(/2 scènes, 1 fiche, 5 images/.test(m) && /Il manque une image citée/.test(m) && /absente\.jpg · scène 2/.test(m), 'import : ' + m.slice(0, 150));
  const l = await gardees(p); const plan = l.find((x) => x.cle === 'cartes/plan-moulin.png');
  dit(l.map((x) => x.cle).join() === 'cartes/plan-moulin.png,images/cave basse.svg,odile.png,plan-moulin.png,vue du moulin.png', 'images gardées : ' + l.map((x) => x.cle).join(', '));
  dit(plan.l === 4000 && plan.type === 'image/webp' && plan.mini < 40000, 'le grand plan est allégé : ' + Math.round(plan.poids / 1024) + ' Ko, vignette ' + Math.round(plan.mini / 1024) + ' Ko');
  await photo(p, 'import');

  // Vignettes
  await p.click('.reprendre'); await p.waitForSelector('.im img');
  dit(await p.$$eval('main.scene .im', (x) => x.length) === 2 && !/\[\[/.test(await texte(p, 'main.scene')), 'deux vignettes, plus de texte brut');
  const v = await boite(p, 'main.scene .im'); dit(v.h < 100, 'une vignette tient sur une ligne (' + Math.round(v.h) + ' px)');
  dit(/Images · 4/.test(await texte(p, '.puce-som.images')), 'bouton « Images · 4 », branche fermée et lien compris');
  dit(await p.$eval('main.scene .im img', (i) => i.naturalWidth > 0), 'la vignette s\'affiche');
  await photo(p, 'scene');

  // En grand
  await p.click('main.scene .im >> nth=1'); await p.waitForSelector('.gd .visu img');
  await p.waitForFunction(() => document.querySelector('.gd .visu img').naturalWidth > 0);
  const lect = await boite(p, '#lecteur'); let i = await boite(p, '.gd .visu img'); const cadre = await boite(p, '.gd .visu');
  dit(await p.isVisible('#lecteur') && (i.d <= lect.x || i.b <= lect.y), 'en grand : l\'image entière évite le lecteur, toujours visible');
  dit(i.x >= cadre.x && i.y >= cadre.y && Math.abs(i.l / i.h - 4 / 3) < 0.01, 'proportions gardées, rien de coupé');
  dit(/MJ seulement/.test(await texte(p, '.gd-tete')), 'le cadenas prévient');
  const boutons = await p.$$eval('.gd-cm .btn', (x) => x.filter((e) => e.offsetWidth).map((e) => Math.min(e.offsetWidth, e.offsetHeight))); dit(boutons.length === (large ? 5 : 4) && Math.min(...boutons) >= 48, 'boutons assez grands (' + Math.min(...boutons) + ' px au moins)');
  await photo(p, 'grand');
  await p.click('.gd [data-f="1.5"]'); await p.click('.gd [data-f="1.5"]');
  const z = await boite(p, '.gd .visu img'); dit(Math.abs(z.l / i.l - 2.25) < 0.02, 'zoom par le bouton');
  const cx = cadre.x + cadre.l / 3; const cy = cadre.y + cadre.h / 2;
  await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx + 60, cy + 30, { steps: 4 }); await p.mouse.up();
  const g = await boite(p, '.gd .visu img'); dit(Math.abs(g.x - z.x - 60) < 2 && Math.abs(g.y - z.y - 30) < 2, 'un doigt déplace');
  await photo(p, 'zoom');
  await p.click('[data-a="image-fermer"]'); dit(!(await p.$('.gd')), 'Fermer revient à la scène');
  await p.click('.puce-som.images'); const g2 = await boite(p, '.gd .visu img');
  dit(Math.abs(g2.x - g.x) < 2 && Math.abs(g2.l - g.l) < 2, '« Images » rouvre la dernière, au même endroit');
  await p.click('.gd [data-f="0"]'); i = await boite(p, '.gd .visu img');
  const pincer = (a, d) => p.evaluate(([x, y, a, d]) => { const v = document.querySelector('.gd .visu'); const e = (t, id, px) => v.dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: px, clientY: y, bubbles: true })); e('pointerdown', 11, x - a); e('pointerdown', 12, x + a); e('pointermove', 11, x - d); e('pointermove', 12, x + d); e('pointerup', 11, x - d); e('pointerup', 12, x + d); }, [cx, cy, a, d]);
  await pincer(40, 80); dit(Math.abs((await boite(p, '.gd .visu img')).l / i.l - 2) < 0.05, 'deux doigts zooment');
  await pincer(80, 20); dit(Math.abs((await boite(p, '.gd .visu img')).l - i.l) < 1, 'jamais plus petit que l\'écran');
  await p.mouse.dblclick(cx, cy); dit((await boite(p, '.gd .visu img')).l > i.l * 2, 'deux touchers zooment'); await p.mouse.dblclick(cx, cy); await p.waitForTimeout(400);
  await p.click('.gd-tete .btn >> nth=0'); dit(/Vue du moulin/.test(await p.$eval('.gd-tete [aria-pressed="true"]', (e) => e.textContent)), 'on passe d\'une image à l\'autre'); await photo(p, 'vue');
  await p.click('.outil[data-p="journal"]'); dit(!(await p.$('.gd')) && await p.isVisible('.p-journal'), 'un outil du bandeau referme l\'image'); await p.click('.outil[data-p="journal"]');
  await p.click('main.scene .lien[data-a="image"]'); dit(await p.isVisible('.gd'), 'un lien dans une phrase ouvre l\'image');
  await p.keyboard.press('Escape'); dit(!(await p.$('.gd')), 'Échap referme');

  // À côté du texte, puis portrait
  if (large) {
    await p.click('main.scene .im >> nth=1'); await p.click('[data-a="image-cote"]');
    dit(await p.isVisible('.im-cote .visu img') && await p.isVisible('main.scene'), 'le plan reste à côté du texte');
    await p.$eval('main.scene', (e) => { e.scrollTop = 500; }); await photo(p, 'cote');
    await p.reload(); await p.click('.reprendre'); await p.waitForSelector('.im-cote .visu img'); dit(true, 'il est encore là après une coupure');
    await p.$eval('main.scene', (e) => { e.scrollTop = 0; });
  }
  await p.click('.present:has-text("Odile")'); await p.waitForSelector('.portrait img');
  dit(!(await p.$('.fiche-corps .im')) && /Odile/.test(await texte(p, '.fiche-tete')), 'portrait en tête de fiche, une seule fois'); await photo(p, 'portrait');
  if (large) { await p.click('.tabs [data-a="image-cote"]'); dit(await p.isVisible('.im-cote'), 'un onglet ramène le plan'); await p.click('.tabs [data-a="fiche"]'); }
  await p.click('.portrait'); dit((await p.$$('.gd-tete .btn')).length === 1, 'le portrait s\'agrandit'); await photo(p, 'portrait-grand'); await p.click('[data-a="image-fermer"]');
  await p.click('[data-a="fermer-fiche"]');

  // Image manquante, puis ajoutée seule
  await p.evaluate(() => { const e = window.__ecran; e.etat.scene = '2. La Nuit'; }); await p.goto(URL_APPLI); await p.click('[data-a="verifier"]');
  await p.waitForSelector('.panneau .message.alerte'); await photo(p, 'manque');
  await p.setInputFiles('.panneau input[data-a="importer-fiches"]', fichier('absente.jpg', png(300, 200, [90, 90, 160]), 'image/jpeg'));
  await p.waitForFunction(() => !document.querySelector('.panneau .message.alerte') && /1 image ajoutée/.test(document.body.textContent));
  dit((await gardees(p)).length === 6, 'l\'image ajoutée seule complète l\'épisode : ' + await message(p));

  await p.evaluate(() => { const e = window.__ecran.etat; e.scene = '1. Le Pont'; e.panneau = 'scene'; });
  // Réimport sans les images : elles restent. Une image qui n'est plus citée s'en va.
  const sans = Object.assign({}, NOTES, { 'Épisode 1/2. La Nuit.md': note('scène', '2. La Nuit', 'Rien.') });
  await p.goto(URL_APPLI); await p.setInputFiles('input[data-a="importer-zip"]', fichier('Coffre.zip', vraiZip(sans), 'application/zip')); m = await message(p);
  dit(/Aucune fiche ni image ne manque/.test(m) && (await gardees(p)).length === 5, 'réimport sans les images : ' + m.slice(0, 120));

  // Hors ligne
  await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(async () => (await caches.keys()).some((k) => /^ecran-mj-\d/.test(k)));
  await p.context().setOffline(true); await p.reload(); await p.click('.reprendre'); await p.waitForSelector('.im img');
  dit(await p.$eval('.im img', (x) => x.decode().then(() => x.naturalWidth > 0)), 'hors ligne : les images sont là'); await p.context().setOffline(false);

  // Sauvegarde et tablette neuve
  await p.goto(URL_APPLI); const [t] = await Promise.all([p.waitForEvent('download'), p.click('[data-a="sauvegarder"]')]); const s = fs.readFileSync(await t.path());
  const n = await ouvrir(); await n.setInputFiles('input[data-a="importer-sauvegarde"]', fichier('s.json', s, 'application/json')); await n.click('[data-a="restaurer-oui"]'); await n.waitForSelector('.message:has-text("restaurée")');
  dit(JSON.stringify(await gardees(n)) === JSON.stringify(await gardees(p)), 'la sauvegarde remet les images (' + Math.round(s.length / 1024) + ' Ko)');
  await n.click('.reprendre'); await n.waitForSelector('.im img'); dit(await n.$eval('.im img', (x) => x.decode().then(() => true)), 'elles s\'affichent sur la tablette neuve');

  // Suppression
  await p.click('.ligne-ep [data-a="supprimer"]'); await p.click('.ligne-ep .rouge'); await p.waitForTimeout(300);
  dit((await gardees(p)).length === 0, 'supprimer l\'épisode supprime ses images');
  // Fichier abîmé, puis mémoire pleine : les notes entrent quand même
  await p.setInputFiles('input[data-a="importer-zip"]', fichier('Coffre.zip', vraiZip(Object.assign({}, NOTES, IMAGES, { 'Pièces jointes/odile.png': Buffer.from('pas une image') })), 'application/zip')); m = await message(p);
  dit(/Illisible : « odile\.png »/.test(m) && /2 scènes/.test(m), 'image abîmée : signalée, le reste entre');
  await n.goto(URL_APPLI); await n.evaluate(() => { window.Images.garder = async () => { throw new DOMException('plein', 'QuotaExceededError'); }; });
  await n.setInputFiles('input[data-a="importer-zip"]', fichier('Coffre.zip', vraiZip(Object.assign({}, NOTES, IMAGES)), 'application/zip')); await n.waitForFunction(() => /n'ont pas toutes pu être gardées/.test(document.body.textContent)); dit(true, 'mémoire pleine : l\'appli le dit, les notes entrent');

  // Dossier du coffre
  const q = await ouvrir();
  await q.evaluate(async (f) => { const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('Coffre', { create: true }); for (const [c, o] of f) { const x = c.split('/'); let r = d; for (const y of x.slice(0, -1)) r = await r.getDirectoryHandle(y, { create: true }); const w = await (await r.getFileHandle(x.pop(), { create: true })).createWritable(); await w.write(Uint8Array.from(atob(o), (k) => k.charCodeAt(0))); await w.close(); } window.showDirectoryPicker = async () => d; }, Object.entries(Object.assign({}, NOTES, IMAGES)).filter(([k]) => !k.startsWith('.')).map(([k, o]) => [k, Buffer.from(o).toString('base64')]));
  await q.click('[data-a="dossier"]'); await message(q); dit((await gardees(q)).length === 5, 'dossier du coffre : mêmes images que le zip');
  for (const x of [p, n, q]) dit(await x.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && !x.erreurs.length, 'rien ne déborde, aucune erreur JavaScript ' + x.erreurs.join(' / '));
  await b.close();
}
(async () => {
  lecture();
  await Promise.all([essai('tablette', { width: 1280, height: 800 }), essai('petite-tablette', { width: 1024, height: 700 }), essai('telephone', { width: 390, height: 844 })]);
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon.');
  process.exit(echecs ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
