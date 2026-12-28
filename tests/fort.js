// Essai du fort : note, règles, séances au hasard, puis l'écran (premier chantier, dés, experts, assaut, habitants, rappels, bilan). Fort et groupe inventés.
// Usage : SORTIE=/dossier/captures node tests/fort.js [url]
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
const Fo = require('../js/fort.js');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
const n = (c, t) => ({ chemin: c + '.md', texte: t });
const note = n('Hautefosse', `---
type: fort
---
# Hautefosse

- **Péons** : 7
- **Menace** : [[Les Corbeaux gris]]

| Nom | Métier | Pouvoir | Phrase | Péons | Au fort |
| --- | --- | --- | --- | --- | --- |
| [[Odile Marchais\\|Odile]] | pêcheuse | rations | « Mangez-le vite. » | 1 | oui |
| Garin | paysan | péons | « C'est ma cousine. » | 4 | oui |
| Basile | bûcheron | chantier | « Trop de bois. » | 0 | oui |
| Sauvane | chasseuse | menace |  | 0 | oui |
| Pons | archiviste | question | « J'ai trouvé. » | 0 | oui |
| Renaud | forgeron | matériel |  | 0 | à venir |
| Lise | boulangère |  |  | 1 | oui |`);
const episode = (id) => ({ format: 'ecran-mj/paquet-1', id, episode: id, pj: ['Aldric', 'Brune', 'Corentin', 'Dalva'], cree: '2026-01-01', notes: [
  n('Route', `---\ntype: fiche de route\n---\n# ${id} — Le Pont\n\n**[[1. Le Pont]]** · 15 min\nUn.`), n('1. Le Pont', '---\ntype: scène\n---\n# 1. Le Pont\n\n[[Mahaut]] attend sous la pluie.'),
  n('Mahaut', '---\ntype: PNJ\n---\n# Mahaut\n\nCharpentière.'), n('Les Corbeaux gris', '---\ntype: faction\n---\n# Les Corbeaux gris\n\n**Veut** : le pont')] });

// ---------- Règles, sans navigateur ----------
const N = Fo.lireNote(note); const neuf = () => { const f = Fo.neuf(N); Fo.commencer(f, 'pigeonnier'); return f; }; const G = (f) => Fo.gens(f, N);
ok(N.nom === 'Hautefosse' && N.peons === 7 && N.menace === 'Les Corbeaux gris' && N.gens.length === 7 && N.gens[0].nom === 'Odile' && N.gens[0].phrase === 'Mangez-le vite.', 'note : nom, péons, menace, habitants, lien dans une case');
ok(N.gens.map((h) => h.pouvoir).join() === 'rations,peons,chantier,menace,question,materiel,' && !N.gens[5].la && Fo.estNote(note) && !Fo.estNote(n('Autre', '---\ntype: lieu\n---\n')), 'pouvoirs reconnus, attendu, habitant sans pouvoir');
let f = neuf(); ok(Fo.murs(f) === 4 && f.pr.pigeonnier === 1 && !Fo.chantiers(f, G(f)).includes('forge') && Fo.chantiers(f, G(f)).includes('carriere'), 'départ : 4 cases, première case offerte, pas de forge sans son forgeron');
f.x6 = 1; Fo.jet(f, G(f)); ok(f.fi[0] === 'pigeonnier' && f.et === 2 && !Fo.pretAPartir(f, G(f)), 'une case, plus une par 6 : pigeonnier fini, il faut choisir la suite');
Fo.revenir(f, 'avant'); ok(!f.fi.length && f.et === 1 && f.x6 === 1, 'corriger les dés'); f.x6 = 0; f.x1 = 1; Fo.jet(f, G(f)); Fo.choisir(f, G(f), 'basile'); Fo.choisir(f, G(f), 'sauvane'); Fo.choisir(f, G(f), 'garin'); ok(f.pick.join() === 'basile,sauvane' && f.me === 1, 'deux experts, pas trois ; un 1 monte la Menace');
Fo.partir(f, G(f), 1); Fo.suivante(f, G(f)); Fo.donner(f, G(f)); f.x1 = 2; Fo.jet(f, G(f)); ok(f.fi[0] === 'pigeonnier' && f.me === 2, 'à la séance suivante : 2 cases de plus, un 1 annulé'); ok(!Fo.libre(f, G(f)[2]) && Fo.libre(f, G(f)[1]), 'jamais deux séances de suite');
f.suite = 'cheminee'; Fo.choisir(f, G(f), 'garin'); Fo.choisir(f, G(f), 'odile'); Fo.partir(f, G(f), 1); Fo.pigeon(f, G(f), 'garin'); Fo.suivante(f, G(f)); ok(f.pe === 10 && Fo.murs(f) === 5 && Fo.recus(f, G(f)).map((h) => h.id).join() === 'odile', 'pigeonnier : reçu tout de suite, pas deux fois ; une case de mur à 10 péons');
Fo.donner(f, G(f)); f.x1 = 1; Fo.jet(f, G(f)); ok(f.men === '?', 'Menace pleine'); f.dex = true; Fo.preparer(f); ok(f.as.A === 4, 'premier assaut à 4 dés'); Fo.assaillir(f); ok(Fo.des(f) === 7, 'murs, plus les experts'); f.as.hd = 4; f.as.ha = 1; Fo.tour(f); f.as.tot = 5; Fo.finir(f); ok(f.pe === 8 && f.br === 1 && f.mob && Fo.aChoisir(f, G(f)) === 0 && f.na === 1 && f.me === 0, 'tenu : la moitié des absents revient, les experts se reposent');
f = neuf(); f.fi = ['forge', 'tir']; f.me = 3; Fo.preparer(f); Fo.assaillir(f); ok(Fo.des(f) === 9, 'forge et champ de tir'); f.as.ha = 4; Fo.tour(f); Fo.finir(f); ok(f.fi.join() === 'forge' && f.pr.tir === 2 && f.br === 4 && Fo.murs(f) === 0, 'murs cédés : un bâtiment abîmé'); Fo.preparer(f); ok(f.as.A === 5, 'puis un dé de plus');
f = neuf(); ['odile', 'garin', 'basile', 'sauvane'].forEach((id) => Fo.etat(f, id, 1)); ok(Fo.aChoisir(f, G(f)) === 1, 'presque tous blessés : un seul expert suffit');
Fo.accueillir(f, N, { nom: 'Mahaut', metier: 'charpentière', pouvoir: 'tonneau', peons: 3 }); Fo.accueillir(f, N, { nom: 'Renaud', peons: 0 }); ok(f.pe === 10 && f.plus.length === 1 && G(f).find((h) => h.id === 'renaud').la && Fo.chantiers(f, G(f)).includes('forge'), 'accueillir : péons amenés, forge possible');
// Mille campagnes au hasard : rien ne se bloque ni ne sort des bornes.
let mal = ''; const de = (k) => Math.floor(Math.random() * k); const six = (k, v) => Array.from({ length: k }, () => 1 + de(6)).filter((x) => x === v).length;
for (let c = 0; c < 1000 && !mal; c++) {
  f = neuf(); Fo.accueillir(f, N, { nom: 'Renaud', peons: 0 });
  for (let s = 0; s < 25 && !mal; s++) {
    const g = () => G(f); if (f.et === 0) Fo.donner(f, g()); if (de(2)) Fo.don(f); const d = Array.from({ length: 4 }, () => 1 + de(6)); f.x6 = d.filter((x) => x === 6).length; f.x1 = d.filter((x) => x === 1).length; Fo.jet(f, g());
    if (f.men === '?') { f.dex = !de(2); f.dpj = !de(2); Fo.preparer(f); Fo.assaillir(f); let t = 0; while (f.as.st === 1 && t++ < 500) { f.as.hd = Math.min(6, six(Fo.des(f), 6)); f.as.ha = Math.min(6, six(f.as.A, 6)); Fo.tour(f); } const p = f.as.m0 - f.as.m; f.as.tot = f.pe ? Array.from({ length: p }, () => 1 + de(6)).reduce((a, b) => a + b, 0) : 0; Fo.finir(f); }
    if (Fo.fini(f, f.ch)) { const l = Fo.chantiers(f, g()); f.suite = l[de(l.length)] || null; } while (f.pick.length < Fo.aChoisir(f, g())) { const l = g().filter((h) => Fo.libre(f, h) && !f.pick.includes(h.id)); Fo.choisir(f, g(), l[de(l.length)].id); }
    if (!Fo.pretAPartir(f, g())) mal = 'bloqué ' + JSON.stringify(f); else { Fo.partir(f, g(), 1); const p = Fo.parPigeon(f, g())[0]; if (p && de(2)) Fo.pigeon(f, g(), p.id); Fo.suivante(f, g()); }
    if (f.pe < 0 || f.br < 0 || f.br > Fo.mursMax(f) || Fo.murs(f) < 0 || f.me < 0 || f.tmp > 2 || new Set(f.fi).size !== f.fi.length || Object.entries(f.pr).some(([k, v]) => v > Fo.cases(k)) || /undefined|NaN/.test(JSON.stringify(f))) mal = JSON.stringify(f);
  }
}
ok(!mal, 'mille campagnes de 25 séances, toujours jouables ' + mal.slice(0, 400));

// ---------- L'écran ----------
async function essai(nom, vue) {
  const large = vue.width >= 1000; const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: vue, hasTouch: true })).newPage(); p.setDefaultTimeout(6000);
  const dire = (c, m) => ok(c, nom + ' · ' + m); const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
  const photo = (q) => p.screenshot({ path: path.join(SORTIE, nom + '-fort-' + q + '.png') });
  const fort = () => p.evaluate(() => JSON.parse(localStorage.getItem('ecran-mj/campagne')).fort);
  const journal = () => p.evaluate(() => window.__ecran.etat.journal.map((l) => l.k + ' : ' + l.t)); const texte = (q) => p.textContent(q);
  const T = (k, v, q) => p.click(`${q || ''}[data-a="fo"][data-k="${k}"]${v == null ? '' : `[data-v="${v}"]`}`);
  const importer = async (e) => { await p.setInputFiles('input[data-a="importer"]', { name: 'e' + (e.notes ? '.json' : '.md'), mimeType: 'text/plain', buffer: Buffer.from(e.notes ? JSON.stringify(e) : e.texte) }); await p.waitForSelector(e.notes ? '.reprendre' : '.message'); };
  const place = async (quoi) => {
    const mal = await p.evaluate(() => {
      const l = (document.querySelector('.bandeau') || { getBoundingClientRect: () => new DOMRect(1e5, 1e5, 0, 0) }).getBoundingClientRect(); const bas = innerHeight; const res = [];
      const voir = (fin) => { document.querySelectorAll('.p-fort, .fo-corps > div').forEach((d) => { d.scrollTop = fin ? d.scrollHeight : 0; });
        [...document.querySelectorAll('.fort button, .fort input')].forEach((e) => { const q = e.getBoundingClientRect(); if (!q.width) return; if (q.height < 47 || q.width < 40 || q.right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 2) res.push(e.textContent + ' ' + Math.round(q.width) + '×' + Math.round(q.height)); if (fin && l.width && q.top < bas - 92 && q.right > l.left && q.bottom > l.top && q.top < l.bottom && q.left < l.right && getComputedStyle(document.querySelector('.fo-corps') || document.body).overflowY === 'visible') { const c = e.closest('.fo-corps > div'); const r = c && c.getBoundingClientRect(); if (!r || (q.bottom <= r.bottom && innerWidth >= 1000)) res.push('sous le bandeau : ' + e.textContent); } }); };
      voir(true); voir(false); if (/undefined|NaN|null/.test(document.querySelector('.fort').textContent)) res.push('texte cassé'); if (document.documentElement.scrollWidth > innerWidth) res.push('déborde'); return [...new Set(res)];
    });
    dire(!mal.length, quoi + ' : boutons assez grands, rien ne dépasse ni ne passe sous le bandeau ' + mal.join(' | '));
  };
  const aller = async () => { await p.click('.outil[data-p="journal"]'); if (!(await p.$('.fil-onglets, .fort'))) await p.click('.camp-tete [data-p="campagne"]'); if (!(await p.$('.fort'))) await p.click('[data-a="fil-onglet"][data-v="fort"]'); };
  const accueil = async () => { if (!large) await p.click('.outil[data-p="route"]'); await p.click('nav.route [data-a="accueil"]'); };

  await p.goto(URL_APPLI); await importer(episode('un')); await p.click('.reprendre'); dire(!(await p.$('.fo-bande')), 'sans fort, rien de plus dans la scène');
  await aller(); dire(await p.isDisabled('[data-k="fonder"]') && /type: fort/.test(await texte('.fort')), 'sans note : un nom, ou le modèle de note'); await place('sans note'); await photo('vide');
  await p.type('#fo-nom', 'Essai'); dire(await p.isEnabled('[data-k="fonder"]'), 'la frappe n\'est pas coupée');
  await p.click('.fo-tete [data-p="scene"]'); await accueil(); await importer(note); dire(await p.evaluate(() => window.__ecran.noteFort.gens.length) === 7, 'la note du fort s\'importe toute seule');
  await p.click('.reprendre'); await aller(); dire(/Hautefosse/.test(await texte('.fo-fonder')) && /5 experts sur place, 7 péons/.test(await texte('.fo-fonder')), 'le fort de la note'); await T('fonder'); await place('premier chantier'); await photo('premier');
  await T('commencer', 'pigeonnier'); await p.click('.fo-tete [data-p="scene"]'); dire(/Hautefosse/.test(await texte('.fo-bande')), 'rappel dans la scène tant que le début n\'est pas fait'); await photo('scene'); await p.click('.fo-bande');
  await place('les dés'); await photo('des'); await T('x6', 2); dire(await p.isDisabled('[data-k="x1"][data-v="3"]'), 'pas plus de résultats que de dés'); await T('jet'); dire(/c'est fini/.test(await texte('.fo-bilan')), 'chantier fini'); await place('choix'); await photo('choix');
  dire(await p.isDisabled('[data-k="partir"]'), 'il faut choisir'); await T('suite', 'tir'); await T('expert', 'garin'); await T('expert', 'pons'); await p.type('#fo-q', 'Qui a scié le pont ?'); await p.reload(); await p.click('.reprendre'); dire(await p.inputValue('#fo-q') === 'Qui a scié le pont ?', 'appli fermée en plein choix : tout est là');
  await T('partir'); dire((await journal()).some((l) => /^Fort : Pigeonnier.*Garin et Pons.*Qui a scié/.test(l)), 'une ligne au journal'); await place('fin'); await photo('fin'); await T('rouvrir'); dire(!(await journal()).some((l) => /^Fort/.test(l)), 'changer retire la ligne'); await T('partir'); await T('pigeon', 'garin'); dire((await fort()).pe === 10, 'pigeonnier : 3 péons tout de suite');
  await p.click('.fo-tete [data-p="scene"]'); dire(!(await p.$('.fo-bande')), 'début fait : la scène est dégagée');
  // La fois suivante
  await p.evaluate(() => { window.__ecran.camp.fort.quand = 1000; }); await aller(); dire(/Nouvelle séance/.test(await texte('.fort')), 'des heures plus tard, le fort propose la suite'); await T('suivante'); dire(/Qui a scié/.test(await texte('.fo-don')) && !/Garin/.test(await texte('.fo-don')), 'on reçoit la réponse, pas ce qui est déjà venu'); await place('on reçoit'); await photo('recoit'); await T('recu');
  // Assaut
  await T('x1', 3); await T('jet'); dire(/Devant le fort : Les Corbeaux gris/.test(await texte('.fo-alerte')), 'la Menace frappe, avec son nom'); await place('qui défend'); await photo('menace'); await T('defend', 'dex'); await T('preparer'); await T('attaque', 1); await place('préparation'); await T('assaillir'); dire(/7 dés/.test(await texte('.fo-carte')), 'dés du fort'); await place('assaut'); await photo('assaut');
  await T('ha', 2); await T('hd', 1); await T('tour'); await T('hd', 4); await T('tour'); await place('après l\'assaut'); await photo('apres'); for (let i = 0; i < 3; i++) await T('total', 1); await T('finir'); dire((await fort()).pe === 8 && /se reposent/.test(await texte('.fort')), 'cinq absents, trois reviennent, les experts se reposent'); await T('partir');
  // Habitants
  await T('fiche', 'odile'); await place('habitant'); await photo('habitant'); await T('etat', 1); await T('retour'); await T('menace'); await place('menace'); dire(/Corbeaux/.test(await texte('.fo-puces')), 'les factions de la campagne sont proposées'); await T('retour');
  await p.click('.fo-tete [data-p="scene"]'); await p.click('.b-texte [data-a="fiche"], .blocs [data-a="fiche"]'); await p.click('.fo-fiche'); dire(await p.inputValue('#fo-n') === 'Mahaut', 'accueillir depuis la fiche d\'un PNJ'); await T('pouvoir', 'tonneau'); await T('amenes', 1); await place('accueil'); await photo('accueil'); await T('accueillir'); dire((await fort()).pe === 9 && /Mahaut/.test(await texte('.fo-gens')), 'arrivée avec son péon');
  await T('accueil'); await T('arrivant', 'renaud'); await T('accueillir'); await T('fiche', 'renaud'); dire(/Il faut encore son atelier : forge/.test(await texte('.fort')), 'un attendu arrive, son atelier reste à bâtir'); await T('retour');
  if (large) { await p.click('.outil[data-p="chercher"]'); await place('avec la colonne de droite'); await photo('colonne'); await p.click('[data-a="fermer-fiche"]'); await p.click('nav.route [data-a="annuler"]'); dire(!(await fort()).gens.renaud, 'Annuler marche'); }
  // Séances au hasard, tout par les boutons
  let fini = 0; for (let i = 0; i < 260 && fini < 8; i++) {
    const l = await p.$$eval('.fort .fo-corps > div:first-child [data-a="fo"]:not([disabled])', (x) => x.map((e, j) => [j, e.dataset.k, e.getAttribute('aria-pressed')])); const c = l.filter(([, k, o]) => !['fiche', 'corriger', 'abandon', 'rouvrir', 'pigeon'].includes(k) && !(k === 'expert' && o === 'true') && !(k === 'suite' && o === 'true')); const avance = c.filter(([, k]) => /^(recu|jet|partir|suivante|preparer|assaillir|tour|finir|expert)$/.test(k)); const y = (Math.random() < 0.6 && avance.length ? avance : c); const x = y[Math.floor(Math.random() * y.length)]; if (!x) { dire(false, 'bloqué'); break; }
    if (x[1] === 'suivante') fini++; await (await p.$$('.fort .fo-corps > div:first-child [data-a="fo"]:not([disabled])'))[x[0]].click(); if (/undefined|NaN/.test(await texte('.fort'))) { dire(false, 'texte cassé'); break; }
  }
  dire(fini === 8, 'huit séances au hasard');
  await p.evaluate(() => { const f = window.__ecran.camp.fort; f.quand = 1000; f.et = 3; f.as = null; }); await p.click('.fo-tete [data-v="tenir"]'); dire(await p.isVisible('.fil-onglets'), 'retour aux autres rubriques'); await p.click('.camp-tete [data-p="journal"]'); await p.click('[data-p="experience"]'); await p.click('.camp-tete [data-p="bilan"]'); dire(/### Le fort/.test(await texte('pre.md')), 'le bilan reprend le fort');
  // Accueil, épisode supprimé
  await accueil(); dire(/le fort attend/.test(await texte('[data-a="campagne"]')), 'l\'accueil le dit'); await p.click('[data-a="campagne"]'); if (!(await p.$('.fort'))) await p.click('[data-v="fort"]'); await place('depuis l\'accueil'); await photo('depuis-accueil'); await T('suivante'); dire((await fort()).se > 9, 'une séance se prépare depuis l\'accueil');
  dire(!erreurs.length, 'aucune erreur ' + erreurs.join(' | ')); await b.close();
}
(async () => {
  await Promise.all([['tablette', 1280, 800], ['petite', 1024, 768], ['portrait', 800, 1280], ['telephone', 390, 844]].filter(([x]) => !process.env.SEUL || process.env.SEUL.includes(x)).map(async ([nom, w, h]) => { try { await essai(nom, { width: w, height: h }); } catch (e) { ok(false, nom + ' · arrêt : ' + e.message.split('\n').slice(0, 5).join(' ') + ' ' + (e.stack.match(/fort\.js:\d+:\d+/g) || []).join()); } }));
  console.log(echecs ? '\n' + echecs + ' échec(s)' : '\nTout est bon.'); process.exit(echecs ? 1 : 0);
})();
