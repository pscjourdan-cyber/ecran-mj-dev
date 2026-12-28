// Essai du module Voyage : activités, jets, incidents lus dans les notes, réserves, fin de journée, avec un groupe et des tables inventés.
// Usage : SORTIE=/dossier/captures node tests/voyage.js [url]
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
require('../js/voyage.js');
const V = globalThis.Voyage;
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
const PJ = ['Aldric', 'Brune', 'Corvin', 'Doria', 'Eskil'];
const note = (chemin, texte) => ({ chemin: chemin + '.md', texte });
const paquet = { format: 'ecran-mj/paquet-1', id: 'essai', episode: 'Essai', pj: PJ, notes: [
  note('Route', '---\ntype: fiche de route\n---\n# Essai\n\n**[[1. Le Pont]]** · 15 min\nUn.'),
  note('1. Le Pont', '---\ntype: scène\n---\n# 1. Le Pont\n\nRien.'),
  note('Rencontres de forêt', '---\ntype: rencontres\nterrain: Forêt\n---\n# Rencontres de forêt\n\n| d6 | Rencontre |\n| - | - |\n| 1-3 | Un colporteur perdu |\n| 4-6 | 2 × [[Loup]] |'),
  note('Rencontres de plaine', '---\ntype: rencontres\nterrain: Plaine\n---\n# Rencontres de plaine\n\n| d6 | Rencontre |\n| - | - |\n| 1-6 | Du vent |\n| 7 | Rien |'),
  note('Loup', '---\ntype: créature\n---\n# Loup\n\n**Force** : 4 / 4'),
  note('Incidents de voyage', '---\ntype: incidents\n---\n# Incidents de voyage\n\n## Guide (d66)\n\n| D66 | Incident | Effet |\n| - | - | - |\n| 11-33 | Sentier effondré | Une bonne heure perdue à contourner, et chacun perd une torche dans la boue. |\n| 34-66 | Brouillard | On tourne en rond. |\n\n## Chasse (d6)\n\n| D6 | Incident | Effet |\n| - | - | - |\n| 1-5 | Corde cassée | L\'arc est à réparer. |\n| 6 |  |  |\n\n## Pêche\n\n| D6 | Incident | Effet |\n| - | - | - |\n| 1-6 |  |  |'),
] };

console.log('Règles');
{
  const v = V.completer(V.neuf(), ['A', 'B', 'C']); const n = ['A', 'B', 'C'];
  ok(V.avance(v, n) && V.hexagones(v) === 2 && V.jet(v, n, 'A').total === 0, 'plaine, à pied, matin de printemps : 2 hexagones, guide sans malus');
  v.cheval = true; ok(V.hexagones(v) === 3, 'à cheval : 3'); v.terrain = 'dense'; ok(V.hexagones(v) === 1, 'forêt dense, même à cheval : 1');
  v.saison = 3; ok(V.jet(v, n, 'A').total === -2, 'matin d\'hiver : obscurité −2');
  V.choisir(v, n, 'C', 'provisions'); ok(V.jet(v, n, 'C').total === -3 && !V.avance(v, n), 'provisions en forêt dense l\'hiver : −3, et le groupe n\'avance plus');
  V.choisir(v, n, 'C', 'guider'); ok(v.pj.A.a === 'marcher' && v.pj.C.a === 'guider', 'un seul guide');
  v.terrain = 'lac'; V.choisir(v, n, 'A', 'pecher'); ok(V.avance(v, n) && V.hexagones(v) === null && V.jet(v, n, 'C').table === 'mer', 'sur l\'eau : on pêche en avançant, le barreur lit la table Mer');
  V.choisir(v, n, 'A', 'marcher'); v.terrain = 'haute'; ok(!V.avance(v, n) && !V.jet(v, n, 'C'), 'haute montagne : personne ne passe');
  v.terrain = 'plaine'; for (let i = 0; i < 4; i++) V.suivant(v, n);
  ok(v.fin && n.every((x) => v.pj[x].e.includes('Épuisé')), 'quatre Quarts de marche : tous Épuisés, puis fin de journée');
  V.nouveauJour(v, n); ok(v.jour === 2 && v.q === 0 && v.marches === 0 && v.pj.C.a === 'guider', 'le lendemain, même guide');
  V.tous(v, n, 'camp'); ok(v.pj.B.a === 'garder' && V.jet(v, n, 'A') && !V.jet(v, n, 'C'), 'au camp : la garde reste, un seul lance');
  v.pj.A.r = 'non'; V.suivant(v, n); ok(v.camp && v.pj.A.a === 'dormir' && !V.jet(v, n, 'A'), 'camp raté : installé quand même, on dort sans jet');
  V.suivant(v, n); ok(!v.pj.A.e.length && v.pj.B.e.includes('Épuisé'), 'un Quart de sommeil enlève Épuisé, pas à la garde');
  V.regler(v.pj.A, 'no', 0); v.q = 3; V.suivant(v, n); V.nouveauJour(v, n); ok(v.pj.A.e.includes('Affamé'), 'réserve vide : Affamé');
  V.regler(v.pj.A, 'no', 6); ok(!v.pj.A.e.includes('Affamé'), 'il mange : plus Affamé');
  v.pj.A.no = 6; v.fin = { 'A|no': 6 }; v.pj.A.no = V.baisse(6); V.nouveauJour(v, n); ok(v.pj.A.no === 0 && !v.pj.A.e.includes('Affamé'), 'dernière ration mangée aujourd\'hui : pas encore Affamé');
}

async function essai(nom, vue) {
  const large = vue.width >= 1000;
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: vue, hasTouch: true })).newPage();
  p.setDefaultTimeout(8000);
  const dire = (c, m) => ok(c, nom + ' · ' + m);
  const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
  const photo = (q) => p.screenshot({ path: path.join(SORTIE, nom + '-vo-' + q + '.png') });
  const voy = () => p.evaluate(() => window.__ecran.camp.voyage);
  const texte = (s) => p.textContent(s);
  // Rien sous le bandeau, coupé ou trop petit pour le doigt
  const place = async (quoi) => {
    const r = await p.evaluate(() => { const l = (document.querySelector('.bandeau') || { getBoundingClientRect: () => new DOMRect(1e5, 1e5, 0, 0) }).getBoundingClientRect(); const mal = [];
      document.querySelectorAll('.panneau.voyage button, .panneau.voyage select, .panneau.voyage input').forEach((e) => { const q = e.getBoundingClientRect(); if (!q.width) return; const d = e.closest('.defile'); const z = d ? d.getBoundingClientRect() : { top: 0, bottom: 1e4 }; const h = Math.max(q.top, z.top); const bas = Math.min(q.bottom, z.bottom); const t = e.textContent.trim().slice(0, 30);
        if (bas > h && q.right > l.left && q.left < l.right && bas > l.top + 1 && h < l.bottom) mal.push('bandeau : ' + t);
        if (q.height < 44 || q.width < 44) mal.push('petit : ' + t + ' ' + Math.round(q.width) + '×' + Math.round(q.height));
        if (q.right > innerWidth + 1) mal.push('dehors : ' + t);
        if (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 1) mal.push('texte coupé : ' + t); });
      document.querySelectorAll('.panneau.voyage .defile').forEach((e) => { if (e.scrollWidth > e.clientWidth + 1) mal.push('défile de côté'); });
      return mal; });
    dire(!r.length, quoi + ' : rien sous le bandeau, coupé ou trop petit ' + r.join(' | '));
  };
  const pj = async (n) => { if (!large && await p.isVisible('.vo-cote')) await p.click('[data-a="vo-fermer"]'); await p.click(`.vo-pj[data-n="${n}"]`); };
  const fermer = async () => { if (!large && await p.isVisible('.vo-cote')) await p.click('[data-a="vo-fermer"]'); };
  const faitAct = (a) => p.click(`.vo-grille [data-v="${a}"]`);

  await p.goto(URL_APPLI);
  await p.setInputFiles('input[data-a="importer"]', { name: 'e.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(paquet)) });
  await p.click('.reprendre');
  await p.click('.outil[data-p="voyage"]');
  dire(await p.$eval('.outil[data-p="voyage"], [data-a="plus"]', (e) => e.getAttribute('aria-pressed')) === 'true' && (await p.$$('.vo-pj')).length === 5, 'le bouton Voyage ouvre le tableau des 5 PJ');
  dire(/avance : 2 hexagones/.test(await texte('.vo-info')), 'le groupe avance de 2 hexagones');
  await place('tableau'); await photo('tableau');
  await p.selectOption('[data-a="vo-terrain"]', 'foret'); await p.selectOption('[data-a="vo-saison"]', '3');
  await pj('Aldric');
  dire(/Aldric : Survie −2/.test(await texte('.vo-jet')) && /obscurité −2/.test(await texte('.vo-jet')), 'matin d\'hiver : Survie −2, avec la raison');
  dire(await p.isVisible('.vo-jet .rouge') && await p.evaluate(() => document.querySelector('.vo-jet').getBoundingClientRect().bottom <= document.querySelector('.vo-cote').getBoundingClientRect().bottom), 'le jet du guide se voit sans défiler'); await place('jet'); await photo('jet');
  await p.click('.vo-jet .rouge');
  await p.click('.vo-d6 [data-v="2"]'); dire(/Dizaine : 2/.test(await texte('.vo-jet')), 'D66 : les dizaines, puis les unités'); await place('D66');
  await p.click('.vo-d6 [data-v="5"]');
  dire(/25 · Sentier effondré[\s\S]*une torche/.test(await texte('.vo-incident')), 'l\'incident 25 vient de la note'); await photo('incident');
  dire((await p.evaluate(() => window.__ecran.etat.journal.filter((l) => l.k === 'Incident').map((l) => l.t))).join() === 'Aldric (guide, 25) : Sentier effondré', 'l\'incident est au journal');
  await fermer(); dire(/Incident en route/.test(await texte('.vo-info')), 'le tableau rappelle l\'incident');
  // Rencontre, puis retour
  await p.click('[data-a="vo-rencontre"]');
  dire(await p.$eval('select[data-a="r-table"]', (e) => /forêt/i.test(e.selectedOptions[0].textContent)), 'la rencontre s\'ouvre sur la table du terrain');
  await p.click('.re-tete [data-p="voyage"]'); dire(/déjà tirée/.test(await texte('.vo-bas')), 'retour au voyage, rencontre marquée tirée');
  await p.click('[data-a="vo-suivant"]');
  let v = await voy(); dire(v.q === 1 && v.pj.Aldric.a === 'guider' && !v.pj.Aldric.r, 'Quart suivant : mêmes rôles, jets remis à zéro');
  await p.$eval('[data-a="annuler"]', (e) => e.click()); v = await voy(); dire(v.q === 0 && v.pj.Aldric.inc === 25, 'Annuler revient au Quart d\'avant');
  await p.click('[data-a="vo-suivant"]');
  // Provisions, table absente
  await pj('Corvin'); await faitAct('provisions');
  dire(/Survie −1/.test(await texte('.vo-jet')), 'provisions en forêt l\'hiver : +1 −2 = −1');
  await p.click('.vo-jet .rouge'); dire(/Manuel du joueur, p\. 150/.test(await texte('.vo-jet')), 'table absente : l\'appli dit où la trouver');
  await p.click('.vo-jet .duo ~ .btn, .vo-jet > .btn'); await p.click('.vo-jet .vert'); await photo('provisions'); await p.click('[data-a="vo-eau"]');
  v = await voy(); dire(PJ.every((n) => v.pj[n].ea === 12), 'eau trouvée : tout le monde à d12');
  await fermer(); dire(/reste sur place : Corvin/.test(await texte('.vo-info')), 'le tableau dit pourquoi le groupe reste');
  // Réserves et états
  await pj('Brune'); await p.click('[data-a="vo-page"][data-v="1"]'); await p.click('.vo-res [data-k="no"][data-v="6"]'); await p.click('.vo-etats [data-v="Glacé"]');
  dire(/Ne récupère plus de Force ni d'Esprit/.test(await texte('.vo-cote')), 'un état rappelle son effet'); await place('réserves'); await photo('reserves');
  await p.click('.vo-etats [data-v="Affamé"]');
  const lus = await p.evaluate(() => { const c = document.querySelector('.vo-cote').getBoundingClientRect(); const l = (document.querySelector('.bandeau') || { getBoundingClientRect: () => new DOMRect(1e5, 1e5, 0, 0) }).getBoundingClientRect(); return [...document.querySelectorAll('.vo-effets .vo-note')].filter((e) => { const q = e.getBoundingClientRect(); return q.top >= c.top && q.bottom <= c.bottom + 1 && !(q.right > l.left && q.bottom > l.top); }).length; });
  dire(lus === 2, 'deux états : les deux effets se lisent sans défiler (' + lus + ')'); await place('deux états'); await photo('deux-etats');
  await p.click('.vo-etats [data-v="Affamé"]');
  await fermer(); dire(/Nourriture d6 · Eau d12 Glacé/.test((await texte('.vo-pj[data-n="Brune"]')).replace(/\s+/g, ' ')), 'réserves et état dans le tableau');
  await p.click('[data-a="vo-suivant"]');
  // Camp pour tous, nuit, fin de journée
  await pj('Doria'); await faitAct('camp'); await p.click('[data-a="vo-tous"]');
  v = await voy(); dire(v.pj.Brune.a === 'garder' && ['Aldric', 'Corvin', 'Doria', 'Eskil'].every((n) => v.pj[n].a === 'camp'), 'tout le groupe au camp, sauf la garde');
  await pj('Doria'); await p.click('[data-a="vo-lance"]'); dire(/Doria : Survie/.test(await texte('.vo-jet')), 'choisir qui lance pour le camp'); await photo('camp'); await place('camp');
  await fermer(); await p.click('[data-a="vo-suivant"]');
  dire(/Finir la journée/.test(await texte('.vo-bas')) && (await voy()).pj.Doria.a === 'dormir', 'la nuit : ils dorment');
  await place('nuit'); await p.click('[data-a="vo-suivant"]');
  dire(/Fin du jour 1/.test(await texte('.vo-tete')), 'après la nuit, la fin de journée'); await place('fin de journée'); await photo('fin');
  await p.click('[data-a="vo-baisse"][data-n="Brune"][data-k="no"]'); await p.click('[data-a="vo-baisse"][data-n="Aldric"][data-k="ea"]');
  v = await voy(); dire(v.pj.Brune.no === 0 && v.pj.Aldric.ea === 10, 'Baisse : d6 devient vide, d12 devient d10');
  await p.click('[data-a="vo-baisse"][data-n="Aldric"][data-k="ea"]'); dire((await voy()).pj.Aldric.ea === 12, 'Annuler rend le dé');
  await p.click('[data-a="vo-regler"][data-n="Corvin"]'); await p.click('.vo-res [data-k="no"][data-v="8"]'); await fermer(); await p.click('[data-a="vo-suivant"]');
  dire(/Fin du jour 1/.test(await texte('.vo-tete')) && (await voy()).pj.Brune.no === 0, 'régler une réserve oubliée, puis revenir à la fin de journée');
  await p.click('[data-a="vo-jour-suivant"]');
  v = await voy(); dire(v.jour === 2 && v.pj.Aldric.a === 'guider' && v.pj.Brune.e.includes('Épuisé') && !v.pj.Aldric.e.length, 'jour 2 : le guide reprend sa place, la garde sans sommeil est Épuisée'); await photo('jour2');
  // Reprise après fermeture, et sauvegarde
  await p.reload(); await p.click('.reprendre'); const plusTard = await p.$('text=Plus tard'); if (plusTard) await plusTard.click();
  if (!(await p.isVisible('.panneau.voyage'))) await p.click('.outil[data-p="voyage"]');
  dire((await p.inputValue('[data-a="vo-jour"]')) === '2', 'le voyage reprend au jour 2 après fermeture');
  dire(await p.evaluate(() => JSON.parse(localStorage.getItem('ecran-mj/campagne')).voyage.jour) === 2, 'le voyage est rangé dans la campagne');
  dire(!erreurs.length, 'aucune erreur ' + erreurs.join(' | '));
  await b.close();
}
(async () => {
  await essai('tablette', { width: 1280, height: 800 });
  await essai('tablette-basse', { width: 1280, height: 720 });
  await essai('tablette-tres-basse', { width: 1280, height: 640 });
  await essai('petite', { width: 1024, height: 768 });
  await essai('telephone', { width: 390, height: 844 });
  console.log(echecs ? echecs + ' échec(s).' : 'Tout est bon.'); process.exit(echecs ? 1 : 0);
})();
