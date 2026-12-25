// Quel site est-ce ? Le site de dev et le site stable partagent la même adresse (github.io), donc la même mémoire de navigateur :
// chacun range ses données et ses copies hors ligne sous son propre préfixe. outils/publier.mjs met « stable: true » dans la copie stable.
(function (racine) {
  'use strict';
  const stable = false;
  racine.Canal = {
    stable,
    nom: 'L\'Écran du MJ',
    memoire: stable ? 'mj-stable/' : 'ecran-mj/', // localStorage
    caches: stable ? 'mj-stable-' : 'ecran-mj-', // copies hors ligne
    neutre: 'ecran-mj/', // préfixe écrit dans les sauvegardes, pour passer d'un site à l'autre
  };
})(typeof self !== 'undefined' ? self : this);
