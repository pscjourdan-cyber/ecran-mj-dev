// Essai de la sauvegarde, de la recherche dans le texte, de la fiche dégagée et des changements à la réimportation, avec un épisode inventé.
// Usage : SORTIE=/dossier/captures [PAQUET=/chemin/vers/paquet.json] node tests/confort.js [url]
// Avec PAQUET (privé, jamais dans le dépôt), la sauvegarde et la recherche sont aussi essayées sur un épisode réel.
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };

const long = Array.from({ length: 14 }, (_, i) => `Paragraphe ${i + 1} : la rivière gronde sous les planches.`).join('\n\n');
const paquet = (id) => ({ format: 'ecran-mj/paquet-1', id, episode: id === 'autre' ? 'Autre' : 'Essai', pj: ['Aldric'], notes: [
  { chemin: 'Fiche de route.md', texte: '---\ntype: fiche de route\n---\n# ' + (id === 'autre' ? 'Autre' : 'Essai') + '\n\n**[[1. Le Pont]]** · 15 min\nUn pont.\n\n**[[2. La Nuit]]** · 10 min\nUne nuit.' },
  { chemin: '1. Le Pont.md', texte: '---\ntype: scène\n---\n# 1. Le Pont\n\n[[Odile]] attend.\n\n## Le gué\n### Si : ils aident Odile\n- Elle offre une **clé rouillée** à [[Odile|la vieille]].\n\n### Si : Aldric refuse\n- Elle part.\n\n## Suite\n**Ensuite** → [[2. La Nuit]]' },
  { chemin: '2. La Nuit.md', texte: '---\ntype: scène\n---\n# 2. La Nuit\n\n' + long + '\n\nLa Clé tourne dans la serrure du moulin.\n\n🔒 Le trésor dort sous la meule.\n\n' + long },
  { chemin: 'Odile.md', texte: '---\ntype: pnj\n---\n# Odile\n\n**Voix** : cassée · **Cache** : une lettre\n\n' + long + '\n\nElle boite.' },
] });
const fichier = (nom, o) => ({ name: nom, mimeType: 'application/json', buffer: Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)) });
const texte = async (p, s) => (await p.textContent(s)).replace(/\s+/g, ' ').trim();
const messageAvec = (p, re) => p.waitForFunction((r) => { const m = document.querySelector('.message:not(.attente)'); return m && new RegExp(r).test(m.textContent); }, re.source);

async function essai(nom, vue) {
  console.log('== ' + nom);
  const b = await chromium.launch();
  const ouvrir = async () => {
    const p = await (await b.newContext({ viewport: vue, hasTouch: true, acceptDownloads: true })).newPage();
    p.erreurs = []; p.on('pageerror', (e) => p.erreurs.push(e.message));
    await p.goto(URL_APPLI);
    return p;
  };
  const photo = (p, quoi) => p.screenshot({ path: path.join(SORTIE, nom + '-' + quoi + '.png') });
  const importer = async (p, ...f) => { await p.setInputFiles('input[data-a="importer"]', f); await messageAvec(p, /est importé/); };
  const telecharger = async (p) => { const [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-a="sauvegarder"]')]); return { nom: d.suggestedFilename(), texte: fs.readFileSync(await d.path(), 'utf8') }; };
  const chercher = async (p, q) => { if (!(await p.$('#cherche'))) await p.click('button.outil[data-p="chercher"]'); await p.fill('#cherche', q); return p.$$eval('[data-resultats] .perso', (x) => x.map((e) => e.textContent.replace(/\s+/g, ' ').trim())); };

  let p = await ouvrir();
  ok(!(await p.$('[data-a="sauvegarder"]')), 'rien à sauvegarder sur un appareil vide');
  await importer(p, fichier('e.json', paquet('essai')));
  ok(!/changé|Depuis le dernier/.test(await texte(p, '.message')), 'premier import : pas de comparaison');

  // Réimportation
  await importer(p, fichier('e.json', paquet('essai')));
  ok(/Rien n'a changé depuis/.test(await texte(p, '.message')), 'même épisode : ' + await texte(p, '.message p'));
  const v2 = paquet('essai'); v2.notes[1].texte += '\n\nUne ligne.'; v2.notes[3].texte = v2.notes[3].texte.replace(/\n/g, '\r\n'); v2.notes.push({ chemin: 'Gaspard.md', texte: '---\ntype: pnj\n---\n# Gaspard\n\nUn ami.' });
  await importer(p, fichier('e.json', v2)); await messageAvec(p, /1 nouvelle/);
  ok(/Depuis le dernier import : 1 note modifiée, 1 nouvelle\./.test(await texte(p, '.message')), await texte(p, '.message p'));
  await p.click('.message summary');
  ok((await p.$$eval('.message li', (x) => x.map((e) => e.textContent).join('|'))) === '1. Le Pont · modifiée|Gaspard · nouvelle', 'le détail nomme les notes (fins de ligne Windows ignorées)');
  await photo(p, 'changements');
  await importer(p, fichier('e.json', paquet('essai')), fichier('a.json', paquet('autre')));
  await p.click('.carte-ep >> text="Essai"');

  // Branches
  const br = await p.$$eval('.branche', (x) => x.map((e) => e.textContent.trim()));
  ok(/^S'ils aident/.test(br[0]) && /^Si Aldric/.test(br[1]), 'branches : ' + br.join(' | '));

  // Recherche
  let r = await chercher(p, 'cle');
  ok(r.length === 2 && r.some((x) => /Scène 1.*clé rouillée/.test(x)) && r.some((x) => /Scène 2.*La Clé tourne/.test(x)), 'sans accent ni majuscule : ' + r.join(' | '));
  ok((await chercher(p, 'erru')).join() === '' && (await chercher(p, 'serrure clé')).length === 1, 'en début de mot, et plusieurs mots dans le désordre');
  r = await chercher(p, 'tresor');
  ok(r.length === 1 && /Passage secret/.test(r[0]) && !/meule/.test(r[0]), 'un secret reste caché : ' + r[0]);
  ok((await chercher(p, 'od')).join() === 'Odilepnj', 'deux lettres : les noms seulement');
  r = await chercher(p, 'clé'); await photo(p, 'recherche-texte');
  const journal = () => p.evaluate(() => window.__ecran.etat.journal.length);
  const avant = await journal();
  const vise = () => p.evaluate(() => { const e = document.querySelector('.vise'); if (!e) return null; const r = e.getBoundingClientRect(); return { t: e.textContent.trim().slice(0, 40), visible: r.top >= 0 && r.bottom <= innerHeight }; });
  await p.click('[data-resultats] .perso >> text=rouillée');
  let v = await vise();
  ok(v && v.visible && /S'ils aident/.test(v.t) && await journal() === avant, 'passage dans une branche fermée : mène à la branche, sans rien noter');
  await chercher(p, 'serrure'); await p.click('[data-resultats] .perso');
  v = await vise();
  ok(v && v.visible && /La Clé tourne/.test(v.t), 'passage d\'une autre scène : elle s\'ouvre au bon endroit');
  await photo(p, 'passage');
  await chercher(p, 'boite'); await p.click('[data-resultats] .perso');
  v = await vise(); ok(v && v.visible && /Elle boite/.test(v.t), 'passage d\'une fiche : elle s\'ouvre au bon endroit');

  // Fiche dégagée : ni le texte ni « Fermer » ne passent sous le bandeau, dans les quatre usages de la colonne
  const libre = () => p.evaluate(() => { const l = (document.querySelector('.bandeau') || { getBoundingClientRect: () => new DOMRect(1e5, 1e5, 0, 0) }).getBoundingClientRect(); const s = (q) => document.querySelector(q).getBoundingClientRect(); const c = s('.fiche-corps'); const f = s('.fiche-pied .btn'); return c.bottom <= l.top && f.bottom <= l.top && f.width >= 90 && c.height > 200; });
  ok(await libre(), 'fiche : rien sous le bandeau'); await photo(p, 'fiche-degagee');
  for (const q of ['pnj', 'persos', 'chercher']) { await p.click('button.outil[data-p="' + q + '"]'); ok(await libre(), q + ' : rien sous le bandeau'); await photo(p, 'colonne-' + q); }
  await p.click('.fiche-pied [data-a="fermer-fiche"]');
  ok(!(await p.$('aside.fiche')), '« Fermer » ferme la colonne');

  // Sauvegarde, puis tablette neuve
  await p.click('button.outil[data-p="journal"]'); await p.fill('#note-rapide', 'Avant la panne'); await p.click('[data-a="ajouter-note"]');
  await p.click('.panneau [data-p="experience"]'); await p.click('.panneau [data-p="bilan"]');
  const s = await telecharger(p);
  ok(/^ecran-mj-sauvegarde-\d{4}-\d\d-\d\d-\d\dh\d\d\.json$/.test(s.nom) && /téléchargements/.test(await texte(p, '.panneau .message')), 'depuis la fin de séance : ' + s.nom);
  const n = await ouvrir();
  await n.setInputFiles('input[data-a="importer-sauvegarde"]', fichier(s.nom, s.texte));
  await messageAvec(n, /Restaurer la sauvegarde/);
  ok(await n.evaluate(() => !localStorage.getItem('ecran-mj/paquets')), 'rien ne change avant la confirmation');
  await n.click('[data-a="restaurer-oui"]'); await messageAvec(n, /restaurée : 2 épisodes/);
  await photo(n, 'restauree');
  await n.click('.reprendre'); await n.click('button.outil[data-p="journal"]');
  ok(/Avant la panne/.test(await texte(n, '.journal')) && await n.evaluate(() => window.__ecran.etat.scene) === await p.evaluate(() => window.__ecran.etat.scene), 'tablette neuve : même scène, même journal');

  // Restaurer par-dessus une séance plus récente
  await p.click('.panneau [data-p="journal"]'); await p.click('.panneau [data-p="scene"]'); await p.click('button.outil[data-p="journal"]'); await p.fill('#note-rapide', 'Après la sauvegarde'); await p.click('[data-a="ajouter-note"]');
  await p.goto(URL_APPLI);
  await importer(p, fichier('t.json', Object.assign(paquet('trois'), { episode: 'Trois' })));
  await p.setInputFiles('input[data-a="importer-sauvegarde"]', fichier(s.nom, s.texte)); await messageAvec(p, /Restaurer la sauvegarde/);
  ok(/tu as joué depuis/.test(await texte(p, '.message')), 'séance plus récente : l\'appli prévient'); await photo(p, 'restaurer');
  await p.click('[data-a="restaurer-non"]');
  ok(await p.evaluate(() => /Après la sauvegarde/.test(localStorage.getItem('ecran-mj/etat/essai'))), '« Ne rien changer » ne change rien');
  await p.setInputFiles('input[data-a="importer"]', fichier(s.nom, s.texte)); await messageAvec(p, /Restaurer la sauvegarde/);
  await p.click('[data-a="restaurer-oui"]'); await messageAvec(p, /restaurée/);
  ok(await p.evaluate(() => { const e = localStorage.getItem('ecran-mj/etat/essai'); return /Avant la panne/.test(e) && !/Après la sauvegarde/.test(e) && JSON.parse(localStorage.getItem('ecran-mj/paquets')).map((x) => x.id).sort().join() === 'autre,essai,trois'; }), 'épisodes remis comme avant, l\'épisode absent de la sauvegarde est gardé');

  // Fichiers abîmés et mémoire pleine
  const refus = async (quoi, t, re) => { await p.goto(URL_APPLI); const a = await p.evaluate(() => JSON.stringify(localStorage)); await p.setInputFiles('input[data-a="importer-sauvegarde"]', fichier('x.json', t)); await p.waitForSelector('.message.alerte'); const m = await texte(p, '.message'); ok(re.test(m) && a === await p.evaluate(() => JSON.stringify(localStorage)), quoi + ' : ' + m); };
  await refus('sauvegarde coupée', s.texte.slice(0, 900), /incomplet ou abîmé/);
  const sansNotes = JSON.parse(s.texte); delete sansNotes.donnees['ecran-mj/paquet/essai'];
  await refus('épisode absent de la sauvegarde', JSON.stringify(sansNotes), /incomplète ou abîmée/);
  await refus('version future', JSON.stringify(Object.assign(JSON.parse(s.texte), { format: 'ecran-mj/sauvegarde-9' })), /plus récente/);
  await p.goto(URL_APPLI);
  await p.setInputFiles('input[data-a="importer-sauvegarde"]', fichier(s.nom, s.texte)); await messageAvec(p, /Restaurer la sauvegarde/);
  const intact = await p.evaluate(() => { const a = JSON.stringify(Object.entries(localStorage).sort()); const f = Storage.prototype.setItem; let k = 0; Storage.prototype.setItem = function (...x) { if (++k === 3) throw new DOMException('plein', 'QuotaExceededError'); return f.apply(this, x); }; document.querySelector('[data-a="restaurer-oui"]').click(); Storage.prototype.setItem = f; return a === JSON.stringify(Object.entries(localStorage).sort()); });
  ok(intact && /mémoire de l'appareil pleine/.test(await texte(p, '.message')), 'mémoire pleine en route : tout est remis en place');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne déborde en largeur');
  ok(!p.erreurs.length && !n.erreurs.length, 'aucune erreur JavaScript ' + p.erreurs.concat(n.erreurs).join(' / '));

  if (process.env.PAQUET) {
    p = await ouvrir(); await importer(p, fichier('r.json', fs.readFileSync(process.env.PAQUET, 'utf8')));
    await p.click('.reprendre');
    const t0 = Date.now(); r = await chercher(p, 'promesse'); console.log('  · réel : « promesse », ' + r.length + ' résultats en ' + (Date.now() - t0) + ' ms');
    ok(r.length > 1, 'réel : la recherche lit le texte'); await photo(p, 'reel-recherche');
    await p.goto(URL_APPLI); const sr = await telecharger(p);
    const q = await ouvrir(); await q.setInputFiles('input[data-a="importer-sauvegarde"]', fichier(sr.nom, sr.texte)); await messageAvec(q, /Restaurer/); await q.click('[data-a="restaurer-oui"]'); await messageAvec(q, /restaurée/);
    ok(await q.evaluate(() => { const [e] = JSON.parse(localStorage.getItem('ecran-mj/paquets')); return localStorage.getItem('ecran-mj/paquet/' + e.id); }) === await p.evaluate(() => { const [e] = JSON.parse(localStorage.getItem('ecran-mj/paquets')); return localStorage.getItem('ecran-mj/paquet/' + e.id); }), 'réel : épisode identique après restauration');
  }
  await b.close();
}
(async () => {
  await Promise.all([essai('tablette', { width: 1280, height: 800 }), essai('telephone', { width: 390, height: 844 })]);
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon.');
  process.exit(echecs ? 1 : 0);
})();
