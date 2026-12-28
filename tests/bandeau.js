// Essai du bandeau : légendes lisibles, rien ne dépasse, ambiances ouvertes dans YouTube, avec un épisode inventé.
// Usage : SORTIE=/dossier/captures node tests/bandeau.js [url]
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
const paquet = { format: 'ecran-mj/paquet-1', id: 'essai', episode: 'Essai', pj: ['Aldric'], notes: [
  { chemin: 'Route.md', texte: '---\ntype: fiche de route\n---\n# Essai\n\n**[[1. Le Pont]]** · 15 min\nUn.' },
  { chemin: '1. Le Pont.md', texte: '---\ntype: scène\n---\n# 1. Le Pont\n\n**MUSIQUE : [Une rivière au titre bien trop long](https://youtu.be/aaaaaaaaaaa)**\n\n[[Odile]] attend.\n\n**COMBAT** : 2 × [[Loup]]' },
  { chemin: 'Odile.md', texte: '---\ntype: pnj\n---\n# Odile\n\nElle attend.' },
  { chemin: 'Loup.md', texte: '---\ntype: créature\n---\n# Loup\n\n**Force** : 3 / 3' },
] };

async function essai(nom, vue) {
  const large = vue.width >= 1000;
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: vue, hasTouch: true })).newPage();
  const dire = (c, m) => ok(c, nom + ' · ' + m);
  const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
  await p.goto(URL_APPLI);
  await p.setInputFiles('input[data-a="importer"]', { name: 'e.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(paquet)) });
  await p.click('.reprendre');
  // YouTube ne s'ouvre pas pendant l'essai : on retient les liens demandés
  await p.evaluate(() => { window.__liens = []; window.open = (u, c) => { window.__liens.push(u + ' ' + c); }; });
  const ouvert = () => p.evaluate(() => window.__liens.pop() || '');
  const photo = (q) => p.screenshot({ path: path.join(SORTIE, nom + '-bandeau-' + q + '.png') });
  const mesure = () => p.evaluate(() => {
    const f = document.querySelector('footer'); const bs = [...f.querySelectorAll('button')].filter((x) => x.offsetWidth);
    return { px: Math.min(...bs.filter((x) => x.querySelector('span')).map((x) => parseFloat(getComputedStyle(x.querySelector('span')).fontSize))),
      deborde: bs.filter((x) => { const s = x.querySelector('span'); return s && s.getBoundingClientRect().width > x.clientWidth; }).map((x) => x.textContent), nb: bs.length,
      dehors: f.scrollWidth > f.clientWidth, chevauche: bs.some((x, i) => bs[i + 1] && x.getBoundingClientRect().right > bs[i + 1].getBoundingClientRect().left + 1 && x.getBoundingClientRect().top === bs[i + 1].getBoundingClientRect().top),
      titre: document.querySelector('.morceau-en-cours').offsetWidth, ordre: bs.filter((x) => !x.matches('.morceau-en-cours')).map((x) => x.textContent.trim()).filter(Boolean).join(' ') };
  });
  let m = await mesure();
  dire(m.px >= (vue.width > 1100 ? 16 : large ? 14 : 12), 'légendes de ' + m.px + ' px, ' + m.nb + ' boutons');
  dire(!m.deborde.length && !m.dehors && (!large || !m.chevauche), 'aucune légende coupée, rien ne dépasse ' + m.deborde.join());
  dire(!large || m.titre >= 90, 'titre du morceau : ' + m.titre + ' px');
  if (large) dire(m.ordre === 'Sons Silence Persos Chercher Improviser Combat Rencontre Voyage Journal', 'ordre : ' + m.ordre);
  await photo('ferme');

  // Téléphone : les quatre autres outils derrière « Plus »
  if (!large) {
    const plus = '[data-a="plus"]'; const allume = () => p.$eval(plus, (e) => e.getAttribute('aria-pressed') + e.getAttribute('aria-expanded'));
    const vus = () => p.$$eval('.outils .outil', (x) => x.filter((e) => e.getBoundingClientRect().right <= innerWidth).map((e) => e.textContent.trim()).join(' '));
    dire(await vus() === 'Route Persos Chercher Combat Plus' && await allume() === 'falsefalse', 'une seule rangée, rien de caché : ' + await vus());
    await p.click(plus); dire(await p.$$eval('.plus .outil', (x) => x.map((e) => e.textContent.trim()).join(' ')) === 'Improviser Rencontre Voyage Journal' && await allume() === 'truetrue', '« Plus » ouvre les quatre autres');
    dire(await p.evaluate(() => { const v = document.querySelector('.plus').getBoundingClientRect(); const l = (document.querySelector('.bandeau') || { getBoundingClientRect: () => new DOMRect(1e5, 1e5, 0, 0) }).getBoundingClientRect(); return v.top >= 0 && v.left >= 0 && v.right <= innerWidth && v.bottom <= l.top && [...document.querySelectorAll('.plus .outil')].every((e) => e.scrollWidth <= e.clientWidth && e.offsetHeight >= 44); }), 'volet entier, au-dessus du bandeau'); await photo('plus');
    await p.click(plus); dire(!(await p.$('.plus')), 'un deuxième toucher le ferme');
    await p.click(plus); await p.keyboard.press('Escape'); dire(!(await p.$('.plus')), 'Échap le ferme');
    await p.click(plus); await p.click('.plus [data-p="journal"]'); dire(!(await p.$('.plus')) && await p.isVisible('.p-journal') && await allume() === 'truefalse', 'choisir un outil ferme le volet, « Plus » reste allumé');
    await p.click(plus); await p.mouse.click(195, 560); dire(!(await p.$('.plus')) && await allume() === 'truefalse', 'toucher ailleurs le ferme');
    await p.click(plus); await p.click('.plus [data-p="journal"]'); dire(await allume() === 'falsefalse', 'retour à la scène : « Plus » s\'éteint');
    await p.setViewportSize({ width: 844, height: 390 }); await p.waitForFunction(() => document.querySelectorAll('.outils .outil').length === 8); dire(true, 'téléphone couché : les huit outils sur une rangée');
    await p.setViewportSize(vue); await p.waitForSelector(plus);
  }

  // Le volet
  const volet = () => p.$('.volet');
  await p.click('[data-a="volet"]');
  const place = await p.evaluate(() => { const v = document.querySelector('.volet').getBoundingClientRect(); const f = document.querySelector('footer').getBoundingClientRect(); return v.left >= 0 && v.right <= innerWidth && v.top >= 0 && v.bottom <= f.top; });
  dire(place, 'volet entier à l\'écran, au-dessus du bandeau');
  dire(await p.$$eval('.volet button.vide', (x) => x.length) === 5, 'sans playlist, les cinq ambiances sont pâles'); await photo('vide');
  await p.click('.volet [data-cle="combat"]');
  dire(!(await ouvert()) && await p.evaluate(() => document.activeElement.dataset.cle) === 'combat', 'une ambiance sans playlist mène à sa ligne de réglage');
  // Régler, puis lancer
  const etatDe = (c) => p.textContent('[data-pl="' + c + '"]');
  await p.fill('[data-cle="combat"][data-a="playlist"]', 'https://youtu.be/ccccccccccc?list=PLabcdefghijklmnopqrstuvwxyz012345&si=x'); dire(/^Prête\.$/.test(await etatDe('combat')), 'lien collé : prête');
  await p.fill('[data-cle="calme"][data-a="playlist"]', 'https://www.youtube.com/playlist?list=PLzyxwvutsrqponmlkjihgfedcba012345'); dire(/lancer d'un toucher/.test(await etatDe('calme')), 'lien de playlist seule : l\'appli prévient');
  await p.fill('[data-cle="taverne"][data-a="playlist"]', 'bonjour'); dire(/ne vient pas de YouTube/.test(await etatDe('taverne')), 'mauvais lien : l\'appli le dit');
  await p.fill('[data-cle="taverne"][data-a="playlist"]', ''); dire(await etatDe('taverne') === '', 'champ vidé : rien');
  dire(await p.evaluate(() => [...document.querySelectorAll('.playlists .champ')].every((e) => e.offsetWidth >= 180 && e.offsetHeight >= 44) && document.documentElement.scrollWidth <= innerWidth), 'réglages lisibles, rien ne dépasse'); await photo('playlists');
  dire(await p.evaluate(() => JSON.parse(Coffre.getItem(Canal.memoire + 'campagne')).playlists.combat.includes('PLabc')), 'gardée dans la campagne');
  await p.click('.panneau [data-p="scene"]'); await p.click('[data-a="volet"]'); dire(await p.$$eval('.volet button.vide', (x) => x.length) === 3, 'deux ambiances prêtes'); await photo('ouvert');
  await p.click('.volet [data-cle="combat"]');
  dire(await ouvert() === 'https://www.youtube.com/watch?v=ccccccccccc&list=PLabcdefghijklmnopqrstuvwxyz012345 _blank', 'choisir une ambiance ouvre sa playlist dans YouTube');
  dire(!(await volet()) && /Combat.*dans YouTube/.test(await p.textContent('.morceau-en-cours')), 'le volet se ferme, le bandeau dit ce qui joue'); await photo('en-cours');
  await p.click('main.scene .cue'); dire(/v=aaaaaaaaaaa/.test(await ouvert()) && /Dans YouTube/.test(await p.textContent('.morceau-en-cours')) && await p.$('.cue.joue'), 'un morceau de la scène s\'ouvre aussi dans YouTube');
  await p.click('.silence[data-a="silence"]'); dire(/Silence demandé/.test(await p.textContent('.morceau-en-cours')) && !(await p.$('.cue.joue')), 'Silence');
  await p.click('main.scene .rond >> nth=0'); await p.click('[data-a="annuler"]').catch(() => {}); dire(await p.evaluate(() => !!window.__ecran.camp.playlists.combat), 'annuler ne perd pas les playlists');
  await p.click('[data-a="volet"]'); await p.click('.volet [data-a="youtube"]'); dire(/youtube\.com\/ /.test(await ouvert()), '« YouTube » ouvre YouTube');
  await p.click('[data-a="volet"]'); await p.click('[data-a="volet"]'); dire(!(await volet()), 'un deuxième toucher ferme le volet');
  await p.click('[data-a="volet"]'); await p.click('main.scene button.lien');
  dire(!(await volet()) && await p.textContent('aside.fiche h2') === 'Odile', 'toucher ailleurs ferme le volet, et le geste compte');
  await p.click('[data-a="volet"]'); await p.keyboard.press('Escape'); dire(!(await volet()), 'Échap ferme le volet');
  // Le cas le plus serré : trois ambiances sonores en cours, en plein combat
  await p.click('.outil[data-p="combat"]');
  await p.evaluate(() => { window.Sons.enCours = (id) => ['feu', 'vent', 'pluie'].includes(id); window.dispatchEvent(new Event('offline')); });
  m = await mesure(); dire(!m.deborde.length && !m.dehors && (!large || (!m.chevauche && m.titre >= 60)), 'trois sons en cours : tout tient, titre ' + m.titre + ' px'); await photo('serre');
  dire(!erreurs.length, 'aucune erreur JavaScript ' + erreurs.join(' / '));
  await b.close();
}
// Sur Android, le lien vise l'application YouTube
async function android() {
  const b = await chromium.launch(); const p = await (await b.newContext({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Tablette) Chrome/140' })).newPage(); await p.goto(URL_APPLI);
  const l = await p.evaluate(() => { let h; HTMLAnchorElement.prototype.click = function () { h = this.href; }; Musique.jouer({ video: 'ccccccccccc', liste: 'PLabc_def-ghi', titre: 'x' }); return h; });
  ok(l.startsWith('intent://www.youtube.com/watch?v=ccccccccccc&list=PLabc_def-ghi#Intent;scheme=https;package=com.google.android.youtube;'), 'Android : ' + l.slice(0, 90)); await b.close();
}
(async () => {
  await Promise.all([android(), essai('tablette', { width: 1280, height: 800 }), essai('petite', { width: 1024, height: 700 }), essai('telephone', { width: 390, height: 844 })]);
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon.');
  process.exit(echecs ? 1 : 0);
})();
