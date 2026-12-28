// Ancien lecteur YouTube intégré, gardé seulement pour la page test/sons.html (l'appli ouvre YouTube à côté depuis la v1.33.0).
// Tout ce qui touche à YouTube est ici, pour pouvoir l'adapter après les tests sur la tablette.
// Règles YouTube respectées : lecteur visible d'au moins 200 × 200, jamais caché ni recouvert,
// hôte youtube.com (pour que le compte Premium s'applique), premier son sur un toucher.
(function (racine) {
  'use strict';
  const FONDU_MS = 700;
  let lecteur = null;
  let pret = false;
  let chargement = null;
  let hote = null;
  let courant = null;       // { video?, liste?, titre, boucle }
  let attente = null;       // ce qu'on voulait jouer avant que le lecteur soit prêt
  let positions = {};       // position mémorisée par vidéo, pour reprendre où on en était
  let file = [];            // morceaux de secours à jouer à la suite
  let statut = 'arret';     // arret | chargement | lecture | pause | silence | horsligne | bloque | erreur
  let detail = '';
  let minuterieFondu = null;
  let ecouteurs = [];
  let derniereSauvegarde = 0;
  const CLE = racine.Canal.memoire + 'musique';

  function relire() { try { const s = JSON.parse(racine.Coffre.getItem(CLE) || '{}'); positions = s.positions || {}; courant = s.courant || null; } catch (e) {} }
  relire();
  function memoriser() { try { racine.Coffre.setItem(CLE, JSON.stringify({ positions, courant })); } catch (e) {} }

  function signaler(s, d) {
    statut = s; detail = d || '';
    ecouteurs.forEach((f) => { try { f(etat()); } catch (e) {} });
  }
  function etat() { return { statut, detail, courant, enLigne: navigator.onLine !== false, pret }; }

  function chargerApi() {
    if (pret || chargement) return chargement;
    if (navigator.onLine === false) { signaler('horsligne'); return null; }
    chargement = new Promise((ok, ko) => {
      const avant = racine.onYouTubeIframeAPIReady;
      racine.onYouTubeIframeAPIReady = () => { if (avant) try { avant(); } catch (e) {} ok(); };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      s.onerror = () => { chargement = null; ko(new Error('api')); signaler(navigator.onLine === false ? 'horsligne' : 'erreur', 'YouTube ne répond pas'); };
      document.head.appendChild(s);
    }).then(creer).catch(() => {});
    return chargement;
  }

  function creer() {
    return new Promise((ok) => {
      const cible = document.createElement('div');
      hote.querySelector('.yt').replaceChildren(cible);
      lecteur = new racine.YT.Player(cible, {
        width: 200, height: 200, host: 'https://www.youtube.com',
        playerVars: { playsinline: 1, rel: 0, controls: 1, origin: location.origin, iv_load_policy: 3 },
        events: {
          onReady: () => { pret = true; hote.classList.add('actif'); ok(); if (attente) { const a = attente; attente = null; a(); } },
          onStateChange: changement,
          onError: (e) => erreur(e.data),
          onAutoplayBlocked: () => signaler('bloque', 'Touche lecture pour lancer le son'),
        },
      });
    });
  }

  function changement(e) {
    const YT = racine.YT;
    if (e.data === YT.PlayerState.PLAYING) { signaler('lecture'); fondu(100); }
    else if (e.data === YT.PlayerState.PAUSED) { if (statut !== 'silence') signaler('pause'); }
    else if (e.data === YT.PlayerState.BUFFERING) { if (statut !== 'lecture') signaler('chargement'); }
    else if (e.data === YT.PlayerState.ENDED) {
      if (courant && courant.video) positions[courant.video] = 0;
      if (file.length) { const s = file.shift(); jouer(s, { sansFondu: true }); return; }
      if (courant && courant.video && courant.boucle !== false) { lecteur.seekTo(0, true); lecteur.playVideo(); }
      else signaler('arret');
    }
  }

  function erreur(code) {
    const textes = { 2: 'Lien invalide', 5: 'Lecture impossible ici', 100: 'Vidéo introuvable ou privée', 101: 'Lecture intégrée refusée', 150: 'Lecture intégrée refusée' };
    if (file.length) { const s = file.shift(); jouer(s, { sansFondu: true }); return; }
    signaler('erreur', textes[code] || 'Erreur YouTube ' + code);
    ecouteurs.forEach((f) => { try { f(Object.assign(etat(), { erreurCode: code })); } catch (e) {} });
  }

  function volume(v) { try { lecteur.setVolume(Math.max(0, Math.min(100, Math.round(v)))); } catch (e) {} }
  function volumeActuel() { try { return lecteur.getVolume(); } catch (e) { return 100; } }
  function fondu(vers, ensuite) {
    clearInterval(minuterieFondu);
    if (!lecteur || !pret) { if (ensuite) ensuite(); return; }
    const depart = volumeActuel();
    const t0 = performance.now();
    minuterieFondu = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / FONDU_MS);
      volume(depart + (vers - depart) * k);
      if (k >= 1) { clearInterval(minuterieFondu); if (ensuite) ensuite(); }
    }, 40);
  }

  function noterPosition() {
    try {
      if (lecteur && pret && courant && courant.video && lecteur.getVideoData && lecteur.getVideoData().video_id === courant.video) {
        const t = lecteur.getCurrentTime();
        if (t > 2) positions[courant.video] = Math.floor(t);
      }
    } catch (e) {}
  }

  // Jouer un morceau (video) ou une playlist (liste). Reprend là où on s'était arrêté sur ce morceau.
  function jouer(m, o) {
    o = o || {};
    if (!m || (!m.video && !m.liste)) return;
    if (navigator.onLine === false) { courant = Object.assign({}, m); memoriser(); signaler('horsligne'); return; }
    if (!pret) { attente = () => jouer(m, o); courant = Object.assign({}, m); signaler('chargement'); chargerApi(); return; }
    const meme = courant && ((m.video && courant.video === m.video) || (m.liste && courant.liste === m.liste && !m.video));
    if (meme && statut === 'lecture') return; // il joue déjà : on ne relance pas
    noterPosition();
    const lancer = () => {
      courant = Object.assign({ boucle: true }, m);
      memoriser();
      volume(o.sansFondu ? 100 : 0);
      signaler('chargement');
      if (m.video) {
        const depart = o.depuisDebut ? (m.debut || 0) : (positions[m.video] != null && positions[m.video] > 0 ? positions[m.video] : (m.debut || 0));
        lecteur.loadVideoById({ videoId: m.video, startSeconds: depart });
      } else {
        lecteur.loadPlaylist({ list: m.liste, listType: 'playlist', index: 0 });
        try { lecteur.setLoop(true); } catch (e) {}
      }
    };
    if (statut === 'lecture' && !o.sansFondu) fondu(0, lancer); else lancer();
  }

  const M = {
    // hoteEl : le cadre fixe de 200 × 200 qui contient le lecteur (jamais caché).
    init(hoteEl) {
      hote = hoteEl;
      window.addEventListener('online', () => { signaler(courant ? 'pause' : 'arret'); });
      window.addEventListener('offline', () => { noterPosition(); signaler('horsligne'); });
      setInterval(() => { if (statut === 'lecture') { noterPosition(); if (Date.now() - derniereSauvegarde > 5000) { derniereSauvegarde = Date.now(); memoriser(); } } }, 2000);
      document.addEventListener('visibilitychange', () => { if (document.hidden) { noterPosition(); memoriser(); } });
      if (navigator.onLine === false) signaler('horsligne'); else signaler('arret');
    },
    surChangement(f) { ecouteurs.push(f); },
    etat,
    jouer(m, o) { file = []; jouer(m, o); },
    // Une liste de morceaux joués à la suite (secours quand une playlist ne marche pas)
    jouerFile(liste) { file = liste.slice(1); jouer(liste[0]); },
    continuer(m) { if (m && courant && ((m.video && m.video === courant.video))) { if (statut !== 'lecture') M.reprendre(); return; } if (m) jouer(m); else if (courant && statut !== 'lecture' && statut !== 'silence') M.reprendre(); },
    reprendre() {
      if (navigator.onLine === false) { signaler('horsligne'); return; }
      if (!pret) { if (courant) jouer(courant); else chargerApi(); return; }
      volume(0); lecteur.playVideo();
    },
    pause() { if (!pret) return; noterPosition(); memoriser(); fondu(0, () => { try { lecteur.pauseVideo(); } catch (e) {} }); },
    silence() {
      file = [];
      if (!pret) { signaler('silence'); return; }
      noterPosition(); memoriser();
      signaler('silence');
      fondu(0, () => { try { lecteur.pauseVideo(); } catch (e) {} });
    },
    basculer() { if (statut === 'lecture' || statut === 'chargement') M.pause(); else if (courant) M.reprendre(); },
    courant: () => courant,
    relire() { if (statut === 'arret') relire(); }, // le coffre vient de s'ouvrir
    oublierPositions() { positions = {}; memoriser(); },
  };

  // Garder l'écran allumé pendant la séance (la lecture peut s'arrêter écran éteint).
  let verrou = null;
  let veilleVoulue = false;
  async function demanderVeille() { try { if ('wakeLock' in navigator) { verrou = await navigator.wakeLock.request('screen'); verrou.addEventListener('release', () => { verrou = null; }); } } catch (e) { verrou = null; } }
  M.ecranAllume = function (oui) { veilleVoulue = !!oui; if (oui) demanderVeille(); else if (verrou) { verrou.release().catch(() => {}); verrou = null; } };
  M.ecranPossible = () => 'wakeLock' in navigator;
  document.addEventListener('visibilitychange', () => { if (!document.hidden && veilleVoulue && !verrou) demanderVeille(); });

  racine.Musique = M;
})(window);
