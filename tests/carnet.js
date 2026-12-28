// Essai de « Étoffer » et de l'envoi de ce qui est né en séance, avec un épisode inventé (et un épisode réel si PAQUET=…).
// Usage : SORTIE=/dossier/captures [PAQUET=/chemin/paquet.json] node tests/carnet.js [url]
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
const E = require('../js/etoffer.js');
const C = require('../js/carnet.js');
const A = require('../js/analyse.js');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
const n = (c, t) => ({ chemin: c + '.md', texte: t });
const paquet = { format: 'ecran-mj/paquet-1', id: 'essai-carnet', episode: 'Le Moulin', pj: ['Aldric', 'Brune'], notes: [
  n('Route', '---\ntype: fiche de route\n---\n# Le Moulin\n\n**[[1. Le Pont]]** · 15 min\nUn.\n\n**[[2. La Nuit]]** · 20 min\nDeux.'),
  n('1. Le Pont', '---\ntype: scène\n---\n# 1. Le Pont\n\n**Où** : la grande salle de l\'auberge\n\n> *Il pleut.*\n\n### Si : ils aident [[Odile]]\n**Conséquence** : ils ont promis de rendre la cloche.\n\n## Étoffer\n- **Décor** : la lanterne d\'[[Odile]] brûle bleu. **Creuser** : l\'huile vient du moulin.\n- **Décor** : une planche manque.\n- **À toucher** : un panier pend sous le pont. **Creuser** : une miche tiède.\n- **Réagir** (Brune) : la vieille t\'appelle par le prénom de ta mère. Que réponds-tu ?\n\n**Ensuite** → [[2. La Nuit]]'),
  n('2. La Nuit', '---\ntype: scène\n---\n# 2. La Nuit\n\n**Où** : une clairière, dans la forêt\n\nRien.'),
  n('Odile', '---\ntype: pnj\n---\n# Odile\n\n**Veut** : revoir son fils'),
] };

console.log('== lecture et réserve');
const s1 = A.scene(paquet.notes[1].chemin, paquet.notes[1].texte);
ok(s1.etoffer.decor.length === 2 && s1.etoffer.toucher[0].c === 'une miche tiède.' && s1.etoffer.reagir[0].pj === 'Brune', 'la partie « Étoffer » est lue : décor, à toucher, réagir, creuser');
ok(!/lanterne|panier|Étoffer/.test(JSON.stringify(s1.blocs)) && s1.blocs.some((b) => b.t === 'ensuite') && s1.blocs.some((b) => b.t === 'branche'), 'elle sort du texte de la scène, et « Ensuite » reste');
ok(A.scene('x.md', '# X\n\n**COMBAT** : 1 × [[Loup]]\n- **Décor** : le pont cède.').etoffer === null, 'le décor d\'un combat n\'est pas pris pour un détail à étoffer');
const tout = Object.entries(E.BANQUE).flatMap(([, v]) => [...v.decor, ...v.toucher]);
ok(E.LIEUX.every(([k]) => E.BANQUE[k]) && tout.length === 120 && new Set(tout.map((x) => x.t)).size === 120 && tout.every((x) => x.t && x.c), '120 détails, tous différents, chacun avec sa suite');
ok(E.deviner(['le vieux pont, sur la rivière']) === 'route' && E.deviner(['', 'La cave']) === 'souterrain' && E.deviner(['une [[Forêt]] de pins']) === 'foret' && E.deviner(['le conseil']) === '', 'type de lieu deviné d\'après « Où », puis le titre');
ok(C.texte([], []) === '' && C.texte([{ t: 'a\n\nb' }], []) === 'Idées nées en jeu :\n- a\n  b', 'texte envoyé : pas de partie vide');

async function essai(nom, vue) {
  const lignes = ['== ' + nom]; const ok = (c, m) => { lignes.push((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: vue, hasTouch: true, permissions: ['clipboard-read', 'clipboard-write'] });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(8000);
  const erreurs = []; pg.on('pageerror', (e) => erreurs.push(e.message));
  const photo = (x) => pg.screenshot({ path: path.join(SORTIE, x + '-' + nom + '.png') });
  const large = () => pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.etf, .etf-b .btn, .idee-l, .btn.envoi')].every((x) => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && x.scrollWidth <= x.clientWidth + 2; }));
  const cartes = () => pg.$$eval('.etf', (l) => l.map((x) => x.querySelector('.re-source').textContent + ' | ' + x.querySelector('.etf-t').textContent));
  const camp = () => pg.evaluate(() => window.__ecran.camp);
  await pg.goto(URL_APPLI);
  await pg.setInputFiles('input[data-a="importer"]', { name: 'm.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(paquet)) });
  await pg.click('.reprendre'); await pg.click('[data-a="branche"]');
  ok(!/Étoffer$|lanterne/.test(await pg.textContent('main .blocs')), 'rien de la partie « Étoffer » dans le texte');
  await pg.click('.etoffe'); let c = await cartes();
  ok(c.join('/') === 'Décor | La lanterne d\'Odile brûle bleu./À toucher | Un panier pend sous le pont./Pour faire réagir · Brune | La vieille t\'appelle par le prénom de ta mère. Que réponds-tu ?', 'ce qui est écrit pour la scène vient d\'abord');
  await pg.click('[data-a="etoffer-creuser"]'); ok(await pg.textContent('.etf-c') === 'L\'huile vient du moulin.', 'Creuser montre la suite');
  ok(await large(), 'rien ne dépasse dans la colonne'); 
  const gene = await pg.evaluate(() => { const l = (document.querySelector('.bandeau') || { getBoundingClientRect: () => new DOMRect(1e5, 1e5, 0, 0) }).getBoundingClientRect(); const q = document.querySelector('.fiche-corps').getBoundingClientRect(); return q.right > l.left && q.bottom > l.top + 1; }); ok(!gene, 'le lecteur ne couvre pas la colonne');
  await photo('etoffer-scene');
  await pg.click('[data-a="etoffer-garder"][data-g="reagir"]'); ok((await camp()).carnet[0].t.startsWith('Brune : La vieille') && (await camp()).carnet[0].k === 'reagir', 'Garder garde la question et son PJ');
  await pg.click('[data-a="etoffer-garder"][data-g="reagir"]'); ok(!(await camp()).carnet.length, 'toucher encore annule');
  await pg.click('[data-a="etoffer-garder"][data-g="decor"]');
  await pg.click('[data-a="etoffer-lieu"][data-v="auberge"]'); c = await cartes();
  ok(E.BANQUE.auberge.decor.some((x) => c[0].endsWith(x.t)) && (await pg.$$eval('.et-lieux .btn', (l) => l[1].textContent)) === 'Auberge', 'la réserve du lieu deviné est la première proposée');
  const vus = new Set([c[0]]); for (let i = 0; i < 5; i++) { await pg.click('[data-a="etoffer-autre"][data-g="decor"]'); vus.add((await cartes())[0]); } ok(vus.size === 6, 'la flèche montre les six avant de revenir');
  const q1 = (await cartes())[2]; await pg.click('[data-a="etoffer-qui"]'); const q2 = (await cartes())[2]; ok(q1 !== q2 && q1.split('|')[1] === q2.split('|')[1], 'Autre PJ garde la question'); await photo('etoffer-reserve');
  await pg.fill('#idee-vite', 'Un corbeau <b>borgne</b>'); await pg.click('[data-a="etoffer-autre"][data-g="toucher"]');
  ok(await pg.inputValue('#idee-vite') === 'Un corbeau <b>borgne</b>', 'une idée en cours de frappe survit aux autres touchers');
  await pg.click('.fiche [data-a="idee-garder"]'); ok((await camp()).carnet.length === 2 && (await camp()).carnet[1].o === 'Le Moulin · scène 1' && !(await pg.inputValue('#idee-vite')), 'idée rangée en séance, avec la scène');
  await pg.click('.fiche [data-a="fermer-fiche"]'); await pg.evaluate(() => document.querySelectorAll('.route .sc')[1].click()); await pg.click('.etoffe'); c = await cartes();
  ok(E.BANQUE.foret.toucher.some((x) => c[1].endsWith(x.t)), 'autre scène : réserve « Forêt »');
  await pg.reload(); await pg.click('.reprendre'); ok((await cartes()).join() === c.join(), 'après fermeture de l\'appli, les mêmes cartes');
  await pg.click('.fiche [data-a="fermer-fiche"]'); if (vue.width < 1000) await pg.click('.outil[data-p="route"]'); await pg.click('.route [data-a="accueil"]');
  // Né en séance : envoi, sans carnet de plus
  ok(/2 idées et 1 promesse/.test(await pg.textContent('[data-a="idees"]')), 'l\'accueil dit ce qui reste à envoyer'); await pg.click('[data-a="idees"]');
  ok(!(await pg.$('.page-idees textarea, .page-idees input')) && /<b>borgne/.test(await pg.textContent('.page-idees')) && await large(), 'page sans saisie, texte affiché tel quel, rien ne dépasse'); await photo('idees');
  const partage = (mode) => pg.evaluate((mode) => { window.__parti = []; navigator.share = async (x) => { if (mode === 'annule') throw new DOMException('', 'AbortError'); if (mode === 'refuse') throw new DOMException('', 'NotAllowedError'); window.__parti.push(x); }; }, mode);
  await partage('annule'); await pg.click('[data-a="idees-envoyer"]'); await pg.waitForTimeout(100); ok((await pg.$$('.page-idees .idee-l')).length === 3, 'partage annulé : tout reste');
  await partage('ok'); await pg.click('[data-a="idees-envoyer"]'); await pg.waitForSelector('.page-idees .message.ok'); const t = await pg.evaluate(() => window.__parti[0].text);
  ok(t === 'Idées nées en jeu :\n- La lanterne d\'Odile brûle bleu. L\'huile vient du moulin. (Le Moulin · scène 1)\n- Un corbeau <b>borgne</b> (Le Moulin · scène 1)\n\nPromesses et conséquences à tenir :\n- Ils ont promis de rendre la cloche. (Le Moulin · scène 1 · S\'ils aident Odile)', 'un seul texte, avec les idées et la promesse');
  ok(!(await pg.$('[data-a="idees-envoyer"]')) && (await camp()).tenir.some((y) => !y.fait), 'rien n\'est envoyé deux fois, la promesse reste à tenir dans la campagne');
  await pg.click('[data-a="idees-parties"]'); await pg.click('[data-a="idee-remettre"]'); await partage('refuse'); await pg.click('[data-a="idees-envoyer"]'); await pg.waitForSelector('.page-idees .message.ok');
  ok(/borgne/.test(await pg.evaluate(() => navigator.clipboard.readText())) && /copié/.test(await pg.textContent('.page-idees .message')), 'partage impossible : le texte est copié');
  await pg.click('[data-a="accueil"]'); ok(!(await pg.$('[data-a="idees"]')), 'tout est parti : le bouton disparaît de l\'accueil');
  // Une répétition ne garde rien, sauf une idée
  await pg.click('[data-a="repeter"]'); await pg.click('.etoffe'); await pg.fill('#idee-vite', 'idée de la veille'); await pg.click('[data-a="idee-garder"]'); await pg.evaluate(() => document.querySelector('[data-a="fin-repetition"]').click());
  ok((await camp()).carnet.some((y) => y.t === 'idée de la veille') && !(await camp()).idee, 'répétition : l\'idée notée reste');
  await pg.click('.reprendre'); if (await pg.$('.fiche [data-a="fermer-fiche"]')) await pg.click('.fiche [data-a="fermer-fiche"]'); await pg.click('button.outil[data-p="journal"]'); await pg.click('.panneau [data-p="experience"]'); await pg.click('.panneau [data-p="bilan"]');
  await partage('ok'); await pg.click('.panneau [data-a="idees-envoyer"]'); await pg.waitForFunction(() => window.__parti.length === 1); ok(/veille/.test(await pg.evaluate(() => window.__parti[0].text)), 'le bilan envoie aussi'); await photo('bilan'); await pg.evaluate(() => document.querySelector('.route [data-a="accueil"]').click());
  if (process.env.PAQUET) {
    await pg.setInputFiles('input[data-a="importer"]', process.env.PAQUET); await pg.waitForSelector('.message.ok'); const id = JSON.parse(fs.readFileSync(process.env.PAQUET, 'utf8')).id; await pg.click(`[data-a="ouvrir"][data-id="${id}"]`);
    const total = await pg.evaluate(() => window.__ecran.ep.scenes.length); let bons = 0; const lieux = [];
    for (let k = 0; k < total; k++) { await pg.evaluate((k) => document.querySelectorAll('.route .sc')[k].click(), k); if (!(await pg.$('.etf'))) await pg.click('.etoffe'); const d = await cartes(); if (d.length === 3 && d.every((y) => !/undefined|\[\[/.test(y))) bons++; lieux.push(await pg.textContent('.et-lieux [aria-pressed="true"]')); }
    ok(bons === total, 'épisode réel : trois cartes dans chacune des ' + total + ' scènes (' + lieux.join(', ') + ')'); 
  }
  ok(!erreurs.length, 'aucune erreur ' + erreurs.join(' | '));
  await b.close(); console.log(lignes.join('\n'));
}
(async () => {
  // Les quatre tailles en même temps : chaque navigateur a sa mémoire.
  await Promise.all([['tablette', 1280, 800], ['petite-tablette', 1024, 768], ['portrait', 800, 1280], ['telephone', 390, 844]].map(([nom, width, height]) => essai(nom, { width, height })));
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon.');
  process.exit(echecs ? 1 : 0);
})();
