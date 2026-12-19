// Écran du MJ · page de test v0. Aucun contenu de campagne ici : tout vient de l'appareil.
'use strict';
const $ = (id) => document.getElementById(id);
const CLE = 'ecran-mj-test-v0';
const heure = () => new Date().toLocaleTimeString('fr-FR');
const mmss = (s) => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

// ---------- Sauvegarde : on ne perd rien ----------
let etat = { notes: {}, journaux: { yt: [], mp3: [], fs: [] }, auto: {}, lien: '', depart: '1:30' };
try { Object.assign(etat, JSON.parse(localStorage.getItem(CLE) || '{}')); } catch (e) {}
const sauver = () => { try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch (e) {} majResultats(); };
function journal(type, texte) {
  const ligne = heure() + '  ' + texte;
  etat.journaux[type] = (etat.journaux[type] || []).concat(ligne).slice(-60);
  const el = $(type + '-journal');
  if (el) { el.textContent = etat.journaux[type].join('\n'); el.scrollTop = el.scrollHeight; }
  sauver();
}
function auto(cle, valeur) { etat.auto[cle] = valeur; sauver(); }

// ---------- Navigation entre écrans internes ----------
document.querySelectorAll('nav button').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('nav button').forEach((x) => x.classList.toggle('actif', x === b));
  document.querySelectorAll('section.ecran').forEach((s) => s.classList.toggle('actif', s.id === 'ecran-' + b.dataset.ecran));
  // Le lecteur YouTube n'est jamais détruit : hors de l'écran Musique, on le pousse hors champ.
  // On ne déplace jamais l'iframe dans la page (ça la rechargerait) : on la cache seulement hors champ.
  $('lecteur-hote').classList.toggle('visible', b.dataset.ecran === 'musique');
  journal('yt', 'Écran affiché : ' + b.textContent.trim() + lecteurPosition());
  window.scrollTo(0, 0);
}));

// ---------- Notes de Pascal (✅ / ⚠️ / ❌ + commentaire) ----------
const LIBELLES = {
  yt_depart: 'YouTube : départ au bon moment', yt_ecrans: 'YouTube : continue en changeant d\'écran',
  yt_eteint: 'YouTube : écran éteint', yt_pub: 'YouTube : pas de publicité (Premium)', bt_son: 'Enceinte Bluetooth', yt_repli: 'Repli lien YouTube',
  mp3_eteint: 'MP3 : écran éteint', fs_ouvrir: 'Dossier : ouvrir le coffre', fs_lendemain: 'Dossier : retenu le lendemain',
  fs_repli: 'Dossier : méthode simple',
};
const CHOIX = [['ok', '✅ Oui'], ['moyen', '⚠️ À moitié'], ['non', '❌ Non']];
document.querySelectorAll('[data-test]').forEach((carte) => {
  const id = carte.dataset.test;
  const n = etat.notes[id] || (etat.notes[id] = { v: '', texte: '' });
  const ligne = document.createElement('div'); ligne.className = 'note';
  CHOIX.forEach(([v, lib]) => {
    const b = document.createElement('button'); b.dataset.v = v; b.textContent = lib;
    b.setAttribute('aria-pressed', String(n.v === v));
    b.addEventListener('click', () => {
      n.v = n.v === v ? '' : v;
      ligne.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.v === n.v)));
      sauver();
    });
    ligne.appendChild(b);
  });
  const t = document.createElement('textarea'); t.placeholder = 'Ce que tu as vu (facultatif)'; t.value = n.texte;
  t.addEventListener('input', () => { n.texte = t.value; sauver(); });
  carte.appendChild(ligne); carte.appendChild(t);
});

// ---------- Test 1a : YouTube intégré ----------
function idYoutube(lien) {
  const m = String(lien).match(/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : (/^[A-Za-z0-9_-]{11}$/.test(lien.trim()) ? lien.trim() : null);
}
function secondes(txt) {
  const p = String(txt).trim().split(':').map((x) => parseInt(x, 10) || 0);
  return p.reduce((a, b) => a * 60 + b, 0);
}
$('yt-lien').value = etat.lien || ''; $('yt-depart').value = etat.depart || '1:30';
function majRepli() {
  const id = idYoutube($('yt-lien').value); const s = secondes($('yt-depart').value);
  etat.lien = $('yt-lien').value; etat.depart = $('yt-depart').value; sauver();
  $('yt-repli').href = id ? 'https://www.youtube.com/watch?v=' + id + '&t=' + s + 's' : '#';
}
$('yt-lien').addEventListener('input', majRepli); $('yt-depart').addEventListener('input', majRepli); majRepli();
$('yt-repli').addEventListener('click', (e) => {
  if ($('yt-repli').getAttribute('href') === '#') { e.preventDefault(); alerteDouce('Colle d\'abord un lien YouTube plus haut.'); return; }
  journal('yt', 'Repli : ouverture de YouTube à ' + $('yt-depart').value);
});
function alerteDouce(t) { $('yt-etat').textContent = '⚠️ ' + t; }

let lecteur = null, apiPrete = null, departDemande = 0, premierePosition = null;
function chargerApi() {
  if (apiPrete) return apiPrete;
  apiPrete = new Promise((ok, ko) => {
    window.onYouTubeIframeAPIReady = ok;
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => ko(new Error('YouTube injoignable (hors ligne ?)'));
    document.head.appendChild(s);
  });
  return apiPrete;
}
const ETATS = { '-1': 'pas démarré', 0: 'terminé', 1: 'lecture', 2: 'pause', 3: 'chargement', 5: 'prêt' };
function lecteurPosition() {
  if (lecteur && lecteur.getCurrentTime) return ' (YouTube à ' + mmss(lecteur.getCurrentTime()) + ', ' + (ETATS[lecteur.getPlayerState()] || '?') + ')';
  return '';
}
$('yt-charger').addEventListener('click', async () => {
  const id = idYoutube($('yt-lien').value);
  if (!id) { alerteDouce('Je ne reconnais pas ce lien YouTube.'); return; }
  departDemande = secondes($('yt-depart').value); premierePosition = null; pubVue = false; dernierT = null;
  $('yt-etat').textContent = 'Chargement…'; $('lecteur-hote').classList.remove('vide');
  try { await chargerApi(); } catch (e) { alerteDouce(e.message); journal('yt', 'Erreur : ' + e.message); return; }
  const vars = { start: departDemande, playsinline: 1, autoplay: 1, rel: 0 };
  if (lecteur) { lecteur.loadVideoById({ videoId: id, startSeconds: departDemande }); journal('yt', 'Nouveau morceau, départ demandé ' + mmss(departDemande)); return; }
  lecteur = new YT.Player('lecteur', {
    videoId: id, playerVars: vars, host: 'https://www.youtube.com', // youtube.com et non nocookie : pour que ton compte Premium compte
    events: {
      onReady: (e) => { journal('yt', 'Lecteur prêt, départ demandé ' + mmss(departDemande)); e.target.playVideo(); },
      onStateChange: (e) => {
        journal('yt', 'État : ' + (ETATS[e.data] || e.data) + ' à ' + mmss(e.target.getCurrentTime()));
        if (e.data === 1 && premierePosition === null) {
          premierePosition = e.target.getCurrentTime();
          const ecart = Math.round(premierePosition - departDemande);
          auto('yt_depart', 'parti à ' + mmss(premierePosition) + ' pour ' + mmss(departDemande) + ' demandé (écart ' + ecart + ' s)');
        }
        const d = e.target.getVideoData ? e.target.getVideoData() : null;
        if (d && d.title) $('barre-titre').textContent = '🎵 ' + d.title;
      },
      onError: (e) => {
        const msg = { 2: 'lien invalide', 5: 'lecture HTML5 impossible', 100: 'vidéo introuvable', 101: 'intégration refusée par le propriétaire', 150: 'intégration refusée par le propriétaire' }[e.data] || ('code ' + e.data);
        alerteDouce('Erreur YouTube : ' + msg); journal('yt', 'Erreur YouTube : ' + msg); auto('yt_erreur', msg);
      },
    },
  });
});
// Publicité : le lecteur dit « pas démarré » alors que le temps avance.
let pubVue = false, dernierT = null;
setInterval(() => {
  if (!lecteur || !lecteur.getCurrentTime) return;
  const t = lecteur.getCurrentTime(), st = lecteur.getPlayerState();
  if (!pubVue && premierePosition === null && (st === -1 || st === 3) && dernierT !== null && t > dernierT && t < departDemande) {
    pubVue = true; journal('yt', 'Publicité probable avant le morceau'); auto('yt_pub', 'publicité détectée avant le morceau');
  }
  dernierT = t;
}, 1000);
setInterval(() => {
  if (lecteur && lecteur.getCurrentTime) {
    $('yt-etat').textContent = 'État : ' + (ETATS[lecteur.getPlayerState()] || '?') + '\nPosition : ' + mmss(lecteur.getCurrentTime()) +
      (premierePosition !== null ? '\nParti à ' + mmss(premierePosition) + ' (demandé ' + mmss(departDemande) + ')' : '');
  }
}, 1000);

// ---------- Test 1c : MP3 local ----------
const audio = $('mp3');
$('mp3-choisir').addEventListener('click', () => $('mp3-fichier').click());
$('mp3-fichier').addEventListener('change', () => {
  const f = $('mp3-fichier').files[0]; if (!f) return;
  if (audio.src) URL.revokeObjectURL(audio.src);
  audio.src = URL.createObjectURL(f);
  const s = secondes($('yt-depart').value);
  audio.addEventListener('loadedmetadata', () => { audio.currentTime = Math.min(s, Math.max(0, audio.duration - 1)); audio.play().catch(() => {}); }, { once: true });
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: f.name, artist: 'Écran du MJ' });
  $('barre-titre').textContent = '🎵 ' + f.name;
  journal('mp3', 'Fichier choisi (' + Math.round(f.size / 1024) + ' Ko), départ ' + mmss(s));
});
['play', 'pause', 'ended'].forEach((ev) => audio.addEventListener(ev, () => journal('mp3', 'MP3 ' + { play: 'lecture', pause: 'pause', ended: 'terminé' }[ev] + ' à ' + mmss(audio.currentTime))));
setInterval(() => { if (audio.src) $('mp3-etat').textContent = (audio.paused ? 'Pause' : 'Lecture') + ' · ' + mmss(audio.currentTime) + ' / ' + mmss(audio.duration); }, 1000);

// Bouton ⏯ de la barre du bas : agit sur ce qui joue.
$('barre-jouer').addEventListener('click', () => {
  if (audio.src && !audio.paused) return audio.pause();
  if (lecteur && lecteur.getPlayerState && lecteur.getPlayerState() === 1) return lecteur.pauseVideo();
  if (lecteur && lecteur.playVideo) return lecteur.playVideo();
  if (audio.src) audio.play();
});

// ---------- Écran éteint : mesure automatique ----------
let avantMasque = null;
document.addEventListener('visibilitychange', () => {
  const yt = lecteur && lecteur.getCurrentTime ? lecteur.getCurrentTime() : null;
  if (document.hidden) {
    avantMasque = { t: Date.now(), yt, ytJoue: lecteur && lecteur.getPlayerState && lecteur.getPlayerState() === 1, mp3: audio.src ? audio.currentTime : null, mp3Joue: audio.src && !audio.paused };
    if (avantMasque.ytJoue) journal('yt', 'Écran éteint ou page cachée, YouTube à ' + mmss(yt));
    if (avantMasque.mp3Joue) journal('mp3', 'Écran éteint ou page cachée, MP3 à ' + mmss(audio.currentTime));
  } else if (avantMasque) {
    const duree = (Date.now() - avantMasque.t) / 1000;
    if (avantMasque.ytJoue && yt !== null) {
      const avance = yt - avantMasque.yt;
      const verdict = avance > duree * 0.8 ? 'a CONTINUÉ' : (avance > 2 ? 's\'est arrêté en route' : 's\'est ARRÊTÉ');
      journal('yt', 'Retour après ' + Math.round(duree) + ' s : YouTube ' + verdict + ' (avancé de ' + Math.round(avance) + ' s)');
      if (duree > 10) auto('yt_eteint', verdict + ' pendant ' + Math.round(duree) + ' s caché (avancé de ' + Math.round(avance) + ' s)');
    }
    if (avantMasque.mp3Joue) {
      const avance = audio.currentTime - avantMasque.mp3;
      const verdict = avance > duree * 0.8 ? 'a CONTINUÉ' : (avance > 2 ? 's\'est arrêté en route' : 's\'est ARRÊTÉ');
      journal('mp3', 'Retour après ' + Math.round(duree) + ' s : MP3 ' + verdict + ' (avancé de ' + Math.round(avance) + ' s)');
      if (duree > 10) auto('mp3_eteint', verdict + ' pendant ' + Math.round(duree) + ' s caché (avancé de ' + Math.round(avance) + ' s)');
    }
    avantMasque = null;
  }
});

// ---------- Test 2 : dossier du coffre ----------
const fsDirect = 'showDirectoryPicker' in window;
const fsAncien = 'webkitdirectory' in document.createElement('input');
$('fs-capacites').innerHTML = '';
[['Choisir un dossier et s\'en souvenir', fsDirect], ['Choisir un dossier (méthode simple)', fsAncien], ['Choisir des fichiers', true]].forEach(([t, ok]) => {
  const d = document.createElement('div'); d.textContent = (ok ? '✅ ' : '❌ ') + t; $('fs-capacites').appendChild(d);
});
auto('capacites', 'sélecteur de dossier ' + (fsDirect ? 'oui' : 'non') + ', méthode simple ' + (fsAncien ? 'oui' : 'non'));
if (!fsDirect) { $('fs-choisir').disabled = true; $('fs-etat').textContent = 'Ton navigateur ne propose pas cette méthode : essaie 2b plus bas.'; }

// Petit coffre-fort IndexedDB pour garder la « poignée » du dossier.
function idb(mode, fn) {
  return new Promise((ok, ko) => {
    const r = indexedDB.open(CLE, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onerror = () => ko(r.error);
    r.onsuccess = () => { const tx = r.result.transaction('kv', mode); const req = fn(tx.objectStore('kv')); tx.oncomplete = () => ok(req && req.result); tx.onerror = () => ko(tx.error); };
  });
}
const garder = (k, v) => idb('readwrite', (s) => s.put(v, k));
const lire = (k) => idb('readonly', (s) => s.get(k));

async function compter(dossier, sortie, profondeur = 0) {
  let notes = 0, dossiers = 0, autres = 0, premiere = null;
  for await (const [nom, h] of dossier.entries()) {
    if (nom.startsWith('.')) continue; // .obsidian, .trash…
    if (h.kind === 'directory') { dossiers++; if (profondeur < 12) { const r = await compter(h, sortie, profondeur + 1); notes += r.notes; dossiers += r.dossiers; autres += r.autres; premiere = premiere || r.premiere; } }
    else if (nom.toLowerCase().endsWith('.md')) { notes++; premiere = premiere || h; }
    else autres++;
    if ((notes + autres) % 50 === 0) sortie.textContent = 'Lecture… ' + notes + ' notes';
  }
  return { notes, dossiers, autres, premiere };
}
async function explorer(dossier, sortie, origine) {
  const t0 = performance.now();
  sortie.textContent = 'Lecture du dossier…';
  const r = await compter(dossier, sortie);
  let lecture = 'aucune note lisible';
  if (r.premiere) { const f = await r.premiere.getFile(); const txt = await f.text(); lecture = 'une note lue (' + txt.length + ' caractères)'; }
  const ms = Math.round(performance.now() - t0);
  sortie.textContent = '✅ Dossier « ' + dossier.name + ' » ouvert\n' + r.notes + ' notes .md, ' + r.dossiers + ' sous-dossiers, ' + r.autres + ' autres fichiers\n' + lecture + '\nTemps : ' + (ms / 1000).toFixed(1) + ' s';
  const resume = r.notes + ' notes, ' + r.dossiers + ' sous-dossiers, lu en ' + (ms / 1000).toFixed(1) + ' s';
  journal('fs', origine + ' : ' + resume);
  return resume;
}
$('fs-choisir').addEventListener('click', async () => {
  try {
    const d = await window.showDirectoryPicker({ id: 'coffre', mode: 'read' });
    const resume = await explorer(d, $('fs-etat'), 'Choix du dossier');
    await garder('coffre', d); await garder('coffre_date', Date.now());
    auto('fs_ouvrir', resume);
    let persiste = null; try { persiste = navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : null; } catch (e) {}
    auto('stockage_persistant', String(persiste));
    majMemoire();
  } catch (e) {
    const msg = e.name === 'AbortError' ? 'Choix annulé.' : 'Erreur : ' + e.name + ' ' + e.message;
    $('fs-etat').textContent = msg; journal('fs', 'Choix du dossier : ' + msg);
  }
});
async function majMemoire() {
  if (!fsDirect) { $('fs-memoire').textContent = 'Sans objet sur ce navigateur.'; return; }
  let d = null, date = null;
  try { d = await lire('coffre'); date = await lire('coffre_date'); } catch (e) {}
  if (!d) { $('fs-memoire').textContent = 'Aucun dossier mémorisé pour l\'instant. Fais 2a d\'abord.'; $('fs-rouvrir').classList.add('cache'); return; }
  const heures = Math.round((Date.now() - date) / 3600000);
  let perm = '?'; try { perm = await d.queryPermission({ mode: 'read' }); } catch (e) { perm = 'erreur'; }
  const lib = { granted: 'accès toujours accordé', prompt: 'il faudra confirmer d\'un geste', denied: 'accès refusé' }[perm] || perm;
  $('fs-memoire').textContent = 'Dossier « ' + d.name + ' » choisi le ' + new Date(date).toLocaleString('fr-FR') + ' (il y a ' + heures + ' h)\nÀ l\'ouverture de la page : ' + lib;
  $('fs-rouvrir').classList.remove('cache');
  journal('fs', 'Page ouverte ' + heures + ' h après le choix : ' + lib);
}
$('fs-rouvrir').addEventListener('click', async () => {
  try {
    const d = await lire('coffre'); const date = await lire('coffre_date');
    const heures = Math.round((Date.now() - date) / 3600000);
    let perm = await d.queryPermission({ mode: 'read' }); const avant = perm;
    if (perm !== 'granted') perm = await d.requestPermission({ mode: 'read' });
    if (perm !== 'granted') { $('fs-memoire').textContent = '❌ Accès refusé.'; auto('fs_lendemain', 'après ' + heures + ' h : refusé'); return; }
    const resume = await explorer(d, $('fs-memoire'), 'Réouverture');
    auto('fs_lendemain', 'après ' + heures + ' h : ' + (avant === 'granted' ? 'rouvert SANS rien redemander' : 'rouvert après UNE confirmation') + ' (' + resume + ')');
  } catch (e) {
    $('fs-memoire').textContent = '❌ ' + e.name + ' ' + e.message; auto('fs_lendemain', 'erreur ' + e.name);
  }
});
majMemoire();

// Repli 2b
$('fs-ancien').addEventListener('click', () => $('fs-ancien-input').click());
$('fs-fichiers').addEventListener('click', () => $('fs-fichiers-input').click());
async function compterListe(liste, origine) {
  const fichiers = [...liste].filter((f) => !/(^|\/)\./.test(f.webkitRelativePath || f.name));
  const notes = fichiers.filter((f) => f.name.toLowerCase().endsWith('.md'));
  let lu = ''; if (notes[0]) lu = ', une note lue (' + (await notes[0].text()).length + ' caractères)';
  const resume = origine + ' : ' + notes.length + ' notes .md sur ' + fichiers.length + ' fichiers' + lu;
  $('fs-ancien-etat').textContent = (notes.length ? '✅ ' : '⚠️ ') + resume;
  journal('fs', resume); auto('fs_repli', resume);
}
$('fs-ancien-input').addEventListener('change', (e) => compterListe(e.target.files, 'Méthode simple (dossier)'));
$('fs-fichiers-input').addEventListener('change', (e) => compterListe(e.target.files, 'Choix de fichiers'));

// ---------- Résultats ----------
function appareil() {
  const ua = navigator.userAgent;
  const chrome = (ua.match(/Chrome\/(\d+)/) || [])[1]; const android = (ua.match(/Android ([\d.]+)/) || [])[1];
  const installe = matchMedia('(display-mode: standalone)').matches;
  return 'Android ' + (android || '?') + ' · Chrome ' + (chrome || '?') + ' · écran ' + screen.width + '×' + screen.height + ' · ' + (installe ? 'appli installée' : 'dans le navigateur');
}
function texteResultats() {
  const sym = { ok: '✅', moyen: '⚠️', non: '❌', '': '—' };
  const l = ['RÉSULTATS PAGE DE TEST v0 (' + new Date().toLocaleString('fr-FR') + ')', appareil(), ''];
  Object.keys(LIBELLES).forEach((k) => {
    const n = etat.notes[k] || {}; l.push(sym[n.v || ''] + ' ' + LIBELLES[k] + (n.texte ? ' : ' + n.texte : ''));
    if (etat.auto[k]) l.push('   mesuré : ' + etat.auto[k]);
  });
  l.push('', 'Capacités : ' + (etat.auto.capacites || '?'));
  if (etat.auto.yt_erreur) l.push('Erreur YouTube vue : ' + etat.auto.yt_erreur);
  if (etat.auto.stockage_persistant) l.push('Stockage persistant accordé : ' + etat.auto.stockage_persistant);
  return l.join('\n');
}
function majResultats() { const el = $('res-texte'); if (el) el.textContent = texteResultats(); const a = $('res-appareil'); if (a) a.textContent = appareil(); }
$('res-copier').addEventListener('click', async () => {
  const t = texteResultats();
  try { await navigator.clipboard.writeText(t); $('res-copier').textContent = '✅ Copié ! Colle-le dans la discussion'; }
  catch (e) { const r = document.createRange(); r.selectNodeContents($('res-texte')); getSelection().removeAllRanges(); getSelection().addRange(r); $('res-copier').textContent = 'Texte sélectionné : appuie sur « Copier »'; }
  setTimeout(() => { $('res-copier').textContent = '📋 Copier le résultat'; }, 4000);
});
let effacerArme = false;
$('res-effacer').addEventListener('click', async () => {
  if (!effacerArme) { effacerArme = true; $('res-effacer').textContent = '⚠️ Touche encore pour tout effacer'; setTimeout(() => { effacerArme = false; $('res-effacer').textContent = '🗑 Tout effacer et recommencer'; }, 5000); return; }
  localStorage.removeItem(CLE); try { indexedDB.deleteDatabase(CLE); } catch (e) {} location.reload();
});
['yt', 'mp3', 'fs'].forEach((t) => { const el = $(t + '-journal'); if (el) el.textContent = (etat.journaux[t] || []).join('\n'); });
majResultats();

// Hors ligne : la page elle-même se garde sur l'appareil (pas YouTube).
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
