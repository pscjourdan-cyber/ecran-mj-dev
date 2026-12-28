// Essai de l'histoire des PJ : notes, mots reconnus, repères dans le texte, « Joué », Fin de séance, Réputation. Groupe et épisode inventés.
// Usage : SORTIE=/dossier/captures [PAQUET=/chemin/paquet.json] node tests/histoire.js [url]
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
const H = require('../js/histoire.js');
const A = require('../js/analyse.js');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
const n = (c, t) => ({ chemin: c + '.md', texte: t });
const NOTES = [
  n('PJ/Aldric le Roux', '---\ntype: pj\n---\n# Aldric le Roux\n\n**Atout** : aucune porte ne lui résiste (mots : trappe, serrure)\n**Terrible secret** : il a laissé son frère se noyer\n**Réputation** : 1, le voleur du bac\n**Réagit à** : rivière, glace, frère'),
  n('PJ/Brune', '---\ntype: pj\n---\n# Brune\n\n**Réputation** : 3, elle a brûlé un pont pour arrêter une armée\n**Terrible secret** : elle doit tout à [[Odile]]'),
  n('PJ/Corvin', '# Corvin\n\n**Atout** : aucune bête ne l\'a fait reculer (mots : loups gris)\n**Terrible secret** : il parle aux morts (mots : cimetière)\n**Relations** :\n- **Doria** : il la soupçonne de lire son carnet (mots : carnet)\n- Il doit une vie à Brune (mots : corde)'),
];
const paquet = { format: 'ecran-mj/paquet-1', id: 'essai-histoire', episode: 'Le Moulin', pj: ['Aldric', 'Brune', 'Corvin', 'Doria'], notes: [
  n('Route', '---\ntype: fiche de route\n---\n# Le Moulin\n\n**[[1. Le Hameau]]** · 15 min\nUn.\n\n**[[2. La Trappe]]** · 20 min\nDeux.\n\n**[[3. Le Bois]]** · 5 min\nTrois.'),
  n('1. Le Hameau', '---\ntype: scène\n---\n# 1. Le Hameau\n\n**Où** : le hameau du moulin\n\n**Présents** : [[Odile]]\n\n### L\'arrivée\n\n> *La roue tourne, et pourtant les rivières sont gelées.*\n\nUn carnet mouillé traîne sur la table.\n\n🔒 La glace garde un corps.\n\n### Si : ils fouillent\n\nUne serrure rouillée.'),
  n('2. La Trappe', '---\ntype: scène\n---\n# 2. La Trappe\n\n**Où** : le hameau du moulin\n\nLa rivière gronde sous la trappe. Un frérot attend.\n\n**COMBAT** : 2 × [[Loup gris]]'),
  n('3. Le Bois', '---\ntype: scène\n---\n# 3. Le Bois\n\n**Où** : un bois\n\nRien ne bouge.'),
  n('Odile', '---\ntype: pnj\n---\n# Odile\n\nElle attend.'), n('Loup gris', '---\ntype: créature\n---\n# Loup gris\n\n**Force** : 4 / 4'),
].concat(NOTES) };

console.log('== lecture des notes');
const [a, b, c] = NOTES.map(H.lire);
ok(NOTES.every(H.estNote) && !paquet.notes.slice(0, 6).some(H.estNote), 'une note de PJ se reconnaît, avec ou sans type ; jamais une scène ni un PNJ');
ok(a.score === 1 && a.items.map((x) => x.k + ':' + x.t).join('|') === 'atout:aucune porte ne lui résiste|secret:il a laissé son frère se noyer|reputation:le voleur du bac', 'Atout, secret et Réputation, sans les mots entre parenthèses');
ok(a.items[1].mots.join() === 'rivière,glace,frère' && a.items[0].mots.join() === 'trappe,serrure', '« Réagit à » vaut pour le secret, « (mots : …) » pour sa ligne');
ok(b.items[1].mots.join() === 'Odile', 'un lien vers une fiche compte comme un mot');
ok(c.items.filter((x) => x.k === 'relation').map((x) => x.n + x.t + x.mots).join('|') === '0Doria : il la soupçonne de lire son carnetcarnet|1Il doit une vie à Brunecorde', 'plusieurs relations en puces');
ok(H.lire(n('Aldric', H.MODELE)).items.every((x) => x.k === 'reputation' || x.mots.length) && H.lire(n('Aldric', H.MODELE)).items.length === 4, 'le modèle à copier se lit en entier');
const g = H.reunir(NOTES, paquet.pj);
ok(g.map((x) => x.pj + (x.absent ? '-' : '+')).join() === 'Aldric+,Brune+,Corvin+,Doria-', 'chaque nom du groupe retrouve sa note');
ok(H.plusConnu(g).pj === 'Brune' && H.plusConnu([g[3]]) === null, 'la Réputation la plus haute');
ok(H.habite('village', ['le hameau']) && !H.habite('village', ['un village abandonné']) && !H.habite('foret', ['un bois']), 'lieu habité');
const place = (texte, jouee) => { const s = A.scene('x.md', '# x\n\n' + texte); const r = H.pourScene(s.blocs, 'x', g, jouee || (() => ''), ''); return Object.keys(r).map((k) => k + '=' + r[k].map((x) => x.pj + '.' + x.k)).join(' '); };
ok(place('Rien ici.\n\nLa rivière et la trappe.') === 'x:1=Aldric.secret', 'un seul rappel par PJ, le secret d\'abord');
ok(place('La trappe.\n\nLa rivière.', (x) => (x.k === 'secret' ? 'seance' : '')) === 'x:0=Aldric.atout', 'secret déjà joué ailleurs dans la séance : l\'Atout prend la place');
ok(place('Un frérot, un glaçon, des loups noirs.') === '', 'pas de mot reconnu à moitié');
ok(Object.values(H.QUESTIONS).every((l) => l.length === 6 && new Set(l).size === 6), 'six questions par genre');

async function essai(nom, vue) {
  console.log('== ' + nom);
  const nav = await chromium.launch(); const ctx = await nav.newContext({ viewport: vue, hasTouch: true });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(8000);
  const erreurs = []; pg.on('pageerror', (e) => erreurs.push(e.message));
  await pg.goto(URL_APPLI);
  await pg.setInputFiles('input[data-a="importer"]', { name: 'm.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(paquet)) });
  await pg.click('.reprendre');
  const vus = () => pg.$$eval('main .hi-p', (l) => l.map((x) => x.textContent));
  const aller = (num) => pg.evaluate((num) => { const G = window.__ecran; document.querySelector(`.route [data-id="${CSS.escape(G.ep.scenes[num - 1].id)}"]`).click(); }, num);
  const fermer = () => pg.click('.fiche [data-a="fermer-fiche"]');
  const journal = () => pg.evaluate(() => window.__ecran.etat.journal.filter((l) => l.k === 'Histoire').map((l) => l.t));
  ok((await vus()).join() === 'Bruneréputation,Brunesecret,Aldricsecret,Corvinrelation', 'scène 1 : ' + (await vus()).join(', '));
  ok(await pg.evaluate(() => { const e = [...document.querySelectorAll('main .hi-l')].find((x) => /Aldric/.test(x.textContent)); return e.previousElementSibling.classList.contains('b-lire'); }), 'le repère suit le passage concerné');
  ok(!(await pg.$('.fiche .hi')), 'rien ne s\'ouvre tout seul');
  const p = (t) => pg.locator('main .hi-p', { hasText: t });
  await p('Aldric').click();
  const carte = () => pg.textContent('.fiche .hi');
  ok(/Il a laissé son frère se noyer/.test(await carte()) && /« rivière »/.test(await carte()), 'le secret, et le mot de la scène');
  const geo = await pg.evaluate(() => { const l = (document.querySelector('.bandeau') || { getBoundingClientRect: () => new DOMRect(1e5, 1e5, 0, 0) }).getBoundingClientRect(); const f = document.querySelector('.fiche-corps').getBoundingClientRect(); const bs = [...document.querySelectorAll('.hi button, .hi-p')].map((x) => x.getBoundingClientRect()); return { gene: f.right > l.left && f.bottom > l.top + 1, large: document.documentElement.scrollWidth <= innerWidth && bs.every((r) => !r.width || (r.height >= 44 && r.right <= innerWidth)) }; });
  ok(!geo.gene && geo.large, 'rien sous le bandeau, boutons d\'au moins 44 px, rien ne dépasse');
  await pg.screenshot({ path: path.join(SORTIE, 'histoire-' + nom + '.png') });
  const q1 = await pg.textContent('.hi-q'); await pg.click('[data-a="histoire-question"]'); ok(q1 !== await pg.textContent('.hi-q'), 'autre question');
  await pg.click('[data-a="histoire-joue"]'); ok((await journal()).join() === 'Scène 1 · Aldric · secret', 'joué : au journal, sans le texte du secret');
  await pg.click('[data-a="histoire-joue"]'); ok(!(await journal()).length, 'retoucher annule'); await pg.click('[data-a="histoire-joue"]');
  await fermer(); await pg.screenshot({ path: path.join(SORTIE, 'histoire-texte-' + nom + '.png') });
  await p('réputation').click(); ok(/3 dés/.test(await carte()) && /brûlé un pont/.test(await carte()), 'Réputation : les dés à lancer, rien n\'est lancé'); await fermer();
  await aller(2);
  ok((await vus()).join() === 'Aldricatout,Corvinatout'.replace(/atout/g, 'Atout'), 'scène 2 : secret déjà joué, l\'Atout le remplace ; même lieu, pas de Réputation : ' + (await vus()).join(', '));
  await p('Corvin').click(); ok(/1d12/.test(await carte()), 'Atout : la règle est rappelée'); await pg.click('[data-a="histoire-joue"]'); await fermer();
  await aller(3); ok(!(await vus()).length, 'scène 3 : aucun mot, aucun repère');
  await pg.reload(); await pg.click('.reprendre'); await aller(1);
  ok(/joué/.test(await p('Aldric').textContent()), 'après fermeture de l\'appli, tout est là');
  await pg.click('button.outil[data-p="journal"]'); await pg.click('.panneau [data-p="experience"]');
  const xp = await pg.$$eval('.xp-c[aria-pressed="true"]', (l) => l.filter((x) => /atout|secret/.test(x.dataset.q)).map((x) => x.dataset.q + ':' + x.dataset.n));
  ok(xp.join() === 'atout:Corvin,secret:Aldric', 'Fin de séance : coché pour ce PJ seulement');
  await pg.click('.xp-c[data-q="secret"][data-n="Aldric"]'); ok(await pg.getAttribute('.xp-c[data-q="secret"][data-n="Aldric"]', 'aria-pressed') === 'false', 'le meneur garde le dernier mot');
  await pg.click('.panneau [data-p="bilan"]'); const md = await pg.textContent('pre.md'); ok(/L'histoire des PJ/.test(md) && !/noyer/.test(md), 'dans le bilan, sans le texte des secrets');
  await pg.evaluate(() => document.querySelector('button.outil[data-p="persos"]').click());
  ok(/Doria : pas encore de note/.test(await pg.textContent('.fiche')) && !!(await pg.$('[data-a="histoire-modele"]')), 'Persos : ce que chaque note donne, et le modèle à copier');
  await pg.screenshot({ path: path.join(SORTIE, 'histoire-persos-' + nom + '.png') });
  if (process.env.PAQUET) {
    const reel = JSON.parse(fs.readFileSync(process.env.PAQUET, 'utf8'));
    const p2 = await (await nav.newContext({ viewport: vue, hasTouch: true })).newPage(); p2.setDefaultTimeout(8000); p2.on('pageerror', (e) => erreurs.push(e.message)); await p2.goto(URL_APPLI);
    const passe = async () => { await p2.click('.reprendre'); const total = await p2.evaluate(() => window.__ecran.ep.scenes.length); const r = []; for (let k = 1; k <= total; k++) { await p2.evaluate((k) => { const G = window.__ecran; document.querySelector(`.route [data-id="${CSS.escape(G.ep.scenes[k - 1].id)}"]`).click(); }, k); r.push(await p2.$$eval('main .hi-p', (l) => l.length)); } return r; };
    const charger = async (x) => { await p2.setInputFiles('input[data-a="importer"]', { name: 'r.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(x)) }); await p2.waitForSelector('.message.ok, .message.alerte'); };
    await charger(reel); const sans = await passe();
    ok(sans.length === reel.notes.filter(A.estScene).length && sans.every((x) => x === 0), 'épisode réel sans note de PJ : les ' + sans.length + ' scènes s\'ouvrent, aucun repère');
    const avec = JSON.parse(JSON.stringify(reel)); avec.notes = avec.notes.concat(reel.pj.map((nom, i) => n('PJ/' + nom, `---\ntype: pj\n---\n# ${nom}\n\n**Terrible secret** : inventé pour l'essai (mots : ${['loup', 'roi', 'promesse', 'sang'][i % 4]})\n**Réputation** : ${i}, inventée`)));
    await p2.evaluate(() => document.querySelector('.route [data-a="accueil"]').click()); await charger(avec); const r = await passe(); ok(r.length === sans.length && r.some(Boolean) && r.every((x) => x <= reel.pj.length + 1), 'épisode réel, secrets inventés : repères par scène ' + r.join(' '));
  }
  ok(!erreurs.length, 'aucune erreur ' + erreurs.join(' | '));
  await nav.close();
}
(async () => {
  await Promise.all([['tablette', 1280, 800], ['petite-tablette', 1024, 768], ['portrait', 800, 1280], ['telephone', 390, 844]].map(([x, width, height]) => essai(x, { width, height })));
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon.');
  process.exit(echecs ? 1 : 0);
})();
