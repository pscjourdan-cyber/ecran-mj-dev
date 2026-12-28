// Essai du fil de la campagne : légendes, factions, objets et déguisements, avec une campagne inventée.
// Usage : SORTIE=/dossier/captures node tests/fil.js [url]
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
const F = require('../js/fil.js');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
const n = (c, t) => ({ chemin: c + '.md', texte: t });
const fil = [
  n('La Couronne de Saule', '---\ntype: artefact\nstatut: perdue\n---\n# La Couronne de Saule\n\n**Où** : sous la meule, dans la cave\n**Qui la veut** : [[La Guilde]] · **Pierres** : une sur trois'),
  n('La lame', '---\ntype: artefact\n---\n# La lame du Passeur\n\n- **Porteur** : [[Brune|Brune la grande]]'),
  n('La Guilde', '---\ntype: faction\n---\n# La Guilde des Écluses\n\n**Veut** : garder la rivière calme · **Cache** : noyer le vallon\n**Prochain geste** : fermer la vanne du nord\n**Horloge** : Le barrage cède'),
  n('Les Veilleurs', '---\ntype: groupe\nfaction: Les Veilleurs du Gué\n---\n# Les Veilleurs\n\n**Veut** : protéger les voyageurs'),
  n('La Meunière', '---\ntype: pnj\nalias: [Odile]\n---\n# La Meunière\n\n**Visages** : Odile, la vieille à la lanterne · une mendiante\n**En vrai** : la noyée du moulin\n**Signe** : ses manches gouttent'),
  n('Sorel', '---\ntype: pnj\npeuple: démon (se présente comme colporteur)\nfaction: cour du Comte (officiellement) · la Guilde (en secret)\n---\n# Sorel\n\n**Cache** : il est un démon'),
  n('Légende du saule', '---\ntype: légende\n---\n# Le saule et la reine\n\n**Conteur** : [[Odile]] · **Parle de** : [[La Couronne de Saule]]\n\n> *Avant le moulin, il y avait un saule.*\n\n> *Puis vint la reine.*\n\n## MJ seulement\n\nTout est faux.'),
  n('Légendes du fleuve', '---\ntype: légendes\n---\n# Légendes du fleuve\n\n## Les trois cloches\n\n> *Une cloche pour la crue.*\n\n## Le passeur sans ombre\n\n**Conteur** : [[Ravel]]\n\n> *Regardez l\'eau quand il rame.*'),
];
const autres = [n('Ravel', '---\ntype: pnj\n---\n# Ravel\n\n**Veut** : ramer'), n('Une clé', '---\ntype: objet\n---\n# Une clé\n\nElle ouvre.'), n('Loups', '---\ntype: groupe\nfaction: —\n---\n# Loups\n\n**Veut** : manger'), n('00.Modèle fiche', '---\ntype: pnj\n---\n# Modèle\n\n**Visages** : …')];
const episode = { format: 'ecran-mj/paquet-1', id: 'un', episode: 'Un', pj: ['Aldric', 'Brune', 'Corentin', 'Dalva'], cree: '2026-01-01', notes: [
  n('Route', '---\ntype: fiche de route\n---\n# Épisode 1 — Le Pont\n\n**[[1. Le Pont]]** · 15 min\nUn.\n\n**[[2. Le Gué]]** · 5 min\nDeux.'),
  n('1. Le Pont', '---\ntype: scène\n---\n# 1. Le Pont\n\n**Présents** : [[Odile]]\n\nIl pleut.'), n('2. Le Gué', '---\ntype: scène\n---\n# 2. Le Gué\n\nPersonne.')].concat(autres, fil) };

// Lecture seule, sans navigateur
const r = F.reunir(fil.concat(autres));
ok(r.legendes.length === 3 && r.factions.length === 2 && r.objets.length === 2 && r.visages.length === 2, 'lecture : 3 légendes, 2 factions, 2 objets, 2 déguisements, rien d\'autre');
ok(!autres.some(F.concerne) && fil.every(F.concerne), 'seules les notes du fil sont prises sans être citées');
const saule = r.legendes.find((x) => /reine/.test(x.nom));
ok(saule.lire.length === 2 && saule.conteur === '[[Odile]]' && !/faux/.test(saule.lire.join()), 'légende : deux paragraphes, conteur, secret du MJ laissé de côté');
const sorel = r.visages.find((x) => x.nom === 'Sorel'); ok(sorel.montre === 'colporteur · cour du Comte' && /démon/.test(sorel.vrai), 'déguisement lu aussi dans l\'en-tête de la fiche : ' + sorel.montre);
ok(F.reunir([n('X', '---\ntype: légende\n---\n# Vieille\n\n> *a*'), n('X', '---\ntype: légende\n---\n# Neuve\n\n> *b*')]).legendes[0].nom === 'Neuve', 'une note réimportée remplace l\'ancienne');

async function essai(nom, vue) {
  const large = vue.width >= 1000;
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: vue, hasTouch: true })).newPage(); p.setDefaultTimeout(8000);
  const dire = (c, m) => ok(c, nom + ' · ' + m);
  const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
  const photo = (q) => p.screenshot({ path: path.join(SORTIE, nom + '-fil-' + q + '.png') });
  const camp = () => p.evaluate(() => JSON.parse(localStorage.getItem('ecran-mj/campagne')));
  const onglet = async (v) => { await p.click(`[data-a="fil-onglet"][data-v="${v}"]`); };
  const choisir = async (t) => { await p.click(`.fil-l:has-text("${t}")`); };
  const journal = () => p.evaluate(() => window.__ecran.etat.journal.map((l) => l.k + ' : ' + l.t));
  const place = async (quoi) => {
    const mal = await p.evaluate(() => {
      const d = document.querySelector('.fil-detail'); if (d) d.scrollTop = d.scrollHeight; // sur une petite tablette, la fin de la fiche remonte au-dessus du bandeau
      const l = (document.querySelector('.bandeau') || { getBoundingClientRect: () => new DOMRect(1e5, 1e5, 0, 0) }).getBoundingClientRect(); const v = [...document.querySelectorAll('.fil button:not(.lien), .fil-onglets button, .rappel button')].map((e) => [e, e.getBoundingClientRect()]).filter(([, q]) => q.width);
      return v.filter(([e, q]) => q.height < 44 || q.width < 28 || (!e.closest('.fil-onglets') && q.right > innerWidth + 1) || (l.width && innerWidth >= 1000 && !e.closest('.rappel') && q.right > l.left && q.bottom > l.top && q.top < l.bottom)).map(([e, q]) => e.textContent + ' ' + Math.round(q.width) + '×' + Math.round(q.height));
    });
    dire(!mal.length && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), quoi + ' : boutons assez grands, rien ne dépasse ni ne passe sous le bandeau ' + mal.join(' | '));
  };

  await p.goto(URL_APPLI); await p.setInputFiles('input[data-a="importer"]', { name: 'e.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(episode)) }); await p.waitForSelector('.reprendre');
  dire(/3 légendes à placer/.test(await p.textContent('[data-a="campagne"]')), 'l\'accueil compte les légendes à placer');
  await p.click('.reprendre');
  // Rappel dans la scène
  dire(/ici · 2/.test(await p.textContent('.rappel-t')), 'Odile présente : un déguisement et une légende'); await p.click('.rappel-t'); await place('rappel'); await photo('rappel');
  dire(/La Meunière se montre : Odile[\s\S]*Signe : ses manches/.test(await p.textContent('.rappel')), 'le rappel dit qui est Odile et ce qui la trahit');
  // Légende
  await p.click('.rappel [data-s="legendes"]'); dire(/il y avait un saule/.test(await p.textContent('.fil-detail')), '« Raconter » ouvre le texte à lire'); await place('légende'); await photo('legende');
  await p.click('[data-a="fil-entendue"]'); dire((await camp()).fil.legendes['legende du saule'].e.length === 4 && (await journal()).filter((l) => /^Légende/.test(l)).join() === 'Légende : Le saule et la reine · entendue par tous', 'entendue : tout le groupe, une ligne au journal');
  await p.click('[data-a="fil-pj"][data-n="Dalva"]'); dire((await journal()).filter((l) => /^Légende/.test(l)).join() === 'Légende : Le saule et la reine · entendue par Aldric, Brune, Corentin', 'une absente se retire, la ligne se corrige');
  await photo('entendue');
  if (!large) { await p.click('[data-a="fil-liste"]'); } dire(/À placer · 2[\s\S]*Déjà entendues · 1/.test(await p.textContent('.fil-liste')), 'la liste se range');
  // Faction
  await onglet('factions'); await choisir('Guilde'); dire(/Montregarder la rivière calme.*Cachenoyer le vallon.*Prochain gestefermer la vanne/.test(await p.textContent('.fil-detail')), 'faction : montre, cache, prochain geste');
  await place('faction'); await p.click('[data-a="fil-horloge"][data-n="6"]'); await p.click('.fil .cases-h button >> nth=2'); let c = await camp();
  dire(c.horloges.length === 1 && c.horloges[0].t === 'Le barrage cède' && c.horloges[0].k === 3, 'l\'horloge porte le nom écrit dans la note'); await photo('faction');
  await onglet('tenir'); dire(await p.isVisible('.compte:has-text("Le barrage cède")'), 'la même horloge est dans « À tenir »');
  // Objet
  await onglet('objets'); if (!large) await choisir('lame'); else await choisir('lame');
  dire(await p.getAttribute('[data-a="fil-porteur"][data-n="Brune"]', 'aria-pressed') === 'true', 'porteur de départ lu dans la note'); await place('objet');
  await p.click('[data-a="fil-porteur"][data-n="Corentin"]'); dire((await journal()).includes('Objet : La lame du Passeur · porteur : Corentin'), 'nouveau porteur au journal'); await photo('objet');
  // Visage
  await onglet('visages'); await choisir('La Meunière'); await place('visage'); await p.click('[data-a="fil-sait"][data-n="Aldric"][data-v="2"]'); await p.click('[data-a="fil-sait"][data-n="Dalva"][data-v="1"]');
  dire((await journal()).includes('Percé : La Meunière · Aldric sait, Dalva doute'), 'qui a percé quoi'); await photo('visage');
  await p.click('.fil-fiche'); dire(await p.isVisible('aside.fiche .pnj-nom, aside.fiche h2'), 'la fiche s\'ouvre à côté'); await photo('fiche'); await p.click('[data-a="fermer-fiche"]');
  await p.click('.camp-tete [data-p="scene"]'); dire(/ici · 1/.test(await p.textContent('.rappel-t')) && /Aldric sait/.test(await p.textContent('.rappel')), 'le rappel suit');
  // Annuler, répétition, épisode supprimé
  if (!large) await p.click('.outil[data-p="route"]'); await p.click('nav.route [data-a="annuler"]'); dire(!(await camp()).fil.visages['la meuniere'].sa.Dalva, 'Annuler défait le dernier toucher');
  if (!large && !(await p.isVisible('nav.route [data-a="accueil"]'))) await p.click('.outil[data-p="route"]'); await p.click('nav.route [data-a="accueil"]'); const avant = JSON.stringify(await camp());
  await p.click('[data-a="repeter"]'); await p.click('.outil[data-p="journal"]'); await p.click('.camp-tete [data-p="campagne"]'); await onglet('legendes'); await choisir('cloches'); await p.click('[data-a="fil-entendue"]'); await p.click('.camp-tete [data-p="scene"]');
  if (!large) await p.click('.outil[data-p="route"]'); await p.click('nav.route [data-a="accueil"]'); dire(JSON.stringify(await camp()) === avant, 'une répétition ne change rien');
  await p.click('[data-a="supprimer"]'); await p.click('[data-a="supprimer"]'); await p.reload(); await p.click('[data-a="campagne"]').catch(() => {});
  dire(await p.evaluate(() => window.__ecran.fil.legendes.length) === 3 && (await camp()).fil.legendes['legende du saule'].e.length === 3, 'épisode supprimé : les légendes et leur suivi restent');
  dire(!erreurs.length, 'aucune erreur ' + erreurs.join(' | ')); await b.close();

  // Depuis l'accueil, et sans aucune note du fil
  const b2 = await chromium.launch(); const q = await (await b2.newContext({ viewport: vue })).newPage(); q.setDefaultTimeout(8000); await q.goto(URL_APPLI);
  const vide = Object.assign({}, episode, { notes: episode.notes.filter((x) => !fil.includes(x)) });
  for (const [e, id] of [[vide, 'vide'], [episode, 'un']]) { await q.setInputFiles('input[data-a="importer"]', { name: 'e.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(Object.assign({}, e, { id }))) }); await q.waitForSelector(`[data-a="ouvrir"][data-id="${id}"]`);
    await q.click(`[data-a="ouvrir"][data-id="${id}"] >> nth=0`); await q.click('.outil[data-p="journal"]'); await q.click('.camp-tete [data-p="campagne"]'); await q.click('[data-v="legendes"]');
    if (id === 'vide') dire(/type: légende/.test(await q.textContent('.fil-vide')), 'sans légende, la page dit comment en écrire une');
    await q.click('.camp-tete [data-p="scene"]'); if (!large) await q.click('.outil[data-p="route"]'); await q.click('nav.route [data-a="accueil"]'); }
  await q.click('[data-a="campagne"]'); await q.click('[data-v="visages"]'); await q.click('.fil-l >> nth=0'); await q.click('[data-a="fil-sait"][data-n="Brune"][data-v="2"]'); await q.screenshot({ path: path.join(SORTIE, nom + '-fil-accueil.png') });
  dire(await q.evaluate(() => JSON.parse(localStorage.getItem('ecran-mj/campagne')).fil.visages['la meuniere'].sa.Brune) === 2 && !(await q.$('.fil-fiche')), 'tout se règle aussi depuis l\'accueil'); await b2.close();
}
(async () => {
  await essai('tablette', { width: 1280, height: 800 }); await essai('petite', { width: 1024, height: 768 });
  await essai('portrait', { width: 800, height: 1280 }); await essai('telephone', { width: 390, height: 844 });
  console.log(echecs ? '\n' + echecs + ' échec(s)' : '\nTout est bon.'); process.exit(echecs ? 1 : 0);
})();
