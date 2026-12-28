// Essai de la mémoire de campagne : ce qui passe d'un épisode à l'autre, avec deux épisodes inventés.
// Usage : SORTIE=/dossier/captures node tests/campagne.js [url]
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
const n = (c, t) => ({ chemin: c + '.md', texte: t });
const fiches = [n('Odile', '---\ntype: pnj\nstatut: alliée\n---\n# Odile\n\nElle attend.'), n('Ravel', '---\ntype: pnj\nalias: [Le Passeur]\n---\n# Ravel\n\nPasseur.')];
const un = { format: 'ecran-mj/paquet-1', id: 'un', episode: 'Un', pj: ['Aldric'], notes: [
  n('Route', '---\ntype: fiche de route\n---\n# Épisode 1 — Le Pont\n\n**[[1. Le Pont]]** · 15 min\nUn.\n\n**[[2. Le Gué]]** · 5 min\nDeux.'),
  n('1. Le Pont', '---\ntype: scène\n---\n# 1. Le Pont\n\n**Présents** : [[Odile]], [[Ravel]]\n\n**INDICE** : de la boue rouge sur les bottes.\n\n**INDICE ESSENTIEL** : la clé porte le sceau du moulin. **Secours** : [[Odile]] reconnaît le sceau.\n\n### Si : ils promettent\n\nElle pleure.\n\n**Conséquence** : [[Odile]] attend des nouvelles de son fils.\n\n### Si : autre chose\n\nRien.'),
  n('2. Le Gué', '---\ntype: scène\n---\n# 2. Le Gué\n\n**INDICE** : un anneau dans la vase.')].concat(fiches) };
const deux = { format: 'ecran-mj/paquet-1', id: 'deux', episode: 'Deux', pj: ['Aldric'], notes: [
  n('Route', '---\ntype: fiche de route\n---\n# Épisode 2 — Le Moulin\n\n**[[1. La Cave]]** · 15 min\nUn.\n\n**[[2. Le Toit]]** · 5 min\nDeux.'),
  n('1. La Cave', '---\ntype: scène\n---\n# 1. La Cave\n\n**Présents** : [[Odile]], [[Ravel]]\n\nIl fait noir.'), n('2. Le Toit', '---\ntype: scène\n---\n# 2. Le Toit\n\nPersonne.')].concat(fiches) };

async function essai(nom, vue) {
  const large = vue.width >= 1000;
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: vue, hasTouch: true })).newPage(); p.setDefaultTimeout(8000);
  const dire = (c, m) => ok(c, nom + ' · ' + m);
  const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
  const photo = (q) => p.screenshot({ path: path.join(SORTIE, nom + '-camp-' + q + '.png') });
  const camp = () => p.evaluate(() => JSON.parse(localStorage.getItem('ecran-mj/campagne')));
  const importer = async (x) => { await p.setInputFiles('input[data-a="importer"]', { name: 'e.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(x)) }); await p.waitForSelector(`.reprendre[data-id="${x.id}"], .carte-ep[data-id="${x.id}"]`); };
  const page = async () => { await p.click('.outil[data-p="journal"]'); await p.click('.camp-tete [data-p="campagne"]'); };
  const scene = async () => { await p.click('.camp-tete [data-p="scene"]'); };
  const accueil = async () => { if (!large) await p.click('.outil[data-p="route"]'); await p.click('nav.route [data-a="accueil"]'); };
  const place = async (quoi) => {
    const mal = await p.evaluate(() => [...document.querySelectorAll('.camp button, .rappel button, .etats button')].map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.height < 44 || r.width < 28 || r.right > innerWidth + 1)).map(([e, r]) => e.textContent + ' ' + Math.round(r.width) + '×' + Math.round(r.height)));
    dire(!mal.length && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), quoi + ' : boutons assez grands, rien ne dépasse ' + mal.join(' | '));
  };

  await p.goto(URL_APPLI); await importer(un); await p.click(`[data-a="ouvrir"][data-id="un"]`);
  dire(!(await p.$('.rappel')), 'rien à rappeler au début');
  // Une promesse vient de la branche choisie, et repart si le choix est défait
  await p.click('.branche >> nth=0'); let c = await camp();
  dire(c.tenir.length === 1 && c.tenir[0].t === 'Odile attend des nouvelles de son fils.' && /^Épisode 1 · scène 1 · S'ils promettent/.test(c.tenir[0].o), 'la conséquence de la branche est gardée : ' + (c.tenir[0] || {}).o);
  dire(!(await p.$('.rappel')), 'pas de rappel dans la scène où la promesse vient d\'être faite');
  await p.click('.branche >> nth=0'); dire((await camp()).tenir.length === 0, 'choix défait : la conséquence repart'); await p.click('.branche >> nth=0');
  // États
  await p.click('.present:has-text("Odile")'); dire(await p.getAttribute('.etats [data-e="Allié"]', 'aria-pressed') === 'true', 'l\'état de départ vient du statut de la fiche'); await place('fiche'); await photo('fiche');
  await p.click('[data-a="fermer-fiche"]'); await p.click('.present:has-text("Ravel")'); await p.click('.etats [data-e="Mort"]'); await p.click('[data-a="fermer-fiche"]');
  dire(await p.$eval('.present:has-text("Ravel")', (e) => e.classList.contains('etat-mort')), 'un mort est barré dans la scène');
  // Page Campagne
  await page(); dire((await p.$$('.camp-l')).length === 4, 'une promesse et les trois indices de l\'épisode');
  await p.click('[data-a="camp-ajout"][data-k="tenir"]'); await p.fill('[data-a="camp-texte"]', 'Payer le passeur'); await p.press('[data-a="camp-texte"]', 'Enter');
  await p.click('[data-a="camp-ajout"][data-k="horloge"]'); await place('formulaire'); await p.fill('[data-a="camp-texte"]', 'Le barrage cède'); await p.fill('[data-a="camp-fin"]', 'le village est inondé'); await p.click('[data-a="camp-taille"][data-n="4"]'); await p.click('[data-a="camp-horloge"]');
  await p.click('.cases-h button >> nth=2'); await p.click('.cases-h button >> nth=2'); c = await camp();
  dire(c.horloges[0].n === 4 && c.horloges[0].k === 2, 'une horloge avance et recule d\'un toucher');
  await p.click('.camp-l:has-text("boue rouge") .btn'); dire(await p.evaluate(() => Object.keys(window.__ecran.etat.indices).length === 1 && window.__ecran.etat.journal.some((l) => l.k === 'Indice')) && await p.isVisible('.camp-l.fait:has-text("boue rouge")'), 'un indice trouvé depuis la page va au journal et reste barré');
  await place('page'); await photo('page');
  if (large) dire(await p.evaluate(() => { const l = (document.querySelector('.bandeau') || { getBoundingClientRect: () => new DOMRect(1e5, 1e5, 0, 0) }).getBoundingClientRect(); return [...document.querySelectorAll('.camp section')].every((e) => { const r = e.getBoundingClientRect(); return r.right <= l.left || r.bottom <= l.top; }); }), 'la page s\'arrête à côté du lecteur');
  // Un PNJ improvisé, une note à tenir
  await p.click('.camp-tete [data-p="journal"]'); await p.fill('#note-rapide', 'Ils ont juré de revenir'); await p.click('[data-a="note-tenir"]');
  c = await camp(); dire(c.tenir.length === 3 && await p.isVisible('.jl:has-text("juré de revenir")'), 'une note rapide peut aussi devenir une promesse'); await scene();
  await p.click('.outil[data-p="pnj"]'); await p.click('[data-a="pnj-garder"]'); const improvise = await p.textContent('.pnj-nom h2'); await p.click('.etats [data-e="Hostile"]'); await p.click('[data-a="fermer-fiche"]');
  await p.click('.scene-titre .rond');
  // Répéter l'épisode ne touche pas à la campagne
  await accueil(); const avant = JSON.stringify(await camp());
  await p.click('[data-a="repeter"]'); await p.click('.branche >> nth=1'); await page(); await p.click('.camp-l .btn >> nth=0'); await scene(); await accueil();
  dire(JSON.stringify(await camp()) === avant, 'une répétition ne change rien à la campagne');
  // Épisode suivant
  await importer(deux); await p.click('[data-a="ouvrir"][data-id="deux"]');
  dire(/À te rappeler ici · 4/.test(await p.textContent('.rappel-t')), 'épisode 2 : ' + await p.textContent('.rappel-t'));
  await p.click('.rappel-t'); const txt = await p.textContent('.rappel');
  dire(/Ravel · noté « mort »/.test(txt) && /nouvelles de son fils/.test(txt) && /Essentiel[\s\S]*sceau du moulin/.test(txt) && /Payer le passeur/.test(txt) && !/juré|vase/.test(txt), 'le rappel ne montre que ce qui touche les présents, alias compris'); await place('rappel'); await photo('rappel');
  await p.click('.rappel .camp-l:has-text("fils") .btn'); dire(/ici · 3/.test(await p.textContent('.rappel-t')) && await p.isVisible('.rappel .fait'), 'réglé depuis la scène : barré, encore annulable');
  await page(); const p2 = await p.textContent('.camp');
  dire(/sceau du moulin/.test(p2) && !/boue rouge/.test(p2) && !/anneau/.test(p2), 'seuls l\'essentiel et les manqués des scènes jouées sont reportés');
  dire(p2.includes(improvise) && /barrage/.test(p2), 'le PNJ improvisé et l\'horloge sont là'); await p.click(`.camp-p button:has-text("${improvise}")`);
  dire(await p.textContent('.pnj-nom h2') === improvise && await p.getAttribute('.etats [data-e="Hostile"]', 'aria-pressed') === 'true', 'sa carte se rouvre avec son état'); await p.click('[data-a="fermer-fiche"]'); await scene();
  // Annuler, et scène suivante
  if (!large) await p.click('.outil[data-p="route"]'); await p.click('nav.route [data-a="annuler"]');
  dire(!(await camp()).tenir.find((l) => /fils/.test(l.t)).fait, 'Annuler défait aussi la campagne');
  await p.click('nav.route .sc >> nth=1'); dire(!(await p.$('.rappel')), 'pas de rappel quand personne n\'est concerné');
  // Depuis l'accueil, puis un épisode supprimé
  await accueil(); dire(/3 à tenir/.test(await p.textContent('[data-a="campagne"]')), 'l\'accueil résume la campagne'); await p.click('[data-a="campagne"]');
  await place('page de l\'accueil'); await photo('accueil');
  await p.click('.camp-l:has-text("Payer") .btn'); await p.click('.camp-p button:has-text("Ravel")'); await p.click('.etats [data-e="Disparu"]'); c = await camp();
  dire(c.tenir.filter((l) => l.fait).length === 1 && c.etats.ravel.etat === 'Disparu', 'elle se règle aussi sans ouvrir de séance');
  await p.click('[data-a="camp-suppr"]'); await p.click('[data-a="camp-suppr"]'); dire((await camp()).horloges.length === 0, 'une horloge se supprime en deux touchers');
  await p.click('[data-a="accueil"]'); await p.click('[data-a="supprimer"][data-id="un"]'); await p.click('[data-a="supprimer"][data-id="un"]'); c = await camp();
  dire(c.tenir.length === 3 && c.indices.length === 1 && c.pnj.length === 1, 'supprimer un épisode garde sa mémoire');
  await p.reload(); await p.click('[data-a="ouvrir"][data-id="deux"]'); dire(await p.isVisible('.rappel') === false && (await camp()).tenir.length === 3, 'tout est gardé après réouverture');
  dire(await p.evaluate(() => { const e = window.__ecran; return e.camp.pnj === e.etat.improvises; }), 'une seule liste de PNJ improvisés');
  dire(!erreurs.length, 'aucune erreur JavaScript ' + erreurs.join(' / '));
  await b.close();
}
(async () => {
  await Promise.all([essai('tablette', { width: 1280, height: 800 }), essai('telephone', { width: 390, height: 844 })]);
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon.');
  process.exit(echecs ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
