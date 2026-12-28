// Essai du schéma de l'épisode (carte mentale), avec un épisode inventé, et un vrai si PAQUET=…
// Usage : SORTIE=/dossier/captures [PAQUET=/chemin/episode.json] node tests/schema.js [url]
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
const A = require('../js/analyse.js');
const S = require('../js/schema.js');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
const n = (c, t) => ({ chemin: c + '.md', texte: t });
const f = (nom, type, corps) => n(nom, `---\ntype: ${type}\n---\n# ${nom}\n\n${corps}`);
const sc = (nom, corps) => f(nom, 'scène', corps);
const paquet = { format: 'ecran-mj/paquet-1', id: 'moulin', episode: 'Le Moulin', pj: ['Aldric', 'Brune'], notes: [
  n('Route', '---\ntype: fiche de route\n---\n# Le Moulin noyé\n\n' + ['1. Le Pont Rompu', '2. La Nuit au Moulin', '3. La Cave', '4. Le Marché', '5. La Cloche'].map((s) => `**[[${s}]]** · 15 min\nTexte.`).join('\n\n')),
  sc('1. Le Pont Rompu', "**Où** : devant [[Le Moulin]]\n\n**Présents** : [[Odile]]\n\n**But** : apprendre que le moulin est habité.\n\n**INDICE** : de la boue rouge sur les bottes de [[Ravel]].\n\n### Si : ils passent par la cave\n\n**Ensuite** → [[3. La Cave]]\n\n### Si : ils attendent la nuit\n\n**Ensuite** → [[2. La Nuit au Moulin]]"),
  sc('2. La Nuit au Moulin', '[[Odile]] : « Pas la nuit. »\n\n[[Ravel]] rame.\n\n**Ensuite** → [[3. La Cave]]'), sc('3. La Cave', 'Sous la meule, [[La Couronne]].\n\n**COMBAT** : 2 × [[Les Noyés]]'),
  sc('4. Le Marché', '[[Ravel]] vend. Voir [[Le Moulin]].'), sc('5. La Cloche', 'Elle sonne.'),
  f('Odile', 'pnj', '> *Elle ne lâche jamais sa lanterne.*\n\n**Veut** : [[La Couronne]] · **Cache** : elle a scié le pont'), f('Ravel', 'pnj', 'Passeur. Il craint [[Personne Citée]].'), f('Les Noyés', 'groupe', '**Force** : 3'),
  f('Le Moulin', 'lieu', 'Une roue.'), f('La Couronne', 'artefact', 'Perdue.'), f('Personne Citée', 'pnj', 'Aucune scène ne la cite.')] };

// Lecture seule, sans navigateur
const lu = S.lire(A.episode(paquet)); const lien = (a, b) => lu.liens.find((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a)); const nb = (g) => lu.noeuds.filter((x) => x.genre === g).length;
ok([nb('s'), nb('p'), nb('l'), nb('o'), nb('i')].join() === '5,3,1,1,1', 'cases : 5 scènes, 3 personnages, 1 lieu, 1 objet, 1 indice ; pas de case pour une fiche citée par aucune scène');
ok(lu.liens.filter((l) => l.sorte === 'route').length === 4 && lien('s:1. Le Pont Rompu', 's:3. La Cave').sorte === 'branche', 'l\'ordre des scènes, et la branche qui en saute une');
ok(lien('s:1. Le Pont Rompu', 'f:Le Moulin') && lien('s:3. La Cave', 'f:Les Noyés'), 'le lieu de « Où » et les adversaires d\'un combat sont liés à la scène');
ok(lien('f:Odile', 'f:La Couronne').sorte === 'entre' && lu.liens.some((l) => l.a.startsWith('i:') && l.b === 'f:Ravel'), 'deux fiches qui se citent, un indice qui cite une fiche');
ok(S.lire(A.episode({ format: 'x', episode: 'v', notes: [sc('1. Seule', 'Rien.')] })).noeuds.length === 1, 'un épisode d\'une seule scène se lit');
for (const [m, e] of [[1, 0], [10, 14], [16, 40], [25, 60]]) {
  const cases = [{ id: 'titre', w: 150, h: 50, anneau: null, scenes: [] }].concat(Array.from({ length: m }, (_, i) => ({ id: 's' + i, w: 158, h: 56, anneau: i, scenes: [i] })), Array.from({ length: e }, (_, i) => ({ id: 'e' + i, w: 90 + (i * 37) % 68, h: 46, anneau: null, scenes: i % 3 ? [i * 7 % m] : [i % m, (i * 5 + 2) % m].filter((x, j, l) => l.indexOf(x) === j) })));
  const t0 = Date.now(); const r = S.placer(cases, { W: 1000, H: 708, coin: 224 }); ok(!r.touche && Date.now() - t0 < 1500, `placement de ${m} scènes et ${e} fiches : rien ne se touche (carte ${Math.round(r.W)} × ${Math.round(r.H)}, ${Date.now() - t0} ms)`);
}

async function essai(nom, vue, donnees, reel) {
  const large = vue.width >= 1000; const b = await chromium.launch(); const p = await (await b.newContext({ viewport: vue, hasTouch: true })).newPage(); p.setDefaultTimeout(8000);
  const dire = (c, m) => ok(c, nom + ' · ' + m); const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message)); const photo = (q) => p.screenshot({ path: path.join(SORTIE, nom + '-schema-' + q + '.png') });
  const place = async (quoi) => {
    const mal = await p.evaluate(() => {
      const R = (e) => e.getBoundingClientRect(); const touche = (a, c) => a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1; const r = [];
      const cs = [...document.querySelectorAll('.sch-n, .sch-titre')]; cs.forEach((a, i) => cs.slice(i + 1).forEach((c) => { if (touche(R(a), R(c))) r.push(a.textContent + ' / ' + c.textContent); }));
      const zone = document.querySelector('[data-schema]'); const l = R(document.querySelector('#lecteur')); const entier = zone.scrollWidth <= zone.clientWidth + 1 && zone.scrollHeight <= zone.clientHeight + 1;
      [...document.querySelectorAll('.sch button')].filter((e) => !e.closest('.sch-zone') || (entier && innerWidth >= 1000)).forEach((e) => { if (touche(R(e), l)) r.push('sous le lecteur : ' + e.textContent); });
      [...document.querySelectorAll('.sch-cote button, .sch-haut button, .sch-filtres button')].forEach((e) => { if (e.offsetHeight < 44 || R(e).right > innerWidth + 1) r.push('bouton : ' + e.textContent); });
      if (document.documentElement.scrollWidth > innerWidth) r.push('la page dépasse'); return r;
    }); dire(!mal.length, quoi + ' : rien ne se touche, rien sous le lecteur, boutons assez grands ' + mal.join(' | '));
  };
  const toucher = (t) => p.locator('.sch-n', { hasText: t }).first().click();
  const ouvrir = async () => { if (!large) await p.click('.outil[data-p="route"]'); await p.click('nav.route [data-a="schema"]'); await p.waitForSelector('.sch-traits'); };
  await p.goto(URL_APPLI); await p.setInputFiles('input[data-a="importer"]', { name: 'e.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(donnees)) }); await p.click('.reprendre'); await ouvrir(); await p.waitForTimeout(150);
  await place('ouverture'); await photo('ouvert');
  if (reel) {
    const ids = await p.evaluate(() => [...document.querySelectorAll('.sch-n')].map((e) => e.dataset.n)); for (const id of ids) { await p.evaluate((i) => [...document.querySelectorAll('.sch-n')].find((e) => e.dataset.n === i).click(), id); if (!(await p.$('.sch-n.sel'))) dire(false, 'case sans réponse ' + id); }
    dire(!erreurs.length, ids.length + ' cases touchées une à une, aucune erreur ' + erreurs.join(' | ')); await photo('touche'); await b.close(); return;
  }
  await toucher('Odile'); dire((await p.$$('.sch-n.on')).length === 4 && /elle a scié le pont/i.test(await p.textContent('.sch-cote')), 'toucher Odile allume ses deux scènes et la couronne, et montre son secret'); await place('case touchée'); await photo('touche');
  const z1 = await p.evaluate(() => window.__ecran.ui.schema.z); await p.click('.sch-cote [data-a="fiche"]'); dire(await p.isVisible('aside.fiche h2:has-text("Odile")'), 'sa fiche s\'ouvre'); dire(!large || await p.evaluate(() => window.__ecran.ui.schema.z) === z1, 'la carte garde sa taille à côté de la fiche'); await photo('fiche'); await p.click('[data-a="fermer-fiche"]'); dire(!!(await p.$('.sch-n.sel')), 'la fiche fermée, le schéma est resté sur elle');
  await toucher('Odile'); dire(!(await p.$('.sch-n.sel')), 'retoucher la case rallume tout');
  await p.click('[data-a="sch-zoom"][data-d="1"]'); const z = await p.evaluate(() => window.__ecran.ui.schema.z); await toucher('Le Marché'); dire(await p.evaluate(() => { const a = document.querySelector('.sch-n.sel').getBoundingClientRect(); const c = document.querySelector('[data-schema]').getBoundingClientRect(); return a.left >= c.left - 1 && a.right <= c.right + 1 && a.top >= c.top - 1 && a.bottom <= c.bottom + 1; }), 'agrandi (' + z.toFixed(2) + '), la case touchée reste visible');
  await toucher('Le Marché'); await p.click('[data-a="sch-zoom"][data-d="0"]'); dire(await p.evaluate(() => { const e = document.querySelector('[data-schema]'); return e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 1; }), '« Tout » montre la carte entière'); await photo('tout');
  if (!large) { await p.click('[data-a="sch-filtres"]'); await place('filtres'); } await p.click('[data-a="sch-genre"][data-g="p"]'); dire((await p.$$('.sch-n.g-p')).length === 0, 'masquer les personnages'); await p.click('[data-a="sch-genre"][data-g="p"]'); if (!large) await p.click('[data-a="sch-filtres"]');
  await p.reload(); await p.click('.reprendre'); dire(await p.isVisible('.sch-traits'), 'appli fermée puis rouverte : le schéma est toujours là');
  await toucher('boue'); await p.click('.sch-cote [data-a="passage"]'); dire(await p.isVisible('.b-indice, [class*="indice"]') && !(await p.$('.sch')), 'l\'indice mène à son passage');
  await ouvrir(); await toucher('La Cave'); await p.click('.sch-cote [data-a="aller"]'); dire(/La Cave/.test(await p.textContent('.scene-titre')) && !(await p.$('.sch')), 'aller à la scène'); await ouvrir(); dire(/La Cave/.test(await p.textContent('.sch-n.ici')), 'la scène en cours est marquée');
  await p.click('.outil[data-p="persos"]'); dire(await p.isVisible('aside.fiche'), 'Persos s\'ouvre à côté'); await p.click('.outil[data-p="journal"]'); dire(!(await p.$('.sch')), 'un outil du bandeau remplace le schéma');
  dire(!erreurs.length, 'aucune erreur ' + erreurs.join(' | ')); await b.close();
}
(async () => {
  const V = { tablette: { width: 1280, height: 800 }, petite: { width: 1024, height: 768 }, portrait: { width: 800, height: 1280 }, telephone: { width: 390, height: 844 } };
  for (const [k, v] of Object.entries(V)) await essai(k, v, paquet);
  if (process.env.PAQUET) for (const [k, v] of Object.entries(V)) await essai('reel-' + k, v, JSON.parse(fs.readFileSync(process.env.PAQUET, 'utf8')), true);
  console.log(echecs ? '\n' + echecs + ' échec(s)' : '\nTout est bon.'); process.exit(echecs ? 1 : 0);
})();
