// Essai de la bulle vers la discussion Claude de l'épisode, avec un épisode inventé.
// Usage : SORTIE=/dossier/captures node tests/chat.js [url]
const { chromium } = require('./navigateur');
const fs = require('fs'); const os = require('os'); const path = require('path');
const { execFileSync } = require('child_process');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures'; fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
const LIEN = 'https://claude.ai/code/project/essai?thread=essai&x=1';
const paquet = (chat) => ({ format: 'ecran-mj/paquet-1', id: 'essai', episode: 'Essai', pj: ['Aldric'], chat, notes: [
  { chemin: 'Route.md', texte: '---\ntype: fiche de route\n---\n# Essai\n\n**[[1. Le Pont]]** · 15 min\nUn.' },
  { chemin: '1. Le Pont.md', texte: '---\ntype: scène\n---\n# 1. Le Pont\n\nLe pont grince.' }] });

async function essai(nom, vue) {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: vue, hasTouch: true }); const p = await c.newPage();
  const dire = (x, m) => ok(x, nom + ' · ' + m); const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
  await c.route('https://claude.ai/**', (r) => r.fulfill({ body: 'ok' }));
  const ouvrir = async (chat) => {
    await p.goto(URL_APPLI); await p.setInputFiles('input[data-a="importer"]', { name: 'e.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(paquet(chat))) });
    await p.click('.reprendre'); if (vue.width < 1000) await p.click('.outil[data-p="route"], [data-a="route"]'); await p.waitForSelector('.route-haut');
  };
  await ouvrir(undefined); dire(!(await p.$('.chat-lien')), 'sans lien, pas de bulle');
  await ouvrir('javascript:alert(1)'); dire(!(await p.$('.chat-lien')), 'un lien hors de claude.ai est ignoré');
  await ouvrir(LIEN); dire(await p.getAttribute('.chat-lien', 'href') === LIEN, 'la bulle porte le lien de l\'épisode');
  dire(await p.evaluate(() => { const [a, x, s] = ['.accueil-lien', '.chat-lien', '[data-a="schema"]'].map((q) => document.querySelector('.route-haut ' + q).getBoundingClientRect()); return a.right <= x.left && x.right <= s.left && x.width >= 44 && x.height >= 44 && s.right <= document.querySelector('.route-haut').getBoundingClientRect().right + 1 && s.height < 60; }), 'elle tient entre Accueil et Schéma, assez grande pour le doigt');
  await p.screenshot({ path: path.join(SORTIE, nom + '-chat.png') });
  const [onglet] = await Promise.all([c.waitForEvent('page'), p.click('.chat-lien')]); await onglet.waitForLoadState();
  dire(onglet.url() === LIEN && await p.isVisible('.route-haut'), 'la discussion s\'ouvre à côté, la séance reste en place');
  await ouvrir(undefined); dire(await p.getAttribute('.chat-lien', 'href') === LIEN, 'réimporter l\'épisode garde le lien');
  dire(!erreurs.length, 'aucune erreur JavaScript ' + erreurs.join(' / ')); await b.close();
}
function outil() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'coffre-')); const notes = path.join(d, 'notes'); const coffre = path.join(d, 'coffre'); fs.mkdirSync(notes); fs.mkdirSync(coffre);
  paquet().notes.forEach((n) => fs.writeFileSync(path.join(notes, n.chemin), n.texte));
  const lance = (...a) => execFileSync('node', [path.join(__dirname, '../outils/coffre.mjs'), ...a, '--coffre', coffre], { stdio: 'pipe' });
  const lu = () => JSON.parse(fs.readFileSync(path.join(coffre, 'dev/paquet/essai.json'), 'utf8')); const refuse = (...a) => { try { lance(...a); return false; } catch (e) { return true; } };
  lance('deposer', '--dossier', notes, '--id', 'essai', '--episode', 'Essai'); lance('chat', '--id', 'essai', '--chat', LIEN);
  ok(lu().chat === LIEN && lu().notes.length === 2, 'outil · le lien est posé, les notes ne bougent pas');
  lance('deposer', '--dossier', notes, '--id', 'essai'); ok(lu().chat === LIEN, 'outil · déposer à nouveau garde le lien');
  ok(refuse('chat', '--id', 'essai', '--chat', 'https://exemple.fr/') && refuse('chat', '--id', 'autre', '--chat', LIEN) && refuse('chat', '--id', 'essai'), 'outil · mauvais lien ou épisode absent : refusé');
}
(async () => {
  outil();
  await Promise.all([essai('tablette', { width: 1280, height: 800 }), essai('petite', { width: 1024, height: 700 }), essai('telephone', { width: 390, height: 844 })]);
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon.'); process.exit(echecs ? 1 : 0);
})();
