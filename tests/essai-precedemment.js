// Essai du « Précédemment » : séances séparées, ouverture à la reprise, cadenas, récit collé, en format tablette et téléphone.
// Usage : PAQUET=/chemin/vers/paquet.json SORTIE=/dossier/captures node tests/essai-precedemment.js [url]
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
async function essai(nom, vue) {
  const ok = (c, m) => { console.log(nom + (c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: vue, hasTouch: true });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  const erreurs = [];
  p.on('pageerror', (e) => erreurs.push(e.message));
  await p.clock.install({ time: new Date('2026-01-10T20:00:00') });
  const photo = (x) => p.screenshot({ path: path.join(SORTIE, nom + '-prec-' + x + '.png') });
  const voir = (s) => p.locator(s).count().then((n) => n > 0);
  const noter = async (t) => { if (!(await voir('#note-rapide'))) await p.click('.outil[data-p="journal"]'); await p.fill('#note-rapide', t); await p.click('[data-a="ajouter-note"]'); };
  const rouvrir = async (heures) => { await p.clock.fastForward(heures * 3600000); await p.reload(); await p.click('.reprendre'); };
  await p.goto(URL_APPLI);
  await p.setInputFiles('input[data-a="importer"]', process.env.PAQUET);
  await p.waitForSelector('.message.ok');
  await p.click('.reprendre');
  ok(!(await voir('.prec')), 'première séance : rien à raconter, la scène s\'ouvre');
  // Première séance : une scène jouée, des notes, deux morts du même groupe
  await p.click('.rond');
  await noter('ils ont payé le péage');
  await p.evaluate(() => { const e = window.__ecran.etat; e.journal.push({ h: '20:05', k: 'Indice', t: 'Scène 1 · Une clé rouillée', s: e.seance.id, sc: 1 }); });
  await noter('SECRET la veuve n\'a pas d\'ombre');
  await p.click('.outil[data-p="combat"]');
  if (await voir('[data-a="combat-creer"]')) { await p.selectOption('[data-a="ajout-n"]', '2').catch(() => p.fill('[data-a="ajout-n"]', '2')); await p.click('[data-a="combat-creer"]'); }
  await p.click('[data-a="cb-fermer"]'); // les cartes, plus tard
  const ids = await p.$$eval('.moins[data-a="force"]', (l) => l.map((e) => e.dataset.id));
  for (const id of ids.slice(0, 2)) for (let i = 0; i < 60; i++) { const f = await p.evaluate((x) => window.__ecran.etat.combat.lignes.find((l) => l.id === x).force, id); if (!f) break; await p.click(`.moins[data-id="${id}"]`); }
  ok(await p.evaluate(() => window.__ecran.etat.journal.filter((l) => l.k === 'Mort').length) === 2, 'deux morts notées au journal');
  await rouvrir(1);
  ok(!(await voir('.prec')) && await voir('.combattants'), 'une heure plus tard : même séance, le combat est toujours là');
  // Préparation après la séance
  await p.click('button.outil[data-p="journal"]'); await p.click('.panneau [data-p="experience"]'); await p.click('.panneau [data-p="bilan"]');
  await p.click('[data-a="prec-preparer"]');
  await p.click('.pt:has-text("SECRET") .verrou');
  ok(await voir('.pt.prive:has-text("SECRET")'), 'le cadenas range la ligne dans « Pour toi seul »');
  await photo('points');
  await p.click('[data-a="prec-recit"]');
  await p.click('[data-a="prec-copier"]');
  const copie = await p.evaluate(() => navigator.clipboard.readText());
  ok(/péage/.test(copie) && /indice : Une clé/.test(copie) && !/SECRET/.test(copie), 'le texte pour l\'IA contient la note et l\'indice, jamais la ligne sous cadenas');
  await photo('prepare');
  await p.click('[data-a="prec-fermer"]');
  ok(await voir('[data-a="copier-bilan"]'), 'retour au bilan');
  await p.click('.outil[data-p="combat"]');
  // Reprise une semaine plus tard
  await rouvrir(24 * 7);
  ok(await voir('.prec') && await voir('.pt:has-text("péage")'), 'une semaine plus tard : le « Précédemment » s\'ouvre tout seul');
  ok(await p.locator('.pt.Mort').count() <= 2 && await voir('.pt.prive:has-text("SECRET")'), 'morts regroupées, cadenas gardé');
  await p.click('[data-a="prec-recit"]');
  await p.fill('#recit', '> *Le pont avait un prix.*\n>\n> *Et la brume se lève.*');
  await p.reload();
  await p.click('.reprendre');
  ok(await voir('.prec') && (await p.locator('.prec .b-lire p').allTextContents()).join('|') === 'Le pont avait un prix.|Et la brume se lève.', 'le récit collé survit à la fermeture et s\'affiche sans les signes Markdown');
  ok(await p.evaluate(() => { const r = document.querySelector('.prec .b-lire').getBoundingClientRect(); const q = document.querySelector('.pt').getBoundingClientRect(); return r.top < q.top; }), 'le récit passe avant les points');
  await photo('recit');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('.prec').scrollWidth <= document.querySelector('.prec').clientWidth), 'rien ne dépasse en largeur');
  if (await voir('[data-a="prec-generique"]')) { await p.click('[data-a="prec-generique"]'); ok(await voir('.prec'), 'le générique se lance sans quitter l\'écran'); }
  await p.click('[data-a="prec-fermer"]');
  ok(!(await voir('.prec')) && await voir('.combattants'), 'un toucher : retour au combat laissé ouvert');
  await rouvrir(1);
  ok(!(await voir('.prec')), 'il ne se rouvre pas pendant la séance');
  await noter('deuxième séance');
  await p.click('[data-a="prec-ouvrir"]');
  ok(await voir('.pt:has-text("péage")') && !(await voir('.pt:has-text("deuxième")')), 'depuis le Journal : la séance d\'avant, sans mélanger celle du jour');
  await p.click('[data-a="prec-fermer"]');
  await rouvrir(48);
  ok(await voir('.pt:has-text("deuxième")') && !(await voir('.pt:has-text("péage")')) && !(await voir('.prec .b-lire')), 'à la séance suivante : seulement la dernière séance, sans l\'ancien récit');
  // Un journal d'une version plus ancienne, sans séance notée
  await p.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.startsWith('ecran-mj/etat/')); window.__ecran.etat = null; const e = JSON.parse(localStorage.getItem(k)); e.journal.forEach((l) => { delete l.s; delete l.sc; }); ['seance', 'recits', 'prec', 'precVu'].forEach((x) => delete e[x]); e.panneau = 'scene'; localStorage.setItem(k, JSON.stringify(e)); });
  await p.reload();
  await p.click('.reprendre');
  ok(await voir('.pt:has-text("péage")'), 'un ancien journal s\'ouvre sans rien perdre');
  await p.click('[data-a="accueil"]').catch(() => {});
  ok(!erreurs.length, 'aucune erreur ' + erreurs.join(' | '));
  await b.close();
}
Promise.all([essai('tablette', { width: 1280, height: 800 }), essai('telephone', { width: 390, height: 844 })])
  .then(() => { console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon.'); process.exit(echecs ? 1 : 0); }, (e) => { console.error(e); process.exit(1); });
