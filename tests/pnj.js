// Essai du générateur de PNJ, tablette et téléphone. Usage : PAQUET=/chemin/paquet.json SORTIE=/dossier node tests/pnj.js [url]
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
async function essai(nom, vue) {
  console.log('== ' + nom);
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: vue });
  const p = await ctx.newPage();
  const erreurs = [];
  p.on('pageerror', (e) => erreurs.push(e.message));
  await p.goto(URL_APPLI);
  await p.setInputFiles('input[data-a="importer"]', process.env.PAQUET);
  await p.waitForSelector('.message.ok');
  await p.click('.reprendre');
  const carte = () => p.$eval('.pnj-carte', (x) => ({ nom: x.querySelector('h2').textContent, ton: x.querySelector('[data-k="ton"] span').textContent, trait: x.querySelector('[data-k="trait"] span').textContent }));
  const bouton = 'button.outil[data-p="pnj"]';
  await p.click(bouton);
  const a = await carte();
  ok(a.nom && a.ton && a.trait, 'un toucher : nom, ton et trait');
  // Rien n'est caché sous le lecteur YouTube
  const l = await p.$eval('#lecteur', (x) => x.getBoundingClientRect().toJSON());
  const caches = await p.$$eval('.pnj-carte, .pnj-actions button', (x, r) => x.filter((e) => { const q = e.getBoundingClientRect(); return q.right > r.left && q.bottom > r.top; }).length, l);
  ok(caches === 0, 'le lecteur ne recouvre rien');
  await p.click('[data-k="ton"]'); const t = await carte();
  ok(t.nom === a.nom && t.ton !== a.ton && t.trait === a.trait, 'toucher le ton ne change que le ton');
  await p.click('[data-a="pnj-autre"]'); const c = await carte();
  ok(c.nom !== a.nom, 'un autre : nouveau nom');
  await p.click('[data-a="pnj-avant"]');
  ok((await carte()).nom === a.nom, 'retour au précédent');
  const v = await carte();
  await p.click('.pnj-nom button'); const w = await carte();
  ok(w.nom !== v.nom && w.ton === v.ton && w.trait === v.trait, 'la flèche ronde ne change que le nom');
  await p.click('[data-a="pnj-garder"]');
  await p.click('.pnj-nom button'); // un PNJ gardé peut encore changer de nom
  const n = (await carte()).nom;
  await p.fill('[data-a="pnj-qui"]', 'aubergiste'); await p.keyboard.press('Enter');
  await p.screenshot({ path: path.join(SORTIE, 'pnj-' + nom + '.png') });
  await p.reload(); await p.click('.reprendre');
  ok((await carte()).nom === n && (await p.inputValue('[data-a="pnj-qui"]')) === 'aubergiste', 'après fermeture de l\'appli, tout est là');
  await p.click('button.outil[data-p="persos"]');
  ok((await p.textContent('aside.fiche')).includes(n + ' · aubergiste'), 'retrouvé dans Persos');
  await p.click('button.outil[data-p="chercher"]'); await p.fill('#cherche', 'auberg');
  await p.click('[data-resultats] [data-a="pnj-voir"]');
  ok((await carte()).nom === n, 'retrouvé par la recherche');
  await p.click('button.outil[data-p="journal"]'); await p.click('.panneau [data-p="experience"]'); await p.click('.panneau [data-p="bilan"]');
  ok(/PNJ improvisés[\s\S]*aubergiste/.test(await p.textContent('pre.md')), 'présent dans le bilan');
  // Tous les peuples : pas de répétition rapprochée, jamais un nom gardé ni un nom de fiche
  if (!(await p.$('.pnj-carte'))) await p.click(bouton);
  const pris = await p.evaluate(() => { const G = window.__ecran; return Object.values(G.ep.fiches).flatMap((f) => [f.nom, ...f.alias]).concat(G.etat.pj, G.etat.improvises.map((x) => x.nom)); });
  for (const id of await p.$$eval('[data-a="pnj-peuple"] option', (x) => x.map((o) => o.value))) {
    await p.selectOption('[data-a="pnj-peuple"]', id);
    const noms = await p.evaluate(() => { const r = []; for (let i = 0; i < 100; i++) { document.querySelector('[data-a="pnj-autre"]').click(); r.push(document.querySelector('.pnj-carte h2').textContent); } return r; });
    ok(noms.every((x, i) => !noms.slice(Math.max(0, i - 5), i).includes(x)) && !noms.some((x) => pris.includes(x)), id + ' : 100 tirages, aucun nom répété de près, aucun nom déjà pris');
  }
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne dépasse en largeur');
  ok(!erreurs.length, 'aucune erreur ' + erreurs.join(' | '));
  await b.close();
}
(async () => {
  await essai('tablette', { width: 1280, height: 800 });
  await essai('telephone', { width: 390, height: 844 });
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon.');
  process.exit(echecs ? 1 : 0);
})();
