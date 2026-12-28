// Essai des liens [[Nom]] placés dans chaque sorte de bloc : le cadre doit garder tout son texte (épisode inventé).
// Usage : SORTIE=/dossier/captures [PAQUET=/chemin/vers/paquet.json] node tests/liens.js [url]
// Avec PAQUET (privé, jamais dans le dépôt), toutes les scènes et les fiches d'un épisode réel sont aussi vérifiées.
const { chromium } = require('./navigateur');
const fs = require('fs');
const path = require('path');
const A = require('../js/analyse.js');
const URL_APPLI = process.argv[2] || 'http://127.0.0.1:8080/?local';
const SORTIE = process.env.SORTIE || '/tmp/captures';
fs.mkdirSync(SORTIE, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) echecs++; };

const PONT = `# 1. Le Pont

**Où** : chez [[Odile]]

**But** : parler à [[Odile]] ce soir.

🔒 Avant [[Odile]] après le lien, puis [[2. La Nuit]] et la fin.

> *Voici [[Odile]] qui passe.*

[[Odile]] : « Je suis [[Odile]], du pont. » Elle rit.

*(Regarde [[Odile]] avant de parler.)*

**INDICE** : la clé de [[Odile]] est rouge.

- Une puce avec [[Odile]] dedans.
- 🔒 Une puce secrète avec [[Odile]] dedans.

| Qui | Quoi |
| - | - |
| [[Odile]] | dort ici |

### Si : ils suivent [[Odile]] dehors
🔒 Dans la branche, [[Odile]] ment encore.

## Suite
**COMBAT** : 2 × [[Loups gris]]

**Ensuite** → [[2. La Nuit]]`;
const invente = { format: 'ecran-mj/paquet-1', id: 'essai-liens', episode: 'Essai', pj: ['Aldric'], notes: [
  { chemin: 'Fiche de route.md', texte: '---\ntype: fiche de route\n---\n# Essai\n\n**[[1. Le Pont]]** · 15 min\nUn pont.\n\n**[[2. La Nuit]]** · 10 min\nUne nuit.' },
  { chemin: '1. Le Pont.md', texte: '---\ntype: scène\n---\n' + PONT },
  { chemin: '2. La Nuit.md', texte: '---\ntype: scène\n---\n# 2. La Nuit\n\nRien ne bouge.' },
  { chemin: 'Odile.md', texte: '---\ntype: pnj\n---\n# Odile\n\n**Voix** : cassée\n\n🔒 Odile craint les [[Loups gris]] depuis toujours.' },
  { chemin: 'Loups gris.md', texte: '---\ntype: créature\n---\n# Loups gris\n\n**Force** : 3 / 3' },
  { chemin: 'Rencontres.md', texte: '---\ntype: rencontres\n---\n# Rencontres\n\n| d6 | Rencontre |\n| - | - |\n| 1 | 2 × [[Loups gris]] près du gué |\n| 2 | Rien |' },
] };

const nu = (t) => t.replace(/\s+/g, ' ').trim();
const texteNu = (t) => nu(t.replace(/!?\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g, (_, c, l) => l || c).replace(/\[([^\]]+)\]\(https?:[^)\s]+\)/g, '$1').replace(/\*/g, ''));

// Un cadre cassé laisse ses morceaux à côté des blocs, et un secret perd la fin de son texte.
async function verifier(p, blocs, zone, nom) {
  const vu = await p.evaluate((z) => {
    const e = document.querySelector(z);
    return { orphelins: [...e.children].filter((x) => !x.dataset.b).length, secrets: [...e.querySelectorAll(':scope > .b-secret')].map((x) => x.querySelector('p').textContent) };
  }, zone);
  const attendus = blocs.filter((b) => b.t === 'secret').map((b) => texteNu(b.texte));
  const bon = !vu.orphelins && JSON.stringify(vu.secrets.map((x) => nu(x.replace(/\*/g, '')))) === JSON.stringify(attendus);
  ok(bon, nom + ' : ' + attendus.length + ' secret(s) entiers, ' + vu.orphelins + ' morceau échappé');
}

async function ouvrir(b, vue, paquet) {
  const p = await (await b.newContext({ viewport: vue, hasTouch: true })).newPage();
  p.erreurs = [];
  p.on('pageerror', (e) => p.erreurs.push(e.message));
  await p.goto(URL_APPLI);
  await p.setInputFiles('input[data-a="importer"]', { name: 'essai.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(paquet)) });
  await p.waitForSelector('.message.ok');
  await p.click('.reprendre');
  await p.waitForSelector('main.scene .blocs');
  return p;
}

async function essai(b, nom, vue) {
  console.log('== ' + nom);
  const p = await ouvrir(b, vue, invente);
  await verifier(p, A.episode(invente).scenes[0].blocs, 'main.scene .blocs', 'scène');
  const secret = 'main.scene .blocs > .b-secret >> nth=0';
  await p.click(secret + ' >> .lien >> nth=0', { force: true });
  ok(await p.$('main.scene .blocs > .b-secret.vu') !== null && !(await p.$('aside.fiche h2')), 'secret flouté : toucher le nom découvre le secret, sans ouvrir la fiche');
  await p.screenshot({ path: path.join(SORTIE, nom + '-liens.png') });
  await p.click(secret + ' >> .lien >> nth=0');
  ok(await p.textContent('aside.fiche h2') === 'Odile', 'secret découvert : toucher le nom ouvre la fiche');
  ok(await p.$('main.scene .blocs > .b-secret.vu') !== null, 'et le secret reste découvert');
  await p.click('aside.fiche [data-a="fermer-fiche"]');
  await p.click(secret + ' >> .pastille');
  ok(await p.$('main.scene .blocs > .b-secret.vu') === null, 'le cadenas recache le secret');
  ok(nu(await p.textContent('button.branche')).startsWith('S\'ils suivent Odile dehors'), 'branche : titre entier');
  await p.click('button.branche');
  ok(nu(await p.textContent('.branche-corps .b-secret p')) === 'Dans la branche, Odile ment encore.', 'secret entier dans une branche');
  await p.click('button.outil[data-p="rencontre"]');
  ok(nu(await p.textContent('.re-ligne >> nth=0')) === '12 × Loups gris près du gué', 'rencontre : ligne entière');
  await p.click('.re-ligne >> nth=0');
  ok(await p.$('[data-a="r-combat"]') !== null, 'toucher la ligne ouvre la rencontre');
  await p.screenshot({ path: path.join(SORTIE, nom + '-liens-rencontre.png') });
  ok(!p.erreurs.length, 'aucune erreur JavaScript' + p.erreurs.join(' / '));
  await p.context().close();
}

async function reel(b) {
  console.log('== épisode réel');
  const paquet = JSON.parse(fs.readFileSync(process.env.PAQUET, 'utf8'));
  const p = await ouvrir(b, { width: 390, height: 844 }, paquet);
  const scenes = A.episode(paquet).scenes;
  for (const s of scenes) {
    await p.evaluate((id) => { const x = document.createElement('i'); x.dataset.a = 'aller'; x.dataset.id = id; document.body.append(x); x.click(); x.remove(); }, s.id);
    await p.waitForTimeout(50);
    await verifier(p, s.blocs, 'main.scene .blocs', 'scène ' + s.num);
  }
  ok(!p.erreurs.length, 'aucune erreur JavaScript' + p.erreurs.join(' / '));
}

(async () => {
  const b = await chromium.launch();
  await essai(b, 'tablette', { width: 1280, height: 800 });
  await essai(b, 'telephone', { width: 390, height: 844 });
  if (process.env.PAQUET) await reel(b);
  await b.close();
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon.');
  process.exit(echecs ? 1 : 0);
})();
