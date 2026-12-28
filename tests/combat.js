// Essai de l'écran de combat : cartes, tour en cours, dégâts, attaque, états, bruits, avec un épisode inventé.
// Usage : SORTIE=/dossier/captures node tests/combat.js [url]
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
const d6 = '\n\n### Attaques (d6)\n\n| d6 | Attaque | Effet | Narration |\n| - | - | - | - |\n' + [1, 2, 3, 4, 5, 6].map((n) => `| ${n} | Coup ${n} | ${n + 3} dés, dégâts 1, et la cible recule de deux pas ou tombe à terre si elle est déjà blessée | Une masse grise jaillit du talus et retombe entre vous, les crocs découverts. |`).join('\n');
const paquet = { format: 'ecran-mj/paquet-1', id: 'essai', episode: 'Essai', pj: ['Aldric', 'Brune', 'Corvin', 'Doria'], notes: [
  { chemin: 'Route.md', texte: '---\ntype: fiche de route\n---\n# Essai\n\n**[[1. Le Pont]]** · 15 min\nUn.' },
  { chemin: '1. Le Pont.md', texte: '---\ntype: scène\n---\n# 1. Le Pont\n\n**COMBAT** : 1 × [[Vieille louve]], 5 × [[Loup gris]]\n- **But de l\'ennemi** : emporter la mule, pas tuer.\n- **Fin possible** : ils fuient dès que deux sont blessés.\n- **Décor** : le tablier du pont cède sous trois personnes.' },
  { chemin: 'Vieille louve.md', texte: '---\ntype: créature\n---\n# Vieille louve\n\n**Force** : 8 / 8\n\n**Protection** : 2' + d6 },
  { chemin: 'Loup gris.md', texte: '---\ntype: créature\n---\n# Loup gris\n\n**Force** : 4 / 4' },
] };

async function essai(nom, vue) {
  const large = vue.width >= 1000;
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: vue, hasTouch: true })).newPage();
  p.setDefaultTimeout(8000);
  const dire = (c, m) => ok(c, nom + ' · ' + m);
  const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
  const photo = (q) => p.screenshot({ path: path.join(SORTIE, nom + '-cb-' + q + '.png') });
  const etat = () => p.evaluate(() => { const c = window.__ecran.etat.combat; return { round: c.round, tour: (c.lignes.find((l) => l.id === c.tour) || {}).nom, forces: c.lignes.filter((l) => !l.pj).map((l) => l.force), cartes: c.lignes.map((l) => l.carte), prot: c.lignes[4].prot, n: c.lignes.length, morts: window.__ecran.etat.journal.filter((j) => j.k === 'Mort').length }; });
  // Aucun bouton du combat sous le bandeau, coupé, ou trop petit pour le doigt
  const place = async (quoi) => {
    const r = await p.evaluate(() => { const l = (document.querySelector('.bandeau') || { getBoundingClientRect: () => new DOMRect(1e5, 1e5, 0, 0) }).getBoundingClientRect(); const mal = [];
      document.querySelectorAll('.panneau.combat button').forEach((e) => { const q = e.getBoundingClientRect(); if (!q.width) return; const d = e.closest('.defile'); const z = d ? d.getBoundingClientRect() : { top: 0, bottom: 1e4 }; const h = Math.max(q.top, z.top); const bas = Math.min(q.bottom, z.bottom);
        if (bas > h && q.right > l.left && q.left < l.right && bas > l.top + 1 && h < l.bottom) mal.push('bandeau : ' + e.textContent);
        if (q.height < 40 || q.width < 44) mal.push('petit : ' + e.textContent + ' ' + Math.round(q.width) + '×' + Math.round(q.height));
        if (q.right > innerWidth + 1) mal.push('dehors : ' + e.textContent); });
      return mal; });
    dire(!r.length, quoi + ' : rien sous le bandeau, rien de trop petit ' + r.join(' | '));
  };
  const ligne = (n) => `.cbt:has(.qui b:text-is("${n}"))`;
  const choisir = (n) => p.click(ligne(n) + ' .qui');
  const fermer = async () => { if (!large && await p.isVisible('.cb-cote')) await p.click('[data-a="cb-fermer"] >> visible=true'); };

  await p.goto(URL_APPLI);
  await p.setInputFiles('input[data-a="importer"]', { name: 'e.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(paquet)) });
  await p.click('.reprendre');
  await p.click('main.scene .b-combat');
  // Cartes
  dire(/emporter la mule[\s\S]*deux sont blessés[\s\S]*trois personnes/.test(await p.textContent('.cb-but')), 'but, fin et décor repris de la scène');
  dire(/Aldric/.test(await p.textContent('.cb-nom')), 'le combat s\'ouvre sur la première carte à donner'); await place('cartes'); await photo('cartes');
  for (const n of [2, 4, 6, 9]) await p.click(`.cartes [data-n="${n}"]`);
  await p.click('.cartes [data-n="1"]');
  dire(await p.$eval('.cartes [data-n="1"]', (e) => e.classList.contains('prise')), 'une carte donnée est estompée');
  await p.click('[data-a="carte-groupe"]'); await p.click('.cartes [data-n="5"]');
  let e = await etat();
  dire(e.cartes.join() === '2,4,6,9,1,5,5,5,5,5' && !(await p.$('.cartes')), 'une seule carte pour les cinq loups, puis la fiche revient');
  if (large) {
    const vus = await p.evaluate(() => { const c = document.querySelector('.combattants').getBoundingClientRect(); return [...document.querySelectorAll('.cbt')].filter((x) => { const r = x.getBoundingClientRect(); return r.top >= c.top - 1 && r.bottom <= c.bottom + 1; }).length; });
    dire(vus >= (vue.height >= 800 ? 10 : 8), vus + ' combattants sur 10 visibles sans défiler');
  }
  // Tour en cours
  dire(/Commencer : Vieille louve/.test(await p.textContent('.suivant')), '« Commencer » annonce la carte la plus basse');
  await p.click('.suivant'); dire((await etat()).tour === 'Vieille louve' && await p.isVisible('.cbt.tour .joue'), 'le tour en cours est marqué'); await place('liste'); await photo('liste');
  // Dégâts et protection
  await choisir('Vieille louve'); await place('fiche');
  await p.click('.degats [data-n="3"]'); await p.click('[data-a="usure"]');
  e = await etat(); dire(e.forces[0] === 5 && e.prot === 1, 'dégâts de 3 en un toucher, protection usée de 1');
  await p.click('.cb-stats [aria-label^="Rendre"]'); dire((await etat()).forces[0] === 6, '+1 rend de la Force');
  await p.click('.jet [data-n="2"]');
  dire(await p.evaluate(() => { const a = document.querySelector('.attaque').getBoundingClientRect(); const z = document.querySelector('.cb-fiche').getBoundingClientRect(); return a.top >= z.top - 1 && a.bottom <= z.bottom + 1; }), 'le résultat du D6 est entièrement visible'); await photo('attaque');
  await p.click('.marque[data-m="à terre"]'); await fermer();
  dire(/à terre/.test(await p.textContent(ligne('Vieille louve'))), 'l\'état se lit dans la liste');
  await choisir('Loup gris 1'); dire(!(await p.$('.jet')), 'pas de table d\'attaque : pas de D6'); await p.click('.degats [data-n="6"]'); await fermer();
  e = await etat(); dire(e.forces[1] === 0 && e.morts === 1, 'un adversaire tombe, noté au journal');
  await p.click(ligne('Loup gris 2') + ' .moins'); dire((await etat()).forces[2] === 3, '− retire 1 Force depuis la liste');
  // Le tour saute les tombés, puis change de round
  const ordre = ['Vieille louve'];
  for (let i = 0; i < 9; i++) { await p.click('.suivant'); ordre.push((await etat()).tour); }
  e = await etat();
  dire(ordre.join() === 'Vieille louve,Aldric,Brune,Loup gris 2,Loup gris 3,Loup gris 4,Loup gris 5,Corvin,Doria,Vieille louve' && e.round === 2, 'le tour passe le loup tombé, et le round 2 arrive seul');
  await p.click('.suivant'); await choisir('Aldric'); dire(!(await p.$('.degats')) && await p.isVisible('.marques'), 'un PJ : ses états seulement'); await fermer();
  // Retirer celui dont c'est le tour
  await p.click('.suivant'); await p.click('.suivant'); await choisir('Loup gris 2'); await p.click('[data-a="retirer"]');
  e = await etat(); dire(e.n === 9 && e.tour === 'Loup gris 3', 'retirer celui qui joue passe la main au suivant');
  // Bruits, ajout, fiche entière
  await p.click('[data-a="bruits"]'); dire((await p.$$('.coups .son')).length === 8, 'les huit bruits s\'ouvrent'); await place('bruits'); await photo('bruits'); await p.click('[data-a="bruits"]');
  await p.click('[data-a="ajout-voir"]'); await place('ajout'); await photo('ajout'); await p.selectOption('[data-a="ajout-fiche"]', { label: 'Loup gris' }); await p.click('[data-a="combat-ajouter"]');
  dire((await etat()).n === 10 && await p.isVisible('.cartes'), 'un renfort arrive, sa carte est demandée'); await p.click('.cartes [data-n="10"]');
  await choisir('Vieille louve'); await p.click('.cb-nom [data-a="fiche"]');
  dire(await p.textContent('aside.fiche h2') === 'Vieille louve', '« Sa fiche » ouvre la fiche entière'); await photo('fiche');
  if (large) await choisir('Vieille louve'); else await p.click('[data-a="fermer-fiche"]');
  dire(!(await p.$('aside.fiche')) && await p.isVisible('.cb-fiche'), 'le combattant revient ensuite');
  // Fermer l'appli en plein combat, puis terminer
  const avant = JSON.stringify(await etat()); await p.reload(); await p.click('.reprendre'); await p.waitForSelector('.cbt');
  dire(JSON.stringify(await etat()) === avant, 'tout est gardé après réouverture');
  // Un combat laissé ouvert par la version précédente
  await p.evaluate(() => { const c = window.__ecran.etat.combat; delete c.tour; delete c.sel; delete c.consignes; c.d6Fiche = 'x'; });
  await p.click('.suivant'); dire((await etat()).tour === 'Vieille louve', 'un combat ouvert avant la mise à jour se poursuit');
  await p.click('[data-a="combat-fin"]'); dire(!(await p.$('.panneau')), 'Terminer revient à la scène');
  dire(!erreurs.length, 'aucune erreur JavaScript ' + erreurs.join(' / '));
  await b.close();
}
(async () => {
  await Promise.all([essai('tablette', { width: 1280, height: 800 }), essai('petite', { width: 1024, height: 700 }), essai('telephone', { width: 390, height: 844 })]);
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon.');
  process.exit(echecs ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
