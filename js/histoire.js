// Écran du MJ · l'histoire des PJ : Atout, terrible secret, relations et Réputation, rappelés là où la scène leur donne une prise. Sans affichage.
// Aucun nom ici : tout vient d'une note par PJ (« type: pj »). Les questions sont inventées pour l'appli. Sert aussi à l'outil qui fabrique un paquet (Node).
(function (racine) {
  'use strict';
  const A = typeof module !== 'undefined' && module.exports ? require('./analyse.js') : racine.Analyse;
  const H = {};
  H.GENRES = { secret: 'secret', relation: 'relation', atout: 'Atout', reputation: 'réputation' };
  // Un seul rappel par PJ et par scène : le secret passe d'abord.
  const ORDRE = ['secret', 'relation', 'atout'];
  H.QUESTIONS = {
    secret: ['Qu\'est-ce que tu regardes, et que tu ne diras pas aux autres ?', 'De quoi te souviens-tu, là, tout de suite ?', 'Qu\'est-ce qui te trahit, si on t\'observe bien ?', 'Qu\'est-ce que tu ferais, si personne ne te voyait ?', 'À qui penses-tu en ce moment ?', 'Quel mensonge as-tu tout prêt, si on te pose la question ?'],
    relation: ['Qu\'est-ce que tu attends de l\'autre, là, maintenant ?', 'Qu\'est-ce que tu n\'as jamais osé lui dire ?', 'Jusqu\'où irais-tu, si ça tournait mal pour l\'autre ?', 'Quel détail remarques-tu, que personne d\'autre ne voit ?', 'Qu\'est-ce qui te ferait changer d\'avis sur vous deux ?', 'Lui laisserais-tu la décision, cette fois ?'],
    atout: ['À quoi voit-on que tu sais faire ça ?', 'Qui t\'a appris ?', 'Quand est-ce que ça t\'a déjà sauvé la vie ?', 'Qu\'est-ce que tu dis aux autres avant d\'essayer ?', 'Et si cette fois, ça ne suffisait pas ?', 'Qu\'est-ce que tu remarques, que les autres ont manqué ?'],
    reputation: ['Qui détourne les yeux en te voyant ?', 'Qu\'est-ce qu\'on raconte de toi, et qui est faux ?', 'Qu\'est-ce que tu fais pour qu\'on ne te reconnaisse pas ?', 'Quelqu\'un ici te doit-il quelque chose ?', 'Quelle version de l\'histoire préfères-tu ?', 'Qui aurait préféré que tu ne viennes pas ?'],
  };

  const genreDe = (k) => (/^atouts?$|^fierte$/.test(k) ? 'atout' : /^(terribles? |sombres? )?secrets?$/.test(k) ? 'secret' : /^relations?$/.test(k) ? 'relation' : /^reputation$/.test(k) ? 'reputation' : /^reagit/.test(k) ? 'mots' : null);
  const RE_CLE = /^(?:[-*+]\s+)?\*\*([^*:]+?)\s*(?:\*\*\s*:|:\s*\*\*)\s*(.*)$/;
  const cles = (note) => A.entete(note.texte).corps.split('\n').map((l) => { const m = l.trim().match(RE_CLE); return m && genreDe(A.norm(m[1])); }).filter(Boolean);
  // Le type le dit ; sans type, « Terrible secret », ou « Atout » et « Réputation » ensemble.
  H.estNote = function (n) {
    const type = A.typeNote(n); if (/modele/.test(A.norm(A.base(n.chemin)))) return false;
    if (type) return /^(pj|personnages? joueurs?|joueurs?|aventuriers?)$/.test(type);
    if (A.estRoute(n) || A.estScene(n)) return false;
    const k = cles(n); return (k.includes('secret') && k.length > 1) || (k.includes('atout') && k.includes('reputation'));
  };

  const liste = (t) => t.split(/[,;]/).map((x) => x.trim()).filter(Boolean);
  // « il a laissé son frère se noyer (mots : rivière, glace) » ; un lien [[Nom]] compte comme un mot.
  function element(k, brut) {
    const mots = A.liens(brut);
    const t = brut.replace(/\(\s*mots?\s*:\s*([^)]*)\)/gi, (_, l) => { mots.push(...liste(l)); return ''; }).replace(/\s+([.,])/g, '$1').trim();
    return { k, t, mots };
  }
  H.lire = function (note) {
    const { corps } = A.entete(note.texte); const r = { id: A.norm(A.base(note.chemin)), nom: A.base(note.chemin), score: 0, items: [] }; let k = null; let secrets = [];
    corps.split('\n').forEach((brut) => {
      const l = brut.trim(); const t = l.match(/^#\s+(.+)$/); if (t) { r.nom = t[1].trim(); return; }
      if (/^#/.test(l)) { const g = genreDe(A.norm(l.replace(/^#+\s*/, ''))); k = g; return; }
      const m = l.match(RE_CLE); const g = m && genreDe(A.norm(m[1])); let texte = '';
      if (g) { k = g; texte = m[2]; } else if (m) { k = k === 'relation' && /^[-*+]/.test(l) ? k : null; if (k) texte = m[1] + ' : ' + m[2]; } else if (k) texte = l.replace(/^[-*+>]\s+/, '');
      if (!k || !texte.trim()) return;
      if (k === 'mots') { secrets = secrets.concat(liste(texte)); return; }
      const x = element(k, texte); if (!x.t) return;
      if (k === 'reputation') { const s = x.t.match(/^(\d+)\s*[,;.:·–-]*\s*(.*)$/); if (s) { r.score = Math.min(20, +s[1]); x.t = s[2]; } else if (r.items.some((y) => y.k === k)) return; }
      x.n = r.items.filter((y) => y.k === k).length; r.items.push(x);
    });
    // « Réagit à » vaut pour le secret.
    const s = r.items.find((x) => x.k === 'secret'); if (s) s.mots = s.mots.concat(secrets);
    return r;
  };

  // Le nom du groupe (« Aldric ») retrouve sa note, même si elle s'appelle « Aldric le Roux ».
  const plat = (t) => ' ' + A.norm(t).replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  H.reunir = function (notes, groupe) {
    const parNom = new Map(); notes.forEach((n) => parNom.set(A.norm(A.base(n.chemin)), n)); const lus = Array.from(parNom.values()).map(H.lire);
    return groupe.map((g) => { const x = lus.find((y) => y.id === A.norm(g) || A.norm(y.nom) === A.norm(g)) || lus.find((y) => plat(y.nom).includes(plat(g)) || plat(y.id).includes(plat(g))); return x ? Object.assign({}, x, { pj: g }) : { pj: g, absent: true, score: 0, items: [] }; });
  };

  // ---------- Où la scène donne une prise ----------
  // Singulier et pluriel se valent ; « noyé » ne trouve pas « noyer » : ce sont les mots écrits qui comptent.
  const racines = (t) => plat(String(t).replace(/œ/g, 'oe')).trim().split(' ').filter(Boolean).map((m) => (m.length > 3 ? m.replace(/(?:s|x)$/, '') : m));
  const contient = (texte, mot) => { const m = racines(mot); return m.length > 0 && (' ' + texte.join(' ') + ' ').includes(' ' + m.join(' ') + ' '); };
  const net = (t) => String(t || '').replace(/!?\[\[(?:([^\]|#]+)(?:#[^\]|]*)?)(?:\|([^\]]+))?\]\]/g, (_, a, b) => a + (b ? ' ' + b : ''));
  function texteDe(b) {
    switch (b.t) {
      case 'puces': return b.items.map((x) => x.texte).join(' ');
      case 'cases': return b.items.join(' ');
      case 'tableau': return b.lignes.map((l) => l.join(' ')).join(' ');
      case 'combat': return [b.texte].concat((b.groupes || []).map((g) => g.fiche)).join(' ');
      case 'replique': return [b.nom, b.texte, b.apres].join(' ');
      case 'indice': return [b.texte, b.secours].join(' ');
      case 'branche': return b.label;
      case 'image': case 'musique': case 'ensuite': return '';
      default: return b.texte || '';
    }
  }
  // Les blocs dans l'ordre de lecture ; ceux d'une branche viennent après ceux de la scène.
  function aplatir(blocs, cle) {
    const r = []; const f = (l, c, p) => l.forEach((b, i) => { const k = c + i; r.push({ k, p, mots: racines(net(texteDe(b))) }); if (b.t === 'branche') f(b.blocs, k + '.', p + 1); });
    f(blocs, cle + ':', 0); return r.sort((a, b) => a.p - b.p);
  }
  H.cle = (x, scene) => ['histoire', x.k, x.pj, scene, x.n].join('|');
  // jouee(rappel) : 'ici' (dans cette scène), 'seance' (ailleurs dans la séance) ou rien.
  // presents : les noms en tête de scène, cherchés en dernier ; leur rappel va en haut (« haut »).
  // Rend { clé du bloc: [rappels] } : au plus un par PJ, le premier de l'ordre qui n'a pas déjà servi ailleurs dans la séance.
  H.pourScene = function (blocs, scene, pjs, jouee, presents) {
    const plats = aplatir(blocs, scene).concat({ k: 'haut', mots: racines(presents || '') }); const r = {};
    pjs.forEach((p) => {
      const l = p.items.filter((x) => ORDRE.includes(x.k)).map((x) => { for (const b of plats) { const mot = x.mots.find((m) => contient(b.mots, m)); if (mot) return Object.assign({ pj: p.pj, mot, bloc: b.k }, x); } return null; }).filter(Boolean)
        .sort((a, b) => ORDRE.indexOf(a.k) - ORDRE.indexOf(b.k));
      const x = l.find((y) => jouee(y) === 'ici') || l.find((y) => !jouee(y)); if (x) (r[x.bloc] = r[x.bloc] || []).push(x);
    });
    return r;
  };
  // À l'arrivée dans un lieu habité, seul le PJ le plus connu lance les dés, pour tout le groupe.
  H.plusConnu = function (pjs) {
    const p = pjs.reduce((m, x) => (x.score > (m ? m.score : 0) ? x : m), null); if (!p) return null;
    const x = p.items.find((y) => y.k === 'reputation'); return Object.assign({}, x, { pj: p.pj, score: p.score, bloc: 'haut' });
  };
  const VIDE = /abandon|desert|en ruine|ruines? |vide\b|hante/;
  H.habite = (genreLieu, textes) => ['village', 'auberge', 'chateau'].includes(genreLieu) && !VIDE.test(A.norm(textes.join(' ')) + ' ');

  H.MODELE = '---\ntype: pj\n---\n# Aldric\n\n**Atout** : aucune porte ne lui résiste (mots : porte, serrure, coffre)\n**Terrible secret** : il a laissé son frère se noyer (mots : rivière, glace, noyé)\n**Relations** :\n- Brune lui a sauvé la vie, et le lui rappelle (mots : dette, merci)\n**Réputation** : 1, le voleur du bac';

  if (typeof module !== 'undefined' && module.exports) module.exports = H; else racine.Histoire = H;
})(typeof self !== 'undefined' ? self : this);
