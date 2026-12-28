// Essai des indices, du but et des présents, avec un épisode inventé (aucun contenu de campagne).
// Usage : SORTIE=/dossier/captures node tests/indices.js [url]
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
const A = require('../js/analyse.js');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };

const PONT = `---
type: scène
---
# 1. Le Pont Rompu

**Où** : le vieux pont

**Présents** : [[Odile]] (cachée, à gauche), [[Loups gris]] et [[Aldric]], le meunier

**But** : les joueurs apprennent que le moulin est habité.

> *Le pont s'arrête net au milieu de la rivière.*

**INDICE** : de la boue rouge sur les bottes du meunier.

**INDICE ESSENTIEL** : la clé porte le sceau du moulin. **Secours** : [[Odile]] reconnaît le sceau si on lui montre un dessin.

- [ ] **Premier craquement** : la glace se fend sous la lanterne.
- [ ] **Deuxième** : [[Odile]] crie.

## Le gué
### Si : ils aident Odile
- Elle les invite.
- **INDICE** : sa lanterne est encore tiède.
- Elle sourit.

### Si : autre chose
**INDICE ESSENTIEL** : le même sceau est sur la borne.

**COMBAT** : 3 × [[Loups gris]]
- **But de l'ennemi** : emporter la mule, pas tuer.

## Suite
**Ensuite** → [[2. La Nuit]]`;
const paquet = { format: 'ecran-mj/paquet-1', id: 'essai-indices', episode: 'Essai', pj: ['Aldric'], notes: [
  { chemin: 'Fiche de route.md', texte: '---\ntype: fiche de route\n---\n# Essai\n\n**[[1. Le Pont Rompu]]** · 15 min\nUn pont.\n\n**[[2. La Nuit]]** · 10 min\nUne nuit.' },
  { chemin: '1. Le Pont Rompu.md', texte: PONT },
  { chemin: '2. La Nuit.md', texte: '---\ntype: scène\n---\n# 2. La Nuit\n\nRien ne bouge.' },
  { chemin: 'Odile.md', texte: '---\ntype: pnj\n---\n# Odile\n\n**Voix** : cassée' },
  { chemin: 'Loups gris.md', texte: '---\ntype: créature\n---\n# Loups gris\n\n**But** : manger.' },
] };

console.log('== lecture des notes');
const ep = A.episode(paquet);
const s = ep.scenes[0];
ok(s.but === 'les joueurs apprennent que le moulin est habité.', 'but lu');
ok(s.presents.map((p) => p.nom).join('|') === 'Odile|Loups gris|Aldric|le meunier', 'présents : ' + s.presents.map((p) => p.nom).join(' | '));
ok(s.presents[0].fiche && s.presents[0].detail === '(cachée, à gauche)' && !s.presents[2].fiche, 'fiches et détail des présents');
ok(!JSON.stringify(s.blocs).includes('Présents') && !JSON.stringify(s.blocs).includes('**But**'), 'but et présents retirés du texte');
const ind = s.blocs.filter((b) => b.t === 'indice');
ok(ind.length === 2 && !ind[0].essentiel && ind[1].essentiel && /^\[\[Odile\]\] reconnaît/.test(ind[1].secours), 'indice et indice essentiel avec secours');
const br = s.blocs.filter((b) => b.t === 'branche');
ok(br[0].blocs.map((b) => b.t).join() === 'puces,indice,puces', 'indice écrit avec un tiret, dans une branche');
ok(JSON.stringify(br[1]).includes("But de l'ennemi"), 'le but de l\'ennemi reste dans le texte');
ok(ep.avertissements.map((a) => a.q).join() === 'Indice essentiel sans secours', 'vérification : ' + ep.avertissements.map((a) => a.q + ' (' + a.o + ')').join(' / '));
ok(JSON.stringify(ep.fiches['Loups gris']).includes('manger'), 'une ligne But dans une fiche n\'est pas perdue');
const suite = A.blocs(['**INDICE ESSENTIEL** : a.', '', '**Secours** : b.', 'fin'], {});
ok(suite.length === 2 && suite[0].secours === 'b.', 'secours sur la ligne suivante');

async function essai(nom, vue) {
  console.log('== ' + nom);
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: vue, hasTouch: true })).newPage();
  const erreurs = [];
  p.on('pageerror', (e) => erreurs.push(e.message));
  await p.goto(URL_APPLI);
  await p.setInputFiles('input[data-a="importer"]', { name: 'essai.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(paquet)) });
  await p.waitForSelector('.message.ok');
  await p.click('.reprendre');
  await p.waitForSelector('.b-indice');
  await p.screenshot({ path: path.join(SORTIE, nom + '-indices.png') });
  await p.click('.b-indice.essentiel .rond');
  ok(await p.$$eval('.b-indice.trouve', (x) => x.length) === 1 && await p.$('.b-indice .secours') === null, 'indice coché : trouvé, secours caché');
  await p.reload(); await p.click('.reprendre'); await p.waitForSelector('.b-indice');
  ok(await p.$('.b-indice.trouve') !== null, 'toujours trouvé après fermeture');
  await p.screenshot({ path: path.join(SORTIE, nom + '-indices-trouve.png') });
  await p.click('button.outil[data-p="journal"]'); await p.click('.panneau [data-p="experience"]'); await p.click('.panneau [data-p="bilan"]');
  ok(/### Indices trouvés\n- .* · Scène 1 · La clé porte/.test(await p.textContent('pre.md')), 'indice dans le bilan');
  if (await p.$('main.scene.masque')) { await p.click('.panneau [data-p="journal"]'); await p.click('.panneau [data-p="scene"]'); };
  await p.click('.b-indice.trouve .rond');
  ok(await p.$('.b-indice.trouve') === null, 'toucher encore annule');
  const cases = await p.$$eval('.b-cases-t > div', (x) => x.map((e) => ({ t: e.innerText, h: e.getBoundingClientRect().top, bas: e.getBoundingClientRect().bottom })));
  ok(cases.length === 2 && !/\*\*|\[\[/.test(cases.map((x) => x.t).join()) && cases[0].bas <= cases[1].h, 'horloge : une ligne par case, texte lisible');
  await p.click('.b-cases-t .case >> nth=0');
  ok(await p.$$eval('.b-cases-t .cochee', (x) => x.length) === 1, 'une case d\'horloge se coche');
  await p.click('.present >> nth=0');
  ok(await p.textContent('aside.fiche h2') === 'Odile', 'toucher un présent ouvre sa fiche');
  await p.click('aside.fiche [data-a="fermer-fiche"]');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne déborde en largeur');
  ok(!erreurs.length, 'aucune erreur JavaScript' + erreurs.join(' / '));
  await b.close();
}
(async () => {
  await essai('tablette', { width: 1280, height: 800 });
  await essai('telephone', { width: 390, height: 844 });
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon.');
  process.exit(echecs ? 1 : 0);
})();
