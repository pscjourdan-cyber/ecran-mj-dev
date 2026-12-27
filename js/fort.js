// Écran du MJ · le fort des joueurs : experts, chantiers, Menace et assauts. Sans affichage.
// Aucun nom ici : le fort et ses habitants viennent d'une note du MJ (« type: fort ») ou de ce qu'il tape. Sert dans l'appli et dans l'outil qui fabrique un paquet (Node).
(function (racine) {
  'use strict';
  const A = typeof module !== 'undefined' && module.exports ? require('./analyse.js') : racine.Analyse;
  const Fo = {};
  // Bâtiments : nom, cases, effet.
  Fo.BATIMENTS = {
    forge: ['Forge', 5, '+1 dé à chaque tour d\'assaut'], armes: ['Salle d\'armes', 5, '+1 case de mur pendant un assaut'], carriere: ['Carrière', 5, ''],
    tir: ['Champ de tir', 5, '+4 dés au premier tour d\'un assaut'], pigeonnier: ['Pigeonnier', 3, 'Un des deux envois arrive dès cette séance'], cheminee: ['Cheminée', 3, '3 péons viennent se mettre au chaud'],
    tour: ['Tour de garde', 8, 'La Menace passe de 3 à 5 cases'], remparts: ['Remparts', 8, '2 cases de mur de plus'],
  };
  // Pouvoirs : ce qu'on choisit, ce qui arrive, mots reconnus dans la note, atelier nécessaire.
  Fo.POUVOIRS = {
    rations: ['1d6 rations', 'Lancez 1d6 : autant de rations.', /ration|poisson|nourriture/],
    peons: ['3 péons de plus', '3 péons s\'installent.', /peon/],
    chantier: ['2 cases de chantier de plus', 'Le chantier avance de 2 cases de plus.', /chantier/],
    menace: ['Un 1 ne compte pas au prochain jet', 'Un des 1 du jet ne comptera pas.', /menace/],
    question: ['La réponse à une question', 'La réponse à votre question est arrivée.', /question|reponse/],
    tonneau: ['Un tonneau qui délie une langue', 'Un tonneau à offrir : il délie une langue.', /tonneau|langue/],
    murs: ['2 cases de mur réparées, ou 1 case en plus', '2 cases de mur sont réparées. Si rien n\'est abîmé, une case s\'ajoute jusqu\'au prochain assaut.', /\bmurs?\b/, 'carriere'],
    entrainement: ['Un PJ entraîné : +1 dé en combat', 'Un PJ entraîné : +1 dé en combat pour cette séance.', /entrain/, 'armes'],
    materiel: ['Une arme ou une armure réparée ou améliorée', 'Une arme ou une armure revient réparée ou améliorée.', /materiel|\barmes?\b|armure/, 'forge'],
  };
  Fo.ETATS = ['Va bien', 'Blessé', 'En danger'];
  const pl = (n, m) => n + ' ' + m + (n > 1 ? 's' : '');
  const bat = (k) => Fo.BATIMENTS[k];
  Fo.nom = (k) => bat(k)[0]; Fo.cases = (k) => bat(k)[1];

  // ---------- La note du MJ ----------
  Fo.estNote = (n) => /^(fort|forteresse)$/.test(A.typeNote(n)) && !/modele/.test(A.norm(A.base(n.chemin)));
  const pouvoirDe = (t) => { const n = A.norm(t); if (!n || /^[-–—]$/.test(n)) return null; return Object.keys(Fo.POUVOIRS).find((k) => Fo.POUVOIRS[k][2].test(n)) || 'libre'; };
  const net = (t) => String(t || '').replace(/!?\[\[(?:[^\]|]*\|)?([^\]|#]+)(?:#[^\]|]*)?\]\]/g, '$1').replace(/\*+/g, '').trim();
  // Un tableau des habitants : Nom, Métier, Pouvoir, Phrase, Péons, Au fort (oui, à venir). L'ordre des colonnes est libre.
  Fo.lireNote = function (note) {
    const { corps } = A.entete(note.texte); const r = { nom: A.base(note.chemin), peons: 6, menace: '', gens: [] }; let cols = null;
    corps.split('\n').forEach((brut) => {
      const l = brut.trim(); const t = l.match(/^#\s+(.+)$/); if (t) r.nom = net(t[1]);
      const m = l.match(/^[-*]?\s*\*\*([^*:]+?)\s*(?:\*\*\s*:|:\s*\*\*)\s*(.+)$/);
      if (m) { const k = A.norm(m[1]); if (/^peons/.test(k)) r.peons = Math.min(99, parseInt(m[2], 10) || 0); if (/^menace/.test(k)) r.menace = net(m[2]); }
      if (!l.startsWith('|')) { cols = null; return; }
      const c = l.replace(/\\\|/g, '\u0001').replace(/\[\[[^\]]*\]\]/g, (x) => x.replace(/\|/g, '\u0001')).replace(/^\||\|$/g, '').split('|').map((x) => net(x.replace(/\u0001/g, '|')));
      if (c.every((x) => /^:?-{2,}:?$/.test(x))) return;
      if (!cols) { const n = c.map(A.norm); const ou = (re) => n.findIndex((x) => re.test(x)); cols = { nom: ou(/^nom|expert|habitant/), metier: ou(/metier/), pouvoir: ou(/pouvoir/), phrase: ou(/phrase|replique/), peons: ou(/peon/), la: ou(/au fort|present|arriv/) }; return; }
      const v = (k) => (cols[k] >= 0 && c[cols[k]]) || ''; const nom = v('nom'); if (!nom) return;
      const id = A.norm(nom); if (r.gens.some((g) => g.id === id)) return;
      r.gens.push({ id, nom, metier: v('metier'), pouvoir: pouvoirDe(v('pouvoir')), texte: v('pouvoir'), phrase: v('phrase').replace(/^[«"“]\s*|\s*[»"”]$/g, ''), peons: parseInt(v('peons'), 10) || 0, la: !/^(non|a venir|attendu|plus tard)/.test(A.norm(v('la'))) });
    });
    return r;
  };

  // ---------- L'état, gardé dans la campagne ----------
  // et : -1 premier chantier à choisir, 0 on reçoit, 1 les dés, 2 on choisit, 3 c'est parti.
  Fo.neuf = (n) => ({ v: 1, nom: n.nom, menace: n.menace || '', se: 1, et: -1, x6: 0, x1: 0, ch: null, suite: null, fi: [], pr: {}, av: 0, me: 0, pe: n.peons == null ? 6 : n.peons, br: 0, tmp: 0, rep: true, na: 0,
    as: null, men: null, bi: null, rec: [], pick: [], deja: null, dona: false, dpj: false, dex: false, mob: false, chau: false, q: '', gens: {}, plus: [], jo: [], avant: null, retour: null, quand: 0 });
  // Les habitants de la note, puis ceux ajoutés dans l'appli ; ce qui a été touché passe avant la note.
  Fo.gens = (f, note) => { const l = ((note && note.gens) || []).slice(); f.plus.forEach((x) => { if (!l.some((g) => g.id === x.id)) l.push(x); }); return l.map((g) => Object.assign({ st: 0 }, g, f.gens[g.id])); };
  const de = (g, id) => g.find((x) => x.id === id);
  Fo.atelier = (h) => (Fo.POUVOIRS[h.pouvoir] || [])[3] || null;
  Fo.choix = (h) => (h.pouvoir === 'libre' ? h.texte : Fo.POUVOIRS[h.pouvoir][0]);
  Fo.arrive = (h) => (h.pouvoir === 'libre' ? h.texte : Fo.POUVOIRS[h.pouvoir][1]);
  Fo.fini = (f, k) => f.fi.includes(k);
  Fo.experts = (g) => g.filter((h) => h.la && h.pouvoir);
  Fo.pret = (f, h) => !Fo.atelier(h) || Fo.fini(f, Fo.atelier(h));
  Fo.libre = (f, h) => h.la && !!h.pouvoir && Fo.pret(f, h) && !h.st && !f.rec.includes(h.id);
  Fo.aChoisir = (f, g) => (f.mob ? 0 : Math.min(2, g.filter((h) => Fo.libre(f, h)).length));
  const envoie = (f, g, p) => f.rec.map((id) => de(g, id)).find((h) => h && h.pouvoir === p);
  Fo.envoie = envoie;
  Fo.menaceMax = (f) => (Fo.fini(f, 'tour') ? 5 : 3);
  Fo.mursMax = (f) => 4 + Math.floor(f.pe / 10) + (Fo.fini(f, 'remparts') ? 2 : 0);
  Fo.murs = (f) => Math.max(0, Fo.mursMax(f) - f.br) + f.tmp;
  // Un atelier attend son expert, sauf si personne n'est fait pour lui.
  Fo.occupant = (g, k) => g.find((h) => Fo.atelier(h) === k) || null;
  Fo.chantiers = (f, g) => Object.keys(Fo.BATIMENTS).filter((k) => { if (Fo.fini(f, k)) return false; const l = g.filter((h) => Fo.atelier(h) === k); return !l.length || l.some((h) => h.la); });
  Fo.effet = (g, k) => { const h = Fo.occupant(g, k); return [h ? h.nom + ' : ' + Fo.choix(h).replace(/^\p{Lu}/u, (c) => c.toLowerCase()) : '', bat(k)[2]].filter(Boolean).join('. ') || 'Un atelier pour un mineur'; };
  const photo = (f) => JSON.stringify(Object.assign({}, f, { avant: null, retour: null }));

  // ---------- Le début de séance ----------
  Fo.commencer = (f, k) => { f.ch = k; f.pr[k] = 1; f.et = 1; };
  function recevoir(f, h) { if (!h) return; if (h.pouvoir === 'peons') f.pe = Math.min(99, f.pe + 3); if (h.pouvoir === 'murs') { if (f.br) f.br = Math.max(0, f.br - 2); else f.tmp = Math.min(2, f.tmp + 1); } }
  Fo.recus = (f, g) => f.rec.filter((id) => id !== f.deja).map((id) => de(g, id)).filter(Boolean);
  Fo.donner = (f, g) => { Fo.recus(f, g).forEach((h) => recevoir(f, h)); f.deja = null; f.et = 1; };
  Fo.don = (f) => { if (Fo.peutDonner(f)) { f.pr[f.ch] += 1; f.dona = true; } };
  Fo.peutDonner = (f) => !!f.ch && !Fo.fini(f, f.ch) && !f.dona && f.pr[f.ch] < Fo.cases(f.ch) - 1;
  // Les dés du fort : 1 case, plus 1 par 6 ; chaque 1 fait monter la Menace. f.bi garde ce qui a bougé.
  Fo.jet = function (f, g) {
    f.avant = photo(f); const b = f.ch; const bi = []; let c = 1 + f.x6 + (envoie(f, g, 'chantier') ? 2 : 0); f.av = 0;
    if (f.br && f.rep) { const q = Math.min(f.br, c); f.br -= q; c -= q; bi.push(['Murs', pl(q, 'case') + ' réparée' + (q > 1 ? 's' : '')]); }
    if (b && !Fo.fini(f, b)) {
      const avant = f.pr[b]; f.pr[b] = Math.min(Fo.cases(b), avant + c); f.av = f.pr[b] - avant;
      if (f.pr[b] >= Fo.cases(b)) { f.fi.push(b); bi.push([Fo.nom(b), 'c\'est fini. ' + Fo.effet(g, b)]); } else bi.push([Fo.nom(b), (c ? pl(c, 'case') + ' de plus' : 'rien de plus cette fois') + ', ' + f.pr[b] + ' sur ' + Fo.cases(b)]);
    }
    const garde = f.x1 ? envoie(f, g, 'menace') : null; const u = f.x1 - (garde ? 1 : 0); f.me += u;
    bi.push(['Menace', (u ? pl(u, 'case') + ' de plus' : 'rien de nouveau') + (garde ? ', ' + garde.nom + ' en a arrêté une' : '')]);
    if (Fo.fini(f, 'cheminee') && !f.chau) { f.chau = true; f.pe = Math.min(99, f.pe + 3); }
    f.bi = bi; if (f.me >= Fo.menaceMax(f)) f.men = '?'; f.et = 2;
  };
  Fo.revenir = (f, k) => { if (!f[k]) return; const x = JSON.parse(f[k]); if (k === 'retour') x.avant = f.avant; Object.keys(f).forEach((c) => delete f[c]); Object.assign(f, x); };
  Fo.choisir = (f, g, id) => { if (f.pick.includes(id)) f.pick = f.pick.filter((x) => x !== id); else if (f.pick.length < 2 && Fo.libre(f, de(g, id))) f.pick.push(id); };
  Fo.pretAPartir = (f, g) => f.men !== '?' && f.pick.length >= Fo.aChoisir(f, g) && !(Fo.fini(f, f.ch) && Fo.chantiers(f, g).length && !f.suite);
  Fo.partir = function (f, g, t0) {
    f.retour = photo(f); if (f.suite) { f.ch = f.suite; f.pr[f.ch] = f.pr[f.ch] || 1; f.suite = null; }
    const noms = f.pick.map((id) => de(g, id)).filter(Boolean); const q = noms.some((h) => h.pouvoir === 'question') && f.q.trim();
    const t = f.bi.map(([a, b]) => a + ' : ' + b + '.').concat(f.men || [], noms.length ? 'Au travail : ' + noms.map((h) => h.nom).join(' et ') + '.' : [], q ? 'Question posée : « ' + q + ' »' : []).join(' ');
    f.jo.unshift([f.se, t]); f.jo.length = Math.min(f.jo.length, 30); f.av = 0; f.et = 3; f.quand = t0; return t;
  };
  Fo.pigeon = (f, g, id) => { if (Fo.fini(f, 'pigeonnier') && !f.deja && f.pick.includes(id)) { f.deja = id; recevoir(f, de(g, id)); } };
  // Ceux qui agissent sur les dés ne passent pas par le pigeonnier.
  Fo.parPigeon = (f, g) => f.pick.map((id) => de(g, id)).filter((h) => h && !['chantier', 'menace'].includes(h.pouvoir));
  Fo.suivante = function (f, g) {
    const rec = f.pick; const recus = rec.filter((id) => id !== f.deja && de(g, id)).length;
    Object.assign(f, { se: f.se + 1, et: recus ? 0 : 1, rec, pick: [], x6: 0, x1: 0, dona: false, mob: false, dpj: false, dex: false, men: null, bi: null, avant: null, retour: null });
    if (!recus) f.deja = null;
  };

  // ---------- L'assaut ----------
  Fo.preparer = (f) => { const n = Math.min(9, 4 + f.na); f.as = { st: 0, pj: f.dpj, ex: f.dex, A: n, sug: n, tour: 1, hd: 0, ha: 0, tot: 0, m: 0, m0: 0, A0: 0 }; };
  Fo.assaillir = (f) => { const a = f.as; a.m0 = a.m = Math.max(1, Fo.murs(f)) + (Fo.fini(f, 'armes') ? 1 : 0); a.A0 = a.A; a.st = 1; };
  Fo.force = (f) => { const a = f.as; return [['murs', a.m], ['PJ sur place', a.pj ? 1 : 0], ['experts', a.ex ? 2 : 0], ['forge', Fo.fini(f, 'forge') ? 1 : 0], ['champ de tir', a.tour === 1 && Fo.fini(f, 'tir') ? 4 : 0]].filter(([, n]) => n); };
  Fo.des = (f) => Fo.force(f).reduce((s, [, n]) => s + n, 0);
  Fo.tour = (f) => { const a = f.as; a.m = Math.max(0, a.m - a.ha); a.A = Math.max(0, a.A - a.hd); a.hd = a.ha = 0; if (a.m && a.A) a.tour++; else { a.st = 2; a.tot = f.pe ? a.m0 - a.m : 0; } };
  // Les murs qui tiennent rendent la moitié des péons ; à égalité, les murs ont cédé.
  Fo.pertes = (f) => { const a = f.as; const absents = Math.min(f.pe, a.tot); const tenu = a.m > 0; const reviennent = tenu ? Math.ceil(absents / 2) : 0; return { cases: a.m0 - a.m, absents, reviennent, net: absents - reviennent, tenu }; };
  Fo.finir = function (f) {
    const b = Fo.pertes(f); f.pe -= b.net; f.br = Math.min(Fo.mursMax(f), f.br + Math.max(0, b.cases - f.tmp)); f.tmp = 0; f.mob = f.as.ex; f.me = 0; f.na++; if (f.mob) f.pick = [];
    let x = null; if (!b.tenu) { x = f.fi.filter((k) => k !== f.ch).pop() || null; if (x) { f.fi = f.fi.filter((k) => k !== x); f.pr[x] = Math.floor(Fo.cases(x) / 2); f.br = Math.min(f.br, Fo.mursMax(f)); } }
    f.men = (b.tenu ? 'Le fort a tenu' : 'Les murs ont cédé') + '. ' + (b.net ? pl(b.net, 'péon') + ' perdu' + (b.net > 1 ? 's' : '') : 'Tous les péons sont là') + (b.cases ? ', ' + pl(b.cases, 'case') + ' de mur touchée' + (b.cases > 1 ? 's' : '') : '') + '.' + (x ? ' ' + Fo.nom(x) + ' : à moitié à refaire.' : '');
    f.as = null;
  };

  // ---------- Les habitants ----------
  Fo.accueillir = function (f, note, x) {
    const id = A.norm(x.nom); if (!id) return;
    if (!((note && note.gens) || []).some((g) => g.id === id) && !f.plus.some((g) => g.id === id)) f.plus.push({ id, nom: x.nom.trim(), metier: (x.metier || '').trim(), pouvoir: x.pouvoir || null, texte: '', phrase: '', peons: x.peons || 0, la: true });
    f.gens[id] = { la: true, st: 0 }; Fo.peons(f, x.peons || 0);
  };
  Fo.etat = (f, id, st) => { f.gens[id] = Object.assign({ la: true }, f.gens[id], { st }); if (st) f.pick = f.pick.filter((x) => x !== id); };
  Fo.quitter = (f, id) => { f.gens[id] = { la: false, st: 0 }; f.pick = f.pick.filter((x) => x !== id); };
  Fo.peons = (f, d) => { f.pe = Math.max(0, Math.min(99, f.pe + d)); f.br = Math.min(f.br, Fo.mursMax(f)); };

  // Le dessin du fort : nom court, place du nom, décalage, tracé. Chaque bâtiment est fini, en chantier ou à peine visible.
  Fo.DESSIN = {
    remparts: ['Remparts', 55, 0, '<path d="M20 172V118h18v10h16v-10h18v10h16v-10h18v54z"/>'],
    tour: ['Tour', 66, 0, '<path d="M42 172V52l-8-6V32h12v8h12v-8h16v8h12v-8h12v14l-8 6v120z"/><path class="fe" d="M61 66h10v16H61z"/>'],
    pigeonnier: ['Pigeonnier', 146, 0, '<path d="M128 172v-70h36v70zM122 102l24-28 24 28z"/><path class="fe" d="M137 112h7v7h-7zm11 0h7v7h-7z"/>'],
    cheminee: ['Salle', 318, -62, '<path d="M276 172V96h84v76zM268 96l50-44 50 44zM342 74V42h13v43z"/><path class="fe" d="M290 112h14v20h-14zm42 0h14v20h-14z"/>'],
    forge: ['Forge', 472, -116, '<path d="M440 172v-46h64v46zM434 126l20-24h36l20 24zM478 102V72h14v30z"/><path class="fe" d="M462 144h20v28h-20z"/>'],
    tir: ['Tir', 632, -186, '<path d="M628 172v-34h8v34zM632 104a20 20 0 1 0 .1 0zM606 172v-22h10v22zM648 172v-22h10v22z"/><path class="fe" d="M632 116a8 8 0 1 0 .1 0z"/>'],
    armes: ['Armes', 720, -180, '<path d="M678 172v-54h84v54zM670 118l50-30 50 30z"/><path class="fe" d="M690 130h12v16h-12zm48 0h12v16h-12zM713 144h14v28h-14z"/>'],
    carriere: ['Carrière', 976, -336, '<path d="M940 172l14-44 20-14 24 10 16 48z"/><path class="fe" d="M966 172v-20a10 10 0 0 1 20 0v20z"/>'],
  };
  Fo.dessin = (f) => `<svg viewBox="0 0 740 206" role="img" aria-label="Le fort : ${f.fi.length ? f.fi.map(Fo.nom).join(', ') : 'rien de construit'}${f.ch && !Fo.fini(f, f.ch) ? ' ; en chantier : ' + Fo.nom(f.ch) : ''}"><path d="M-400 172v-40l140-50 130 44L0 60 120 96l90 40 130-88 150 84 110-50 160 74 130-60 270 70v6z" fill="#1b2027"/><path d="M-400 172h1560v60H-400z" fill="#17130f"/>${Object.keys(Fo.DESSIN).map((k) => { const [t, x, dx, trait] = Fo.DESSIN[k]; const s = Fo.fini(f, k) ? 'ok' : k === f.ch ? 'c' : 'b'; return `<g class="${s}" stroke-width="1.5" transform="translate(${dx})">${trait}${s === 'b' ? '' : `<text x="${x}" y="${k === 'remparts' ? 112 : 193}">${t}</text>`}</g>`; }).join('')}</svg>`;

  if (typeof module !== 'undefined' && module.exports) module.exports = Fo; else racine.Fort = Fo;
})(typeof self !== 'undefined' ? self : this);
