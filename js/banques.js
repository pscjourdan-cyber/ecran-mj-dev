// Écran du MJ · les deux banques de sons. Lu par l'appli et par sw.js (pour garder les sons hors ligne).
// Chaque son : [identifiant, nom affiché, nombre de variantes]. Fichiers : sons/<identifiant>-01.mp3, -02.mp3…
(function (racine) {
  'use strict';
  const COMBAT = [['epee', 'Coup d\'épée', 10], ['rate', 'Coup raté', 10], ['parade', 'Parade', 10], ['bouclier', 'Bouclier', 10], ['marteau', 'Marteau', 10], ['fleche', 'Flèche', 10], ['cri', 'Cri', 10], ['monstre', 'Monstre', 10]];
  racine.Banques = {
    cache: racine.Canal.caches + 'sons-1', // à renommer (-2, -3…) quand un fichier de son change
    combat: COMBAT,
    ambiance: [
      ['Temps', [['pluie', 'Pluie', 1], ['vent', 'Vent', 1], ['orage', 'Orage', 1], ['neige', 'Tempête de neige', 1]]],
      ['Nature', [['riviere', 'Rivière', 1], ['foret-jour', 'Forêt, le jour', 1], ['foret-nuit', 'Forêt, la nuit', 1], ['marais', 'Marais', 1]]],
      ['Lieux de vie', [['feu', 'Feu de camp', 1], ['taverne', 'Taverne', 1], ['marche', 'Marché', 1], ['forge', 'Forge', 1]]],
      ['Lieux sombres', [['grotte', 'Grotte', 1], ['crypte', 'Crypte', 1], ['murmures', 'Murmures', 1], ['foule', 'Foule en colère', 1]]],
    ],
    bruit: [
      ['Lieux', [['porte', 'Porte', 7], ['brise', 'Objet brisé', 7], ['pierres', 'Éboulement', 9], ['pas', 'Pas', 10]]],
      ['Créatures', [['loup', 'Loup', 10], ['corbeau', 'Corbeaux', 3], ['cheval', 'Cheval', 2], ['mort-vivant', 'Mort-vivant', 10]]],
      ['Moments forts', [['tonnerre', 'Tonnerre', 4], ['cloche', 'Cloche', 5], ['magie', 'Magie', 10], ['cor', 'Cor de guerre', 2]]],
      ['Combat', COMBAT],
    ],
    // Dessin de chaque son : un tracé SVG de 24 × 24.
    icones: {
      'pluie': 'M7 14a4 4 0 0 1 .5-8 5 5 0 0 1 9.4 1.4A3.4 3.4 0 0 1 17 14zM8 17l-1 3M12 17l-1 3M16 17l-1 3',
      'vent': 'M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7',
      'orage': 'M7 13a4 4 0 0 1 .5-8 5 5 0 0 1 9.4 1.4A3.4 3.4 0 0 1 17 13M13 11l-3 5h4l-3 5',
      'neige': 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5',
      'riviere': 'M3 8c3-3 6 3 9 0s6 3 9 0M3 13c3-3 6 3 9 0s6 3 9 0M3 18c3-3 6 3 9 0s6 3 9 0',
      'foret-jour': 'M8 3L4 10h2l-3 6h10l-3-6h2zM8 16v5M18 9a2 2 0 1 0 .01 0M18 4v2M18 14v2M23 10h-1',
      'foret-nuit': 'M8 3L4 10h2l-3 6h10l-3-6h2zM8 16v5M21 9a4 4 0 1 1-4-5 3.200 3.200 0 0 0 4 5z',
      'marais': 'M4 20h16M7 20V9M12 20V6M17 20v-9M7 9V5M12 6V2M17 11V7M9 14l-2 2M14 12l-2 2',
      'feu': 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9zM4 21h16',
      'taverne': 'M5 7h10v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM15 10h2a3 3 0 0 1 0 6h-2M8 11v5M12 11v5M5 7c0-3 3-4 5-2 3-2 5 0 5 2',
      'marche': 'M3 9l2-5h14l2 5M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M5 12v9h14v-9',
      'forge': 'M3 9h13l5-2v3c-3 0-5 2-5 4H9c0-3-6-2-6-5zM9 14v3M15 14v3M6 20h12v-3H6z',
      'grotte': 'M2 20L8 6l4-2 5 3 5 13zM9 20c0-5 1-7 3-7s3 2 3 7',
      'crypte': 'M6 21V10a6 6 0 0 1 12 0v11zM12 8v7M9.500 10.500h5M3 21h18',
      'murmures': 'M4 12c0-5 4-8 8-8s8 3 8 7-3 7-7 7l-5 3v-4c-2-1-4-3-4-5zM8 11h.01M12 11h.01M16 11h.01',
      'foule': 'M8 8a2.500 2.500 0 1 0 .01 0M16 8a2.500 2.500 0 1 0 .01 0M3 20c0-4 2-6 5-6s5 2 5 6M13 15c4-3 8 0 8 5M4 3l2 2M20 3l-2 2M12 2v3',
      'epee': 'M20 3l-1 5L9 18l-3-3L16 5zM4 14l6 6M7 17l-4 4',
      'rate': 'M3 17C8 17 15 13 19 5M7 21c6 0 11-4 14-10M3 12c4 0 8-2 11-6',
      'parade': 'M4 4l12 12M20 4L8 16M14 18l4-4M6 14l4 4M17 17l3 3M7 17l-3 3M12 2v3',
      'bouclier': 'M12 3l8 3v5c0 5-3.500 8-8 10-4.500-2-8-5-8-10V6zM12 7v9M8.500 11h7',
      'marteau': 'M6 4h11v6H6zM10 10v11h3V10M17 5l3 2-3 2',
      'fleche': 'M4 20L19 5M13 4h7v7M4 20l1-5M4 20l5-1M7 17l-3-1M7 17l1 3',
      'cri': 'M12 3a8 8 0 0 0-8 9c0 5 4 9 8 9s8-4 8-9a8 8 0 0 0-8-9zM8 9l2 1M16 9l-2 1M12 13a2.500 3 0 1 0 .01 0',
      'monstre': 'M5 9L3 3l5 3a9 9 0 0 1 8 0l5-3-2 6c1 6-2 12-7 12S4 15 5 9zM8.500 11l2 1M15.500 11l-2 1M8 16l2 1 2-1 2 1 2-1',
      'porte': 'M6 21V4h12v17M3 21h18M14 12h.01',
      'brise': 'M8 3h8v4l3 4v10H5V11l3-4zM12 11l-2 3 4 2-2 5',
      'pierres': 'M3 20l3-6 5-1 3 7zM14 20l2-5 4 1 1 4zM9 9l3-4 4 2-1 4-4 1zM19 4v4',
      'pas': 'M8 4c2 0 3 2 3 5s-1 4-3 4-3-1-3-4 1-5 3-5zM6 15h4v2a2 2 0 0 1-4 0zM16 8c2 0 3 2 3 5s-1 4-3 4',
      'loup': 'M4 21l2-9 5-3 5-6 1 5 3 2-4 3-3 8M11 9l-1 4',
      'corbeau': 'M3 8l5-2c2-3 7-2 8 2l5 9-6-2c-5 3-10 0-10-6zM10 15l-1 6M13 16l1 5M8 7h.01',
      'cheval': 'M6 21c0-6 2-8 2-12l3-5 2 2c4 1 6 5 6 9l-3 2-3-3c-1 3 1 4 1 7M12 9h.01',
      'mort-vivant': 'M12 3a8 8 0 0 0-5 14v4h10v-4a8 8 0 0 0-5-14zM9 11a1 1 0 1 0 .01 0M15 11a1 1 0 1 0 .01 0M10 21v-3M14 21v-3',
      'tonnerre': 'M13 2L5 13h6l-2 9 10-13h-7z',
      'cloche': 'M6 17c2-2 2-5 2-8a4 4 0 0 1 8 0c0 3 0 6 2 8zM10 20a2 2 0 0 0 4 0M12 3v2',
      'magie': 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 17v4M17 19h4M4 3v4M2 5h4',
      'cor': 'M3 7c6 0 6 8 12 8l6-7v13l-6-3C8 19 8 11 3 11z',
    },
    fichiers: (id, n) => Array.from({ length: n }, (_, i) => 'sons/' + id + '-' + String(i + 1).padStart(2, '0') + '.mp3'),
  };
  const B = racine.Banques;
  B.tousLesFichiers = () => [].concat(...B.ambiance.concat(B.bruit).map(([, l]) => [].concat(...l.map(([id, , n]) => B.fichiers(id, n)))));
})(typeof window === 'undefined' ? self : window);
