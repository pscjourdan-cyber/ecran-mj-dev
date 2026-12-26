// Écran du MJ · le schéma de l'épisode : quelles cases, quels liens, et où les poser. Sans affichage.
// Aucun contenu de campagne ici. Sert dans l'appli (navigateur) et dans les essais (Node).
(function (racine) {
  'use strict';
  const A = typeof module !== 'undefined' && module.exports ? require('./analyse.js') : racine.Analyse;
  const S = {};
  const court = (t) => { const s = String(t || '').replace(/!?\[\[(?:[^\]|]*\|)?([^\]|#]+)(?:#[^\]|]*)?\]\]/g, '$1').replace(/\*+/g, '').trim(); return s.replace(/^[a-zà-ÿ]/, (c) => c.toUpperCase()); };

  // Genre d'une fiche : p personnage (ou groupe, créature…), l lieu, o objet, a autre.
  S.genre = function (f) {
    const t = A.norm(f.type);
    if (/lieu|ville|region/.test(t)) return 'l';
    if (/objet|artefact|relique|tresor/.test(t)) return 'o';
    if (/pnj|pj|perso|creature|monstre|groupe|faction|demon|peuple/.test(t) || f.combat.force || f.cles.some((c) => c.cle === 'voix' || c.cle === 'veut')) return 'p';
    return 'a';
  };

  // Cases : les scènes, les fiches qu'une scène cite, les indices.
  // Liens : route (l'ordre), branche (une suite qui saute ailleurs), cite (scène et fiche ou indice), entre (deux fiches qui se citent).
  S.lire = function (ep) {
    const noeuds = []; const liens = []; const vus = new Set(); const parId = new Map();
    const poser = (n) => { if (!parId.has(n.id)) { parId.set(n.id, n); noeuds.push(n); } return parId.get(n.id); };
    const lier = (a, b, sorte) => { const k = [a, b].sort().join('\n'); if (a === b || vus.has(k)) return; vus.add(k); liens.push({ a, b, sorte }); };
    const connue = (nom) => ep.index[A.norm(nom)];
    ep.scenes.forEach((s, i) => poser({ id: 's:' + s.id, genre: 's', nom: s.titre, scenes: [i], ref: s.id }));
    ep.scenes.forEach((s, i) => { if (i) lier('s:' + ep.scenes[i - 1].id, 's:' + s.id, 'route'); });
    ep.scenes.forEach((s, i) => {
      const moi = 's:' + s.id;
      const citer = (id) => { const f = ep.fiches[id]; if (!f) return; const n = poser({ id: 'f:' + id, genre: S.genre(f), nom: f.nom, scenes: [], ref: id }); if (!n.scenes.includes(i)) n.scenes.push(i); lier(moi, n.id, 'cite'); };
      (s.fiches || []).concat(A.liens(s.lieu).map(connue).filter(Boolean)).forEach(citer);
      (function voir(blocs, chemin) {
        blocs.forEach((b, j) => {
          const k = chemin + j;
          if (b.t === 'combat') b.groupes.forEach((g) => citer(g.fiche));
          if (b.t === 'ensuite') (b.suites || []).forEach((x) => lier(moi, 's:' + x, 'branche'));
          if (b.t === 'indice') {
            const n = poser({ id: 'i:' + k, genre: 'i', nom: court(b.texte), scenes: [i], ref: k, scene: s.id }); lier(moi, n.id, 'cite');
            n.cite = A.liens(b.texte).map(connue).filter(Boolean);
          }
          if (b.blocs) voir(b.blocs, k + '.');
        });
      })(s.blocs, s.id + ':');
    });
    noeuds.forEach((n) => {
      if (n.genre === 'i') n.cite.forEach((id) => { if (parId.has('f:' + id)) lier(n.id, 'f:' + id, 'entre'); });
      else if (n.genre !== 's') {
        const f = ep.fiches[n.ref];
        [f.accroche].concat(f.cles.map((c) => c.valeur), A.texteBlocs(f.blocs)).forEach((t) => A.liens(t).forEach((c) => { const id = connue(c); if (id && parId.has('f:' + id)) lier(n.id, 'f:' + id, 'entre'); }));
      }
    });
    return { noeuds, liens };
  };

  // Place les cases : les scènes en anneau, ce qui revient dans plusieurs scènes vers le milieu, le reste autour.
  // cases : [{ id, w, h, anneau: rang ou null, scenes: [rangs] }], plus { id: 'titre' }. o : { W, H, coin } (coin = carré gardé libre en bas à droite, pour le lecteur).
  // Si tout ne tient pas sans se toucher, la carte s'agrandit. Même épisode, même dessin.
  S.placer = function (cases, o) {
    let r = null;
    for (let f = 1; f < 4; f *= 1.1) { r = essayer(cases, o.W * f, o.H * f, (o.coin || 0) * f); if (!r.touche) break; }
    return r;
  };
  function essayer(cases, W, H, coin) {
    const cx = W / 2; const cy = H / 2; const G = 10; const B = 8;
    const anneau = cases.filter((c) => c.anneau != null); const m = anneau.length;
    const P = cases.map((c) => ({ id: c.id, w: c.w / 2, h: c.h / 2, c }));
    const rang = {};
    P.forEach((p) => {
      if (p.c.anneau == null) return;
      const a = -Math.PI * 0.72 + p.c.anneau * 2 * Math.PI / m;
      p.hx = cx + W * 0.315 * Math.cos(a); p.hy = cy + H * 0.32 * Math.sin(a); p.f = 0.12; rang[p.c.anneau] = p;
    });
    P.forEach((p, i) => {
      if (p.c.anneau != null) return;
      if (p.id === 'titre') { p.hx = cx; p.hy = cy; p.f = 0; return; }
      const q = p.c.scenes.map((s) => rang[s]); const x = q.reduce((t, s) => t + s.hx, 0) / q.length - cx; const y = q.reduce((t, s) => t + s.hy, 0) / q.length - cy;
      const dehors = q.length === 1; const k = dehors ? 1.5 : 0.72; const j = (i % 3 - 1) * 50; // un décalage, pour que deux voisines ne partent pas du même point
      p.hx = cx + x * k + (dehors ? j : 0); p.hy = cy + y * k + (dehors ? 0 : j / 2); p.f = 1;
    });
    P.forEach((p) => { p.x = p.hx; p.y = p.hy; });
    const T = 600;
    for (let t = 0; t < T + 150; t++) {
      if (t < T) P.forEach((p) => { if (p.f) { p.x += (p.hx - p.x) * 0.03; p.y += (p.hy - p.y) * 0.03; } });
      let bouge = false;
      for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
        const a = P[i]; const b = P[j]; const dx = b.x - a.x; const dy = b.y - a.y;
        const ox = a.w + b.w + G - Math.abs(dx); const oy = a.h + b.h + G - Math.abs(dy);
        if (ox <= 0.5 || oy <= 0.5) continue;
        bouge = true; const s = a.f + b.f;
        if (ox < oy * 1.4) { const d = dx < 0 ? -ox : ox; a.x -= d * a.f / s; b.x += d * b.f / s; } else { const d = dy < 0 ? -oy : oy; a.y -= d * a.f / s; b.y += d * b.f / s; }
      }
      P.forEach((p) => {
        const ex = p.x + p.w - (W - coin); const ey = p.y + p.h - (H - coin);
        if (coin && ex > 0 && ey > 0) { if (ex < ey) p.x -= ex; else p.y -= ey; }
        p.x = Math.max(p.w + B, Math.min(W - p.w - B, p.x)); p.y = Math.max(p.h + B, Math.min(H - p.h - B, p.y));
      });
      if (t >= T && !bouge) break;
    }
    const touche = P.some((a, i) => P.some((b, j) => j > i && a.w + b.w - Math.abs(a.x - b.x) > -2 && a.h + b.h - Math.abs(a.y - b.y) > -2));
    return { W, H, touche, places: Object.fromEntries(P.map((p) => [p.id, { x: p.x, y: p.y, w: p.w, h: p.h }])) };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = S; else racine.Schema = S;
})(typeof self !== 'undefined' ? self : this);
