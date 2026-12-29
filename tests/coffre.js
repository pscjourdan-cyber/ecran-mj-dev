// Le coffre en ligne : branchement, deux appareils, coupure d'Internet, copie de secours, images, clé refusée.
// GitHub est remplacé par un faux serveur en mémoire (mêmes adresses, mêmes codes, mêmes empreintes). Épisodes inventés.
// Usage : node tests/coffre.js [adresse]   (CAPTURES=<dossier> pour garder des images)
const { chromium } = require('./navigateur');
const crypto = require('crypto'); const zlib = require('zlib');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/';
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };
const sha = (t, b) => { b = Buffer.isBuffer(b) ? b : Buffer.from(b); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from(`${t} ${b.length}\0`), b])).digest('hex'); };

// ---------- Faux GitHub ----------
function fauxGitHub() {
  const g = { cree: true, prive: true, cles: new Set(['cle-tel', 'cle-tab']), lecture: new Set(['cle-lecture']), blobs: new Map(), arbres: new Map(), commits: new Map(), tete: null, envois: 0, coupes: new Set(), inconnues: [] };
  g.fichiers = () => (g.tete ? g.arbres.get(g.commits.get(g.tete).tree) : new Map());
  g.lire = (p) => { const s = g.fichiers().get(p); return s ? g.blobs.get(s).toString() : null; };
  const blob = (b) => { const s = sha('blob', b); g.blobs.set(s, Buffer.from(b)); return s; };
  const commit = (m, parents) => { const a = sha('tree', JSON.stringify([...m].sort())); g.arbres.set(a, m); const c = sha('commit', a + parents + Math.random()); g.commits.set(c, { tree: a, parents }); return [c, a]; };
  g.modifier = (p, texte) => { const m = new Map(g.fichiers()); m.set(p, blob(texte)); g.tete = commit(m, [g.tete])[0]; };
  g.repondre = (q) => {
    const u = new URL(q.url()); const m = q.method(); const cle = (q.headers().authorization || '').replace('Bearer ', ''); const c = q.postData() ? JSON.parse(q.postData()) : null;
    const lit = g.cles.has(cle) || g.lecture.has(cle);
    if (!lit) return [401, { message: 'Bad credentials' }];
    if (u.pathname === '/user') return [200, { login: 'pascal-essai' }];
    const R = '/repos/pascal-essai/ecran-mj-donnees'; if (!u.pathname.startsWith(R) || !g.cree) return [404, { message: 'Not Found' }];
    const p = u.pathname.slice(R.length);
    if (p === '') return [200, { private: g.prive, default_branch: 'main' }];
    if (m !== 'GET' && !g.cles.has(cle)) return [403, { message: 'Resource not accessible by personal access token' }];
    if (m === 'PUT' && p === '/contents/LISEZMOI.md') { g.tete = commit(new Map([['LISEZMOI.md', blob(Buffer.from(c.content, 'base64'))]]), [])[0]; return [201, {}]; }
    if (!g.tete) return [409, { message: 'Git Repository is empty.' }];
    if (p === '/git/ref/heads/main') return [200, { object: { sha: g.tete } }];
    let x;
    if ((x = /^\/git\/commits\/(\w+)$/.exec(p)) && m === 'GET') return [200, { tree: { sha: g.commits.get(x[1]).tree } }];
    if ((x = /^\/git\/trees\/(\w+)$/.exec(p)) && m === 'GET') return [200, { truncated: false, tree: [...g.arbres.get(x[1])].map(([path, s]) => ({ path, type: 'blob', sha: s })) }];
    if ((x = /^\/git\/blobs\/(\w+)$/.exec(p)) && m === 'GET') return g.blobs.has(x[1]) ? [200, g.blobs.get(x[1])] : [404, {}];
    if (p === '/git/blobs') return [201, { sha: blob(Buffer.from(c.content, c.encoding === 'base64' ? 'base64' : 'utf8')) }];
    if (p === '/git/trees') {
      const n = new Map(g.arbres.get(c.base_tree));
      for (const e of c.tree) { if (e.sha === null) { if (!n.has(e.path)) return [422, { message: 'GitRPC::BadObjectState' }]; n.delete(e.path); } else if (e.content != null) n.set(e.path, blob(e.content)); else { if (!g.blobs.has(e.sha)) return [422, { message: 'sha invalide' }]; n.set(e.path, e.sha); } }
      const a = sha('tree', JSON.stringify([...n].sort())); g.arbres.set(a, n); return [201, { sha: a }];
    }
    if (p === '/git/commits') { const s = sha('commit', JSON.stringify(c) + Math.random()); g.commits.set(s, { tree: c.tree, parents: c.parents }); return [201, { sha: s }]; }
    if (p === '/git/refs/heads/main' && m === 'PATCH') { if (!g.commits.get(c.sha).parents.includes(g.tete)) return [422, { message: 'Update is not a fast forward' }]; g.tete = c.sha; g.envois++; return [200, { object: { sha: c.sha } }]; }
    g.inconnues.push(m + ' ' + p); return [404, {}];
  };
  return g;
}

// ---------- Épisode inventé ----------
const crcs = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcs[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function png(r, v, b) { // 40 × 30, une couleur
  const bloc = (t, d) => { const x = Buffer.concat([Buffer.from(t), d]); const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const k = Buffer.alloc(4); k.writeUInt32BE(crc(x)); return Buffer.concat([l, x, k]); };
  const e = Buffer.alloc(13); e.writeUInt32BE(40, 0); e.writeUInt32BE(30, 4); e[8] = 8; e[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', e), bloc('IDAT', zlib.deflateSync(Buffer.concat(Array.from({ length: 30 }, () => Buffer.concat([Buffer.from([0]), Buffer.concat(Array(40).fill(Buffer.from([r, v, b])))]))))), bloc('IEND', Buffer.alloc(0))]);
}
const notes = (titre, plus) => [
  { name: 'Route.md', mimeType: 'text/markdown', buffer: Buffer.from(`---\ntype: fiche de route\n---\n# ${titre}\n\n**[[1. Le Pont]]** · 15 min\nUn.\n\n**[[2. La Nuit]]** · 20 min\nDeux.`) },
  { name: '1. Le Pont.md', mimeType: 'text/markdown', buffer: Buffer.from('---\ntype: scène\n---\n# 1. Le Pont\n\n**Où** : le vieux pont\n\n> *Le pont s\'arrête net.*\n\n![[plan.png]]\n\n' + (plus || '')) },
  { name: '2. La Nuit.md', mimeType: 'text/markdown', buffer: Buffer.from('---\ntype: scène\n---\n# 2. La Nuit\n\nIl fait froid.') },
];
const image = { name: 'plan.png', mimeType: 'image/png', buffer: png(180, 40, 40) };
const TEL = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, screen: { width: 390, height: 844 } };
const TAB = { viewport: { width: 1280, height: 800 }, hasTouch: true, isMobile: true, screen: { width: 1280, height: 800 } };

(async () => {
  const b = await chromium.launch(); const g = fauxGitHub(); const erreurs = [];
  const appareil = async (o) => {
    const c = await b.newContext(o); c.coupe = false;
    await c.route('https://api.github.com/**', async (r) => {
      if (c.coupe) return r.abort();
      const [s, corps] = g.repondre(r.request()); const brut = Buffer.isBuffer(corps);
      return r.fulfill({ status: s, headers: { 'access-control-allow-origin': '*', 'content-type': brut ? 'application/octet-stream' : 'application/json' }, body: brut ? corps : JSON.stringify(corps) });
    });
    const p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', (e) => erreurs.push(e.message)); p.on('dialog', (d) => d.accept()); p.ctx = c;
    p.couper = async (oui) => { c.coupe = oui; await c.setOffline(oui); };
    return p;
  };
  const photo = async (p, nom) => { if (process.env.CAPTURES) await p.screenshot({ path: `${process.env.CAPTURES}/${nom}.png` }); };
  const cles = (p) => p.evaluate(() => Object.keys(localStorage).filter((k) => !/\/(local\/|volumes-sons)/.test(k)));
  const nbImages = (p) => p.evaluate(async () => (await window.Images.exporter()).length);
  const vider = (p) => p.waitForFunction(() => !window.Coffre.enAttente() && !window.Coffre.etat.envoi && window.Coffre.etat.ok);
  const envoyer = async (p) => { await p.evaluate(() => window.Coffre.accorder().catch(() => {})); };
  const noter = async (p, t) => { if (!(await p.isVisible('#note-rapide'))) await p.click('.outil[data-p="journal"]'); await p.fill('#note-rapide', t); await p.click('[data-a="ajouter-note"]'); };
  const brancher = async (p, cle) => { await p.fill('#cle-coffre', cle); await p.click('.etape [data-a="brancher"]'); };
  const accueil = async (p) => { if (!(await p.isVisible('.accueil-lien'))) await p.click('.outil[data-p="route"]'); await p.click('.accueil-lien'); };
  const etat = (id) => JSON.parse(g.lire('dev/etat/' + id + '.json') || 'null');

  console.log('Première fois, sur un téléphone qui a déjà un épisode');
  const tel = await appareil(TEL);
  await tel.goto(URL_APPLI + '?local'); await tel.setInputFiles('input[data-a="importer"]', [...notes('Le Moulin'), image]); await tel.waitForSelector('.reprendre[data-id="le-moulin"]');
  await tel.click('.reprendre'); await noter(tel, 'Avant le coffre'); await accueil(tel);
  await tel.click('[data-a="vers-coffre"]'); await photo(tel, 'tel-premiere-fois');
  ok(/L'épisode de cet appareil/.test(await tel.textContent('.intro')), 'il annonce ce qui sera envoyé');
  const lien = await tel.getAttribute('.etape a', 'href'); ok(/name=ecran-mj-donnees&visibility=private/.test(lien), 'le lien crée un dépôt privé');
  const refus = async (cle, re, quoi) => { const avant = await tel.evaluate(() => JSON.stringify(localStorage)); await brancher(tel, cle); await tel.waitForSelector('.message.alerte'); await tel.waitForSelector('.etape button:not([disabled])'); ok(re.test(await tel.textContent('.message')) && await tel.evaluate(() => JSON.stringify(localStorage)) === avant, quoi); };
  await refus('fausse', /pas acceptée/, 'clé fausse : refusée, rien ne change');
  g.cree = false; await refus('cle-tel', /n'ouvre pas le coffre/, 'coffre pas créé : expliqué, rien ne change');
  g.cree = true; g.prive = false; await refus('cle-tel', /public/, 'coffre public : refusé, rien ne change');
  g.prive = true; await refus('cle-lecture', /pas d'écrire/, 'clé sans droit d\'écrire : refusée, rien ne change');
  ok(!g.tete, 'rien n\'a été envoyé jusque-là');
  await brancher(tel, 'cle-tel'); await tel.waitForSelector('[data-coffre]');
  ok(/rangé/.test(await tel.textContent('.message')), 'coffre neuf ouvert, épisode rangé');
  ok(etat('le-moulin').journal.some((l) => l.t === 'Avant le coffre') && !!g.lire('dev/campagne.json') && !!g.lire('dev/images/le-moulin.json'), 'séance, journal, campagne et image sont dans le coffre');
  ok((await cles(tel)).length === 0 && await nbImages(tel) === 0, 'plus aucune note ni image sur le téléphone');
  await photo(tel, 'tel-accueil');
  await tel.reload(); await tel.waitForSelector('.reprendre[data-id="le-moulin"]'); ok(true, 'après fermeture, l\'épisode revient du coffre');

  console.log('Deuxième appareil : la tablette');
  const tab = await appareil(TAB);
  await tab.goto(URL_APPLI); await photo(tab, 'tab-premiere-fois'); await brancher(tab, 'cle-tab'); await tab.waitForSelector('.reprendre[data-id="le-moulin"]');
  ok(/2 scènes/.test(await tab.textContent('.carte-ep')), 'la tablette voit l\'épisode importé sur le téléphone');
  await tab.click('.reprendre'); await tab.waitForSelector('.seance'); await tab.waitForFunction(() => window.__ecran.imagesLues && Object.keys(window.__ecran.images).length === 1);
  ok(await tab.evaluate(async () => { const [x] = await window.Images.lister('le-moulin'); return (await createImageBitmap(x.blob)).width === 40; }), 'l\'image arrive entière');
  ok(await tab.evaluate(() => window.__ecran.etat.journal.some((l) => l.t === 'Avant le coffre')), 'le journal du téléphone est là');
  ok((await cles(tab)).some((k) => /secours\/paquet\/le-moulin/.test(k)) && !(await tab.$('.pastille-coffre')), 'une copie de secours existe, sans pastille quand tout va bien');
  await noter(tab, 'Sur la tablette'); await envoyer(tab); await vider(tab); ok(etat('le-moulin').journal.some((l) => l.t === 'Sur la tablette'), 'une note de la tablette part dans le coffre');

  await tab.click('.outil[data-p="journal"]').catch(() => {}); if (!(await tab.isVisible('#note-rapide'))) await tab.click('.outil[data-p="journal"]');
  await tab.fill('#note-rapide', 'En train d\'écrire'); await tab.evaluate(() => { window.dispatchEvent(new Event('online')); }); await tab.waitForTimeout(600); ok(await tab.inputValue('#note-rapide') === 'En train d\'écrire', 'une note en cours de frappe n\'est pas effacée par le réseau'); await tab.fill('#note-rapide', '');

  console.log('Séance ouverte ailleurs');
  await tel.reload(); await tel.waitForSelector('.reprendre');
  ok(/ouvert sur la tablette/.test(await tel.textContent('.message')) && /Continuer ici/.test(await tel.textContent('.reprendre')), 'le téléphone dit que la tablette joue'); await photo(tel, 'tel-ailleurs');
  await tel.click('.carte-ep'); await tel.waitForSelector('[data-a="forcer"]'); ok(!(await tel.$('.seance')), 'par la liste aussi, il demande avant de reprendre');
  await tel.click('[data-a="restaurer-non"]'); await tel.click('.ligne-ep [data-a="supprimer"]'); ok(/termine-la avant/.test(await tel.textContent('.message')), 'pas de suppression pendant qu\'elle joue');

  console.log('Internet coupe en pleine séance');
  await tab.couper(true); await noter(tab, 'Pendant la coupure 1'); await noter(tab, 'Pendant la coupure 2'); await envoyer(tab);
  await tab.click('.outil[data-p="journal"]').catch(() => {}); await tab.waitForSelector('.pastille-coffre', { state: 'attached' });
  ok(/Pas d'Internet · 2 notes à envoyer/.test(await tab.textContent('.pastille-coffre')), 'pastille : ' + await tab.textContent('.pastille-coffre'));
  await tab.click('[data-a="aller"][data-id="1. Le Pont"]').catch(() => {}); await photo(tab, 'tab-coupure');
  const p2 = await tab.ctx.newPage(); await tab.close(); // l'appli se ferme en pleine coupure ; seul GitHub reste coupé ensuite
  await tab.ctx.setOffline(false); p2.setDefaultTimeout(9000); p2.on('pageerror', (e) => erreurs.push(e.message)); await p2.goto(URL_APPLI); await p2.waitForSelector('.seance');
  ok(await p2.evaluate(() => window.__ecran.etat.journal.some((l) => l.t === 'Pendant la coupure 2')), 'rouverte sans GitHub, la séance reprend avec ses notes');
  ok(!etat('le-moulin').journal.some((l) => /coupure/.test(l.t)), '(le coffre ne les a pas encore)');
  await accueil(p2); await p2.waitForSelector('.message.alerte'); ok(/reste sur cet appareil/.test(await p2.textContent('.message')) && (await cles(p2)).length > 0, 'fin de séance sans Internet : la copie reste, et c\'est dit'); await photo(p2, 'tab-fin-coupee');
  tab.ctx.coupe = false; await envoyer(p2); await p2.waitForSelector('.message.ok');
  ok(etat('le-moulin').journal.filter((l) => /coupure/.test(l.t)).length === 2, 'au retour d\'Internet, les notes partent seules');
  ok((await cles(p2)).length === 0 && await nbImages(p2) === 0 && !g.lire('dev/verrou.json'), 'puis la copie est effacée et la séance libérée'); await photo(p2, 'tab-fin');

  console.log('Reprise en cours de séance sur l\'autre appareil');
  await p2.click('.reprendre'); await p2.waitForSelector('.seance'); await envoyer(p2); await vider(p2);
  tab.ctx.coupe = true; await noter(p2, 'Jamais envoyée'); await envoyer(p2);
  await tel.reload(); await tel.waitForSelector('.reprendre[data-force]'); await tel.click('.reprendre'); await tel.waitForSelector('.seance'); await noter(tel, 'Reprise au téléphone'); await envoyer(tel); await vider(tel);
  tab.ctx.coupe = false; await envoyer(p2); await p2.waitForSelector('button.pastille-coffre', { state: 'attached' });
  ok(/Lecture seule/.test(await p2.textContent('.pastille-coffre')), 'la tablette passe en lecture seule');
  await noter(p2, 'Ne compte pas'); await envoyer(p2); const e = etat('le-moulin').journal.map((l) => l.t);
  ok(e.includes('Reprise au téléphone') && !e.includes('Ne compte pas') && !e.includes('Jamais envoyée'), 'le journal du téléphone n\'est pas mélangé');
  ok([...g.fichiers().keys()].some((f) => /^dev\/a-part\/.*etat\/le-moulin\.json$/.test(f) && /Jamais envoyée/.test(g.lire(f))), 'la note jamais envoyée est mise à part dans le coffre');
  await p2.click('[data-a="aller"][data-id="1. Le Pont"]').catch(() => {}); await photo(p2, 'tab-lecture-seule');
  await p2.click('button.pastille-coffre'); await p2.waitForFunction(() => !window.Coffre.lecture && window.__ecran.etat.journal.some((l) => l.t === 'Reprise au téléphone')); ok(true, '« Continuer ici » la reprend avec les notes du téléphone');
  await envoyer(tel); ok(/Lecture seule/.test(await tel.textContent('.pastille-coffre')), 'et le téléphone passe à son tour en lecture seule');
  await accueil(tel); await accueil(p2); await vider(p2); await vider(tel); ok(!g.lire('dev/verrou.json') && (await cles(tel)).length === 0, 'chacun quitte : plus rien sur les appareils');

  console.log('Import, réimport et suppression');
  await tel.setInputFiles('input[data-a="importer"]', notes('La Foire', '![[autre.png]]').concat(image, { name: 'autre.png', mimeType: 'image/png', buffer: png(20, 90, 200) })); await tel.waitForSelector('[data-a="ouvrir"][data-id="la-foire"]'); await vider(tel);
  ok(!!g.lire('dev/paquet/la-foire.json') && JSON.parse(g.lire('dev/images/la-foire.json')).length === 2, 'un import part tout de suite, avec ses deux images'); await tel.waitForTimeout(300); ok(await nbImages(tel) === 0, 'et n\'en laisse aucune sur le téléphone');
  await envoyer(p2); await p2.waitForSelector('[data-a="ouvrir"][data-id="la-foire"]'); ok(/depuis le téléphone/.test(await p2.textContent('.carte-ep[data-id="la-foire"]')), 'la tablette le reçoit : ' + (await p2.textContent('.carte-ep[data-id="la-foire"] span')));
  await p2.setInputFiles('input[data-a="importer"]', notes('La Foire', '![[autre.png]]\n\nTexte corrigé.')); await p2.waitForFunction(() => /Depuis le dernier import/.test(document.querySelector('.message')?.textContent || '')); await vider(p2);
  ok(/corrigé/.test(g.lire('dev/paquet/la-foire.json')) && JSON.parse(g.lire('dev/images/la-foire.json')).length === 2, 'réimporter les notes sans les images garde les images');
  // Les deux appareils changent la liste sans s'être vus
  await tel.evaluate(() => { window.__envoi = window.Coffre.accorder; window.Coffre.accorder = async () => {}; });
  await tel.setInputFiles('input[data-a="importer"]', notes('Le Bac')); await tel.waitForSelector('[data-a="ouvrir"][data-id="le-bac"]');
  await p2.click('.ligne-ep [data-a="supprimer"][data-id="la-foire"]'); await p2.click('.btn.rouge[data-id="la-foire"]'); await envoyer(p2); await vider(p2);
  ok(![...g.fichiers().keys()].some((f) => /la-foire/.test(f) && !/a-part/.test(f)), 'supprimer un épisode retire aussi ses images du coffre');
  ok(await tel.evaluate(() => window.Coffre.enAttente()), '(le téléphone a encore son import à envoyer)');
  await tel.evaluate(() => { window.Coffre.accorder = window.__envoi; }); await envoyer(tel); await vider(tel); const l = JSON.parse(g.lire('dev/paquets.json')).map((x) => x.id).sort().join();
  ok(l === 'le-bac,le-moulin' && !(await tel.$('[data-id="la-foire"]')), 'l\'ajout de l\'un et la suppression de l\'autre sont tous deux gardés : ' + l);

  console.log('Épisode écrit dans le coffre depuis l\'extérieur (outils/coffre.mjs)');
  const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
  const dossier = fs.mkdtempSync(path.join(require('os').tmpdir(), 'coffre-')); const copie = path.join(dossier, 'copie'); const n = path.join(dossier, 'notes');
  const outil = (...a) => execFileSync('node', [path.join(__dirname, '../outils/coffre.mjs'), ...a, '--coffre', copie], { encoding: 'utf8' });
  const cloner = () => { fs.rmSync(copie, { recursive: true, force: true }); [...g.fichiers()].forEach(([f, s]) => { fs.mkdirSync(path.dirname(path.join(copie, f)), { recursive: true }); fs.writeFileSync(path.join(copie, f), g.blobs.get(s)); }); };
  const pousser = () => { const touches = []; fs.readdirSync(copie, { recursive: true }).map(String).forEach((f) => { const c = path.join(copie, f); if (!fs.statSync(c).isFile()) return; const t = fs.readFileSync(c); if (sha('blob', t) !== g.fichiers().get(f)) { g.modifier(f, t); touches.push(f); } }); return touches.sort().join(); };
  await p2.click('.reprendre[data-id="le-moulin"]'); await p2.waitForSelector('.seance'); await noter(p2, 'Avant la réécriture'); await envoyer(p2); await vider(p2);
  await p2.evaluate(() => { window.__ecran.etat.scene = '2. La Nuit'; window.__ecran.etat.jouees = ['1. Le Pont']; }); await noter(p2, 'Scène deux'); await envoyer(p2); await vider(p2);
  cloner(); ok(/le-moulin/.test(outil('liste')) && /Séance ouverte/.test(outil('liste')), 'liste : épisodes et séance ouverte'); outil('sortir', '--id', 'le-moulin', '--dossier', n);
  const trouver = (nom) => path.join(n, fs.readdirSync(n, { recursive: true }).map(String).find((f) => f.endsWith(nom)));
  fs.appendFileSync(trouver('2. La Nuit.md'), '\n\nUne cloche sonne sous l\'eau.\n'); outil('deposer', '--id', 'le-moulin', '--dossier', n);
  const touches = pousser(); ok(touches === 'dev/paquet/le-moulin.json,dev/paquets.json', 'seuls l\'épisode et la liste changent : ' + touches);
  if (await p2.isVisible('#note-rapide')) await p2.click('.outil[data-p="journal"]');
  await envoyer(p2); await p2.waitForFunction(() => /cloche sonne/.test(document.querySelector('main.scene').textContent));
  ok(/mis à jour · 2\. La Nuit/.test(await p2.textContent('.pastille-coffre.maj')), 'le nouveau texte s\'affiche dans la séance ouverte, et c\'est dit'); await photo(p2, 'tab-mis-a-jour');
  // La scène en cours change de nom : la partie reste
  const route = trouver('Route.md'); fs.writeFileSync(route, fs.readFileSync(route, 'utf8').replace('2. La Nuit', '2. La Longue Nuit')); fs.renameSync(trouver('2. La Nuit.md'), trouver('2. La Nuit.md').replace('La Nuit', 'La Longue Nuit'));
  cloner(); outil('deposer', '--id', 'le-moulin', '--dossier', n); pousser(); await accueil(p2); await envoyer(p2); await vider(p2); await p2.click('.reprendre[data-id="le-moulin"]'); await p2.waitForSelector('.seance');
  ok(await p2.evaluate(() => { const e = window.__ecran.etat; return e.scene === '2. La Longue Nuit' && e.journal.some((l) => l.t === 'Avant la réécriture') && e.jouees.length === 1; }), 'scène renommée : reprise à la suivante, journal gardé');
  await accueil(p2); await envoyer(p2); await vider(p2); ok(/depuis Claude/.test(await p2.textContent('.carte-ep[data-id="le-moulin"]')), 'l\'accueil dit d\'où vient l\'épisode');

  console.log('Relire sans Internet, puis au retour');
  await p2.click('.reprendre[data-id="le-moulin"]'); await p2.waitForSelector('.seance'); await envoyer(p2); await vider(p2); await p2.click('[data-a="aller"][data-id="1. Le Pont"]');
  await tab.couper(true); await p2.click('[data-a="relire"]'); await p2.click('.rq-b >> text=/arrête net/'); await p2.click('[data-t="Plus court"]'); await p2.click('[data-a="relire-garder"]');
  ok(/1 remarque/.test(await p2.textContent('.rq-bas')) && /retour d'Internet/.test(await p2.textContent('.rq-bas')), 'hors ligne, la remarque est gardée, et c\'est dit');
  const p3 = await tab.ctx.newPage(); await p2.close(); p3.setDefaultTimeout(9000); p3.on('pageerror', (e) => erreurs.push(e.message)); await tab.ctx.setOffline(false); await p3.goto(URL_APPLI); await p3.waitForSelector('.seance'); await p3.click('[data-a="aller"][data-id="1. Le Pont"]');
  await p3.click('[data-a="relire"]'); ok(/Plus court/.test(await p3.textContent('.rq-n')), 'appli fermée puis rouverte sans GitHub : la remarque est là');
  await accueil(p3); await p3.waitForSelector('.message.alerte'); await p3.click('.reprendre'); await p3.waitForSelector('.seance'); await p3.click('[data-a="relire"]'); ok(!!(await p3.$('.rq-n')), 'retour à l\'accueil hors ligne : toujours là');
  const RQ = 'dev/remarques/le-moulin.json'; ok(!g.lire(RQ), '(le coffre ne l\'a pas encore)');
  g.modifier(RQ, JSON.stringify([{ id: 'r0', maj: 1, sc: '2. La Longue Nuit', num: 2, titre: 'La Nuit', cle: '', genre: '', passage: '', note: 'Venue du téléphone' }]));
  tab.ctx.coupe = false; await envoyer(p3); await vider(p3); let rq = JSON.parse(g.lire(RQ));
  ok(rq.length === 2 && rq.some((r) => r.note === 'Plus court' && /arrête net/.test(r.passage)), 'au retour, elle part et s\'ajoute à celle de l\'autre appareil');
  g.modifier(RQ, JSON.stringify(rq.map((r) => Object.assign(r, { traitee: true, maj: Date.now() + 1 })))); await envoyer(p3); await p3.waitForFunction(() => /^Relecture/.test(document.querySelector('.rq-bas').textContent)); ok(true, 'traitées par Claude, elles disparaissent de l\'écran');
  await p3.click('.rq-b >> text=/arrête net/'); await p3.fill('#rq-note', 'Pendant la réécriture'); cloner(); { const f = path.join(copie, 'dev/paquet/le-moulin.json'); const x = JSON.parse(fs.readFileSync(f, 'utf8')); x.notes.forEach((y) => { y.texte = y.texte.replace("> *Le pont s'arrête net.*", "Du vent.\n\n> *Le pont s'arrête net.*"); }); g.modifier('dev/paquet/le-moulin.json', JSON.stringify(x)); }
  await envoyer(p3); await p3.click('[data-a="relire-garder"]'); await envoyer(p3); await vider(p3); rq = JSON.parse(g.lire(RQ)); ok(/arrête net/.test(rq.find((r) => /réécriture/.test(r.note)).passage), 'épisode réécrit pendant la frappe : la remarque reste sur le bon passage');
  await p3.click('[data-a="relire-fin"]'); await accueil(p3); await envoyer(p3); await vider(p3); ok((await cles(p3)).length === 0, 'séance rangée : plus rien sur l\'appareil'); fs.rmSync(dossier, { recursive: true, force: true });

  console.log('Répétition');
  await p3.click('[data-a="repeter"]'); await p3.waitForSelector('.repetition'); await noter(p3, 'Pour essayer'); await envoyer(p3);
  ok(!/Pour essayer/.test(g.lire('dev/etat/le-moulin.json')) && ![...g.fichiers().keys()].some((f) => /repetition/.test(f)) && !g.lire('dev/verrou.json'), 'rien n\'est envoyé ni bloqué'); await p3.click('[data-a="fin-repetition"]'); await vider(p3); await p3.waitForSelector('.reprendre'); await p3.waitForTimeout(200); ok((await cles(p3)).length === 0, 'rien ne reste');

  console.log('Clé supprimée, puis remplacée');
  await p3.click('.reprendre'); await p3.waitForSelector('.seance'); g.cles.delete('cle-tab'); await noter(p3, 'Sans clé'); await envoyer(p3); await accueil(p3); await p3.waitForSelector('[data-coffre] [data-a="vers-coffre"]');
  g.cles.add('cle-neuve'); await p3.click('[data-coffre] [data-a="vers-coffre"]'); await brancher(p3, 'cle-neuve'); await p3.waitForSelector('[data-coffre]'); await vider(p3);
  ok(etat('le-moulin').journal.some((l) => l.t === 'Sans clé'), 'la nouvelle clé envoie ce qui attendait');
  await p3.click('[data-a="debrancher"]'); await p3.waitForSelector('#cle-coffre'); ok(await p3.evaluate(() => !Object.keys(localStorage).some((k) => /local\/cle|secours/.test(k))), 'se déconnecter retire la clé de l\'appareil');

  console.log('Un appareil qui a sa propre partie');
  const pc = await appareil({ viewport: { width: 1280, height: 720 } });
  await pc.goto(URL_APPLI + '?local'); await pc.setInputFiles('input[data-a="importer"]', notes('Le Moulin')); await pc.waitForSelector('.reprendre'); await pc.click('.reprendre'); await noter(pc, 'Partie du PC'); await accueil(pc);
  await pc.click('[data-a="vers-coffre"]'); await brancher(pc, 'cle-neuve'); await pc.waitForSelector('[data-choix="coffre"]'); await photo(pc, 'pc-choix'); ok(/Partie du PC/.test(await pc.evaluate(() => JSON.stringify(localStorage))), 'l\'appli demande quelle version garder');
  await pc.click('[data-choix="coffre"]'); await pc.waitForSelector('[data-coffre]');
  ok(etat('le-moulin').journal.some((l) => l.t === 'Sans clé') && [...g.fichiers().keys()].some((f) => /a-part/.test(f) && /Partie du PC/.test(g.lire(f))), 'celle du coffre reste, l\'autre est mise à part');

  console.log('Sans Internet dès l\'ouverture');
  pc.ctx.coupe = true; await pc.reload(); await pc.waitForSelector('[data-a="rouvrir"]'); ok(/ne s'ouvre pas/.test(await pc.textContent('.message')), 'le dit clairement'); pc.ctx.coupe = false; await pc.click('[data-a="rouvrir"]'); await pc.waitForSelector('.reprendre'); ok(true, '« Réessayer » ouvre le coffre');

  ok(!g.inconnues.length, 'aucune adresse GitHub inconnue ' + g.inconnues.join(', ')); ok(!erreurs.length, 'aucune erreur de page ' + erreurs.join(' | '));
  await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon.'); process.exit(echecs ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
