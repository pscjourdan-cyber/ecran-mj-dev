// Essai de « Relire » : une remarque par passage, gardée sans Internet, avec un épisode inventé (et un vrai si PAQUET=…).
// Usage : SORTIE=/dossier/captures node tests/relecture.js [url]
const { chromium } = require('./navigateur'); const fs = require('fs'); const path = require('path');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local'; const SORTIE = process.env.SORTIE || '/tmp/captures'; fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
const paquet = { format: 'ecran-mj/paquet-1', id: 'essai', episode: 'Essai', pj: ['Aldric'], notes: [
  { chemin: 'Route.md', texte: '---\ntype: fiche de route\n---\n# Essai\n\n**[[1. Le Pont]]** · 15 min\nUn.\n\n**[[2. La Cave]]** · 15 min\nDeux.' },
  { chemin: '1. Le Pont.md', texte: '---\ntype: scène\n---\n# 1. Le Pont\n\n> *Le pont grince. Il grince encore.*\n\n[[Odile]] : (bas) « Passez vite. »\n\n*(Un temps.)*\n\n- Un panier\n- Une corde\n\n### Si : ils refusent\nElle ferme la barrière.\n\n**MUSIQUE : [Rivière](https://youtu.be/aaaaaaaaaaa)**\n\n**COMBAT** : 2 × [[Loup]]\n\n🔒 Elle ment.' },
  { chemin: '2. La Cave.md', texte: '---\ntype: scène\n---\n# 2. La Cave\n\n*(Un temps.)*\n\nIl fait froid.\n\n*(Un temps.)*' },
  { chemin: 'Odile.md', texte: '---\ntype: pnj\n---\n# Odile\n\nElle attend.' }, { chemin: 'Loup.md', texte: '---\ntype: créature\n---\n# Loup\n\n**Force** : 3 / 3' }] };
async function essai(nom, vue) {
  const large = vue.width >= 1000; const b = await chromium.launch(); const c = await b.newContext({ viewport: vue, hasTouch: true }); let p = await c.newPage(); p.setDefaultTimeout(6000);
  const dire = (x, m) => ok(x, nom + ' · ' + m); const erreurs = []; const suivre = () => p.on('pageerror', (e) => erreurs.push(e.message)); suivre();
  const photo = (q) => p.screenshot({ path: path.join(SORTIE, nom + '-relire-' + q + '.png') });
  const tient = () => p.evaluate(() => { const f = document.querySelector('footer').getBoundingClientRect(); const a = document.querySelector('aside.fiche'); const r = a.getBoundingClientRect(); const v = getComputedStyle(a).display !== 'none'; const g = a.querySelector('[data-a="relire-garder"]'); return document.documentElement.scrollWidth <= innerWidth && f.bottom <= innerHeight + 1 && (!v || (r.bottom <= f.top + 1 && r.right <= innerWidth + 1 && a.scrollWidth <= a.clientWidth && (!g || g.getBoundingClientRect().bottom <= f.top + 1))) && [...document.querySelectorAll('.rq-bas .btn')].every((e) => e.getBoundingClientRect().right <= innerWidth); });
  await p.goto(URL_APPLI); await p.evaluate(() => navigator.serviceWorker.ready); await p.setInputFiles('input[data-a="importer"]', { name: 'e.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(paquet)) }); await p.click('.reprendre');
  const avant = await p.evaluate(() => JSON.stringify([window.__ecran.etat.journal, window.__ecran.etat.branches, window.__ecran.etat.secrets, window.__ecran.paquet]));
  await c.setOffline(true); await photo('avant'); await p.click('[data-a="relire"]');
  dire(await p.isVisible('text=Elle ferme la barrière.') && await p.$eval('.b-secret', (e) => e.classList.contains('vu')), 'branches et secrets ouverts pour la relecture'); dire(await tient(), 'tout tient à l\'écran');
  const sel = (t) => p.locator('.rq-b >> text=' + t).first().evaluate((e) => e.click()); // sur téléphone, le panneau peut couvrir le passage
  await sel('Le pont grince'); await p.click('[data-t="Trop IA"]'); await p.fill('#rq-note', 'Trop IA, une seule phrase'); dire(await tient(), 'panneau de saisie entier'); await photo('saisie'); await p.click('[data-a="relire-garder"]');
  await sel('Elle ferme la barrière'); await p.fill('#rq-note', 'Pourquoi ?'); await sel('Un panier'); // toucher ailleurs garde
  dire(await p.evaluate(() => JSON.parse(localStorage.getItem('ecran-mj/remarques/essai')).some((r) => r.note === 'Pourquoi ?' && r.passage === 'Elle ferme la barrière.')), 'toucher un autre passage garde ce qui était écrit');
  await p.click('[data-a="relire-fermer"]');
  for (const q of ['.b-rep .nom', '.b-combat', '.cue', '.branche', '.b-secret']) { await p.evaluate((s) => document.querySelector('main.scene ' + s).click(), q); dire(await p.isVisible('#rq-note') && !(await p.$('.p-combat')), 'toucher ' + q + ' choisit le passage, rien d\'autre'); await p.click('[data-a="relire-fermer"]'); }
  if (!large) await p.click('.rq-bas [data-a="relire-liste"]'); await p.click('[data-a="relire-scene"]'); await p.fill('#rq-note', 'Trop longue'); await p.click('[data-a="relire-garder"]');
  // deux passages au même texte
  if (!large) await p.click('[data-a="route-relire"]'); await p.click('[data-a="aller"][data-id="2. La Cave"]'); await p.click('.rq-b:has-text("Un temps") >> nth=1'); await p.fill('#rq-note', 'Le second'); await p.click('[data-a="relire-garder"]');
  dire(await p.$$eval('.rq-b', (l) => l.filter((e) => /Un temps/.test(e.textContent)).map((e) => /Le second/.test(e.textContent)).join()) === 'false,true', 'deux passages identiques ne se confondent pas');
  await p.close(); p = await c.newPage(); p.setDefaultTimeout(6000); suivre(); await p.goto(URL_APPLI); await p.click('.reprendre'); await p.click('[data-a="relire"]');
  dire(/4 remarques/.test(await p.textContent('.rq-bas')), 'appli fermée puis rouverte sans Internet : ' + await p.textContent('.rq-bas b')); if (!large) await p.click('.rq-bas [data-a="relire-liste"]'); dire(await tient(), 'la liste tient'); await photo('liste');
  await p.click('.rq-l:has-text("Trop IA")'); dire(await p.inputValue('#rq-note') === 'Trop IA, une seule phrase' && await p.isVisible('.rq-b.sel'), 'la liste mène au passage, dans l\'autre scène'); await p.click('[data-a="relire-effacer"]'); dire(/3 remarques/.test(await p.textContent('.rq-bas')), 'effacer');
  await p.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__copie = t; } } }); }); if (!large) await p.click('.rq-bas [data-a="relire-liste"]'); await p.click('[data-a="relire-copier"]');
  const copie = await p.evaluate(() => window.__copie || ''); dire(/> Elle ferme la barrière\.\n\nÀ changer : Pourquoi \?/.test(copie) && /toute la scène/.test(copie) && !/une seule phrase/.test(copie), 'copie en texte, sans les effacées');
  // mémoire pleine
  if (!large) await p.click('.rq-bas [data-a="relire-liste"]'); await sel('Le pont grince'); await p.fill('#rq-note', 'Perdue ?'); await p.evaluate(() => { window.__set = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new Error('plein'); }; }); await p.click('[data-a="relire-garder"]');
  dire(await p.isVisible('.rq-rate') && await p.inputValue('#rq-note') === 'Perdue ?', 'mémoire pleine : c\'est dit, le texte reste'); await p.evaluate(() => { Storage.prototype.setItem = window.__set; }); await p.click('[data-a="relire-garder"]');
  await p.click('[data-a="relire-fin"]'); dire(!(await p.$('.rq-b')) && !(await p.isVisible('text=Elle ferme la barrière.')), 'Terminer rend la scène comme avant');
  dire(await p.evaluate(() => JSON.stringify([window.__ecran.etat.journal, window.__ecran.etat.branches, window.__ecran.etat.secrets, window.__ecran.paquet])) === avant, 'ni les notes, ni le journal, ni les choix n\'ont bougé');
  // le passage a changé depuis
  await c.setOffline(false); await p.click('.accueil-lien').catch(async () => { await p.click('.outil[data-p="route"]'); await p.click('.accueil-lien'); }); const neuf = JSON.parse(JSON.stringify(paquet)); neuf.notes[1].texte = neuf.notes[1].texte.replace('Elle ferme la barrière.', 'Elle rit.').replace('> *Le pont', 'Du vent.\n\n> *Le pont');
  await p.setInputFiles('input[data-a="importer"]', { name: 'e.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(neuf)) }); await p.waitForSelector('.message'); await p.click('.reprendre'); await p.click('[data-a="relire"]');
  dire(/Perdue/.test(await p.textContent('.rq-b:has-text("Le pont grince")')), 'passage déplacé : la remarque le suit'); if (!large) await p.click('.rq-bas [data-a="relire-liste"]'); await p.click('.rq-l:has-text("Pourquoi")'); dire(/Passage changé/.test(await p.textContent('.rq h2')) && /barrière/.test(await p.textContent('.rq blockquote')), 'passage réécrit : la remarque reste lisible');
  dire(!erreurs.length, 'aucune erreur JavaScript ' + erreurs.join(' / ')); await b.close();
}
async function reel() {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage(); const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message)); await p.goto(URL_APPLI); await p.setInputFiles('input[data-a="importer"]', process.env.PAQUET); await p.click('.reprendre'); await p.click('[data-a="relire"]');
  const n = await p.$$eval('[data-a="aller"]', (l) => l.length); let t = 0; for (let i = 0; i < n; i++) { await p.click('[data-a="aller"] >> nth=' + i); const cles = await p.$$eval('[data-rq]', (l) => l.map((e) => e.dataset.rq)); t += cles.length; const vides = await p.evaluate((l) => l.filter((k) => { const g = window.__ecran; const sc = g.ep.scenes.find((s) => s.id === g.etat.scene); return !Relecture.texte(Relecture.bloc(sc, k)); }), cles); if (vides.length) ok(false, 'passages sans texte : ' + vides); }
  ok(!erreurs.length && t > 0, 'épisode réel : ' + n + ' scènes, ' + t + ' passages ' + erreurs.join(' / ')); await b.close();
}
(async () => { await Promise.all([essai('tablette', { width: 1280, height: 800 }), essai('petite', { width: 1024, height: 700 }), essai('telephone', { width: 390, height: 844 })].concat(process.env.PAQUET ? reel() : [])); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon.'); process.exit(echecs ? 1 : 0); })().catch((e) => { console.error(e); process.exit(1); });
