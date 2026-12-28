// Essai des phrases à raconter en combat : coup reçu, adversaire hors combat, attaque de l'adversaire, avec un épisode inventé.
// Usage : SORTIE=/dossier/captures node tests/recits.js [url]
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
require('../js/recits.js');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
const d6 = '\n\n### Attaques (d6)\n\n| d6 | Attaque | Effet | Narration |\n| - | - | - | - |\n' + [1, 2, 3, 4, 5].map((n) => `| ${n} | Coup ${n} | ${n + 3} dés, dégâts 1 | Une ombre se jette en avant. |`).join('\n') + '\n| 6 | Hurlement | Attaque de peur, 5 dés | Le cri vide la clairière. |';
const paquet = { format: 'ecran-mj/paquet-1', id: 'essai', episode: 'Essai', pj: ['Aldric'], notes: [
  { chemin: 'Route.md', texte: '---\ntype: fiche de route\n---\n# Essai\n\n**[[1. Le Pont]]** · 15 min\nUn.' },
  { chemin: '1. Le Pont.md', texte: '---\ntype: scène\n---\n# 1. Le Pont\n\n**COMBAT** : 1 × [[Vieille louve]], 3 × [[Brigand]]' },
  { chemin: 'Vieille louve.md', texte: '---\ntype: créature\n---\n# Vieille louve\n\n**Force** : 8 / 8\n\n**Protection** : 2' + d6 },
  { chemin: 'Brigand.md', texte: '---\ntype: pnj\n---\n# Brigand\n\n**Force** : 4 / 4' },
] };

const Rc = globalThis.Recits;
ok(Rc.sorte('Loup gris créature') === 'bete' && Rc.sorte('Squelette créature') === 'mort' && Rc.sorte('Brigand pnj') === 'humain', 'bête, mort-vivant et humain reconnus');
{
  const vus = []; const dits = [];
  for (const s of ['humain', 'bete', 'mort']) for (const a of Object.keys(Rc.ARMES)) for (let i = 0; i < 40; i++) {
    dits.push(Rc.coup(s, a, i % 2, vus)); Object.keys(Rc.FINS).forEach((f) => dits.push(Rc.horsCombat(s, a, f, vus)));
  }
  const mal = dits.filter((t) => /[{}]|undefined|\.\.|  /.test(t) || !/[.»]$/.test(t) || t.length > 185 || /\bde un |\b[Ll]es [^.:]* n'est /.test(t));
  ok(!mal.length, dits.length + ' phrases bien formées et courtes ' + mal.slice(0, 3).join(' | '));
  ok(!Object.keys(Rc.FINS).some((f) => ['feu', 'choc', 'magie', 'poings'].some((a) => Array.from({ length: 80 }, () => Rc.horsCombat('humain', a, f, []) + Rc.coup('humain', a, true, [])).some((t) => /\bsang\b/.test(t)))), 'pas de sang pour un choc, un sort ou une flamme');
  ok(!Object.keys(Rc.ARMES).some((a) => ['leger', 'grave', 'mortel'].some((g) => Rc.tout.causes('bete', g, a).length < 6 || Rc.tout.causes('mort', g, a).length < 6 || Rc.tout.causes('bete', g, a).some((t) => /garde |casque|manche/.test(t)) || Rc.tout.causes('mort', g, a).some((t) => /\bsang\b|saign/.test(t)))), 'ni casque sur une bête, ni sang sur un mort-vivant, et encore du choix');
  ok([['Morsure', 'crocs'], ['Coup d\'épée', 'lame'], ['Lance courte', 'pointe'], ['Attaque en piqué', null], ['Volée de flèches', 'tir'], ['Souffle', 'feu', 'une gerbe de flammes'], ['Balayage', 'choc', 'un coup de queue'], ['Chanson', null]].every(([n, a, e]) => Rc.nature(n, e) === a), 'nature des attaques lue dans leurs mots');
  // Assez de choix pour toute une séance
  const { CAUSES, SORTES, ATTAQUES, NATURES } = Rc.tout; const listes = []; const lire = (o, q) => Object.entries(o).forEach(([k, x]) => (Array.isArray(x) ? listes.push([q + k, x]) : lire(x, q + k + '.')));
  lire(CAUSES, 'coup.'); lire(SORTES, ''); lire(ATTAQUES, 'attaque.'); lire(NATURES, 'attaque.');
  const phrases = listes.filter(([k]) => !/membre|corps/.test(k)); const toutes = phrases.flatMap(([, x]) => x);
  ok(toutes.length > 800 && new Set(toutes).size === toutes.length && phrases.every(([, x]) => x.length >= 5), toutes.length + ' textes, sans doublon, au moins 5 par liste ' + phrases.filter(([, x]) => x.length < 5).map(([k, x]) => k + ' ' + x.length).join(', '));
  const w = []; const suite = Array.from({ length: 16 }, () => Rc.horsCombat('humain', 'lame', 'meurt', w)); ok(new Set(suite.map((t) => t.split('. ')[0])).size === 16, 'seize morts à la lame de suite, seize coups différents');
  const v = []; ok(Rc.attaque('touche', false, 'feu', v) !== Rc.attaque('touche', false, 'feu', v), 'deux phrases de suite sont différentes');
}

// La phrase commence-t-elle par un des textes de cette nature ? ({membre} et {corps} sont remplis au hasard)
const deNature = (cause, t) => Object.values(cause).flat().some((x) => new RegExp('^' + x.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(membre|corps)\}/g, '.+'), 'i').test(t));

async function essai(nom, vue) {
  const large = vue.width >= 1000;
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: vue, hasTouch: true })).newPage();
  p.setDefaultTimeout(8000);
  const dire = (c, m) => ok(c, nom + ' · ' + m);
  const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
  const photo = (q) => p.screenshot({ path: path.join(SORTIE, nom + '-rc-' + q + '.png') });
  const place = async (quoi) => {
    const r = await p.evaluate(() => { const l = (document.querySelector('.bandeau') || { getBoundingClientRect: () => new DOMRect(1e5, 1e5, 0, 0) }).getBoundingClientRect(); const c = document.querySelector('.cb-fiche').getBoundingClientRect(); const mal = [];
      if (c.right > l.left && c.left < l.right && c.bottom > l.top + 1) mal.push('colonne sous le bandeau ' + [c.top, c.bottom, l.top].map(Math.round));
      document.querySelectorAll('.cb-fiche button').forEach((e) => { const q = e.getBoundingClientRect(); if (!q.width) return;
        if (q.height < 40 || q.width < 44 || e.scrollWidth > e.clientWidth + 1) mal.push(e.textContent + ' ' + Math.round(q.width) + '×' + Math.round(q.height));
        if (q.right > innerWidth + 1) mal.push('dehors : ' + e.textContent); });
      return mal; });
    dire(!r.length, quoi + ' : rien sous le bandeau, rien de coupé ni de trop petit ' + r.join(' | '));
  };
  const choisir = (n) => p.click(`.cbt:has(.qui b:text-is("${n}")) .qui`);
  const fermer = async () => { if (!large && await p.isVisible('.cb-cote')) await p.click('[data-a="cb-fermer"] >> visible=true'); };
  const dit = (z) => p.textContent(z + ' .rc-dit p');
  const morts = () => p.evaluate(() => window.__ecran.etat.journal.filter((j) => j.cle && j.cle.startsWith('mort:')).map((j) => j.k + '=' + j.t));

  await p.goto(URL_APPLI);
  await p.setInputFiles('input[data-a="importer"]', { name: 'e.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(paquet)) });
  await p.click('.reprendre'); await p.click('main.scene .b-combat');
  for (const n of [1, 2, 3, 4, 5]) await p.click(`.cartes [data-n="${n}"]`);
  // Un coup reçu
  await choisir('Vieille louve');
  dire(!(await p.$('.recit')), 'aucune phrase avant le premier coup');
  await p.click('.degats [data-n="2"]');
  dire(/avec quoi/.test(await p.textContent('.recit .lbl')) && !(await p.$('.recit .rc-dit')), 'un coup reçu : l\'appli demande avec quoi, sans deviner');
  dire(await p.evaluate(() => { const c = document.querySelector('.cb-fiche').getBoundingClientRect(); const q = document.querySelector('.recit').getBoundingClientRect(); return q.top >= c.top - 1 && q.bottom <= c.bottom + 1; }), 'les huit natures sont toutes à l\'écran');
  await p.click('.recit [data-v="lame"]');
  dire(/à raconter/.test(await p.textContent('.recit .lbl')) && (await dit('.recit')).length > 20 && !(await p.$('.recit.fin')), 'l\'arme touchée donne la phrase'); await place('coup'); await photo('coup');
  const avant = await dit('.recit'); await p.click('.recit [data-a="recit-autre"]');
  dire(await dit('.recit') !== avant, '« ↻ » en propose une autre');
  await p.click('.recit [data-v="feu"]');
  dire(deNature(Rc.tout.CAUSES.feu, await dit('.recit')), 'une autre nature change la phrase');
  // Son attaque
  await p.click('.jet [data-n="2"]'); await p.click('[data-a="issue"][data-v="esquive"]');
  dire((await dit('.cb-fiche >')).length > 20, 'attaque esquivée : une phrase'); await place('attaque'); await photo('attaque');
  await p.click('.jet [data-n="6"]');
  dire(/Pris de peur/.test(await p.textContent('.cb-fiche')) && !(await p.$('.cb-fiche > .rc-dit')), 'attaque de peur : deux issues, et l\'ancienne phrase s\'en va');
  // Hors combat
  await p.click('.degats [data-n="6"]');
  dire(/^Hors combat : avec quoi/.test(await p.textContent('.recit .lbl')) && !(await p.$('.jet')) && !(await p.$('[data-a="issue"]')), 'à 0 Force : la phrase « hors combat », et plus d\'attaque'); await place('hors combat'); await photo('fin');
  dire((await morts())[0] === 'Mort=Vieille louve (round 1)', 'noté mort au journal');
  await p.click('.recit [data-v="magie"]'); dire((await dit('.recit')).length > 20, 'la nature du coup donne la mort'); await photo('mort');
  await p.click('.recit [data-v="renonce"]');
  dire((await morts())[0] === 'Hors combat=Vieille louve, renonce (round 1)', '« Renonce » : le journal ne dit plus mort');
  await fermer();
  // Par le « − » de la liste : la fiche de celui qui tombe s'ouvre
  const moins = '.cbt:has(.qui b:text-is("Brigand 2")) .moins';
  const sous = () => p.evaluate(() => { const c = document.querySelector('.combattants').getBoundingClientRect(); const x = [...document.querySelectorAll('.cbt-dit .rc-dit')].find((e) => e.offsetParent); if (!x) return ''; const q = x.getBoundingClientRect(); return q.top >= c.top - 1 && q.bottom <= c.bottom + 1 ? x.textContent : 'cachée'; });
  await p.click(moins);
  await p.click(large ? '.recit [data-v="tir"]' : '.cbt-dit [data-v="tir"]');
  if (large) dire(/Brigand 2/.test(await p.textContent('.cb-nom')) && !!(await p.$('.recit')) && !(await sous()), '« − » de la liste : la phrase est à droite');
  else dire((await sous()).length > 20, '« − » de la liste : la phrase se lit sous la ligne, sans rien ouvrir');
  for (let i = 0; i < 3; i++) await p.click(moins);
  if (!large) { await p.click('.cbt-dit [data-v="pointe"]');  dire((await sous()).length > 20 && /Hors combat/.test(await p.textContent('.cbt-dit')), 'tombé par la liste : la phrase « hors combat » est sous la ligne'); await photo('liste'); }
  if (!large) await choisir('Brigand 2');
  dire(/Brigand 2/.test(await p.textContent('.cb-nom')) && !!(await p.$('.recit.fin')), 'tombé par la liste : sa phrase est là');
  await p.click('.cb-stats [data-d="-1"]');
  dire(!(await p.$('.recit')) && (await morts()).length === 1, 'une Force rendue : la phrase et la mort sont retirées');
  await fermer();
  // Un adversaire sans table d'attaques a aussi ses phrases
  await choisir('Brigand 1'); await p.click('[data-a="issue"][data-v="touche"]');
  dire((await dit('.cb-fiche >')).length > 20, 'sans table d6 : la phrase d\'attaque marche');
  if (!large) {
    await fermer(); await p.evaluate(() => { const c = window.__ecran.etat.combat; const l = c.lignes.find((x) => x.nom === 'Brigand 1'); c.tour = l.id; });
    await choisir('Brigand 1'); await fermer();
    await p.click('.cbt-dit [data-a="issue"][data-v="pare"]');
    dire((await sous()).length > 20, 'à son tour : l\'attaque se raconte depuis la liste'); await photo('tour');
  }
  // Au tour d'un PJ, son arme est retenue
  await fermer(); await p.evaluate(() => { const c = window.__ecran.etat.combat; c.tour = c.lignes.find((x) => x.pj).id; });
  await choisir('Brigand 3'); await p.click('.degats [data-n="1"]'); await p.click('.recit [data-v="choc"]'); await p.click('.degats [data-n="1"]');
  dire(await p.getAttribute('.recit [data-v="choc"]', 'aria-pressed') === 'true' && !!(await p.$('.recit .rc-dit')), 'l\'arme d\'Aldric est retenue : la phrase vient seule au coup suivant');
  // L'attaque d'un adversaire sans table : sa nature se choisit, puis se garde
  await fermer(); await choisir('Brigand 1'); await p.click('.cb-fiche [data-a="issue"][data-v="touche"]'); await p.click('.cb-fiche [data-a="issue-arme"][data-v="crocs"]');
  dire(Rc.tout.NATURES.crocs.touche.includes(await dit('.cb-fiche >')), 'nature de l\'attaque d\'un adversaire : la phrase suit'); await place('nature'); await photo('nature');
  // Un combat commencé avant ces phrases : l'adversaire déjà tombé en reçoit une ; seul debout, « Suivant » annonce le round
  await fermer();
  await p.evaluate(() => { const c = window.__ecran.etat.combat; c.lignes = c.lignes.filter((x) => /Brigand [12]/.test(x.nom)); c.lignes[1].force = 0; c.lignes[1].recit = null; c.tour = c.sel = c.lignes[0].id; });
  await choisir('Brigand 2'); dire(!!(await p.$('.recit.fin')), 'déjà tombé avant : une phrase quand même');
  dire(/^Round 2/.test(await p.textContent('.suivant')), 'seul debout : le bouton annonce « Round 2 »');
  await p.reload(); await p.click('.reprendre');
  dire(await p.evaluate(() => !!window.__ecran.etat.combat.lignes.find((l) => l.recit)), 'la phrase survit à un rechargement');
  dire(!erreurs.length, 'aucune erreur ' + erreurs.join(' | '));
  await b.close();
}
(async () => {
  await Promise.all([essai('tablette', { width: 1280, height: 800 }), essai('petite', { width: 1024, height: 700 }), essai('telephone', { width: 390, height: 844 })]);
  console.log(echecs ? echecs + ' échec(s).' : 'Tout est bon.'); process.exit(echecs ? 1 : 0);
})();
