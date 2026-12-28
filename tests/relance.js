// Essai de « Ça cale » : sources, remplaçants, journal, reprise, avec un épisode inventé (et un épisode réel si PAQUET=…).
// Usage : SORTIE=/dossier/captures [PAQUET=/chemin/paquet.json] node tests/relance.js [url]
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
const L = require('../js/relance.js');
const A = require('../js/analyse.js');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
const n = (c, t) => ({ chemin: c + '.md', texte: t });
const paquet = { format: 'ecran-mj/paquet-1', id: 'essai-relance', episode: 'Le Moulin', pj: ['Aldric', 'Brune'], notes: [
  n('Route', '---\ntype: fiche de route\n---\n# Le Moulin\n\n**[[1. Le Pont]]** · 15 min\nUn.\n\n**[[2. La Nuit]]** · 20 min\nDeux.\n\n**[[3. Le Vide]]** · 5 min\nTrois.\n\n**[[4. Les Frères]]** · 5 min\nQuatre.'),
  n('1. Le Pont', '---\ntype: scène\n---\n# 1. Le Pont\n\n**Présents** : [[Odile]]\n\n**INDICE ESSENTIEL** : la clé porte un sceau.\n\n### Si : ils aident Odile\n**Conséquence** : ils ont promis de rendre la cloche au village.'),
  n('2. La Nuit', '---\ntype: scène\n---\n# 2. La Nuit\n\n**Présents** : [[Odile]], [[Ravel]], [[Bram]]\n\n## L\'arrivée\n\n**INDICE** : des plumes dans le puits.\n\n**INDICE ESSENTIEL** : de la boue rouge sur la trappe. **Secours** : [[Odile]] reconnaît la boue de la cave.\n\n### Si : ils fouillent le grenier\n**INDICE** : un lit encore tiède.\n\n**Ensuite** → [[3. Le Vide]]'),
  n('3. Le Vide', '---\ntype: scène\n---\n# 3. Le Vide\n\nRien.'),
  n('4. Les Frères', '---\ntype: scène\n---\n# 4. Les Frères\n\n[[Tom et Jeanne]] attendent.'),
  n('Odile', '---\ntype: pnj\n---\n# Odile\n\n**Voix** : cassée · **Veut** : revoir son [[Ravel|fils]] · **Cache** : qui a scié le pont · **Levier** : la lanterne'),
  n('Ravel', '---\ntype: pnj\n---\n# Ravel\n\n**Veut** : être payé avant l\'aube\n**Levier** : sa barque'),
  n('Bram', '---\ntype: pnj\nstatut: mort\n---\n# Bram\n\n**Veut** : être enterré'),
  n('Tom et Jeanne', '---\ntype: pnj\n---\n# Tom et Jeanne\n\n**Tom** · **Voix** : basse · **Veut** : partir · **Levier** : sa sœur\n**Jeanne** · **Voix** : un filet · **Veut** : rester'),
] };

console.log('== choix des relances');
const duo = L.personnes(A.fiche('Tom et Jeanne.md', paquet.notes[8].texte));
ok(duo.map((x) => x.nom + ':' + x.lignes.map((l) => l.join('=')).join(',')).join('|') === 'Tom:Veut=partir,Levier=sa sœur|Jeanne:Veut=rester', 'deux personnages dans une fiche : une relance chacun, sans la voix');
ok(Object.values(L.AMORCES).every((l) => l.length % 6 === 0 && new Set(l).size === l.length), 'amorces en nombre multiple de 6, sans doublon');
const p = (k) => ({ s: 'perso', cle: 'perso:' + k, nom: k, lignes: [] }); const i1 = { s: 'indice', cle: 'i', lignes: [] };
const sortes = (l) => l.map((x) => x[0].s).join();
ok(sortes(L.places({ indices: [i1], persos: [p('a'), p('b')], tenir: [] })) === 'indice,perso,perso', 'pas de promesse : un deuxième personnage');
ok(sortes(L.places({ indices: [], persos: [p('a')], tenir: [] })) === 'perso,imprevu,imprevu', 'un seul personnage : deux imprévus');
const vide = L.places({ indices: [], persos: [], tenir: [] }); let doubles = 0;
for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) for (let c = 0; c < 6; c++) if (new Set([0, 1, 2].map((j) => L.carte(vide, { base: 5, tours: [a, b, c] }, j).amorce)).size < 3) doubles++;
ok(!doubles, 'jamais deux fois le même imprévu à l\'écran');

async function essai(nom, vue) {
  console.log('== ' + nom);
  const b = await chromium.launch();
  const pg = await (await b.newContext({ viewport: vue, hasTouch: true })).newPage(); pg.setDefaultTimeout(8000);
  const erreurs = []; pg.on('pageerror', (e) => erreurs.push(e.message));
  await pg.goto(URL_APPLI);
  await pg.setInputFiles('input[data-a="importer"]', { name: 'm.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(paquet)) });
  await pg.click('.reprendre');
  const cartes = () => pg.$$eval('.relance', (l) => l.map((x) => ({ s: x.classList[1].slice(2), src: x.querySelector('.re-source').textContent, am: x.querySelector('.re-amorce').textContent, no: [...x.querySelectorAll('.re-note')].map((q) => q.textContent).join(' / '), fait: x.classList.contains('faite') })));
  const fermer = () => pg.click('.fiche [data-a="fermer-fiche"]');
  const aller = (num) => pg.evaluate((num) => { const G = window.__ecran; document.querySelector(`.route [data-id="${CSS.escape(G.ep.scenes[num - 1].id)}"]`).click(); }, num);
  const gauche = async () => pg.$eval('.cale', (x) => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.height >= 44; });
  ok(await gauche(), 'le bouton est visible en haut du texte');
  await pg.click('[data-a="branche"]');
  await pg.click('main .scene-titre .rond'); // scène 1 jouée, indice essentiel manqué
  await aller(2);
  await pg.click('.cale'); let c = await cartes();
  ok(c.map((x) => x.s).join() === 'indice,perso,tenir', 'un indice, un personnage, une promesse');
  ok(/essentiel/.test(c[0].src) && c[0].no === 'Indice : de la boue rouge sur la trappe. / Secours : Odile reconnaît la boue de la cave.', 'l\'indice essentiel d\'abord, avec son secours : ' + c[0].no);
  ok(c[1].no === 'Veut : revoir son fils / Levier : la lanterne' && !/scié/.test(JSON.stringify(c)), 'ce que veut le personnage, mot pour mot, sans ce qu\'il cache');
  ok(/rendre la cloche/.test(c[2].no), 'la promesse gardée par la campagne');
  const geo = await pg.evaluate(() => { const l = (document.querySelector('.bandeau') || { getBoundingClientRect: () => new DOMRect(1e5, 1e5, 0, 0) }).getBoundingClientRect(); const f = document.querySelector('.fiche-corps'); const q = f.getBoundingClientRect(); return { haut: f.scrollHeight + '/' + f.clientHeight, gene: q.right > l.left && q.bottom > l.top + 1, large: document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.relance *')].every((e) => e.getBoundingClientRect().right <= innerWidth) }; });
  ok(!geo.gene && geo.large, 'rien sous le bandeau, rien ne dépasse (hauteur ' + geo.haut + ')');
  await pg.screenshot({ path: path.join(SORTIE, 'relance-' + nom + '.png') });
  const vus = [new Set(), new Set()];
  for (let i = 0; i < 6; i++) { await pg.click('[data-a="cale-autre"][data-j="0"]'); await pg.click('[data-a="cale-autre"][data-j="1"]'); const d = await cartes(); vus[0].add(d[0].no); vus[1].add(d[1].src); if (d[2].am !== c[2].am) ok(false, 'la promesse ne devait pas changer'); }
  ok([...vus[1]].sort().join() === 'Ce que veut Odile,Ce que veut Ravel', 'la flèche passe d\'un présent à l\'autre, jamais au mort');
  ok(vus[0].size === 3 && ![...vus[0]].some((x) => /tiède/.test(x)) && [...vus[0]].some((x) => /sceau/.test(x)), 'indices : les deux de la scène et l\'essentiel manqué avant, pas celui d\'une branche fermée');
  await pg.click('[data-a="cale-prendre"][data-j="1"]'); c = await cartes();
  const journal = () => pg.evaluate(() => window.__ecran.etat.journal.filter((l) => l.k === 'Relance').map((l) => l.t));
  ok(c[1].fait && (await journal()).join() === 'Scène 2 · ' + c[1].am, 'je m\'en sers : noté au journal');
  await pg.click('[data-a="cale-prendre"][data-j="1"]'); ok(!(await journal()).length, 'toucher encore annule');
  await pg.click('[data-a="cale-prendre"][data-j="1"]'); await pg.click('[data-a="cale-prendre"][data-j="2"]');
  ok(/Rendre la cloche|Ils ont promis/.test((await journal())[1]), 'la promesse est nommée au journal');
  await pg.reload(); await pg.click('.reprendre'); const c2 = await cartes();
  ok(c2[1].am === c[1].am && c2[1].fait && c2[2].fait, 'après fermeture de l\'appli, tout est là');
  await fermer(); ok(!(await pg.$('.relance')), 'Fermer');
  await pg.click('.cale'); ok((await cartes()).every((x) => !x.fait), 'rouvrir propose autre chose que ce qui a servi');
  await fermer(); await pg.click('main .b-indice.essentiel .rond'); await pg.click('.cale');
  ok(!/boue/.test(JSON.stringify(await cartes())), 'un indice trouvé n\'est plus proposé');
  await fermer(); await aller(3); await pg.click('.cale'); c = await cartes();
  ok(c.map((x) => x.s).join() === 'indice,tenir,imprevu' && /scène 1/.test(c[0].src), 'scène vide : l\'indice essentiel manqué, la promesse, un imprévu');
  await fermer(); await aller(4); await pg.click('.cale');
  ok((await cartes()).some((x) => /Ce que veut (Tom|Jeanne)$/.test(x.src)), 'sans ligne « Présents » : les personnages cités');
  if (vue.width >= 1000) { await pg.click('.cale'); ok(!(await pg.$('.relance')), 'retoucher « Ça cale » referme'); await pg.click('.cale'); }
  await pg.click('button.outil[data-p="journal"]'); await pg.click('.panneau [data-p="experience"]'); await pg.click('.panneau [data-p="bilan"]');
  ok(/Relances utilisées/.test(await pg.textContent('pre.md')), 'présent dans le bilan');
  if (process.env.PAQUET) {
    // Un appareil neuf : la campagne inventée ne doit pas s'y mêler.
    const pg = await (await b.newContext({ viewport: vue, hasTouch: true })).newPage(); pg.setDefaultTimeout(8000); pg.on('pageerror', (e) => erreurs.push(e.message)); await pg.goto(URL_APPLI);
    const lire = () => pg.$$eval('.relance', (l) => l.map((x) => ({ s: x.classList[1].slice(2), am: x.querySelector('.re-amorce').textContent, no: x.querySelector('.re-note').textContent })));
    await pg.setInputFiles('input[data-a="importer"]', process.env.PAQUET); await pg.waitForSelector('.message.ok'); await pg.click('.reprendre');
    ok(await pg.evaluate(() => window.__ecran.ep.id !== 'essai-relance'), 'c\'est bien l\'épisode réel');
    const total = await pg.evaluate(() => window.__ecran.ep.scenes.length); let trois = 0; const bilan = [];
    for (let k = 1; k <= total; k++) { await pg.evaluate((k) => { const G = window.__ecran; document.querySelector(`.route [data-id="${CSS.escape(G.ep.scenes[k - 1].id)}"]`).click(); }, k); await pg.click('.cale'); const d = await lire(); if (d.length === 3 && d.every((x) => x.am && x.no && !/\[\[|\*\*|undefined/.test(x.am + x.no))) trois++; bilan.push(d.map((x) => x.s[0]).join('')); if (k === 5) await pg.screenshot({ path: path.join(SORTIE, 'relance-reel-' + nom + '.png') }); await pg.click('.fiche [data-a="fermer-fiche"]'); }
    ok(trois === total, 'épisode réel : trois relances propres dans chacune des ' + total + ' scènes (' + bilan.join(' ') + ')');
  }
  ok(!erreurs.length, 'aucune erreur ' + erreurs.join(' | '));
  await b.close();
}
(async () => {
  await essai('tablette', { width: 1280, height: 800 });
  await essai('petite-tablette', { width: 1024, height: 768 });
  await essai('portrait', { width: 800, height: 1280 });
  await essai('telephone', { width: 390, height: 844 });
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon.');
  process.exit(echecs ? 1 : 0);
})();
