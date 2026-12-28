// Essai des aide-mémoire : colonne « Règles », recherche, bouton du combat, règles des monstres, avec un épisode inventé.
// Usage : SORTIE=/dossier/captures node tests/regles.js [url]
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
require('../js/regles.js');
const S = globalThis.Regles.SECTIONS;
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
const paquet = { format: 'ecran-mj/paquet-1', id: 'essai', episode: 'Essai', pj: ['Aldric', 'Brune'], notes: [
  { chemin: 'Route.md', texte: '---\ntype: fiche de route\n---\n# Essai\n\n**[[1. Le Pont]]** · 15 min\nUn.' },
  { chemin: '1. Le Pont.md', texte: '---\ntype: scène\n---\n# 1. Le Pont\n\nLa chute est longue.\n\n**COMBAT** : 1 × [[Troll des marais]], 1 × [[Garde]]' },
  { chemin: 'Troll des marais.md', texte: '---\ntype: créature\n---\n# Troll des marais\n\n**Force** : 12 / 12\n\n### Attaques (d6)\n\n| d6 | Attaque | Effet | Narration |\n| - | - | - | - |\n| 1 | Gifle | 8 dés | Il frappe. |\n| 2 | Cri | 6 dés | Il hurle. |' },
  { chemin: 'Garde.md', texte: '---\ntype: pnj\n---\n# Garde\n\n**Force** : 3 / 3' },
] };

console.log('Contenu');
{
  const r = [].concat(...S.map((s) => s.regles)); const titres = r.map((x) => x.t);
  ok(new Set(titres).size === titres.length, r.length + ' règles, aucun titre en double');
  ok(r.every((x) => x.p && ((x.l && x.l.length) || x.tab)), 'chaque règle a un contenu et une page');
  ok(r.every((x) => !x.tab || x.tab.every((l) => l.length === x.tab[0].length)), 'tableaux réguliers');
  const longues = r.filter((x) => (x.l || []).some((l) => l.length > 190)).map((x) => x.t); ok(!longues.length, 'aucune ligne trop longue ' + longues.join(', '));
}

async function essai(nom, vue) {
  const large = vue.width >= 1000;
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: vue, hasTouch: true })).newPage();
  p.setDefaultTimeout(8000);
  const dire = (c, m) => ok(c, nom + ' · ' + m);
  const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
  const photo = (q) => p.screenshot({ path: path.join(SORTIE, nom + '-ru-' + q + '.png') });
  const texte = (s) => p.textContent(s);
  const bouton = (t) => p.locator('.ru > button', { hasText: t }).first();
  // Rien sous le bandeau, coupé ou trop petit pour le doigt
  const place = async (quoi) => {
    const r = await p.evaluate(() => {
      const l = (document.querySelector('.bandeau') || { getBoundingClientRect: () => new DOMRect(1e5, 1e5, 0, 0) }).getBoundingClientRect(); const mal = [];
      document.querySelectorAll('aside.fiche button, aside.fiche input, .cb-tete button').forEach((e) => {
        const q = e.getBoundingClientRect(); if (!q.width) return;
        const d = e.closest('.defile'); const z = d ? d.getBoundingClientRect() : { top: 0, bottom: 1e4 };
        const h = Math.max(q.top, z.top); const bas = Math.min(q.bottom, z.bottom); const t = (e.textContent.trim() || e.tagName).slice(0, 30);
        if (bas > h && q.right > l.left && q.left < l.right && bas > l.top + 1 && h < l.bottom) mal.push('bandeau : ' + t);
        if (q.height < 44 || q.width < 44) mal.push('petit : ' + t);
        if (q.right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 1) mal.push('dépasse : ' + t);
      });
      const h2 = document.querySelector('.cb-tete h2'); if (h2 && h2.offsetWidth && h2.scrollWidth > h2.clientWidth + 1) mal.push('« Round » coupé');
      document.querySelectorAll('aside.fiche .defile').forEach((e) => { if (e.scrollWidth > e.clientWidth + 1) mal.push('défile de côté'); });
      return mal;
    });
    dire(!r.length, quoi + ' : rien sous le bandeau, coupé ou trop petit ' + r.join(' | '));
  };
  await p.goto(URL_APPLI);
  await p.setInputFiles('input[data-a="importer"]', { name: 'e.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(paquet)) });
  await p.click('.reprendre');
  // Par « Chercher »
  await p.click('.outil[data-p="chercher"]'); await p.click('.ru-onglets [data-a="regles"]');
  dire((await p.$$('.ru')).length === S[0].regles.length && await p.getAttribute('.outil[data-p="chercher"]', 'aria-pressed') === 'true', '« Chercher », onglet « Règles » : les règles des jets');
  // Chaque règle s'ouvre et tient en largeur
  for (const s of S) {
    await p.click('.ru-sections [data-v="' + s.id + '"]');
    for (const r of s.regles) {
      await bouton(r.t).click();
      const deborde = await p.$eval('[data-regles]', (e) => e.scrollWidth > e.clientWidth + 1);
      if (deborde || !(await p.isVisible('.ru-d'))) dire(false, 'règle ' + r.t);
    }
    await place(s.nom); await photo(s.id);
  }
  dire(/Livre du meneur, p\./.test(await texte('.ru-d')), 'la page du livre est donnée');
  // Recherche
  const titres = () => p.$$eval('.ru > button', (l) => l.map((e) => e.textContent).join());
  await p.fill('#cherche-regle', 'tomber'); dire(/^Chute/.test(await titres()), 'chercher « tomber » trouve la chute');
  await p.fill('#cherche-regle', 'arc'); dire(/Portées et tir/.test(await titres()) && !/ne marche pas/.test(await titres()), 'en début de mot : « arc » ne trouve pas « marche »');
  await p.fill('#cherche-regle', 'épuisé'); dire(/Faim, soif, fatigue/.test(await titres()), 'avec les accents'); await photo('recherche');
  await p.fill('#cherche-regle', 'zzz'); dire(/Aucune règle/.test(await texte('[data-regles]')), 'rien trouvé : l\'appli le dit');
  // Depuis la recherche de l'épisode
  await p.click('[data-a="chercher-episode"]'); await p.fill('#cherche', 'chute');
  dire(/La chute est longue/.test(await texte('[data-resultats]')) && (await p.$$('.ru-lien')).length > 0, 'la recherche de l\'épisode propose aussi la règle'); await photo('episode');
  await p.click('.ru-lien[data-t="Chute"]'); dire(/Dès 3 mètres/.test(await texte('.ru.ouv')), 'un toucher ouvre la règle');
  await p.click('[data-a="fermer-fiche"]'); dire(!(await p.$('aside.fiche')), '« Fermer » referme la colonne');
  // En combat
  await p.click('main.scene .b-combat');
  for (const n of [1, 2, 3, 4]) { const c = await p.$('.cartes [data-n="' + n + '"]'); if (c) await c.click(); }
  await place('tête du combat'); await photo('combat-tete');
  await p.click('.cb-tete [data-a="regles"]');
  dire(await p.getAttribute('.ru-sections [data-v="combat"]', 'aria-pressed') === 'true', 'le bouton du combat ouvre les règles de combat');
  if (large) dire(await p.isVisible('.combattants') && await p.isVisible('.suivant'), 'la liste et « Suivant » restent visibles');
  await bouton('Esquiver ou parer').click(); await place('règle en combat'); await photo('combat');
  if (large) await p.click('.cb-tete [data-a="regles"]'); else await p.click('[data-a="fermer-fiche"]');
  dire(!(await p.$('aside.fiche')) && await p.isVisible('.combattants'), 'refermer rend le combat');
  await p.click('.cbt .qui:has-text("Troll des marais")');
  await p.click('.cb-fiche [data-v="monstres"]'); dire(/Se défendre contre lui/.test(await titres()), 'une créature mène aux règles des monstres');
  await p.click('[data-a="fermer-fiche"]');
  if (!large && await p.isVisible('.cb-cote')) await p.click('[data-a="cb-fermer"] >> visible=true');
  await p.click('.cbt .qui:has-text("Garde")'); dire(!(await p.$('.cb-fiche [data-v="monstres"]')), 'pas pour un garde');
  dire(!erreurs.length, 'aucune erreur ' + erreurs.join(' | '));
  await b.close();
}
(async () => {
  await essai('tablette', { width: 1280, height: 800 });
  await essai('petite', { width: 1024, height: 768 });
  await essai('telephone', { width: 390, height: 844 });
  console.log(echecs ? echecs + ' échec(s).' : 'Tout est bon.'); process.exit(echecs ? 1 : 0);
})();
