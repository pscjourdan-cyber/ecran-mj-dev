// Écran du MJ · module musique, isolé du reste de l'appli.
// La musique joue dans l'application YouTube, à côté : l'appli ouvre la bonne playlist, puis le MJ revient ici.
// Aucun lecteur chez nous, donc rien à l'écran ; l'appli ne sait pas ce que YouTube joue, elle retient ce qu'elle a demandé.
(function (racine) {
  'use strict';
  const CLE = racine.Canal.memoire + 'musique';
  let courant = null;   // { video?, liste?, titre, amb?, debut? } : la dernière musique demandée
  let statut = 'arret'; // arret | ailleurs | silence
  const ecouteurs = [];

  const garde = () => { try { return JSON.parse(racine.Coffre.getItem(CLE) || '{}') || {}; } catch (e) { return {}; } };
  function relire() { courant = garde().courant || null; }
  function memoriser() { try { racine.Coffre.setItem(CLE, JSON.stringify(Object.assign(garde(), { courant }))); } catch (e) {} }
  const etat = () => ({ statut, courant });
  function signaler(s) { statut = s; ecouteurs.forEach((f) => f(etat())); }

  // Le lien garde la vidéo avec sa playlist quand il a les deux : YouTube démarre alors tout seul.
  function chemin(m) {
    if (m.video) return '/watch?v=' + m.video + (m.liste ? '&list=' + m.liste : '') + (m.debut ? '&t=' + m.debut + 's' : '');
    return m.liste ? '/playlist?list=' + m.liste : '/';
  }
  // Sur Android, le lien vise l'application YouTube. Ailleurs, un nouvel onglet : l'écran du MJ n'est jamais remplacé.
  function partir(ch) {
    const web = 'https://www.youtube.com' + ch;
    if (!/Android/.test(navigator.userAgent)) { racine.open(web, '_blank', 'noopener'); return; }
    const a = document.createElement('a');
    a.href = 'intent://www.youtube.com' + ch + '#Intent;scheme=https;package=com.google.android.youtube;S.browser_fallback_url=' + encodeURIComponent(web) + ';end';
    a.click();
  }

  // Silence : YouTube ne se commande pas d'ici. Un son presque muet prend la parole un instant ; Android demande alors aux autres applis de se taire.
  let voix = null; let fin = 0;
  function souffle() {
    const f = 8000; const n = f * 12; const d = new DataView(new ArrayBuffer(44 + n * 2)); const mot = (o, t) => [...t].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
    mot(0, 'RIFF'); d.setUint32(4, 36 + n * 2, true); mot(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
    d.setUint32(24, f, true); d.setUint32(28, f * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); mot(36, 'data'); d.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) d.setInt16(44 + i * 2, 330 * Math.sin(2 * Math.PI * 45 * i / f), true);
    return URL.createObjectURL(new Blob([d], { type: 'audio/wav' }));
  }
  function prendreLaParole() {
    voix = voix || new Audio(souffle()); voix.currentTime = 0; clearTimeout(fin);
    voix.play().catch(() => {}); fin = setTimeout(() => voix.pause(), 3000);
  }

  relire();
  const M = {
    etat, relire,
    courant: () => courant,
    surChangement(f) { ecouteurs.push(f); },
    jouer(m) {
      if (!m || (!m.video && !m.liste)) return;
      clearTimeout(fin); if (voix) voix.pause();
      courant = Object.assign({}, m); memoriser(); signaler('ailleurs'); partir(chemin(m));
    },
    // « Continuer » dans une scène : rien à faire si la musique est déjà lancée.
    continuer(m) { if (statut !== 'ailleurs') M.jouer(m || courant); },
    ouvrir() { partir('/'); },
    silence() { prendreLaParole(); signaler('silence'); },
  };

  // Garder l'écran allumé pendant la séance.
  let verrou = null;
  let veilleVoulue = false;
  async function demanderVeille() { try { if ('wakeLock' in navigator) { verrou = await navigator.wakeLock.request('screen'); verrou.addEventListener('release', () => { verrou = null; }); } } catch (e) { verrou = null; } }
  M.ecranAllume = function (oui) { veilleVoulue = !!oui; if (oui) demanderVeille(); else if (verrou) { verrou.release().catch(() => {}); verrou = null; } };
  M.ecranPossible = () => 'wakeLock' in navigator;
  document.addEventListener('visibilitychange', () => { if (!document.hidden && veilleVoulue && !verrou) demanderVeille(); });

  racine.Musique = M;
})(window);
