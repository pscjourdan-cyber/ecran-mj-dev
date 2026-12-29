// Écran du MJ · « Relire » : les remarques du MJ sur un passage, à traiter ensuite avec Claude. Sans affichage.
// Rangées par épisode sous `remarques/<id>`, à côté des notes, qui ne changent jamais ici.
// Une remarque : { id, maj, sc (scène), num, titre, cle (place du passage), genre, passage, note, effacee?, traitee? }
(function (racine) {
  'use strict';
  const R = {};
  R.MOTS = ['Trop IA', 'Plus court', 'Pas clair', 'À supprimer'];
  R.GENRES = { titre: 'Titre', lire: 'À lire', lirepj: 'À lire à un joueur', replique: 'Réplique', note: 'Texte', puces: 'Liste', secret: 'Secret', indice: 'Indice', musique: 'Musique', tableau: 'Tableau', cases: 'Cases', combat: 'Combat', branche: 'Branche', ensuite: 'Ensuite', image: 'Image' };
  // Le passage tel qu'il est écrit, pour que Claude le retrouve dans la note
  R.texte = function (b) {
    if (b.t === 'replique') return b.nom + (b.ton ? ' (' + b.ton + ')' : '') + ' : « ' + b.texte + ' »' + (b.apres ? ' ' + b.apres : '');
    if (b.t === 'puces') return b.items.map((x) => '- ' + x.texte).join('\n');
    if (b.t === 'tableau') return [b.entetes].concat(b.lignes).filter((l) => l.length).map((l) => l.join(' | ')).join('\n');
    if (b.t === 'branche') return 'Si : ' + b.label;
    if (b.t === 'musique') return 'MUSIQUE : ' + (b.items.map((x) => x.titre || x.action || '').filter(Boolean).join(', ') || b.texte || '');
    if (b.t === 'cases') return b.items.join('\n');
    if (b.t === 'indice') return b.texte + (b.secours ? '\nSecours : ' + b.secours : '');
    return b.texte || b.titre || R.GENRES[b.t] || '';
  };
  R.bloc = function (sc, cle) { // « scène:3.1 » : la branche 3, son passage 1
    if (!cle.startsWith(sc.id + ':')) return null;
    let l = sc.blocs; let b = null;
    for (const i of cle.slice(sc.id.length + 1).split('.')) { b = l && l[+i]; l = b && b.blocs; }
    return b || null;
  };
  R.vives = (l) => l.filter((r) => !r.effacee && !r.traitee);
  // La remarque d'un passage. S'il a changé de place, on le reconnaît à son texte.
  R.pour = function (l, sc, cle, b) {
    const t = R.texte(b); const ici = l.filter((r) => r.sc === sc.id && r.passage === t);
    return ici.find((r) => r.cle === cle) || ici.find((r) => { const x = r.cle && R.bloc(sc, r.cle); return !x || R.texte(x) !== t; }) || null;
  };
  // Deux versions de la liste (deux appareils, ou Claude) : pour chaque remarque, la plus récente l'emporte, rien ne se perd.
  R.fusionner = function (a, b) {
    const m = new Map(); a.concat(b).forEach((r) => { const x = m.get(r.id); if (!x || r.maj > x.maj) m.set(r.id, r); });
    return [...m.values()].sort((x, y) => (x.id < y.id ? -1 : 1));
  };
  R.enTexte = (episode, l) => '# Mes remarques · ' + episode + '\n' + l.map((r) => '\n## Scène ' + r.num + '. ' + r.titre + (r.passage ? ' · ' + (R.GENRES[r.genre] || 'Texte') + '\n' + r.passage.split('\n').map((x) => '> ' + x).join('\n') : ' · toute la scène') + '\n\nÀ changer : ' + r.note + '\n').join('');
  if (typeof module !== 'undefined' && module.exports) module.exports = R; else racine.Relecture = R;
})(typeof self !== 'undefined' ? self : this);
