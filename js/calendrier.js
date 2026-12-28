// Écran du MJ · calendrier de la campagne : date du jeu, fêtes, échéances, journaux à la suite, roue de l'année. Sans affichage de l'appli.
// Le jour vient du voyage (camp.voyage.jour) : il n'y a qu'une date. Ici, on garde seulement où tombe le jour 1 dans l'année.
(function (racine) {
  'use strict';
  const C = {};
  C.AN = 365;
  // Huit périodes de 45 ou 46 jours, chacune ouverte par une fête : nom, premier jour (0 = Mi-hiver), période, saison (rang dans Voyage.SAISONS).
  C.FETES = [
    ['Mi-hiver', 0, 'Déclin de l\'hiver', 3], ['Jour de l\'Éveil', 46, 'Montée du printemps', 0], ['Bascule du printemps', 91, 'Déclin du printemps', 0], ['Jour vert', 137, 'Montée de l\'été', 1],
    ['Mi-été', 182, 'Déclin de l\'été', 1], ['Jour des Moissons', 228, 'Montée de l\'automne', 2], ['Bascule de l\'automne', 273, 'Déclin de l\'automne', 2], ['Jour de la Pourriture', 319, 'Montée de l\'hiver', 3],
  ];
  const fin = (i) => (i < 7 ? C.FETES[i + 1][1] : C.AN);
  C.duree = (i) => fin(i) - C.FETES[i][1];
  // d0 : jour de l'année où tombe le jour 1, null tant que le MJ ne l'a pas réglé. dec : fêtes décalées (clé : année × 8 + rang). ech : échéances, en jours de campagne.
  C.neuf = () => ({ d0: null, dec: {}, noms: {}, ech: [] });
  C.regle = (cal) => cal.d0 != null;
  const depuis = (cal, j) => cal.d0 + j - 1; // jours depuis la première Mi-hiver
  C.date = function (cal, j) {
    const d = ((depuis(cal, j) % C.AN) + C.AN) % C.AN; let i = 7; while (C.FETES[i][1] > d) i--;
    return { d, i, periode: C.FETES[i][2], n: d - C.FETES[i][1] + 1, saison: C.FETES[i][3] };
  };
  C.regler = function (cal, j, i, n) { cal.d0 = (((C.FETES[i][1] + n - 1 - (j - 1)) % C.AN) + C.AN) % C.AN; cal.dec = {}; };
  C.nomFete = (cal, i) => cal.noms[i] || C.FETES[i][0];
  const jourFete = (cal, k) => Math.floor(k / 8) * C.AN + C.FETES[k % 8][1] - cal.d0 + 1 + (cal.dec[k] || 0);
  C.fetes = function (cal, a, b) {
    const l = []; const an = (j) => Math.floor(depuis(cal, j) / C.AN);
    for (let k = Math.max(0, (an(a) - 1) * 8); k < (an(b) + 2) * 8; k++) { const j = jourFete(cal, k); if (j >= a && j <= b) l.push({ j, k: 'Fête', cle: k, t: C.nomFete(cal, k % 8) }); }
    return l.sort((x, y) => x.j - y.j);
  };
  // Une fête se décale de quelques jours, sans dépasser le milieu d'une période.
  C.decaler = (cal, k, d) => { cal.dec[k] = Math.max(-20, Math.min(20, (cal.dec[k] || 0) + d)); if (!cal.dec[k]) delete cal.dec[k]; };
  // Ce qui arrive du jour a au jour b. blessures : le reste est en heures, compté depuis le jour j.
  C.venir = function (cal, blessures, j, a, b) {
    const l = C.fetes(cal, a, b).concat(cal.ech.map((e) => ({ j: e.j, k: 'Échéance', cle: e.id, t: e.t })));
    blessures.forEach((x) => {
      const la = j + Math.max(0, Math.ceil(x.reste / 24));
      if (x.s === 'guerison') l.push({ j: la, k: 'Guérison', cle: x.id, t: x.pj + ' : ' + x.nom });
      if (x.s === 'danger') l.push({ j: x.unite === 'heure' || x.unite === 'jour' ? la : j, k: 'Danger', cle: x.id, t: x.pj + ' : ' + x.nom, fini: x.reste <= 0 });
    });
    return l.filter((x) => x.j >= a && x.j <= b).sort((x, y) => x.j - y.j);
  };
  C.dans = (n) => (n === 0 ? 'aujourd\'hui' : n === 1 ? 'demain' : n < 0 ? 'il y a ' + -n + ' j' : 'dans ' + n + ' j');
  C.phrase = function (cal, j) {
    const f = C.fetes(cal, j, j + 420)[0]; const n = f.j - j;
    return n ? f.t + (n === 1 ? ' demain' : ' dans ' + n + ' jours') : 'C\'est la fête : ' + f.t;
  };

  // Les journaux de tous les épisodes, une partie par séance, la plus récente d'abord. sources : [{ id, titre, quand, l }]
  C.chronique = function (sources) {
    const m = new Map();
    sources.forEach((s) => s.l.forEach((l) => {
      const cle = s.id + '|' + (l.s || 'avant');
      if (!m.has(cle)) m.set(cle, { cle, titre: s.titre, quand: l.s || null, tri: l.s || 0, l: [] });
      m.get(cle).l.push(l);
    }));
    return [...m.values()].sort((a, b) => b.tri - a.tri);
  };
  const plier = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // Découpe un texte autour de ce qui est cherché : [avant, trouvé, avant, trouvé, …, reste]. null : absent. Accents et majuscules ne comptent pas.
  C.trouver = function (texte, q) {
    const t = String(texte).normalize('NFC'); const but = plier(q.trim()); if (!but) return null;
    let plat = ''; const ou = []; [...t].forEach((c, i) => { for (const x of plier(c)) { plat += x; ou.push(i); } });
    const lettres = [...t]; const out = []; let de = 0; let p = plat.indexOf(but); if (p < 0) return null;
    while (p >= 0) { const a = ou[p]; const b = ou[p + but.length - 1] + 1; out.push(lettres.slice(de, a).join(''), lettres.slice(a, b).join('')); de = b; p = plat.indexOf(but, p + but.length); }
    return out.concat(lettres.slice(de).join(''));
  };

  // La roue : un dessin, sans texte des livres. marques : jours de campagne à signaler d'un point.
  const COULEURS = ['#7d9455', '#cfa23f', '#a65a32', '#6f8496'];
  C.roue = function (cal, j, marques, esc) {
    const P = (d, r) => { const a = d / C.AN * 2 * Math.PI - Math.PI / 2; return [(250 + r * Math.cos(a)).toFixed(1), (235 + r * Math.sin(a)).toFixed(1)]; };
    const date = C.regle(cal) ? C.date(cal, j) : null; const proche = date ? C.fetes(cal, j, j + 420)[0].cle % 8 : -1;
    const arc = (a, b) => `M${P(a, 166)}A166 166 0 0 1 ${P(b, 166)}L${P(b, 132)}A132 132 0 0 0 ${P(a, 132)}Z`;
    const mots = (t, x, y, cl) => { const m = t.split(' '); const k = t.length > 10 && m.length > 1 ? Math.ceil(m.length / 2) : m.length; const l = [m.slice(0, k).join(' '), m.slice(k).join(' ')].filter(Boolean); return `<text class="${cl}" x="${x}" y="${+y + 6 - (l.length - 1) * 9}">${l.map((w, i) => `<tspan x="${x}" dy="${i ? 18 : 0}">${esc(w)}</tspan>`).join('')}</text>`; };
    const centre = date ? date.periode.split(' ') : [];
    return `<svg class="cal-roue" viewBox="0 0 500 470" role="img" aria-label="${esc(date ? 'Roue de l\'année. ' + C.phrase(cal, j) : 'Roue de l\'année')}">`
      + C.FETES.map((f, i) => `<path d="${arc(f[1], fin(i))}" fill="${COULEURS[f[3]]}" stroke="#1b130c" stroke-width="3" opacity="${date && i === date.i ? 1 : 0.5}"/>`).join('')
      + C.FETES.map((f, i) => { const [x, y] = P(f[1], 149); const [u, w] = P(f[1], i % 4 ? 212 : 200); return `<circle cx="${x}" cy="${y}" r="${i === proche ? 11 : 7}" fill="${i === proche ? '#fbeabd' : '#1b130c'}" stroke="#dcb04e" stroke-width="3"/>` + mots(C.nomFete(cal, i), u, w, i === proche ? 'p' : ''); }).join('')
      + (date ? marques.map((m) => { const [x, y] = P(C.date(cal, m).d, 120); return `<circle class="m" cx="${x}" cy="${y}" r="5"/>`; }).join('')
        + `<path d="M${P(date.d, 176)}L${P(date.d - 1.6, 88)}L${P(date.d + 1.6, 88)}Z" fill="#fff3d4" stroke="#1b130c" stroke-width="2"/><text class="c1" x="250" y="216">${esc(centre[0])}</text><text class="c1" x="250" y="246">${esc(centre.slice(1).join(' '))}</text><text class="c2" x="250" y="276">jour ${date.n}</text>` : '')
      + '</svg>';
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = C; else racine.Calendrier = C;
})(typeof self !== 'undefined' ? self : this);
