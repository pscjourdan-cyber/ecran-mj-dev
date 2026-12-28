// Essai de la fin de séance : dix questions, réponses proposées par le journal, absents, totaux, bilan, reprise, avec un groupe inventé.
// Usage : SORTIE=/dossier/captures node tests/experience.js [url]
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
require('../js/experience.js');
const X = globalThis.Experience;
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
const PJ = ['Aldric', 'Brune', 'Corvin', 'Doria', 'Eskil'];
const note = (chemin, texte) => ({ chemin: chemin + '.md', texte });
const paquet = (pj) => ({ format: 'ecran-mj/paquet-1', id: 'essai', episode: 'Essai', pj, notes: [
  note('Route', '---\ntype: fiche de route\n---\n# Essai\n\n**[[1. Le Pont]]** · 15 min\nUn.\n\n**[[2. La Cave]]** · 15 min\nDeux.'),
  note('1. Le Pont', '---\ntype: scène\n---\n# 1. Le Pont\n\n**COMBAT** : 1 × [[Noyé]], 1 × [[Brigand]]\n\n**Ensuite** → [[2. La Cave]]'),
  note('2. La Cave', '---\ntype: scène\n---\n# 2. La Cave\n\nRien.'),
  note('Noyé', '---\ntype: créature\n---\n# Noyé\n\n**Force** : 1 / 1'),
  note('Brigand', '---\ntype: groupe\n---\n# Brigand\n\n**Force** : 1 / 1'),
] });

console.log('Règles');
{
  const n = ['A', 'B']; const l = (k, t, cle) => ({ k, t, cle }); const monstre = (x) => x.cle === 'm';
  let j = X.selonJournal([], monstre); const rep = {};
  ok(X.QUESTIONS.length === 10 && X.total(rep, j, 'A') === 1, 'dix questions ; journal vide : 1 EXP de présence');
  j = X.selonJournal([l('Voyage', 'Jour 1, matin · Plaine · 2 hexagones, guide : A'), l('Voyage', 'Jour 1, nuit · Plaine · sur place'), l('Voyage', 'Jour 2')], monstre);
  ok(/avancé une fois/.test(j.case.indice) && !X.oui(rep, j, 'case', 'A'), 'le voyage est rappelé, pas coché : seul le meneur sait si la case est nouvelle');
  j = X.selonJournal([l('Mort', 'Brigand (round 2)', 'b')], monstre); ok(!X.oui(rep, j, 'monstre', 'A') && /Pas un monstre/.test(j.monstre.indice), 'un humain mort : rappelé, pas coché');
  j = X.selonJournal([l('Mort', 'Brigand (round 2)', 'b'), l('Hors combat', 'Noyé, inconscient (round 3)', 'm')], monstre); ok(X.oui(rep, j, 'monstre', 'A') && /Noyé, inconscient$/.test(j.monstre.indice), 'un monstre vaincu : coché');
  X.basculer(rep, j, 'monstre', 'A'); ok(!X.oui(rep, j, 'monstre', 'A') && X.oui(rep, j, 'monstre', 'B'), 'décocher un seul PJ');
  X.basculer(rep, j, 'present', 'B'); ok(X.total(rep, j, 'B') === 0 && /B : absent/.test(X.markdown(rep, j, n)), 'un absent ne gagne rien');
  X.tous(rep, j, 'tresor', n); X.basculer(rep, j, 'present', 'B'); ok(X.oui(rep, j, 'tresor', 'A') && !X.oui(rep, j, 'tresor', 'B') && X.oui(rep, j, 'monstre', 'B'), 'tout le groupe : sans l\'absent, qui retrouve ses réponses à son retour');
  X.tous(rep, j, 'tresor', n); X.tous(rep, j, 'tresor', n); ok(!X.oui(rep, j, 'tresor', 'A'), 'deuxième toucher : personne');
}

async function essai(nom, vue) {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: vue, hasTouch: true })).newPage(); p.setDefaultTimeout(8000);
  const dire = (c, m) => ok(c, nom + ' · ' + m);
  const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
  const photo = (q) => p.screenshot({ path: path.join(SORTIE, nom + '-xp-' + q + '.png') });
  const tot = async () => (await p.$$eval('.xp-n b', (l) => l.map((e) => e.textContent))).join(' ');
  const place = async () => {
    const r = await p.evaluate(() => { const l = (document.querySelector('.bandeau') || { getBoundingClientRect: () => new DOMRect(1e5, 1e5, 0, 0) }).getBoundingClientRect(); const mal = []; const pan = document.querySelector('.panneau');
      if (pan.scrollHeight > pan.clientHeight) pan.scrollTop = 1e5;
      pan.querySelectorAll('button').forEach((e) => { const q = e.getBoundingClientRect(); if (!q.width) return; const t = (e.getAttribute('aria-label') || e.textContent).trim().slice(0, 40);
        const d = e.closest('.defile').getBoundingClientRect(); if (q.top >= d.bottom || q.bottom <= d.top) return;
        if (q.right > l.left && q.left < l.right && q.bottom > l.top + 1 && q.top < l.bottom) mal.push('bandeau : ' + t);
        if (q.height < 44 || q.width < 44) mal.push('petit : ' + t + ' ' + Math.round(q.width) + '×' + Math.round(q.height)); if (q.right > innerWidth + 1) mal.push('dehors : ' + t); if (e.scrollWidth > e.clientWidth + 1) mal.push('coupé : ' + t); });
      pan.scrollTop = 0; return mal; });
    dire(!r.length, 'rien sous le bandeau, coupé ou trop petit ' + r.join(' | '));
  };
  await p.goto(URL_APPLI);
  await p.setInputFiles('input[data-a="importer"]', { name: 'e.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(paquet(PJ))) });
  await p.click('.reprendre');
  // Un vrai combat : le monstre tombe, puis le brigand
  await p.click('.outil[data-p="combat"]');
  for (const n of ['Noyé', 'Brigand']) await p.$eval(`.force [aria-label^="Retirer 1 Force à ${n}"]`, (e) => e.click());
  await p.click('.cb-tete [data-p="scene"]');
  await p.evaluate(() => { const e = document.querySelector('main.scene [data-a="jouee"]'); e.click(); });
  await p.click('.outil[data-p="journal"]'); await p.click('.panneau [data-p="experience"]');
  dire((await p.$$('.xp-q')).length === 10 && (await p.$$('.xp-c')).length === 50, 'dix questions, cinq PJ');
  dire(await tot() === '2 2 2 2 2', 'présence et monstre vaincu déjà cochés : ' + await tot());
  dire(/Au journal : Noyé/.test(await p.textContent('.xp-q[data-q="monstre"]')) && /Scène jouée : Le Pont/.test(await p.textContent('.xp-q[data-q="site"]')), 'le journal est rappelé sous les questions');
  dire(await p.$eval('.outil[data-p="journal"], [data-a="plus"]', (e) => e.getAttribute('aria-pressed')) === 'true', 'le bouton Journal reste allumé');
  await place();
  await p.click('.xp-c[data-q="present"][data-n="Corvin"]'); await p.click('.xp-q[data-q="tresor"]'); await p.click('.xp-c[data-q="risque"][data-n="Brune"]');
  dire(await tot() === '3 4 0 3 3', 'un absent, un trésor pour tous, une vie risquée : ' + await tot()); await photo('tableau');
  await p.$eval('[data-a="annuler"]', (e) => e.click()); dire(await tot() === '3 3 0 3 3', 'Annuler retire la dernière réponse');
  await p.click('.xp-c[data-q="risque"][data-n="Brune"]');
  await p.click('.xp-d [data-p="bilan"]');
  const md = await p.textContent('pre.md');
  dire(/### Expérience\n- Aldric : \+3 EXP \(présent à la séance, un monstre vaincu, un trésor[^\n]*\n- Brune : \+4 EXP[^\n]*autre PJ\)\n- Corvin : absent/.test(md), 'le bilan donne les points et leurs raisons');
  dire(md.indexOf('### Expérience') < md.indexOf('### Scènes jouées'), 'l\'expérience vient en premier'); await place(); await photo('bilan');
  await p.reload(); await p.click('.reprendre'); if (!(await p.isVisible('.p-bilan'))) await p.click('.outil[data-p="journal"]');
  await p.click('.panneau [data-p="experience"]'); dire(await tot() === '3 4 0 3 3', 'tout revient après fermeture');
  // Une autre séance du même épisode : un tableau neuf, l'ancien reste au bilan
  await p.evaluate(() => { const s = window.__ecran.etat; const v = s.seance.id - 3 * 86400000; s.journal.forEach((l) => { l.s = v; }); s.exp = { [v]: s.exp[s.seance.id] }; s.seance = { id: v, fin: v }; });
  await p.click('.panneau [data-p="journal"]'); await p.fill('#note-rapide', 'Autre soir'); await p.click('[data-a="ajouter-note"]'); await p.click('.panneau [data-p="experience"]');
  dire(await tot() === '1 1 1 1 1', 'nouvelle séance : seule la présence est cochée'); await p.click('.panneau [data-p="bilan"]');
  dire(((await p.textContent('pre.md')).match(/### Expérience · \d/g) || []).length === 2, 'deux séances, deux dates au bilan');
  dire(!erreurs.length, 'aucune erreur ' + erreurs.join(' | '));
  await b.close();
}
async function sansGroupe() {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); p.setDefaultTimeout(8000);
  await p.goto(URL_APPLI); await p.setInputFiles('input[data-a="importer"]', { name: 'e.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(paquet([]))) });
  await p.click('.reprendre'); await p.click('.outil[data-p="journal"]'); await p.click('.panneau [data-p="experience"]');
  ok(await p.isVisible('.encadre [data-p="persos"]'), 'sans groupe : l\'appli demande les noms'); await p.click('.panneau [data-p="bilan"]');
  ok(!/Expérience/.test(await p.textContent('pre.md')), 'sans groupe : pas d\'expérience au bilan'); await b.close();
}
(async () => {
  await essai('tablette', { width: 1280, height: 800 });
  await essai('tablette-basse', { width: 1280, height: 720 });
  await essai('petite', { width: 1024, height: 768 });
  await essai('telephone', { width: 390, height: 844 });
  await sansGroupe();
  console.log(echecs ? echecs + ' échec(s).' : 'Tout est bon.'); process.exit(echecs ? 1 : 0);
})();
