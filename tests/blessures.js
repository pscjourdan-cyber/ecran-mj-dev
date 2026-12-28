// Essai des blessures critiques : lecture de la table, règles, page Blessures, saisie, combat, voyage et rappels. Groupe et table inventés.
// Usage : SORTIE=/dossier/captures node tests/blessures.js [url]
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
const W = require('../js/blessures.js');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
const n = (c, t) => ({ chemin: c + '.md', texte: t });
const table = n('Blessures critiques', `---
type: blessures
---
# Blessures critiques

- **Fatale** : \`oui, −1\`

## Plaies béantes (p. 196)

| D66 | Blessure | Fatale | Délai | Effet | Guérison |
| --- | --- | --- | --- | --- | --- |
| 11-26 | Entaille | non |  | Aucun |  |
| 31-36 | Jarret entaillé | non |  | −2 en Souplesse | 2d6 |
| 41-46 | Gorge touchée | oui, −1 | 1d6 rounds | −2 en Endurance | 1d6 |
| 51-56 | Veine tranchée | oui | 1d6 heures | 1 dégât à chaque jet de Vigueur | 1d6 |
| 61-64 | Doigts perdus | non |  | −1 en Dextérité | permanent |
| 65 |  |  |  |  |  |
| 66 | Cou tranché | mort |  | Mort sur le coup |  |

## Traumatismes psychiques

| D66 | Traumatisme | Effet | Guérison |
| --- | --- | --- | --- |
| 11-66 | Peur du noir | Tremble la nuit | 1d6 |

## Autres

| D66 | Blessure | Fatale | Délai | Effet | Guérison |
| --- | --- | --- | --- | --- | --- |
| – | Brûlure | oui | 1d6 jours | Inconscient |  |`);
const episode = (id, notes) => ({ format: 'ecran-mj/paquet-1', id, episode: id, pj: ['Aldric', 'Brune', 'Corentin', 'Dalva'], cree: '2026-01-01', notes: [
  n('Route', `---\ntype: fiche de route\n---\n# ${id} — Le Pont\n\n**[[1. Le Pont]]** · 15 min\nUn.`), n('1. Le Pont', '---\ntype: scène\n---\n# 1. Le Pont\n\n**COMBAT** : 1 × [[Loup]]\n\nIl pleut.'),
  n('Loup', '---\ntype: créature\n---\n# Loup\n\n**Force** : 3 / 3')].concat(notes || []) });

// Règles, sans navigateur
const t = W.lireTable(table.texte);
ok(t.plaies.length === 6 && t.psychiques.length === 1 && t.autres.length === 1, 'table : lignes vides laissées de côté, colonnes lues par leur nom');
ok(W.ligne(t, 'plaies', 44).malus === 1 && W.ligne(t, 'plaies', 44).unite === 'round' && !W.ligne(t, 'plaies', 65) && W.ligne(t, 'plaies', 66).fatale === 2, 'ligne d\'un D66 : malus, délai, mort sur le coup, trou');
const b = W.creer(Object.assign({ pj: 'Brune' }, W.ligne(t, 'plaies', 52)), 3);
W.passer([b], 1); ok(W.temps(b) === '2 heures', 'une heure passe'); W.passer([b], 6); ok(b.s === 'danger' && W.temps(b) === 'Délai écoulé', 'à zéro, l\'appli prévient sans tuer');
W.sauver(b); ok(b.s === 'lancer', 'sauvé : la guérison se lance'); W.guerison(b, 5); W.demi(b); ok(W.temps(b) === '3 jours', 'Soins : moitié, arrondie au-dessus');
for (let i = 0; i < 11; i++) W.passer([b], 6); ok(W.temps(b) === '1 jour', 'onze Quarts plus tard'); ok(W.passer([b], 6)[0] === b && b.s === 'fin', 'douze Quarts : guérie');
const r = W.creer(Object.assign({ pj: 'Dalva' }, W.ligne(t, 'plaies', 41)), 2); W.round([r]); ok(W.temps(r) === '1 round' && W.malus(r, 'Dalva') === -3 && W.malus(r, 'Brune') === -1, 'round, malus aux Soins');
ok(W.dangers([W.creer({ pj: 'a', fatale: 1, unite: 'heure' }, 1), r])[0] === r, 'le plus pressé d\'abord');

async function essai(nom, vue) {
  const large = vue.width >= 1000; const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: vue, hasTouch: true })).newPage(); p.setDefaultTimeout(6000);
  const dire = (c, m) => ok(c, nom + ' · ' + m); const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
  const photo = (q) => p.screenshot({ path: path.join(SORTIE, nom + '-blessures-' + q + '.png') });
  const camp = () => p.evaluate(() => JSON.parse(localStorage.getItem('ecran-mj/campagne'))); const dernier = async () => (await camp()).blessures.slice(-1)[0];
  const journal = () => p.evaluate(() => window.__ecran.etat.journal.map((l) => l.k + ' : ' + l.t)); const texte = (q) => p.textContent(q);
  const saisir = (k, v) => p.click(`[data-a="bl-saisie"][data-k="${k}"][data-v="${v}"]`);
  const importer = async (e, attendre) => { await p.setInputFiles('input[data-a="importer"]', { name: 'e' + (e.notes ? '.json' : '.md'), mimeType: e.notes ? 'application/json' : 'text/markdown', buffer: Buffer.from(e.notes ? JSON.stringify(e) : e.texte) }); await p.waitForSelector(attendre || '.reprendre'); };
  const place = async (quoi) => {
    const mal = await p.evaluate(() => {
      document.querySelectorAll('.fil-detail, .bl-res, .bl-saisie > div').forEach((d) => { d.scrollTop = d.scrollHeight; });
      const l = (document.querySelector('.bandeau') || { getBoundingClientRect: () => new DOMRect(1e5, 1e5, 0, 0) }).getBoundingClientRect(); const v = [...document.querySelectorAll('.fil button, .bl-saisie button, .bl-bande, .cb-fiche button')].map((e) => [e, e.getBoundingClientRect()]).filter(([, q]) => q.width);
      return v.filter(([, q]) => q.height < 44 || q.width < 28 || q.right > innerWidth + 1 || (l.width && innerWidth >= 1000 && q.right > l.left && q.bottom > l.top && q.top < l.bottom)).map(([e, q]) => e.textContent + ' ' + Math.round(q.width) + '×' + Math.round(q.height));
    });
    dire(!mal.length && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), quoi + ' : boutons assez grands, rien ne dépasse ni ne passe sous le bandeau ' + mal.join(' | '));
  };
  const page = async () => { if (await p.isVisible('.fil-onglets')) return; await p.click('.outil[data-p="journal"]'); if (!(await p.$('.fil-onglets'))) await p.click('.camp-tete [data-p="campagne"]'); await p.click('[data-a="fil-onglet"][data-v="blessures"]'); };

  await p.goto(URL_APPLI); await importer(episode('un')); await p.click('.reprendre');
  // Sans table : à la main
  await page(); dire(/n'est pas encore importée/.test(await texte('.bless')) || !large, 'sans table, la page le dit'); await p.click('[data-a="bl-neuve"]');
  await saisir('pj', 'Aldric'); await saisir('type', 'plaies'); dire(/p\. 196/.test(await texte('.bl-saisie')), 'sans table, la page du Manuel est donnée');
  await p.click('[data-a="bl-main-ouvrir"]'); await p.type('#bl-nom', 'Doigts perdus'); dire(await p.inputValue('#bl-nom') === 'Doigts perdus', 'la frappe n\'est pas coupée'); await p.click('[data-a="bl-main"][data-k="guerison"][data-v="P"]'); await place('saisie à la main'); await photo('main');
  await p.click('[data-a="bl-garder"]'); dire((await dernier()).s === 'sequelle' && (await journal()).includes('Blessure : Aldric · Doigts perdus : séquelle, pour toujours'), 'séquelle gardée et notée');
  // La table arrive seule, en .md
  const accueil = async () => { if (!large) await p.click('.outil[data-p="route"]'); await p.click('nav.route [data-a="accueil"]'); };
  await accueil(); await importer(table, '.message'); dire(await p.evaluate(() => window.__ecran.table.plaies.length) === 6, 'la table s\'importe toute seule');
  await p.click('.reprendre'); if (await p.$('[data-a="prec-fermer"]')) await p.click('[data-a="prec-fermer"]');
  dire(await p.evaluate(() => !window.__ecran.ep.fiches['Blessures critiques']), 'la table n\'est pas une fiche');
  // Combat
  await p.click('.outil[data-p="combat"]'); if (await p.$('[data-a="combat-creer"]')) await p.click('[data-a="combat-creer"]');
  if (!(await p.isVisible('.cartes'))) await p.click('[data-a="carte-voir"] >> nth=0');
  while (await p.isVisible('.cartes')) { const q = await texte('.cb-nom h3'); await p.click(`[data-a="carte"][data-n="${{ Lo: 1, Al: 2, Br: 3, Da: 4, Co: 5 }[q.replace('Carte : ', '').slice(0, 2)]}"]`); }
  await p.click('.cbt .qui:has-text("Dalva")'); await place('PJ en combat'); await photo('combat-pj'); await p.click('[data-a="bl-neuve"][data-t="plaies"]');
  dire(await p.getAttribute('[data-k="pj"][data-v="Dalva"]', 'aria-pressed') === 'true', 'depuis le combat, le blessé est déjà choisi');
  await saisir('a', 4); await saisir('b', 2); await p.reload(); await p.click('.reprendre'); dire(/Gorge touchée/.test(await texte('.bl-res')), 'appli fermée en pleine saisie : tout est là');
  await saisir('d', 1); await place('saisie'); await photo('saisie'); await p.click('[data-a="bl-garder"]'); dire(await p.isVisible('.combattants') && /meurt dans 1 round/.test(await texte('.cbt:has-text("Dalva")')), 'retour au combat, délai sur la ligne');
  if (!large && await p.isVisible('.cb-cote.ouvert')) await p.click('.cb-cote.ouvert .cb-nom [data-a="cb-fermer"]');
  for (let i = 0; i < 6; i++) await p.click('[data-a="suivant"]'); dire(/délai écoulé/.test(await texte('.cbt:has-text("Dalva")')), 'le round suivant fait descendre le délai'); await photo('combat');
  await p.click('.cbt .qui:has-text("Dalva")'); await p.click('.cb-fiche [data-a="bl-voir"]'); dire(/À toi de trancher/.test(await texte('.fil-detail')), 'à zéro, le MJ tranche'); await place('délai écoulé'); await p.click('[data-a="bl-sauve"]'); await p.click('[data-a="bl-guerison"][data-v="5"]');
  // Heures, Soins
  if (!large) await p.click('[data-a="fil-liste"]'); await p.click('[data-a="bl-neuve"]'); await saisir('pj', 'Brune'); await saisir('type', 'plaies'); await saisir('a', 5); await saisir('b', 1); await saisir('d', 6); await p.click('[data-a="bl-garder"]');
  await p.click('[data-a="bl-soigneur"][data-n="Corentin"]'); await place('Soins'); await photo('soins'); await p.click('[data-a="bl-rate"]'); dire(await p.isDisabled('[data-a="bl-soigneur"][data-n="Corentin"]'), 'un seul essai par soigneur');
  await p.click('.camp-tete [data-p="scene"]'); dire(/Brune.*6 heures avant la mort/.test(await texte('.bl-bande')), 'le danger se voit en haut de la scène'); await photo('scene');
  // Voyage
  await p.click('.outil[data-p="voyage"]'); dire(/6 heures avant la mort/.test(await texte('.bl-bande')), 'et avant de passer un Quart'); await place('voyage'); await photo('voyage'); await p.click('[data-a="vo-suivant"]'); dire(/délai écoulé/.test(await texte('.bl-bande')), 'un Quart, six heures');
  for (let i = 0; i < 3; i++) await p.click('[data-a="vo-suivant"]'); await p.click('[data-a="vo-retour"]'); await p.click('[data-a="vo-suivant"]'); await p.click('[data-a="vo-jour-suivant"]');
  dire((await camp()).blessures.find((x) => x.pj === 'Dalva').reste === 96, 'une journée : quatre Quarts, même en revenant en arrière');
  // Liste, demi, effacer, annuler
  await page(); dire(/En danger de mort[\s\S]*En guérison[\s\S]*Séquelles/.test(await texte('.fil-liste').catch(() => p.evaluate(() => document.querySelector('.fil-liste').textContent))), 'liste par urgence'); if (!large && await p.isVisible('[data-a="fil-liste"]')) await p.click('[data-a="fil-liste"]'); await place('liste'); await photo('liste');
  await p.click('.fil-l:has-text("Dalva")'); await p.click('[data-a="bl-demi"]'); dire((await camp()).blessures.find((x) => x.pj === 'Dalva').reste === 48 && await p.isDisabled('[data-a="bl-demi"]'), 'guérison réduite de moitié, une fois');
  if (!large) await p.click('[data-a="fil-liste"]'); await p.click('[data-a="bl-temps"][data-v="24"]'); await p.click('[data-a="bl-temps"][data-v="24"]'); dire(/Guéries/.test(await texte('.fil-liste')) && (await journal()).includes('Blessure : Dalva · Gorge touchée : guérison terminée'), 'deux jours : guérie, une ligne au journal');
  await p.click('.fil-l:has-text("Aldric")'); await p.click('[data-a="bl-suppr"]'); await p.click('[data-a="bl-suppr"]'); dire(!(await camp()).blessures.some((x) => x.pj === 'Aldric'), 'effacée en deux touchers');
  if (!large) await p.click('.outil[data-p="route"]'); await p.click('nav.route [data-a="annuler"]'); dire((await camp()).blessures.some((x) => x.pj === 'Aldric'), 'Annuler la rend');
  if (!large && await p.isVisible('nav.route')) await p.click('.outil[data-p="route"]');
  await page(); await p.click('.camp-tete [data-p="journal"]'); await p.click('[data-p="experience"]'); await p.click('.camp-tete [data-p="bilan"]'); dire(/### Blessures en cours[\s\S]*Aldric : Doigts perdus \(séquelle\)/.test(await texte('pre.md')), 'le bilan les reprend');
  // Autre épisode : table, blessures et rappel suivent
  await p.evaluate(() => { const k = 'ecran-mj/etat/un'; window.__ecran.etat.journal.forEach((l) => { l.s = 1000; }); window.__ecran.etat.seance = { id: 1000, fin: 2000 }; window.__ecran.etat.precVu = 0; window.__ecran.etat.panneau = 'scene'; localStorage.setItem(k, JSON.stringify(window.__ecran.etat)); });
  await p.reload(); await p.click('.reprendre'); dire(/Blessures en cours[\s\S]*Brune/.test(await texte('.prec')), 'rappelées à la reprise'); await photo('reprise'); await p.click('[data-a="prec-fermer"]');
  await accueil(); await importer(episode('deux')); await p.click('[data-a="ouvrir"][data-id="deux"] >> nth=0'); dire(/Brune/.test(await texte('.bl-bande')), 'l\'épisode suivant garde les blessures'); await page(); if (!large && await p.isVisible('[data-a="fil-liste"]')) await p.click('[data-a="fil-liste"]'); await p.click('[data-a="bl-neuve"]'); await saisir('type', 'autres'); await saisir('i', 0); dire(/Brûlure/.test(await texte('.bl-res')), 'et la table, avec les autres dégâts');
  await p.click('[data-a="bl-annuler"]'); await accueil(); dire(/1 en danger de mort/.test(await texte('[data-a="campagne"]')), 'l\'accueil prévient'); await p.click('[data-a="campagne"]'); await p.click('[data-v="blessures"]'); if (!(await p.isVisible('[data-a="bl-mort"]'))) await p.click('.fil-l:has-text("Brune")'); await p.click('[data-a="bl-mort"]'); dire((await camp()).blessures.find((x) => x.pj === 'Brune').s === 'mort', 'tout se règle depuis l\'accueil'); await photo('accueil');
  dire(!erreurs.length, 'aucune erreur ' + erreurs.join(' | ')); await b.close();
}
(async () => {
  for (const [nom, w, h] of [['tablette', 1280, 800], ['petite', 1024, 768], ['portrait', 800, 1280], ['telephone', 390, 844]].filter(([x]) => !process.env.SEUL || process.env.SEUL.includes(x))) { try { await essai(nom, { width: w, height: h }); } catch (e) { ok(false, nom + ' · arrêt : ' + e.message.split('\n').slice(0, 6).join(' ')+ (e.stack.match(/blessures\.js:\d+:\d+/g)||[]).join()); } }
  console.log(echecs ? '\n' + echecs + ' échec(s)' : '\nTout est bon.'); process.exit(echecs ? 1 : 0);
})();
