// Essai du site stable à côté du site de dev, sur la même adresse : les données et les copies hors ligne ne se mélangent pas.
// Usage : node tests/canal.js   (l'essai sert lui-même les deux sites, côte à côte)
const { chromium } = require('./navigateur');
const fs = require('fs'); const os = require('os'); const path = require('path'); const http = require('http');
const { execFileSync } = require('child_process');
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
const depot = path.join(__dirname, '..');
const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'canal-'));
fs.symlinkSync(depot, path.join(dossier, 'dev'));
execFileSync('node', [path.join(depot, 'outils/publier.mjs'), path.join(dossier, 'stable')]);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const serveur = http.createServer((q, r) => {
  let f = path.join(dossier, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : d); });
});
const paquet = (id) => ({ format: 'ecran-mj/paquet-1', id, episode: id, pj: ['Aldric'], notes: [
  { chemin: 'Route.md', texte: `---\ntype: fiche de route\n---\n# ${id}\n\n**[[1. Le Pont]]** · 15 min\nUn.` }, { chemin: '1. Le Pont.md', texte: '---\ntype: scène\n---\n# 1. Le Pont\n\nBonsoir.' }] });
(async () => {
  await new Promise((f) => serveur.listen(0, '127.0.0.1', f));
  const base = 'http://127.0.0.1:' + serveur.address().port;
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const ouvrir = async (site) => { const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', (e) => ok(false, site + ' : ' + e.message)); await p.goto(base + '/' + site + '/?local'); return p; };
  const importer = async (p, id) => { await p.setInputFiles('input[data-a="importer"]', { name: 'e.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(paquet(id))) }); await p.waitForSelector(`[data-a="ouvrir"][data-id="${id}"]`); };
  const cles = (p, pre) => p.evaluate((x) => Object.entries(localStorage).filter(([k]) => k.startsWith(x)).sort().join('\n'), pre);
  const fichiers = fs.readdirSync(path.join(dossier, 'stable')).sort().join(' ');
  ok(!/tests|outils|README/.test(fichiers), 'la copie stable ne contient que l\'appli : ' + fichiers);
  ok(!/\(dev\)/.test(fs.readFileSync(path.join(dossier, 'stable/manifest.webmanifest'), 'utf8')), 'son nom n\'a pas la marque « dev »');

  for (const [site, marque] of [['dev', true], ['stable', false]]) {
    const lu = (f) => fs.readFileSync(path.join(dossier, site, f), 'utf8'); const ic = ['index.html', 'manifest.webmanifest', 'sw.js'].flatMap((f) => lu(f).match(/icone[\w-]*\.(?:png|svg)/g) || []);
    ok(ic.length >= 5 && ic.every((f) => fs.existsSync(path.join(dossier, site, f)) && f.startsWith('icone-dev') === marque), site + ' : ses icônes existent, ' + (marque ? 'avec' : 'sans') + ' la marque DEV');
  }
  const dev = await ouvrir('dev'); ok(/site de dev/.test(await dev.textContent('.sous')), 'le site de dev se reconnaît'); await importer(dev, 'essai');
  await dev.click('.reprendre'); await dev.click('.outil[data-p="journal"]'); await dev.fill('#note-rapide', 'Une note'); await dev.click('[data-a="note-tenir"]');
  const st = await ouvrir('stable'); ok(!/dev/.test(await st.textContent('.sous')) && !(await st.$('.reprendre[data-id]')), 'le site stable ne montre pas les épisodes de dev');
  const avant = await cles(dev, 'ecran-mj/');
  await st.click('[data-a="reprendre-dev"]'); await st.waitForSelector('.reprendre[data-id="essai"]');
  ok(/1 à tenir/.test(await st.textContent('[data-a="campagne"]')) && !(await st.$('[data-a="reprendre-dev"]')), 'un toucher reprend épisodes, journal et campagne');
  await st.click('.reprendre'); if (!(await st.$('#note-rapide'))) await st.click('.outil[data-p="journal"]'); await st.fill('#note-rapide', 'Note du stable'); await st.click('[data-a="ajouter-note"]');
  ok(await cles(dev, 'ecran-mj/') === avant, 'jouer sur le stable ne change rien au dev');
  const s0 = await cles(st, 'mj-stable/'); await importer(await ouvrir('dev'), 'brouillon'); ok(await cles(st, 'mj-stable/') === s0 && !/brouillon/.test(s0), 'importer sur le dev ne change rien au stable');
  // Une sauvegarde passe d'un site à l'autre
  const [t] = await Promise.all([dev.waitForEvent('download'), (async () => { await dev.click('.panneau [data-p="experience"]'); await dev.click('.panneau [data-p="bilan"]'); await dev.click('[data-a="sauvegarder"]'); })()]);
  const fichier = await t.path(); const st2 = await ouvrir('stable'); await st2.setInputFiles('input[data-a="importer-sauvegarde"]', { name: 's.json', mimeType: 'application/json', buffer: fs.readFileSync(fichier) });
  await st2.click('[data-a="restaurer-oui"]'); await st2.waitForSelector('.message:has-text("restaurée")');
  ok(!/Note du stable/.test(await cles(st2, 'mj-stable/')) && /Une note/.test(await cles(st2, 'mj-stable/')), 'une sauvegarde du dev se restaure sur le stable');
  // Hors ligne, chacun avec ses copies
  await st2.waitForFunction(async () => { const k = await caches.keys(); return k.some((x) => /^mj-stable-\d/.test(x)) && k.some((x) => /^ecran-mj-\d/.test(x)); });
  await st2.evaluate(() => navigator.serviceWorker.ready); await ctx.setOffline(true); await st2.reload(); ok(await st2.isVisible('.reprendre'), 'le stable s\'ouvre hors ligne');
  await b.close(); serveur.close(); fs.rmSync(path.join(dossier, 'stable'), { recursive: true }); fs.unlinkSync(path.join(dossier, 'dev')); fs.rmdirSync(dossier);
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon.'); process.exit(echecs ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
