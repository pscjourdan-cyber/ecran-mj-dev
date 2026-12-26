// Écran du MJ · ce qui naît en séance : le texte envoyé vers le carnet du MJ (Google Keep ou autre). Sans affichage.
// L'appli n'est pas un carnet de plus : elle ne garde ces idées que le temps de les envoyer.
(function (racine) {
  'use strict';
  const C = {};
  C.GENRES = { decor: 'Décor', toucher: 'À toucher', reagir: 'Pour un PJ', idee: 'Idée' };
  const puce = (t, o) => '- ' + String(t).trim().replace(/\s*\n+\s*/g, '\n  ') + (o ? ' (' + o + ')' : '');
  // idees et promesses : [{ t, o }], o dit d'où ça vient
  C.texte = function (idees, promesses) {
    const l = [];
    if (idees.length) l.push('Idées nées en jeu :', ...idees.map((x) => puce(x.t, x.o)), '');
    if (promesses.length) l.push('Promesses et conséquences à tenir :', ...promesses.map((x) => puce(x.t, x.o)), '');
    return l.join('\n').trim();
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = C; else racine.Carnet = C;
})(typeof self !== 'undefined' ? self : this);
