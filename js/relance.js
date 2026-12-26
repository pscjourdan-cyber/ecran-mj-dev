// Écran du MJ · « Ça cale » : trois relances tirées des notes de la scène, sans affichage.
// Les amorces sont inventées pour l'appli ; tout le reste est repris tel quel des notes. L'appli n'invente aucun lien entre les deux.
(function (racine) {
  'use strict';
  const L = {};
  const AMORCES = {
    indice: [
      'Quelqu\'un remarque ce qu\'ils ont manqué.', 'Un détail change, et leur saute aux yeux.', 'Un nouveau venu en parle sans le savoir.',
      'L\'indice vient à eux, là où ils sont déjà.', 'Un geste maladroit le met à découvert.', 'Quelqu\'un essaie de le faire disparaître.',
    ],
    // Sans verbe ni accord : le nom peut être celui d'une femme, d'un homme ou d'un groupe.
    perso: ['à bout de patience.', 'un marché à la bouche.', 'déjà sur le départ.', 'avec une question gênante.', 'sur le point de tout dire.', 'un service à demander.', 'en plein mensonge.', 'soudain de très bonne humeur.', 'une main tendue, une seule fois.', 'avec un secret de trop.', 'un reproche au bord des lèvres.', 'en route sans attendre personne.'],
    tenir: [
      'Un rappel tombe au mauvais moment.', 'Quelqu\'un vient demander des comptes.', 'Un messager arrive, hors d\'haleine.',
      'Un objet leur rappelle ce qu\'ils doivent.', 'Une rumeur court déjà à ce sujet.', 'Ce qu\'ils ont laissé derrière eux les rattrape.',
    ],
    imprevu: [
      'Un bruit, juste derrière eux. Puis plus rien.', 'La lumière baisse d\'un coup.', 'Quelqu\'un approche, et se croit seul.', 'Une odeur de fumée, de plus en plus forte.',
      'Un cri, au loin. Une voix connue ?', 'Quelque chose cède sous leurs pieds.', 'Un animal affolé passe entre eux.', 'Un de leurs sacs n\'est plus à sa place.',
      'Le temps tourne : il faut bouger, ou s\'abriter.', 'On les observe depuis un moment.', 'Quelqu\'un les prend pour d\'autres.', 'Le chemin du retour vient de se fermer.',
    ],
  };
  L.AMORCES = AMORCES;

  // Une fiche peut réunir plusieurs personnages (« Douna · Veut ») : une relance pour chacun.
  L.personnes = function (f) {
    const par = new Map();
    f.cles.forEach((k) => {
      if (k.cle !== 'veut' && k.cle !== 'levier') return;
      const i = k.label.lastIndexOf(' · '); const nom = i < 0 ? f.nom : k.label.slice(0, i);
      if (!par.has(nom)) par.set(nom, { s: 'perso', cle: 'perso:' + f.id + ':' + nom, nom, lignes: [] });
      par.get(nom).lignes.push([i < 0 ? k.label : k.label.slice(i + 3), k.valeur]);
    });
    return Array.from(par.values());
  };

  // Trois places : un indice, un personnage, une promesse. Une source vide laisse sa place à un autre personnage, sinon à un imprévu.
  L.places = function (src) {
    const { indices, persos, tenir } = src;
    const vides = 3 - [indices, persos, tenir].filter((l) => l.length).length;
    const nP = persos.length ? Math.min(persos.length, 1 + vides) : 0;
    const places = [];
    if (indices.length) places.push(indices);
    for (let i = 0; i < nP; i++) places.push(persos.filter((_, j) => j % nP === i));
    if (tenir.length) places.push(tenir);
    for (let i = places.length; i < 3; i++) places.push([{ s: 'imprevu', cle: 'imprevu:' + i, lignes: [] }]);
    return places;
  };

  // La relance montrée à une place : chaque tour change de sujet s'il y en a plusieurs, et toujours d'amorce.
  L.carte = function (places, rel, j) {
    const l = places[j]; const x = l[rel.tours[j] % l.length]; const am = AMORCES[x.s];
    // Deux places de même source se partagent les amorces (toujours en nombre multiple de 6) : jamais deux fois la même à l'écran.
    const memes = places.map((p, i) => i).filter((i) => places[i][0].s === x.s);
    const n = (memes.indexOf(j) + memes.length * (rel.base + rel.tours[j])) % am.length;
    return Object.assign({}, x, { amorce: x.s === 'perso' ? x.nom + ', ' + am[n] : am[n], id: x.cle + '|' + n });
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = L; else racine.Relance = L;
})(typeof self !== 'undefined' ? self : this);
