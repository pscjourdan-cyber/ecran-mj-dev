// Fabrique la copie stable de l'appli : node outils/publier.mjs <dossier de sortie>
// Seuls les fichiers de l'appli sont copiés (ni essais, ni outils, ni page de test). Rien n'est mis en ligne d'ici.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const racine = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sortie = process.argv[2];
if (!sortie) { console.error('Usage : node outils/publier.mjs <dossier de sortie>'); process.exit(1); }
const APPLI = ['index.html', 'manifest.webmanifest', 'sw.js', 'icone.svg', 'icone-192.png', 'icone-512.png', 'css', 'js', 'polices', 'sons'];
fs.mkdirSync(sortie, { recursive: true });
for (const f of APPLI) { fs.rmSync(path.join(sortie, f), { recursive: true, force: true }); fs.cpSync(path.join(racine, f), path.join(sortie, f), { recursive: true }); }
function changer(f, avant, apres) {
  const p = path.join(sortie, f); const t = fs.readFileSync(p, 'utf8');
  if (t.split(avant).length !== 2) throw new Error(f + ' : « ' + avant + ' » attendu une seule fois');
  fs.writeFileSync(p, t.replace(avant, apres));
}
changer('js/canal.js', 'const stable = false;', 'const stable = true;');
changer('manifest.webmanifest', ' (dev)"', '"');
changer('manifest.webmanifest', 'Écran MJ dev', 'Écran MJ');
// L'icône du site de dev porte la marque DEV ; le stable prend celle sans marque.
for (const f of ['index.html', 'manifest.webmanifest', 'sw.js']) { const p = path.join(sortie, f); fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replaceAll('icone-dev', 'icone')); }
console.log('Copie stable prête : ' + sortie + ' (version ' + /VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(sortie, 'js/app.js'), 'utf8'))[1] + ')');
