// Essai du calendrier : règles, date, temps qui passe, échéances, fêtes, journaux de tous les épisodes, recherche. Campagne inventée.
// Usage : SORTIE=/dossier/captures node tests/calendrier.js [url]
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
const C = require('../js/calendrier.js');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
const n = (c, t) => ({ chemin: c + '.md', texte: t });
const episode = (id, titre) => ({ format: 'ecran-mj/paquet-1', id, episode: titre, pj: ['Aldric', 'Brune', 'Corentin', 'Dalva'], cree: '2026-01-01', notes: [
  n('Route', `---\ntype: fiche de route\n---\n# ${titre}\n\n**[[1. Le Pont]]** · 15 min\nUn.`), n('1. Le Pont', '---\ntype: scène\n---\n# 1. Le Pont\n\nIl pleut.')] });

// Règles, sans navigateur
const durees = C.FETES.map((f, i) => C.duree(i));
ok(durees.every((d) => d === 45 || d === 46) && durees.reduce((a, b) => a + b) === 365, 'huit périodes de 45 ou 46 jours, 365 en tout');
const cal = C.neuf(); let juste = true;
for (const j of [1, 47, 400]) C.FETES.forEach((f, i) => { for (const k of [1, 20, C.duree(i)]) { C.regler(cal, j, i, k); const d = C.date(cal, j); if (d.i !== i || d.n !== k) juste = false; } });
ok(juste, 'régler la date puis la relire donne la même');
C.regler(cal, 47, 4, 44); const f = C.fetes(cal, 47, 47 + 364);
ok(f.length === 8 && f[0].t === 'Jour des Moissons' && f[0].j === 50 && C.phrase(cal, 47) === 'Jour des Moissons dans 3 jours', 'huit fêtes en un an, la prochaine dans 3 jours');
C.decaler(cal, f[0].cle, -1); ok(C.fetes(cal, 47, 60)[0].j === 49 && C.fetes(cal, 47, 49 + 370).filter((x) => x.cle % 8 === 5)[1].j === 50 + 365, 'une fête décalée ne change pas celle de l\'an prochain');
let suite = true; for (let j = 1; j < 1200; j++) { const a = C.date(cal, j); const b = C.date(cal, j + 1); if (!(b.i === a.i ? b.n === a.n + 1 : b.n === 1 && b.i === (a.i + 1) % 8)) suite = false; } ok(suite, 'trois ans de jours se suivent sans trou');
ok(C.trouver('Odile et ÉLODIE, cœur', 'elodie').join('|') === 'Odile et |ÉLODIE|, cœur' && C.trouver('Odile', 'x') === null, 'recherche sans accents ni majuscules');
const v = C.venir(cal, [{ id: 'a', s: 'guerison', reste: 49, pj: 'Dalva', nom: 'côtes' }, { id: 'b', s: 'danger', unite: 'round', reste: 3, pj: 'Brune', nom: 'gorge' }], 47, 47, 52);
ok(v[0].k === 'Danger' && v.find((x) => x.k === 'Guérison').j === 50, 'blessures : 49 heures finissent au troisième jour, un danger en rounds est immédiat');

async function essai(nom, vue) {
  const large = vue.width >= 1000; const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: vue, hasTouch: true })).newPage(); p.setDefaultTimeout(6000);
  const dire = (c, m) => ok(c, nom + ' · ' + m); const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
  const photo = (q) => p.screenshot({ path: path.join(SORTIE, nom + '-calendrier-' + q + '.png') });
  const camp = () => p.evaluate(() => JSON.parse(localStorage.getItem('ecran-mj/campagne')));
  const texte = (q) => p.textContent(q); const act = (a, q) => p.click(`[data-a="${a}"]${q || ''}`);
  const place = async (quoi) => {
    const mal = await p.evaluate(() => {
      const l = (document.querySelector('.bandeau') || { getBoundingClientRect: () => new DOMRect(1e5, 1e5, 0, 0) }).getBoundingClientRect(); const c = document.querySelector('.cal-cote'); const bas = c && innerWidth >= 1000 ? c.getBoundingClientRect().bottom : Infinity;
      return [...document.querySelectorAll('.cal button, .cal-cherche input, .cal-notes button, .camp-tete button, .cal-bande')].map((e) => [e, e.getBoundingClientRect()])
        .filter(([, q]) => q.height < 44 || q.right > innerWidth + 1 || (l.width && innerWidth >= 1000 && document.querySelector('.seance') && q.right > l.left && Math.min(q.bottom, bas) > l.top && q.top < Math.min(l.bottom, bas))).map(([e, q]) => e.textContent.trim() + ' ' + Math.round(q.width) + '×' + Math.round(q.height));
    });
    dire(!mal.length && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), quoi + ' : rien ne dépasse ni ne passe sous le bandeau ' + mal.join(' | '));
  };
  const importer = async (e) => { await p.setInputFiles('input[data-a="importer"]', { name: 'e.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(e)) }); await p.waitForSelector('.reprendre'); };
  const accueil = async () => { if (!large) await p.click('.outil[data-p="route"]'); await p.click('nav.route [data-a="accueil"]'); await p.waitForSelector('.accueil'); };
  const onglet = async (q) => { if (!(await p.$('.seance .camp-tete'))) await p.click('.outil[data-p="journal"]'); await p.click(`.camp-tete [data-p="${q}"]`); };

  await p.goto(URL_APPLI); await importer(episode('un', 'Le Bac de Combe-Noire')); await p.click('.reprendre');
  dire(!(await p.$('.cal-bande')), 'sans date réglée, rien de plus dans la scène');
  await onglet('journal'); await p.fill('#note-rapide', 'Odile, la passeuse, prête une lanterne'); await act('ajouter-note'); dire(/\d+:\d\d/.test(await texte('.jl .h')), 'sans date, la ligne garde son heure');
  // Régler la date
  await onglet('calendrier'); dire(/Où en est ta campagne/.test(await texte('.cal')), 'la première fois, l\'appli demande la date'); await place('régler'); await photo('regler');
  await act('cal-periode', '[data-v="4"]'); for (let i = 0; i < 8; i++) await act('cal-jour', '[data-d="5"]'); for (let i = 0; i < 3; i++) await act('cal-jour', '[data-d="1"]'); await p.fill('#cal-num', '47'); await act('cal-regler');
  let c = await camp(); dire(c.voyage.jour === 47 && c.voyage.saison === 1 && /Jour des Moissons dans 3 jours/.test(await texte('.cal-cote')) && /jour 44/.test(await texte('.cal-roue')), 'jour 47, 44e jour du déclin de l\'été, fête dans 3 jours, saison du voyage réglée');
  // Échéance et blessure
  await act('cal-vue', '[data-v="ech"]'); await p.type('[data-a="cal-ech"]', 'Ravel attend leur réponse'); await act('cal-n', '[data-v="3"]'); dire(await p.inputValue('[data-a="cal-ech"]') === 'Ravel attend leur réponse', 'le texte reste quand on choisit le délai'); await place('échéance'); await act('cal-ajouter');
  await p.evaluate(() => { const e = window.__ecran; e.camp.blessures.push({ id: 'd', pj: 'Dalva', nom: 'Côtes cassées', effet: '', s: 'guerison', reste: 120, de: 1, essais: [] }, { id: 'e', pj: 'Brune', nom: 'Veine tranchée', effet: '', s: 'danger', unite: 'jour', reste: 48, de: 1, essais: [] }); });
  await act('cal-vue', '[data-v=""]').catch(() => {}); await onglet('calendrier'); await photo('roue'); await place('la roue');
  dire(/dans 3 jRavel/.test((await texte('.cal-cote')).replace(/\s*\n\s*/g, '')) && /Dalva : Côtes/.test(await texte('.cal-cote')), 'échéance et guérison dans « À venir »');
  await act('cal-ouvrir', ' >> nth=0'); await p.fill('[data-a="cal-nom"]', 'La Saint-Blé'); await p.press('[data-a="cal-nom"]', 'Enter'); dire(/La Saint-Blé dans 3 jours/.test(await texte('.cal-cote')), 'une fête change de nom');
  await p.click('.cal-plus [data-d="1"]'); dire(/La Saint-Blé dans 4 jours/.test(await texte('.cal-cote')), 'une fête se décale'); await place('fête ouverte');
  // Le temps passe
  await act('cal-vue', '[data-v="temps"]'); dire(/Ravel/.test(await texte('.cal-cote')) && /Brune : Veine/.test(await texte('.cal-cote')), 'on voit avant ce qui va arriver'); await place('passer du temps'); await photo('temps');
  await act('cal-passer'); c = await camp(); await photo('passe');
  dire(c.voyage.jour === 54 && c.blessures[0].s === 'fin' && c.blessures[1].reste === 0 && c.blessures[1].s === 'danger', 'sept jours : Dalva guérit, Brune attend ta décision');
  const j = await p.evaluate(() => window.__ecran.etat.journal.map((l) => l.j + ' ' + l.k + ' ' + l.t)); dire(['50 Échéance Ravel attend leur réponse', '51 Fête La Saint-Blé'].every((x) => j.includes(x)) && j.some((x) => /^52 Blessure Dalva/.test(x)), 'chaque ligne du journal porte son jour ' + j.join(' / '));
  dire(c.voyage.saison === 2, 'la saison du voyage a suivi');
  await act('annuler', ' >> visible=true >> nth=0'); c = await camp(); dire(c.voyage.jour === 47 && c.blessures[0].s === 'guerison', 'annuler ramène tout');
  // Dans la scène et en voyage
  await p.click('.camp-tete [data-p="scene"]'); dire(/Déclin de l'été, jour 44/.test(await texte('.cal-bande')) && /dans 3 j/.test(await texte('.cal-bande')), 'la date et la prochaine chose sont en haut de la scène'); await place('scène'); await photo('scene');
  await p.click('.cal-bande'); dire(!!(await p.$('.cal-roue')), 'la ligne ouvre le calendrier');
  await p.click('.outil[data-p="voyage"]'); dire(/Jour 47 · Été/.test(await texte('.vo-date')) && !(await p.$('[data-a="vo-jour"]')), 'en voyage, la même date');
  // Un autre épisode, un autre soir
  await p.evaluate(() => { const k = 'ecran-mj/etat/un'; const e = window.__ecran.etat; e.journal.forEach((l) => { l.s = new Date(2026, 8, 27, 21).getTime(); }); e.seance = { id: e.journal[0].s, fin: e.journal[0].s }; localStorage.setItem(k, JSON.stringify(e)); });
  await accueil(); await importer(episode('deux', 'Le Moulin noyé')); await p.click('[data-a="ouvrir"][data-id="deux"]:not(.reprendre)'); if (await p.$('[data-a="prec-fermer"]')) await p.click('[data-a="prec-fermer"]');
  await onglet('journal'); await p.fill('#note-rapide', 'Odile réclame sa lanterne'); await act('ajouter-note'); await photo('journal'); await place('journal');
  let t = await texte('[data-chronique]'); dire(t.indexOf('Le Moulin noyé') >= 0 && t.indexOf('Le Moulin noyé') < t.indexOf('Le Bac de Combe-Noire') && /27 septembre 2026/.test(t) && /Jour 47/.test(t), 'les deux épisodes à la suite, le plus récent d\'abord');
  await p.type('[data-a="cal-q"]', 'ODILE'); t = await texte('[data-chronique]'); dire(await p.inputValue('[data-a="cal-q"]') === 'ODILE' && /2 lignes dans tous les épisodes/.test(t) && (await p.$$('.jl mark')).length === 2, 'un nom retrouvé dans les deux'); await photo('cherche');
  await p.fill('[data-a="cal-q"]', 'zzz<b>'); dire(/Rien dans les journaux/.test(await texte('[data-chronique]')), 'nom absent : l\'appli le dit');
  await p.evaluate(() => { const c = window.__ecran.camp; c.cal.ech = []; c.blessures = []; c.voyage.jour = 60; }); await p.click('.camp-tete [data-p="scene"]'); dire(/Montée de l'automne, jour 11.*Bascule de l'automne.*dans 35 j/.test((await texte('.cal-bande')).replace(/\s+/g, ' ')), 'même quand rien ne presse, la date reste affichée'); await photo('scene-loin');
  await p.evaluate(() => { const c = window.__ecran.camp; c.voyage.jour = 47; c.cal.ech = [{ id: 'z', j: 50, t: 'Ravel' }]; }); await onglet('journal');
  // Hors séance, puis épisode supprimé
  await accueil(); await p.click('[data-a="campagne"]'); await act('cal-page', '[data-v="calendrier"]'); await place('hors séance'); await act('cal-vue', '[data-v="temps"]'); await act('cal-n', '[data-v="1"]'); await act('cal-passer'); c = await camp(); dire(c.voyage.jour === 48 && c.entre[0].t === 'Un jour passe', 'hors séance, un jour passe et se note'); await photo('accueil');
  await act('cal-page', '[data-v="journal"]'); dire(/Entre deux séances/.test(await texte('[data-chronique]')) && /Odile, la passeuse/.test(await texte('[data-chronique]')), 'hors séance, tous les journaux se lisent');
  await p.click('.camp-tete [data-a="accueil"]'); for (let i = 0; i < 2; i++) await p.click('[data-a="supprimer"][data-id="un"]'); await p.click('[data-a="campagne"]'); await act('cal-page', '[data-v="journal"]'); dire(/Le Bac de Combe-Noire/.test(await texte('[data-chronique]')), 'un épisode supprimé garde son journal');
  await p.reload(); c = await camp(); dire(c.voyage.jour === 48 && c.cal.ech.length === 1 && c.journaux.length === 1, 'tout est là après fermeture');
  dire(!erreurs.length, 'aucune erreur ' + erreurs.join(' | ')); await b.close();
}
(async () => {
  await Promise.all([['tablette', 1280, 800], ['petite', 1024, 700], ['portrait', 800, 1280], ['telephone', 390, 844]].map(([nom, width, height]) => essai(nom, { width, height }).catch((e) => ok(false, nom + ' : ' + e.message.split('\n').slice(0, 6).join(' ')))));
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
