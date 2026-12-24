// Écran du MJ · les deux banques de sons. Lu par l'appli et par sw.js (pour garder les sons hors ligne).
// Chaque son : [identifiant, nom affiché, nombre de variantes]. Fichiers : sons/<identifiant>-01.mp3, -02.mp3…
(function (racine) {
  'use strict';
  const COMBAT = [['rate', 'Coup raté', 10], ['parade', 'Parade', 10], ['epee', 'Coup d\'épée', 10], ['marteau', 'Marteau', 10], ['bouclier', 'Bouclier', 10], ['fleche', 'Flèche', 10], ['cri', 'Cri', 10], ['monstre', 'Monstre', 10]];
  racine.Banques = {
    combat: COMBAT,
    ambiance: [
      ['Temps', [['pluie', 'Pluie', 1], ['vent', 'Vent', 1], ['orage', 'Orage', 1], ['neige', 'Tempête de neige', 1]]],
      ['Nature', [['riviere', 'Rivière', 1], ['foret-jour', 'Forêt, le jour', 1], ['foret-nuit', 'Forêt, la nuit', 1], ['marais', 'Marais', 1]]],
      ['Lieux de vie', [['feu', 'Feu de camp', 1], ['taverne', 'Taverne', 1], ['marche', 'Marché', 1], ['forge', 'Forge', 1]]],
      ['Lieux sombres', [['grotte', 'Grotte', 1], ['crypte', 'Crypte', 1], ['murmures', 'Murmures', 1], ['foule', 'Foule en colère', 1]]],
    ],
    bruit: [
      ['Combat', COMBAT],
      ['Lieux', [['porte', 'Porte', 7], ['brise', 'Objet brisé', 7], ['pierres', 'Éboulement', 9], ['pas', 'Pas', 10]]],
      ['Créatures', [['corbeau', 'Corbeaux', 3], ['cheval', 'Cheval', 2], ['mort-vivant', 'Mort-vivant', 10]]],
      ['Moments forts', [['tonnerre', 'Tonnerre', 4], ['cloche', 'Cloche', 5], ['magie', 'Magie', 10], ['cor', 'Cor de guerre', 2]]],
    ],
    fichiers: (id, n) => Array.from({ length: n }, (_, i) => 'sons/' + id + '-' + String(i + 1).padStart(2, '0') + '.mp3'),
  };
  const B = racine.Banques;
  B.tousLesFichiers = () => [].concat(...B.ambiance.concat(B.bruit).map(([, l]) => [].concat(...l.map(([id, , n]) => B.fichiers(id, n)))));
})(typeof window === 'undefined' ? self : window);
