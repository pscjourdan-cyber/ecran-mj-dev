// Essai des sons, en format tablette et téléphone. Usage : SORTIE=/dossier node tests/sons.js [url du site]
// YouTube n'est pas testé ici : le mélange avec la musique se vérifie sur la tablette.
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
const URL_SITE = process.argv[2] || 'http://127.0.0.1:8080/';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
async function essai(nom, vue) {
  console.log('== ' + nom);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: vue });
  const erreurs = [];
  p.on('pageerror', (e) => erreurs.push(e.message));
  // Écoute la sortie réelle, et note chaque son lancé.
  await p.addInitScript(() => {
    window.lances = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function () { window.lances.push(this.buffer); return start.apply(this, arguments); };
    const relier = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (vers) {
      if (vers instanceof AudioDestinationNode && !window.sonde) { window.sonde = this.context.createAnalyser(); relier.call(this, window.sonde); }
      return relier.apply(this, arguments);
    };
    window.force = () => { const t = new Float32Array(2048); window.sonde.getFloatTimeDomainData(t); return Math.max(...t.map(Math.abs)); };
  });
  await p.goto(URL_SITE + 'test/sons.html');
  await p.waitForFunction(() => /prêts|Erreur/.test(document.getElementById('etat-sons').textContent));
  ok((await p.textContent('#etat-sons')) === 'Sons prêts.', 'tous les fichiers se chargent et se décodent');
  for (const id of ['rate', 'parade', 'epee', 'marteau', 'bouclier', 'monstre']) {
    const suite = await p.evaluate(async (x) => { const r = []; for (let i = 0; i < 300; i++) r.push(await Sons.jouer(x)); return r; }, id);
    ok(suite.every((v, i) => !i || v !== suite[i - 1]) && new Set(suite).size === 10, id + ' : 10 variantes, jamais deux fois la même de suite (300 tirages)');
  }
  await p.waitForTimeout(1500);
  await p.click('[data-son="feu"]'); await p.waitForTimeout(3600);
  ok(await p.evaluate(() => window.force() > 0.005), 'le feu tourne encore après la fin du fichier (boucle)');
  const avant = await p.evaluate(() => window.lances.length);
  await p.click('[data-son="parade"]'); await p.waitForTimeout(100);
  ok(await p.evaluate((n) => window.lances.length === n + 1 && Sons.enCours('feu'), avant), 'un bruit se joue par-dessus le feu');
  await p.screenshot({ path: path.join(SORTIE, 'sons-' + nom + '.png') });
  await p.click('[data-son="feu"]'); await p.waitForTimeout(2200);
  ok(await p.evaluate(() => window.force() < 0.001 && !Sons.enCours('feu')), "deuxième toucher : le feu s'arrête");
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne dépasse en largeur');
  ok(!erreurs.length, 'aucune erreur ' + erreurs.join(' | '));
  await b.close();
}
(async () => {
  await essai('tablette', { width: 1280, height: 800 });
  await essai('telephone', { width: 390, height: 844 });
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon');
  process.exit(echecs ? 1 : 0);
})();
