// Écran du MJ · Expérience : les dix questions de fin de séance (Manuel du joueur, p. 39), sans affichage.
// Des libellés reformulés, rien de recopié. Le journal propose, le meneur décide.
(function (racine) {
  'use strict';
  const QUESTIONS = [
    ['present', 'Présent à la séance'], ['case', 'Une case de carte inconnue'], ['site', 'Un nouveau site d\'aventure'], ['monstre', 'Un monstre vaincu'], ['tresor', 'Un trésor (1 pièce d\'or ou plus)'],
    ['forteresse', 'Du neuf dans la forteresse'], ['atout', 'Son Atout activé'], ['secret', 'Son terrible secret l\'a fait souffrir'], ['risque', 'Sa vie risquée pour un autre PJ'], ['exploit', 'Un exploit'],
  ];
  const DEPENSER = [['Compétence', 'niveau visé × 5'], ['Talent', 'rang visé × 3'], ['Magie sans mentor', 'coût triplé']];

  // Ce que le journal d'une séance dit déjà. estMonstre(ligne) : vrai si l'adversaire tombé est un monstre.
  // indice : la ligne affichée sous la question ; coche : la réponse est oui tant que le meneur n'y touche pas.
  function selonJournal(lignes, estMonstre) {
    const r = { present: { indice: 'Tout le groupe, sauf si tu décoches', coche: true } };
    const quarts = lignes.filter((l) => l.k === 'Voyage' && /, guide : /.test(l.t)).length;
    if (quarts) r.case = { indice: 'Voyage : le groupe a avancé ' + (quarts > 1 ? quarts + ' fois' : 'une fois') };
    const scenes = lignes.filter((l) => l.k === 'Scène jouée').map((l) => l.t.replace(/^Scène \S+ · /, ''));
    if (scenes.length) r.site = { indice: scenes.length > 2 ? scenes.length + ' scènes jouées' : (scenes.length > 1 ? 'Scènes jouées : ' : 'Scène jouée : ') + scenes.join(', ') };
    const tombes = lignes.filter((l) => l.k === 'Mort' || l.k === 'Hors combat'); const monstres = tombes.filter(estMonstre);
    const vus = monstres.length ? monstres : tombes;
    if (vus.length) r.monstre = { indice: (monstres.length ? 'Au journal : ' : 'Pas un monstre ? ') + vus[0].t.replace(/ \(round \d+\)$/, '') + (vus.length > 1 ? ' et ' + (vus.length - 1) + (vus.length > 2 ? ' autres' : ' autre') : ''), coche: monstres.length > 0 };
    // Un secret ou un Atout marqué « Joué » dans une scène : la case de ce PJ seulement (voir js/histoire.js).
    ['atout', 'secret'].forEach((q) => { const pour = [...new Set(lignes.filter((l) => l.k === 'Histoire' && l.cle.split('|')[1] === q).map((l) => l.cle.split('|')[2]))]; if (pour.length) r[q] = { indice: 'Joué : ' + pour.join(', '), pour }; });
    return r;
  }
  // rep : { 'question|PJ': true ou false }, seulement ce que le meneur a touché. Un absent ne gagne rien, mais ses réponses restent.
  const brut = (rep, j, q, n) => { const v = rep[q + '|' + n]; return v == null ? !!(j[q] && (j[q].coche || (j[q].pour || []).includes(n))) : v; };
  const oui = (rep, j, q, n) => brut(rep, j, 'present', n) && brut(rep, j, q, n);
  const total = (rep, j, n) => QUESTIONS.filter(([q]) => oui(rep, j, q, n)).length;
  function basculer(rep, j, q, n) { rep[q + '|' + n] = !brut(rep, j, q, n); }
  // Toucher la question : tout le monde, ou personne si tout le monde y est déjà.
  function tous(rep, j, q, noms) {
    const la = q === 'present' ? noms : noms.filter((n) => oui(rep, j, 'present', n)); const plein = la.every((n) => brut(rep, j, q, n));
    la.forEach((n) => { rep[q + '|' + n] = !plein; });
  }
  const minuscule = (t) => t[0].toLowerCase() + t.slice(1).replace(/ \(.*\)$/, '');
  function markdown(rep, j, noms) {
    return noms.map((n) => '- ' + n + ' : ' + (oui(rep, j, 'present', n) ? '+' + total(rep, j, n) + ' EXP (' + QUESTIONS.filter(([q]) => oui(rep, j, q, n)).map(([, t]) => minuscule(t)).join(', ') + ')' : 'absent')).join('\n');
  }

  racine.Experience = { QUESTIONS, DEPENSER, selonJournal, oui, total, basculer, tous, markdown };
})(typeof window === 'undefined' ? globalThis : window);
