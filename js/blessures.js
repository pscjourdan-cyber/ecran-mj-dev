// Écran du MJ · blessures critiques des PJ : délai avant la mort, Soins, guérison, séquelles. Sans affichage.
// Aucune table ici : les blessures se lisent dans une note du MJ (« type: blessures »). Sert dans l'appli et dans l'outil qui fabrique un paquet (Node).
(function (racine) {
  'use strict';
  const A = typeof module !== 'undefined' && module.exports ? require('./analyse.js') : racine.Analyse;
  const W = {};
  // Type de dégâts : nom, page du Manuel, titre reconnu dans la note.
  W.TYPES = {
    plaies: ['Plaie', 'p. 196', /plaie|beante/], chocs: ['Choc', 'p. 197', /choc/], perforations: ['Perforation', 'p. 198', /perfor/],
    psychiques: ['Esprit', 'p. 199', /psych|trauma|esprit/], autres: ['Autre (feu…)', 'p. 199', /autre|special/],
  };
  W.UNITES = ['round', 'minute', 'heure', 'jour'];
  const HEURES = { heure: 1, jour: 24 };
  W.estTable = (n) => /^blessures?( critiques?)?$/.test(A.typeNote(n));

  // Ce qu'une ligne de la note veut dire. fatale : 0 non, 1 oui, 2 mort sur le coup.
  function lireLigne(c) {
    const f = A.norm(c.fatale).replace(/[−–]/g, '-'); const d = A.norm(c.delai); const g = A.norm(c.guerison);
    const u = W.UNITES.find((x) => d.includes(x)); const m = f.match(/-\s*(\d)/);
    return {
      de: c.d66, nom: c.nom, effet: c.effet, fatale: /mort|instant/.test(f) ? 2 : /^oui/.test(f) ? 1 : 0, malus: m ? +m[1] : 0, unite: u || null,
      guerison: /perman|toujours/.test(g) ? 'P' : +(g.match(/(\d+)\s*d\s*6/) || [0, 0])[1],
    };
  }
  // Une table par titre. Une ligne sans nom n'est pas encore écrite : elle est laissée de côté.
  W.lireTable = function (texte) {
    const res = {}; let type = null; let cols = null;
    A.entete(texte).corps.split('\n').forEach((brut) => {
      const l = brut.trim(); const t = l.match(/^#+\s+(.+)$/);
      if (t) { const n = A.norm(t[1]); type = Object.keys(W.TYPES).find((k) => W.TYPES[k][2].test(n)) || null; cols = null; return; }
      if (!l.startsWith('|')) { cols = null; return; }
      if (!type) return;
      const c = l.replace(/^\||\|$/g, '').split('|').map((x) => x.replace(/\*+/g, '').trim());
      if (c.every((x) => /^:?-{2,}:?$/.test(x))) return;
      if (!cols) { const n = c.map(A.norm); const ou = (re) => n.findIndex((x) => re.test(x)); cols = { d66: ou(/d66|^de$/), nom: ou(/blessure|traumatisme|^nom$/), fatale: ou(/fatal/), delai: ou(/delai|limite/), effet: ou(/effet/), guerison: ou(/guerison|recuperation/) }; return; }
      const v = {}; Object.entries(cols).forEach(([k, i]) => { v[k] = (i >= 0 && c[i]) || ''; });
      if (v.nom) (res[type] = res[type] || []).push(lireLigne(v));
    });
    return res;
  };
  // La ligne d'un D66 : « 11-12 », « 11 à 12 » ou « 65 ».
  W.ligne = (table, type, d) => (table[type] || []).find((l) => { const n = (String(l.de).match(/\d+/g) || []).map(Number); return n.length && d >= n[0] && d <= (n[1] || n[0]); }) || null;

  // État d'une blessure : danger, lancer (sauvé, guérison à tirer), guerison, sequelle, fin, mort.
  // « reste » est en rounds ou en minutes, sinon en heures.
  W.creer = function (x, d) {
    const b = { pj: x.pj, nom: x.nom, effet: x.effet || '', malus: x.malus || 0, unite: x.unite || null, de: x.guerison || 0, s: '', reste: 0, essais: [], demi: false, soigneur: null };
    if (x.fatale === 2) b.s = 'mort'; else if (x.fatale) { b.s = 'danger'; b.reste = d * (HEURES[b.unite] || 1); } else apres(b, d);
    return b;
  };
  function apres(b, d) { if (b.de === 'P') b.s = 'sequelle'; else if (!b.de) b.s = 'fin'; else if (d) { b.s = 'guerison'; b.reste = d * 24; } else b.s = 'lancer'; }
  W.sauver = (b) => { b.reste = 0; b.soigneur = null; apres(b); };
  W.guerison = (b, d) => apres(b, d);
  W.demi = (b) => { b.reste = Math.ceil(W.compte(b) / 2) * 24; b.demi = true; };
  W.compte = (b) => Math.ceil(b.reste / (b.s === 'guerison' ? 24 : HEURES[b.unite] || 1) - 1e-9);
  W.regler = function (b, d) { const p = b.s === 'guerison' ? 24 : HEURES[b.unite] || 1; b.reste = Math.max(b.s === 'guerison' ? 1 : 0, W.compte(b) + d) * p; };
  // Malus aux Soins : celui de la blessure, et −2 pour se soigner soi-même.
  W.malus = (b, qui) => -(b.malus || 0) - (qui === b.pj ? 2 : 0);
  const pl = (n, u) => n + ' ' + u + (n > 1 ? 's' : '');
  W.temps = (b) => (b.s === 'danger' ? (b.reste > 0 ? pl(W.compte(b), b.unite) : 'Délai écoulé') : b.s === 'guerison' ? pl(W.compte(b), 'jour') : { lancer: 'À lancer', sequelle: 'Pour toujours', fin: 'Guérie', mort: 'Mort' }[b.s]);
  W.alerte = (b) => (b.reste > 0 ? pl(W.compte(b), b.unite) + ' avant la mort' : 'délai écoulé, à toi de trancher');
  // Le plus pressé d'abord. Un délai écoulé passe avant tout.
  const rang = (b) => (b.reste <= 0 ? -1 : W.UNITES.indexOf(b.unite) * 1000 + b.reste);
  W.dangers = (l, pj) => l.filter((b) => b.s === 'danger' && (!pj || b.pj === pj)).sort((a, b) => rang(a) - rang(b));

  // Le temps passe. L'appli ne tue personne : à zéro, elle prévient. Rend les blessures qui viennent de guérir.
  W.passer = function (l, heures) {
    const finies = [];
    l.forEach((b) => {
      if (b.s === 'danger') b.reste = HEURES[b.unite] ? Math.max(0, b.reste - heures) : 0;
      else if (b.s === 'guerison') { b.reste -= heures; if (b.reste <= 0) { b.reste = 0; b.s = 'fin'; finies.push(b); } }
    });
    return finies;
  };
  W.round = (l) => l.forEach((b) => { if (b.s === 'danger' && b.unite === 'round') b.reste = Math.max(0, b.reste - 1); });

  if (typeof module !== 'undefined' && module.exports) module.exports = W; else racine.Blessures = W;
})(typeof self !== 'undefined' ? self : this);
