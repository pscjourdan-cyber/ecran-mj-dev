// Essai de bout en bout, en format tablette et téléphone.
// Usage : PAQUET=/chemin/vers/paquet.json SORTIE=/dossier/captures node tests/essai.js [url]
// Le paquet (privé) n'est jamais dans le dépôt : on le donne par la variable PAQUET.
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const PAQUET = process.env.PAQUET;
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };

async function essai(nom, vue) {
  console.log('== ' + nom + ' ' + vue.width + '×' + vue.height);
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: vue, hasTouch: true, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const erreurs = [];
  p.on('pageerror', (e) => erreurs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/youtube|ERR_|net::|Failed to load resource/i.test(m.text())) erreurs.push(m.text()); });
  await p.goto(URL_APPLI);
  await p.setInputFiles('input[data-a="importer"]', PAQUET);
  await p.waitForSelector('.message.ok');
  ok(true, 'import : ' + (await p.textContent('.message')).slice(0, 120));
  await p.screenshot({ path: path.join(SORTIE, nom + '-accueil.png') });
  await p.click('.reprendre');
  await p.waitForSelector('main.scene');
  const n = await p.$$eval('nav.route .sc', (x) => x.length);
  ok(n > 0, n + ' scènes dans la route');
  for (let i = 0; i < n; i++) {
    if (vue.width < 1000) { await p.click('button.outil[data-p="route"]'); }
    await p.click(`nav.route .sc >> nth=${i}`);
    await p.waitForTimeout(80);
    const t = await p.textContent('main.scene h1');
    const nb = await p.$$eval('main.scene .blocs > *', (x) => x.length);
    const cues = await p.$$eval('main.scene .cue', (x) => x.length);
    ok(nb > 2, `scène ${i + 1} « ${t} » : ${nb} blocs, ${cues} boutons de musique`);
    if (nom === 'tablette') await p.screenshot({ path: path.join(SORTIE, `${nom}-scene-${i + 1}.png`) });
  }
  // Branches : ouvrir la première, vérifier le journal
  const sc5 = 4;
  if (vue.width < 1000) await p.click('button.outil[data-p="route"]');
  await p.click(`nav.route .sc >> nth=${sc5}`);
  const branches = await p.$$('main.scene button.branche');
  if (branches.length) {
    await branches[0].click();
    ok(await p.$eval('main.scene button.branche', (x) => x.getAttribute('aria-expanded')) === 'true', 'une branche s\'ouvre');
    await p.screenshot({ path: path.join(SORTIE, nom + '-branche.png') });
  }
  // Fiche : toucher un nom
  const nomBtn = await p.$('main.scene .b-rep button.nom');
  if (nomBtn) {
    await nomBtn.scrollIntoViewIfNeeded();
    const avant = await p.$eval('main.scene', (m) => m.scrollTop);
    await nomBtn.click();
    await p.waitForSelector('aside.fiche h2');
    ok(true, 'fiche ouverte : ' + (await p.textContent('aside.fiche h2')));
    await p.screenshot({ path: path.join(SORTIE, nom + '-fiche.png') });
    await p.click('aside.fiche [data-a="fermer-fiche"]');
    const apres = await p.$eval('main.scene', (m) => m.scrollTop);
    ok(Math.abs(apres - avant) < 5, 'la lecture n\'a pas bougé (' + avant + ' → ' + apres + ')');
  }
  // Combat depuis la scène 3
  if (vue.width < 1000) await p.click('button.outil[data-p="route"]');
  await p.click('nav.route .sc >> nth=2');
  const cb = await p.$('main.scene .b-combat');
  if (cb) {
    await cb.click();
    await p.waitForSelector('.panneau .cbt');
    const lignes = await p.$$eval('.panneau .cbt', (x) => x.length);
    ok(lignes >= 6, lignes + ' lignes dans le combat');
    const attendues = Math.min(10, lignes);
    for (let k = 1; k <= lignes; k++) await p.click(`.cartes [data-n="${Math.min(k, attendues)}"]`);
    ok(!(await p.$('.cartes')), 'toutes les cartes données, une par une');
    await p.click('.panneau .cbt:not(.pj) .moins');
    await p.click('.panneau .cbt:not(.pj) .moins');
    for (let k = 0; k <= lignes; k++) await p.click('[data-a="suivant"]');
    await p.click('.panneau .cbt:not(.pj) .qui');
    if (await p.$('.d6.jet')) await p.click('.d6.jet button >> nth=2');
    await p.screenshot({ path: path.join(SORTIE, nom + '-combat.png') });
    // Fermer l'onglet en plein combat, rouvrir : tout doit être là
    await p.reload();
    await p.click('.reprendre');
    await p.waitForSelector('.panneau .cbt');
    const round = await p.textContent('.cb-tete h2');
    const force = await p.$$eval('.panneau .cbt:not(.pj) .force b', (x) => x.map((e) => e.textContent));
    ok(/Round 2/.test(round) && force.some((f) => /^2 \//.test(f) || /^\d+ \//.test(f)), 'après rechargement : ' + round + ', forces ' + force.slice(0, 3).join(' | '));
  }
  // Journal et bilan
  await p.click('button.outil[data-p="journal"]');
  await p.fill('#note-rapide', 'Note d\'essai');
  await p.click('[data-a="ajouter-note"]');
  ok((await p.textContent('.journal')).includes('Note d\'essai'), 'note ajoutée au journal');
  await p.click('.panneau [data-p="experience"]'); await p.click('.panneau [data-p="bilan"]');
  ok((await p.textContent('pre.md')).includes('## Bilan'), 'bilan en Markdown');
  await p.screenshot({ path: path.join(SORTIE, nom + '-bilan.png') });
  // Recherche
  await p.click('button.outil[data-p="chercher"]');
  await p.fill('#cherche', 'mar');
  const res = await p.$$eval('[data-resultats] .perso', (x) => x.length);
  ok(res > 0, 'recherche « mar » : ' + res + ' résultats');
  await p.screenshot({ path: path.join(SORTIE, nom + '-recherche.png') });
  // Une ambiance sans playlist mène aux réglages
  await p.click('button.lecture'); await p.click('.volet [data-cle="calme"]'); await p.waitForSelector('.playlists');
  ok(true, 'musique : ' + (await p.textContent('.morceau-en-cours')));
  // Hors ligne
  await p.evaluate(() => navigator.serviceWorker && navigator.serviceWorker.ready);
  await p.waitForTimeout(500);
  await ctx.setOffline(true);
  await p.reload().catch(() => {});
  await p.waitForTimeout(500);
  ok(await p.$('.reprendre') !== null, 'hors ligne : l\'appli s\'ouvre encore avec l\'épisode');
  await p.click('.reprendre'); await p.waitForSelector('.seance');
  ok(/Internet/.test(await p.textContent('.morceau-en-cours')), 'hors ligne : ' + (await p.textContent('.morceau-en-cours')));
  await p.screenshot({ path: path.join(SORTIE, nom + '-horsligne.png') });
  ok(erreurs.length === 0, 'aucune erreur JavaScript' + (erreurs.length ? ' : ' + erreurs.join(' / ') : ''));
  await b.close();
}

(async () => {
  await essai('tablette', { width: 1280, height: 800 });
  await essai('telephone', { width: 390, height: 844 });
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon.');
  process.exit(echecs ? 1 : 0);
})();
