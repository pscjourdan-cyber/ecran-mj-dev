// Essai des sons dans l'appli (tiroir, combat, volumes, Silence, hors ligne), en format tablette et téléphone.
// Usage : PAQUET=/chemin/vers/paquet.json SORTIE=/dossier/captures node tests/essai-sons.js [url]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
async function essai(nom, vue) {
  const ok = (c, m) => { console.log(nom + (c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: vue, hasTouch: true });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  const erreurs = [];
  p.on('pageerror', (e) => erreurs.push(e.message));
  await p.addInitScript(() => {
    window.lances = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function () { window.lances++; return start.apply(this, arguments); };
  });
  const photo = (x) => p.screenshot({ path: path.join(SORTIE, nom + '-sons-' + x + '.png') });
  const lances = () => p.evaluate(() => window.lances);
  // Vrai si aucun bouton ni curseur visible des sons ne passe sous le lecteur YouTube.
  const lecteurLibre = () => p.evaluate(() => {
    const l = document.getElementById('lecteur').getBoundingClientRect();
    const dessus = document.elementFromPoint(l.left + 100, l.top + 100);
    return !!dessus.closest('#lecteur') && [...document.querySelectorAll('.coups .son, .vol, .onglets-sons button')].every((e) => { const r = e.getBoundingClientRect(); return r.right <= l.left || r.bottom <= l.top || r.left >= l.right || r.top >= l.bottom; });
  });
  await p.goto(URL_APPLI);
  await p.setInputFiles('input[data-a="importer"]', process.env.PAQUET);
  await p.waitForSelector('.message.ok');
  await p.click('.reprendre');
  await p.click('[data-a="tiroir"]');
  for (const x of await p.$$eval('.liste-sons .son', (l) => l.map((e) => e.dataset.son))) { await p.click(`.liste-sons [data-son="${x}"]`); await p.waitForFunction((i) => window.Sons.enCours(i), x); }
  await p.waitForFunction(() => window.lances >= 16);
  ok(await p.textContent('.b-sons .nb') === '16', 'les 16 ambiances se lancent ensemble');
  await p.click('[data-a="silence"]');
  ok(!(await p.$('.b-sons .nb')) && !(await p.$('.son[aria-pressed="true"]')), 'Silence coupe toutes les ambiances');
  for (const x of ['feu', 'vent']) await p.click(`.liste-sons [data-son="${x}"]`);
  ok(await lecteurLibre(), 'le tiroir ne touche pas le lecteur YouTube');
  await photo('ambiances');
  if (vue.width >= 1000) { await p.click('.son-en-cours[data-son="vent"]'); ok(await p.evaluate(() => !Sons.enCours('vent') && Sons.enCours('feu')), 'une ambiance se coupe depuis le bandeau'); }
  await p.$eval('[data-groupe="ambiance"]', (e) => { e.value = 30; e.dispatchEvent(new Event('input', { bubbles: true })); });
  ok(await p.evaluate(() => Sons.volume('ambiance') === 0.3 && Sons.volume('bruit') === 1), 'les deux volumes sont séparés');
  await p.click('[data-o="bruit"]');
  let n = await lances();
  const bruits = await p.$$('.liste-sons .son');
  for (const e of bruits) await e.click();
  await p.waitForFunction((v) => window.lances === v, n + bruits.length);
  ok(true, bruits.length + ' bruits se jouent');
  await p.$eval('.liste-sons', (e) => { e.scrollTop = 0; });
  await photo('bruits');
  // Combat : le bruit part au doigt posé, une seule fois
  await p.evaluate(() => { const i = window.__ecran.ep.scenes.findIndex((s) => JSON.stringify(s.blocs).includes('"combat"')); window.__ecran.etat.scene = window.__ecran.ep.scenes[i].id; });
  await p.click('.outil[data-p="combat"]');
  await p.waitForSelector('.coups');
  n = await lances();
  for (const e of await p.$$('.coups .son')) await e.tap();
  await p.waitForTimeout(400);
  ok(await lances() === n + 8, 'combat : 8 touchers, 8 bruits, sans doublon');
  ok(await p.evaluate(() => Sons.enCours('feu')), 'le feu continue pendant le combat');
  ok(await lecteurLibre(), 'les bruits de combat ne touchent pas le lecteur YouTube');
  await photo('combat');
  const fin = await p.$eval('.panneau', (e) => { e.scrollTop = 1e6; const r = e.querySelector('[data-a="combat-ajouter"]').getBoundingClientRect(); const l = document.getElementById('lecteur').getBoundingClientRect(); return r.bottom <= l.top || r.right <= l.left; });
  ok(fin, 'le bas du combat remonte au-dessus du lecteur');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne dépasse en largeur');
  // Hors ligne
  await p.waitForFunction(async () => (await (await caches.open(Banques.cache)).keys()).length === Banques.tousLesFichiers().length, null, { timeout: 30000 });
  await p.evaluate(() => navigator.serviceWorker.ready);
  await ctx.setOffline(true);
  await p.reload();
  await p.click('.reprendre');
  ok(await p.evaluate(() => Sons.volume('ambiance')) === 0.3, 'le volume choisi est retrouvé à la réouverture');
  await p.click('[data-a="tiroir"]');
  await p.click('.liste-sons [data-son="pluie"]');
  await p.waitForFunction(() => window.lances === 1);
  if (vue.width < 1000) await p.click('[data-a="tiroir"]');
  await p.tap('.coups [data-son="epee"]');
  await p.waitForFunction(() => window.lances === 2);
  ok(!(await p.$eval('.panneau', () => (document.querySelector('.erreur-son') || {}).textContent)), 'hors ligne : ambiance et bruit se jouent');
  ok(!erreurs.length, 'aucune erreur ' + erreurs.join(' | '));
  await b.close();
}
Promise.all([essai('tablette', { width: 1280, height: 800 }), essai('telephone', { width: 390, height: 844 })])
  .then(() => { console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon.'); process.exit(echecs ? 1 : 0); }, (e) => { console.error(e); process.exit(1); });
