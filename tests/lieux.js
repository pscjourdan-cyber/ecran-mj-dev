// Essai de « Improviser », onglets Lieu et Trésor : réserve, note de trésors, garder, recherche, bilan, reprise. Épisode et table inventés.
// Usage : SORTIE=/dossier/captures node tests/lieux.js [url]
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
const L = require('../js/lieux.js');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
const n = (c, t) => ({ chemin: c + '.md', texte: t });
const tete = '\n| D66 | Trésor | Valeur | Poids |\n| --- | --- | --- | --- |\n';
const note = n('Trésors', `---\ntype: trésors\n---\n# Trésors\n\n## Simples, sur quelqu'un${tete}| 11-66 | Dent de cuivre | 2D6 cuivre | – |\n\n## Précieux, dans une cachette${tete}| 11-31 | Tas de pièces | 1D6 or + 2D6 argent + 9D6 cuivre | – |\n| 32-66 | Statue bancale | 3D6 or | 6 |\n\n## Étrangetés\n\n| D66 | Étrangeté | Effet |\n| --- | --- | --- |\n| 11-66 | Très collant | −1 en Dextérité |`);
const paquet = (notes) => ({ format: 'ecran-mj/paquet-1', id: 'lieux', episode: 'Le Pont', pj: ['Aldric', 'Brune'], cree: '2026-01-01', notes: [
  n('Route', '---\ntype: fiche de route\n---\n# Le Pont\n\n**[[1. Le Pont]]** · 15 min\nUn.\n\n**[[2. La Rive]]** · 10 min\nDeux.'),
  n('1. Le Pont', '---\ntype: scène\n---\n# 1. Le Pont\n\n[[Odile]] attend.'), n('2. La Rive', '---\ntype: scène\n---\n# 2. La Rive\n\nRien.'), n('Odile', '---\ntype: pnj\n---\n# Odile\n\nPasseuse.')].concat(notes) });

// Règles, sans navigateur
for (const [t] of L.TYPES) ok(L.CHAMPS.every((k) => new Set(L.RESERVE[t][k]).size === L.RESERVE[t][k].length && L.RESERVE[t][k].length >= 10 && L.RESERVE[t][k].every((x) => x.length <= 100)), t + ' : au moins dix lignes de chaque, courtes, sans doublon');
ok(Object.values(L.TRESORS).every((l) => l.every((x) => x.nom && L.valeur(x.valeur).length && x.poids) && ['poche', 'cache'].every((o) => l.filter((x) => !x.ou || x.ou === o).length >= 6)), 'réserve de trésors : valeur et poids partout');
ok(L.estTable(note) && !L.estTable(n('Bague', '---\ntype: trésor\n---\n')), 'la note de trésors est reconnue, pas la fiche d\'un objet');
const t = L.lireTable(note.texte);
ok(t.simple.length === 1 && t.simple[0].ou === 'poche' && t.rare.length === 2 && t.etranges[0].effet === '−1 en Dextérité' && L.valeur(t.rare[0].valeur).map((v) => v.n + v.piece).join() === '1or,2argent,9cuivre', 'table : rang, endroit, valeur en plusieurs pièces, étrangeté');
ok(L.poidsD66('11-31') === 13 && L.poidsD66('32') === 1 && L.poidsD66('32-66') === 23, 'chances d\'une ligne, comme au D66');
const tas = Array.from({ length: 4000 }, () => L.tresor(t, 'rare', 'cache', [])); const part = tas.filter((x) => x.nom === 'Tas de pièces').length / 4000; const etr = tas.filter((x) => x.etrange).length / 4000;
ok(Math.abs(part - 13 / 36) < 0.04 && Math.abs(etr - 1 / 3) < 0.04, 'sur 4000 tirages : ' + Math.round(part * 100) + ' % (attendu 36), étrangeté ' + Math.round(etr * 100) + ' % (attendu 33)');
ok(L.liste(t, 'valeur', 'poche') === L.liste(null, 'valeur', 'poche') || L.liste(t, 'valeur', 'poche').length > 5, 'un rang absent de la note vient de la réserve');

async function essai(nom, vue) {
  console.log('== ' + nom);
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: vue, hasTouch: true })).newPage(); p.setDefaultTimeout(6000);
  const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
  await p.goto(URL_APPLI);
  const importer = (x) => p.setInputFiles('input[data-a="importer"]', { name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(x)) });
  await importer(paquet([])); await p.waitForSelector('.reprendre[data-id]'); await p.click('.reprendre');
  const photo = (q) => p.screenshot({ path: path.join(SORTIE, 'lieux-' + nom + '-' + q + '.png') });
  const carte = () => p.$eval('.im-carte', (x) => [x.querySelector('h2').textContent, ...[...x.querySelectorAll('.im-ligne span')].map((y) => y.textContent)]);
  const onglet = (v) => p.click(`[data-a="impro"][data-v="${v}"]`); const bouton = '.outil[data-p="pnj"]';
  // Rien sous le bandeau, la carte entière se lit sans défiler, les textes tiennent dans leurs boutons
  const tient = () => p.evaluate(() => {
    const r = (document.querySelector('.bandeau') || { getBoundingClientRect: () => new DOMRect(1e5, 1e5, 0, 0) }).getBoundingClientRect(); const c = document.querySelector('.fiche-corps').getBoundingClientRect(); const k = document.querySelector('.im-carte').getBoundingClientRect();
    const dessous = [...document.querySelectorAll('.fiche-corps, .im-pied .btn')].filter((e) => { const q = e.getBoundingClientRect(); return q.right > r.left + 1 && q.bottom > r.top + 1; }).length;
    const coupe = [...document.querySelectorAll('aside.fiche button')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().height < 40).map((e) => e.textContent.trim());
    return { dessous, coupe, depasse: Math.max(0, Math.round(k.bottom - c.bottom)) };
  });
  await p.click(bouton); ok(!!(await p.$('.pnj-carte')) && (await p.$$('[data-a="impro"]')).length === 3, 'Improviser s\'ouvre sur le PNJ, trois onglets');
  await onglet('lieu'); const a = await carte(); ok(a.length === 4 && a.every(Boolean), 'lieu : nom, vue, qui décide, ce qui cloche'); await photo('lieu');
  for (const [i, k] of ['voit', 'qui', 'cloche'].entries()) { const x = await carte(); await p.click(`[data-k="${k}"]`); const y = await carte(); ok(y.filter((v, j) => v !== x[j]).length === 1 && y[i + 1] !== x[i + 1], k + ' : toucher la ligne ne change qu\'elle'); }
  { const x = await carte(); await p.click('[data-a="lieu-avant"]'); await p.click('[data-a="lieu-avant"]'); ok((await carte()).join() === x.join(), 'retour, puis retour du retour'); }
  let pire = 0; const mauvais = new Set();
  for (const [ty] of L.TYPES) {
    await p.click(`[data-a="lieu-type"][data-v="${ty}"]`); const noms = [];
    for (let i = 0; i < 25; i++) { await p.evaluate(() => document.querySelector('[data-a="lieu-autre"]').click()); noms.push((await carte())[0]); const q = await tient(); pire = Math.max(pire, q.depasse); if (q.dessous) mauvais.add('sous le bandeau'); q.coupe.forEach((x) => mauvais.add(x)); }
    ok(noms.every((x, i) => L.RESERVE[ty].nom.includes(x) && !noms.slice(Math.max(0, i - 5), i).includes(x)), ty + ' : 25 lieux, aucun nom répété de près');
  }
  // Le pire cas : les textes qui prennent le plus de lignes, tous ensemble
  for (const [ty] of L.TYPES) {
    await p.evaluate((r) => [...document.querySelectorAll('.im-carte .im-ligne span')].forEach((e, i) => { let h = 0; let t = ''; r[i].forEach((x) => { e.textContent = x; if (e.offsetHeight > h) { h = e.offsetHeight; t = x; } }); e.textContent = t; }), ['voit', 'qui', 'cloche'].map((k) => L.RESERVE[ty][k]));
    pire = Math.max(pire, (await tient()).depasse);
  }
  ok(!mauvais.size && pire <= 0, 'cent lieux et le pire cas : tout se lit, rien sous le bandeau' + (mauvais.size ? ' : ' + [...mauvais].join(' | ') : '') + ' (dépasse de ' + pire + ' px)');

  // Garder un lieu : journal, recherche, liste, modification, scène suivante, réouverture
  await p.click('[data-a="lieu-garder"]'); await p.click('[data-a="lieu-change"][data-k="qui"]'); const g = await carte(); const type = 'ruine';
  await p.click('[data-a="lieu-autre"]'); ok((await p.textContent('aside.fiche')).includes(g[0] + ' · ' + type), 'le lieu gardé reste à portée sous la carte');
  await p.reload(); await p.click('.reprendre'); ok(!!(await p.$('.im-carte')), 'après fermeture de l\'appli, la fiche est encore ouverte');
  await p.click('.outil[data-p="chercher"]'); await p.fill('#cherche', g[0].slice(0, 6)); await p.click('[data-resultats] [data-a="lieu-voir"]');
  ok((await carte()).join() === g.join() && (await p.getAttribute('[data-a="lieu-garder"]', 'aria-pressed')) === 'true', 'retrouvé par la recherche, avec la dernière ligne changée');
  await p.click('[data-a="lieu-autre"]');

  // Trésor, sans note puis avec
  await onglet('tresor'); ok(/Caché ici · /.test(await p.textContent('.im-ou')), 'trésor : caché dans le lieu improvisé'); await photo('tresor');
  for (const [r] of L.RANGS) { await p.click(`[data-a="tresor-rang"][data-v="${r}"]`); const c = await carte(); ok(L.TRESORS[r].some((x) => x.nom === c[0]) && (await p.$$('.im-de')).length > 0, r + ' : un objet de la réserve et ses dés'); }
  await p.click('[data-a="tresor-ou"]'); ok(/Sur quelqu'un/.test(await p.textContent('.im-ou')), 'toucher l\'endroit : sur quelqu\'un');
  await p.click('.im-pied [data-a="fermer-fiche"]'); await p.evaluate(() => document.querySelector('[data-a="accueil"]').click()); await p.waitForSelector('.accueil');
  await importer(paquet([note])); await p.waitForSelector('.message.ok'); await p.click('.reprendre'); await p.click(bouton); await onglet('tresor');
  await p.click('[data-a="tresor-rang"][data-v="simple"]'); ok((await carte())[0] === 'Dent de cuivre', 'la note du MJ remplace la réserve');
  await p.click('[data-a="tresor-ou"]'); await p.click('[data-a="tresor-rang"][data-v="rare"]'); const vus = new Set();
  for (let i = 0; i < 30 && vus.size < 2; i++) { const c = (await carte())[0]; if (!vus.has(c)) { vus.add(c); const q = await tient(); ok(!q.dessous && !q.coupe.length && !q.depasse, c + ' : tout se lit'); await photo(c === 'Tas de pièces' ? 'tas' : 'statue'); if (c === 'Tas de pièces') ok((await p.$$('.im-des')).length === 3 && /9 ×/.test(await p.textContent('.im-carte')), 'trois sortes de pièces, neuf dés écrits en chiffre'); else ok(/encombrement 6/.test(await p.textContent('.im-carte')), 'poids en chiffres expliqué'); } await p.click('[data-a="tresor-autre"]'); }
  await p.click('[data-a="tresor-etrange"]'); ok(/Très collant−1 en Dextérité/.test((await carte()).join()), 'étrangeté et son effet');
  const tr = (await carte())[0]; await p.click('[data-a="tresor-garder"]');
  const j = await p.evaluate(() => window.__ecran.etat.journal.map((l) => l.k + ' ' + l.t)); ok(j.some((l) => l.startsWith('Trésor Scène 1 · ' + tr) && /Très collant/.test(l)) && j.some((l) => l.startsWith('Lieu Scène 1 · ' + g[0]) && l.includes(g[2])), 'journal : lieu et trésor');
  await p.click('.outil[data-p="journal"]'); await p.click('.panneau [data-p="experience"]'); await p.click('.panneau [data-p="bilan"]'); const md = await p.textContent('pre.md'); ok(/### Lieux improvisés/.test(md) && /### Trésors trouvés/.test(md), 'présents dans le bilan');
  await p.click(bouton); await onglet('tresor'); ok((await carte())[0] === tr, 'l\'onglet retrouve sa carte'); await p.click('[data-a="tresor-garder"]'); ok(!(await p.evaluate(() => window.__ecran.etat.journal.some((l) => l.k === 'Trésor'))), 'touché par erreur : la ligne du journal part aussi');
  await onglet('pnj'); await p.click('[data-a="pnj-garder"]'); const sous = await p.evaluate(() => { const r = (document.querySelector('.bandeau') || { getBoundingClientRect: () => new DOMRect(1e5, 1e5, 0, 0) }).getBoundingClientRect(); const c = document.querySelector('.fiche-corps').getBoundingClientRect(); return c.right > r.left && c.bottom > r.top + 1; }); ok(!sous, 'PNJ : rien sous le bandeau avec les onglets'); await photo('pnj');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && !erreurs.length, 'rien ne dépasse, aucune erreur ' + erreurs.join(' | '));
  await b.close();
}
(async () => {
  await Promise.all([['tablette', { width: 1280, height: 800 }], ['petite', { width: 1024, height: 768 }]].map((x) => essai(...x)));
  await Promise.all([['telephone', { width: 390, height: 844 }], ['debout', { width: 800, height: 1280 }]].map((x) => essai(...x)));
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon.'); process.exit(echecs ? 1 : 0);
})();
