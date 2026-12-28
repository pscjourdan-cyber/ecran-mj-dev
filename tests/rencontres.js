// Essai des rencontres par terrain : lecture des tables, table entière, déjà tirées, garde, combat prérempli, table de l'épisode, import. Tout est inventé.
// Usage : SORTIE=/dossier/captures [MODELE=note.md] node tests/rencontres.js [url]
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
const A = require('../js/analyse.js');
require('../js/voyage.js');
const V = globalThis.Voyage;
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
const note = (chemin, texte) => ({ chemin: chemin + '.md', texte });
const DES = [4, 5, 6].flatMap((a) => [1, 2, 3, 4, 5, 6].map((b) => '' + a + b));
const rang = (d, t, l, n, c) => `| ${d} | ${t || ''} | ${l || ''} | ${n || ''} | ${c || ''} |`;
const EN = '| D66 | Rencontre | À lire | Pour toi | Combat |\n| - | - | - | - | - |\n';
const foret = EN + rang('11-36', 'Rien à signaler') + '\n' + DES.map((d, i) => (d === '43' ? rang(d, 'Les loups au talus', 'Plus un oiseau. Puis des yeux, tout le long du talus.', 'Affamés, pas enragés.', '3 × [[Loup]]') : d === '66' ? rang(d, 'Le mort debout', 'Il garde rien.', '', '1 × [[Revenant perdu]]') : d === '65' ? rang(d) : rang(d, 'Rencontre inventée au titre assez long ' + i, 'Un texte à lire.', 'Une note.'))).join('\n');
const plaine = EN + rang('11-36', 'Rien à signaler') + '\n' + rang('41-52', 'Les loups au talus') + '\n' + rang('53-66', 'Le colporteur', 'Il montre vos bottes.');
const notes = (episode) => [
  note('Route', '---\ntype: fiche de route\n---\n# Essai\n\n**[[1. Le Pont]]** · 15 min\nUn.'),
  note('1. Le Pont', '---\ntype: scène\n---\n# 1. Le Pont\n\nRien.'),
  note('Rencontres par terrain', `---\ntype: rencontres\n---\n# Rencontres par terrain\n\n## Forêt (d66)\n\n${foret}\n\n## Plaine (d66)\n\n${plaine}\n\n## Montagne (d66)\n\n${EN}${rang('11-36', 'Rien à signaler')}\n${rang('41')}`),
  note('Loup', '---\ntype: créature\n---\n# Loup\n\n**Force** : 4 / 4')].concat(episode ? [note('Rencontres du moulin', '---\ntype: rencontres\nepisode: Essai\n---\n# Rencontres du moulin\n\n| d6 | Rencontre |\n| - | - |\n| 1-3 | Rien |\n| 4-6 | 2 × [[Loup]] près du bief |')] : []);
const paquet = (episode) => ({ format: 'ecran-mj/paquet-1', id: 'essai', episode: 'Essai', pj: ['Aldric', 'Brune', 'Corvin'], notes: notes(episode) });

console.log('Lecture');
{
  const ep = A.episode(paquet(true)); const t = Object.fromEntries(ep.tables.map((x) => [x.nom, x]));
  ok(ep.tables.length === 3 && !t.Montagne, 'forêt, plaine et moulin ; la montagne vide est ignorée');
  ok(t['Forêt'].lignes.length === 18 && t['Forêt'].vides === 1 && t['Forêt'].lignes[0].rien, 'forêt : 18 lignes, 1 vide, « Rien à signaler » reconnu');
  const l = t.Plaine.lignes[1]; ok(/Plus un oiseau/.test(l.lire) && l.groupes[0].nombre === 3 && l.groupes[0].fiche === 'Loup', 'le titre seul reprend le texte et le combat écrits en forêt');
  const m = t['Rencontres du moulin']; ok(m.episode === 'Essai' && m.lignes[1].groupes[0].nombre === 2 && m.lignes[0].rien, 'ancien format à deux colonnes : toujours lu');
  ok(V.terrainDe('Rencontres en forêt dense') === 'dense' && V.terrainDe('Forêt') === 'foret' && V.terrainDe('Haute montagne') === 'haute' && V.terrainDe('Marécage') === 'marecages' && V.terrainDe('Lac') === 'lac' && !V.terrainDe('Rencontres du moulin'), 'terrains reconnus, forêt et forêt dense distinctes');
  if (process.env.MODELE) { const x = fs.readFileSync(process.env.MODELE, 'utf8'); ok(!A.rencontres('m.md', x).length, 'modèle vide : aucune table'); const r = A.rencontres('m.md', x.replace(/\| 41 \|  \|/g, '| 41 | Un essai |')); ok(r.length === 10 && new Set(r.map((y) => V.terrainDe(y.terrain))).size === 10 && r.every((y) => y.vides === 17), 'modèle rempli : dix terrains différents reconnus'); }
}

async function essai(nom, vue) {
  const b = await chromium.launch();
  let p; const ouvrir = async () => { p = await (await b.newContext({ viewport: vue, hasTouch: true })).newPage(); p.setDefaultTimeout(8000); p.on('pageerror', (e) => erreurs.push(e.message)); await p.goto(URL_APPLI); };
  const dire = (c, m) => ok(c, nom + ' · ' + m);
  const erreurs = [];
  const photo = (q) => p.screenshot({ path: path.join(SORTIE, nom + '-re-' + q + '.png') });
  const texte = async (s) => (await p.textContent(s)).replace(/\s+/g, ' ');
  const etat = () => p.evaluate(() => ({ camp: window.__ecran.camp.rencontres, j: window.__ecran.etat.journal.filter((l) => l.k === 'Rencontre').map((l) => l.t), combat: window.__ecran.etat.combat }));
  const place = async (quoi) => {
    const r = await p.evaluate(() => { const l = (document.querySelector('.bandeau') || { getBoundingClientRect: () => new DOMRect(1e5, 1e5, 0, 0) }).getBoundingClientRect(); const mal = [];
      document.querySelectorAll('.panneau.rencontre button, .panneau.rencontre select, .re-garde, .re-aide p').forEach((e) => { const q = e.getBoundingClientRect(); if (!q.width) return; let h = q.top; let bas = q.bottom; for (let d = e.parentElement; d && !d.matches('.panneau'); d = d.parentElement) if (/auto|scroll/.test(getComputedStyle(d).overflowY)) { const z = d.getBoundingClientRect(); h = Math.max(h, z.top); bas = Math.min(bas, z.bottom); }
        const t = e.textContent.trim().slice(0, 30);
        if (bas > h && q.right > l.left && q.left < l.right && bas > l.top + 1 && h < l.bottom) mal.push('bandeau : ' + t);
        if (e.matches('button, select') && (q.height < 44 || q.width < 44)) mal.push('petit : ' + t);
        if (q.right > innerWidth + 1) mal.push('dehors : ' + t);
        if (e.matches('button') && e.scrollWidth > e.clientWidth + 1) mal.push('texte coupé : ' + t); });
      const g = document.querySelector('.re-garde'); if (g && g.scrollHeight > g.clientHeight + 2) mal.push('la garde défile');
      document.querySelectorAll('.panneau.rencontre .defile').forEach((e) => { if (e.scrollWidth > e.clientWidth + 1) mal.push('défile de côté'); });
      return mal; });
    dire(!r.length, quoi + ' : rien sous le bandeau, coupé ou trop petit ' + r.join(' | '));
  };
  const importer = async (x) => { await p.setInputFiles('input[data-a="importer"]', { name: 'e.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(x)) }); await p.click('.reprendre'); };
  const ligne = (d) => p.click(`.re-ligne:has(.n:text-is("${d}"))`);

  await ouvrir(); await importer(paquet(false));
  await p.click('.outil[data-p="voyage"]'); await p.selectOption('[data-a="vo-terrain"]', 'foret'); await p.click('[data-a="vo-rencontre"]');
  dire((await p.$$('.re-ligne')).length === 18 && await p.$eval('select[data-a="r-table"]', (e) => e.selectedOptions[0].textContent) === 'Forêt', 'depuis le voyage : toute la table de la forêt');
  dire(/Lance un D66/.test(await texte('.re-aide')) && /1 ligne encore vide/.test(await texte('.re-aide')), 'le dé à lancer et les lignes vides');
  if (vue.width === 1280 && vue.height === 800) dire(await p.$$eval('.re-table .defile', (l) => l.every((e) => e.scrollHeight <= e.clientHeight + 1)), 'toute la table tient sans défiler');
  await place('table'); await photo('table');
  await ligne('11-36'); dire(/Rien à signaler/.test(await texte('.re-texte')) && /Retour au voyage/.test(await texte('.re-bas')), 'rien à signaler, retour au voyage');
  await p.click('[data-a="r-table-voir"]');
  await ligne('43'); dire(/Plus un oiseau/.test(await texte('.re-texte')) && /Brune monte la garde/.test(await texte('.re-garde')) && /3 × Loup/.test(await texte('.re-bas')), 'la rencontre, la garde et le combat'); await place('rencontre'); await photo('rencontre');
  await p.click('.re-garde .vert'); dire(/vu à temps/.test(await texte('.re-garde')), 'garde réussie'); await place('garde');
  await p.click('[data-a="r-combat"]');
  let e = await etat(); dire(e.combat && e.combat.lignes.filter((l) => !l.pj).length === 3 && e.combat.lignes.length === 6, 'combat prérempli : 3 loups et les 3 PJ');
  dire(e.j.join() === 'Forêt · Les loups au talus · combat' && e.camp['les loups au talus'].q === 'jour 1', 'notée au journal et marquée tirée');
  // Déjà tirée, sur un autre terrain
  await p.click('.outil[data-p="voyage"]'); await p.selectOption('[data-a="vo-terrain"]', 'plaine'); await p.click('[data-a="vo-rencontre"]');
  dire(/jour 1 ✓/.test(await texte('.re-ligne.tiree')), 'marquée aussi en plaine'); await ligne('41-52');
  dire(/Déjà tirée : jour 1, Forêt/.test(await texte('.re-deja')) && await p.$eval('[data-a="r-jouer"]', (x) => x.disabled) && /Combat en cours/.test(await texte('.re-bas')), 'déjà tirée : il faut choisir, et le combat en cours n\'est pas écrasé'); await place('déjà tirée'); await photo('deja');
  await p.click('.re-deja [data-a="r-table-voir"]'); dire((await etat()).j.length === 1, 'relancer ne note rien'); await ligne('41-52');
  await p.click('[data-v="suite"]'); await p.click('[data-a="r-jouer"]');
  e = await etat(); dire(e.j[1] === 'Plaine · Les loups au talus (la suite)' && e.camp['les loups au talus'].o === 'Plaine', 'la suite, notée'); await place('notée');
  await p.click('[data-a="r-annuler"]'); e = await etat(); dire(e.j.length === 1 && e.camp['les loups au talus'].o === 'Forêt', 'annuler rend la marque et le journal d\'avant');
  // Terrain sans table, fiche absente
  await p.click('[data-a="r-table-voir"]'); await p.click('.re-tete [data-p="voyage"]'); await p.selectOption('[data-a="vo-terrain"]', 'montagne'); await p.click('[data-a="vo-rencontre"]');
  dire(/Pas de table pour ce terrain : Montagne/.test(await texte('.rencontre')), 'terrain sans table : dit clairement'); await place('sans table');
  await p.selectOption('select[data-a="r-table"]', { label: 'Forêt' }); await ligne('66');
  dire(/Fiche absente de l'épisode : Revenant perdu/.test(await texte('.re-texte')) && !(await p.$('[data-a="r-combat"]')), 'fiche absente : signalée, sans combat vide');
  // Hors voyage, fiche ouverte à droite, reprise après fermeture, table de l'épisode d'abord
  await p.click('.outil[data-p="rencontre"]'); await p.waitForSelector('main.scene'); await p.click('.outil[data-p="rencontre"]'); dire(/‹ Table/.test(await texte('.re-tete')), 'le bouton du bas rouvre où on en était');
  await p.reload(); await p.click('.reprendre'); const plusTard = await p.$('text=Plus tard'); if (plusTard) await plusTard.click();
  if (!(await p.isVisible('.panneau.rencontre'))) await p.click('.outil[data-p="rencontre"]');
  dire(!!(await etat()).camp['les loups au talus'], 'les déjà tirées survivent à la fermeture');
  await ouvrir(); await importer(paquet(true));
  await p.click('.outil[data-p="voyage"]'); await p.click('[data-a="vo-rencontre"]');
  dire(await p.getAttribute('[data-a="r-episode"]', 'aria-pressed') === 'true' && /Lance un D6,/.test(await texte('.re-aide')), 'la table de l\'épisode passe d\'abord, au D6'); await photo('episode'); await place('épisode');
  await ligne('4-6'); await p.click('.re-garde .rouge'); dire(/déjà sur eux/.test(await texte('.re-garde')), 'garde ratée'); await p.click('[data-a="r-combat"]'); dire((await etat()).combat.lignes.filter((l) => !l.pj).length === 2, 'ancien format : combat prérempli');
  dire(!erreurs.length, 'aucune erreur ' + erreurs.join(' | '));
  await b.close();
}
async function importNotes() {
  const b = await chromium.launch(); const p = await b.newPage(); await p.goto(URL_APPLI); await p.waitForSelector('input[data-a="importer"]', { state: 'attached' });
  const md = (l) => l.map((n) => ({ name: n.chemin, mimeType: 'text/markdown', buffer: Buffer.from(n.texte) }));
  await p.setInputFiles('input[data-a="importer"]', md(notes(false).concat(note('Gaspard', '---\ntype: pnj\n---\n# Gaspard')))); await p.click('.reprendre');
  const f = await p.evaluate(() => Object.keys(window.__ecran.ep.fiches)); ok(f.includes('Loup') && !f.includes('Gaspard'), 'import des notes : les adversaires cités par les tables viennent avec elles (' + f.join(', ') + ')');
  await b.close();
}
(async () => {
  await importNotes();
  await essai('tablette', { width: 1280, height: 800 });
  await essai('tablette-basse', { width: 1280, height: 720 });
  await essai('tablette-tres-basse', { width: 1280, height: 640 });
  await essai('petite', { width: 1024, height: 768 });
  await essai('telephone', { width: 390, height: 844 });
  console.log(echecs ? echecs + ' échec(s).' : 'Tout est bon.'); process.exit(echecs ? 1 : 0);
})();
