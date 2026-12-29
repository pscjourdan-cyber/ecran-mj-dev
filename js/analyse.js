// Écran du MJ · lecture des notes Obsidian.
// Ce fichier ne contient aucun contenu de campagne : il sait seulement lire des notes Markdown
// écrites selon les conventions du MJ (citations = à lire, [[Nom]] : « … » = réplique, etc.).
// Il sert à la fois dans l'appli (navigateur) et dans l'outil qui fabrique un paquet (Node).
(function (racine) {
  'use strict';
  const A = {};

  // ---------- Outils ----------
  const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
  A.norm = norm;
  const base = (chemin) => String(chemin).replace(/\\/g, '/').split('/').pop().replace(/\.md$/i, '');
  A.base = base;

  // En-tête YAML simple : clé: valeur, clé: [a, b], clé:\n  - élément
  A.entete = function (texte) {
    const t = String(texte).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    const m = t.match(/^---\n([\s\S]*?)\n---\n?/);
    if (!m) return { meta: {}, corps: t };
    const meta = {};
    let cle = null;
    m[1].split('\n').forEach((l) => {
      const item = l.match(/^\s+-\s*(.*)$/);
      if (item && cle) { if (!Array.isArray(meta[cle])) meta[cle] = []; meta[cle].push(nettoieYaml(item[1])); return; }
      const kv = l.match(/^([\w\-éèàç]+)\s*:\s*(.*)$/i);
      if (!kv) return;
      cle = kv[1].toLowerCase();
      const v = kv[2].trim();
      if (v === '') meta[cle] = [];
      else if (/^\[.*\]$/.test(v)) meta[cle] = v.slice(1, -1).split(',').map(nettoieYaml).filter((x) => x !== '');
      else meta[cle] = nettoieYaml(v);
    });
    return { meta, corps: t.slice(m[0].length) };
  };
  function nettoieYaml(v) { return String(v).trim().replace(/^["']|["']$/g, ''); }

  // ---------- Images ----------
  // « ![[plan.png]] », « ![[plan.png|Le moulin 🔒]] », « ![[plan.png|300]] » ou « ![Le moulin](images/plan.png) ».
  // La clé d'une image est le chemin écrit dans la note, sans accents ni majuscules.
  const EXT = '\\.(?:png|jpe?g|gif|webp|bmp|avif|svg)';
  const RE_EST_IMAGE = new RegExp(EXT + '$', 'i');
  const IMAGE = '!?\\[\\[[^\\]|#]+' + EXT + '(?:[#|][^\\]]*)?\\]\\]|!\\[[^\\]]*\\]\\(<?(?!https?:)[^)>]+' + EXT + '>?(?:\\s+"[^"]*")?\\)';
  const RE_LIGNE_IMAGE = new RegExp('^(?:🔒\\s*)?(?:(?:' + IMAGE.replace('!?', '!') + ')\\s*)+$', 'iu');
  A.estImage = (chemin) => RE_EST_IMAGE.test(String(chemin).trim());
  A.cleImage = (chemin) => norm(String(chemin).replace(/\\/g, '/').replace(/^(?:\.{0,2}\/)+/, ''));
  A.remplacerImages = (texte, fn) => String(texte).replace(new RegExp(IMAGE, 'gi'), (x) => fn(lireImage(x)));
  A.images = (texte) => { const out = []; A.remplacerImages(texte, (x) => { out.push(x); return ''; }); return out; };
  function lireImage(x) {
    let src; let libelle;
    const w = x.match(/^!?\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]$/);
    if (w) { src = w[1].trim(); libelle = (w[2] || '').split('|').filter((l) => !/^\s*\d+(?:x\d+)?\s*$/.test(l)).join(' '); } else {
      const m = x.match(/^!\[([^\]]*)\]\(<?(.+?)>?(?:\s+"[^"]*")?\)$/);
      libelle = m[1].split('|').filter((l) => !/^\s*\d+(?:x\d+)?\s*$/.test(l)).join(' ');
      src = m[2].trim(); try { src = decodeURIComponent(src); } catch (e) {}
    }
    const nom = src.split(/[\\/]/).pop();
    const mj = /🔒/.test(libelle);
    const titre = libelle.replace(/🔒/gu, '').trim() || nom.replace(RE_EST_IMAGE, '').replace(/[-_]+/g, ' ').trim().replace(/^[a-zà-ÿ]/, (c) => c.toUpperCase());
    return { cle: A.cleImage(src), nom, titre, mj: mj || undefined };
  }

  // Liens [[Cible|Texte]] présents dans un texte, sauf les images
  A.liens = function (texte) {
    const out = [];
    String(texte).replace(/!?\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g, (_, c) => { if (!A.estImage(c)) out.push(c.trim()); return _; });
    return out;
  };

  const typeDe = (meta) => norm(Array.isArray(meta.type) ? meta.type[0] : meta.type);
  A.typeNote = (n) => typeDe(A.entete(n.texte).meta);
  A.estRoute = (n) => !/modele/.test(norm(base(n.chemin))) && (/fiche de route/.test(A.typeNote(n)) || /fiche de route/i.test(base(n.chemin)));

  // Une scène : son type le dit ; sans type, son numéro ou une ligne propre aux scènes la fait reconnaître.
  const RE_SCENE = /^(?:\*\*)?MUSIQUE\b|^\*\*(?:COMBAT|Ensuite|Présents|Déclencheur)\b|^#{2,}\s+Texte à lire\b/m;
  A.estScene = function (n) {
    const type = A.typeNote(n);
    if (type) return /scene|evenement/.test(type);
    return !A.estRoute(n) && !/^00\./.test(base(n.chemin)) && (/^\d+\s*[.)-]/.test(base(n.chemin)) || RE_SCENE.test(n.texte.replace(/\r\n?/g, '\n')));
  };
  // Un épisode sans fiche de route en reçoit une, gardée dans l'appli seulement : ses scènes, dans l'ordre des numéros.
  A.routeProvisoire = (dossier, titre, noms) => ({ chemin: dossier + '/Fiche de route provisoire.md', texte: '---\ntype: fiche de route\nprovisoire: oui\n---\n# ' + titre + '\n\n' + noms.slice().sort((a, b) => a.localeCompare(b, 'fr', { numeric: true })).map((x) => '**[[' + x + ']]**\n').join('\n') });
  A.estProvisoire = (n) => A.entete(n.texte).meta.provisoire === 'oui';

  // Parmi des notes candidates (tout un coffre, par exemple), garde les fiches citées par les notes d'un épisode
  // et, d'un cran, celles que ces fiches citent. En cas de doublon de nom, la première candidate gagne.
  A.citees = function (semences, candidates) {
    const parNom = new Map();
    const ranger = (k, n) => { if (k && !parNom.has(norm(k))) parNom.set(norm(k), n); };
    const lues = candidates.map((n) => ({ n, meta: A.entete(n.texte).meta }));
    lues.forEach(({ n }) => ranger(base(n.chemin), n));
    lues.forEach(({ n, meta }) => [].concat(meta.alias || meta.aliases || []).forEach((a) => ranger(a, n)));
    const gardees = new Set();
    const citeesPar = (notes, scenesAussi) => {
      const trouvees = [];
      notes.forEach(({ texte }) => {
        const noms = A.liens(texte);
        // Répliques en gras **Nom** : « … » : on cherche aussi une fiche de ce nom
        String(texte).replace(/^\*\*([^*]{2,40})\*\*\s*:\s*(?:\([^)]*\)\s*)?«/gm, (_, nom) => { noms.push(nom); return _; });
        noms.forEach((c) => {
          const n = parNom.get(norm(c));
          if (!n || gardees.has(n)) return;
          const ty = A.typeNote(n);
          if (A.estRoute(n) || /recapitulatif|boite aux lettres/.test(ty) || (!scenesAussi && /scene|evenement/.test(ty))) return;
          gardees.add(n); trouvees.push(n);
        });
      });
      return trouvees;
    };
    // D'abord tout ce que l'épisode cite, puis un seul cran de plus : le résultat ne dépend pas de l'ordre des notes
    citeesPar(citeesPar(semences, true), false);
    return Array.from(gardees);
  };

  const RE_YT = /(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/;
  const RE_LISTE = /[?&]list=([A-Za-z0-9_-]+)/;
  A.idYoutube = (url) => { const m = String(url).match(RE_YT); return m ? m[1] : null; };
  A.idListe = (url) => { const m = String(url).match(RE_LISTE); return m ? m[1] : null; };
  function departSecondes(url) {
    const m = String(url).match(/[?&]t=(\d+)(?:s)?/) || String(url).match(/[?&]start=(\d+)/);
    return m ? parseInt(m[1], 10) : 0;
  }
  // Liens Markdown [Titre](url) d'une ligne
  function liensMd(ligne) {
    const out = [];
    String(ligne).replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, (_, titre, url) => { out.push({ titre: titre.trim(), url, idx: out.length }); return _; });
    return out;
  }

  // ---------- Lignes → blocs ----------
  // Types de blocs : titre, lire, replique, note, secret, puces, cases, tableau, musique, combat, ensuite, branche, indice, image
  const RE_TITRE = /^(#{2,6})\s+(.*)$/;
  const RE_CASE = /^\s*[-*]\s+\[([ xX])\]\s*(.*)$/;
  const RE_PUCE = /^(\s*)(?:[-*+]|\d+[.)])\s+(.*)$/;
  const RE_REPLIQUE_LIEN = /^\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]\s*:\s*(?:\(([^)]*)\)\s*)?\*?«\s*([\s\S]*?)\s*»\*?\s*(.*)$/;
  const RE_REPLIQUE_GRAS = /^\*\*([^*]{1,60})\*\*\s*:\s*(?:\(([^)]*)\)\s*)?\*?«\s*([\s\S]*?)\s*»\*?\s*(.*)$/;
  // « **INDICE** : … » ou « **INDICE ESSENTIEL** : … **Secours** : … », avec ou sans tiret devant
  const RE_INDICE = /^(?:[-*+]\s+)?\*\*INDICE(\s+ESSENTIEL)?\s*(?:\*\*\s*:|:\s*\*\*)\s*(.*)$/i;
  const RE_SECOURS = /\*\*Secours\s*(?:\*\*\s*:|:\s*\*\*)\s*/i;
  const RE_APARTE = /^\((à|À|au|aux)\s+([^)]+)\)\s*(.*)$/;

  // Sous une ligne COMBAT : « But de l'ennemi », « Fin possible » et « Décor » suivent dans l'écran de combat.
  function consignesCombat(combat, suite) {
    if (!suite || suite.t !== 'puces') return;
    suite.items.forEach((x) => {
      const m = x.texte.replace(/\*\*/g, '').match(/^(but|fin|décor)(?: [^:]{0,20})?\s*:\s*(.+)$/i);
      if (m) (combat.consignes = combat.consignes || {})[norm(m[1])] = m[2].trim();
    });
  }
  A.blocs = function (lignes, options) {
    const opt = options || {};
    const out = [];
    let i = 0;
    let para = [];
    const pousserPara = () => {
      if (!para.length) return;
      const texte = para.join(' ').trim();
      para = [];
      if (texte) out.push(classerTexte(texte, opt));
    };
    while (i < lignes.length) {
      const brut = lignes[i];
      const l = brut.trimEnd();
      const t = l.trim();
      if (t === '' || /^-{3,}$/.test(t) || /^%%.*%%$/.test(t)) { pousserPara(); i++; continue; }

      const ti = t.match(RE_TITRE);
      if (ti) {
        pousserPara();
        const niveau = ti[1].length;
        const texte = ti[2].trim();
        const br = texte.match(/^Si\s*:\s*(.+)$/i);
        if (br && niveau >= 3) {
          // Une branche « ### Si : … » va jusqu'au prochain titre de même niveau ou plus haut.
          const sous = [];
          i++;
          while (i < lignes.length) {
            const m2 = lignes[i].trim().match(RE_TITRE);
            if (m2 && m2[1].length <= niveau) break;
            sous.push(lignes[i]);
            i++;
          }
          out.push({ t: 'branche', label: br[1].trim(), blocs: A.blocs(sous, opt) });
          continue;
        }
        const secretSection = /MJ seulement/i.test(texte);
        if (secretSection && opt.fiche) {
          const sous = [];
          i++;
          while (i < lignes.length) {
            const m2 = lignes[i].trim().match(RE_TITRE);
            if (m2 && m2[1].length <= niveau) break;
            sous.push(lignes[i]);
            i++;
          }
          out.push({ t: 'titre', niveau, texte });
          A.blocs(sous, opt).forEach((b) => out.push(rendreSecret(b)));
          continue;
        }
        out.push({ t: 'titre', niveau, texte });
        i++;
        continue;
      }

      // Images seules sur leur ligne ; dans une phrase, elles restent un lien à toucher.
      if (RE_LIGNE_IMAGE.test(t)) { pousserPara(); A.images(t).forEach((x) => out.push(blocImage(x, t))); i++; continue; }

      // Citations : à lire à voix haute. Une ligne « > » vide sépare deux blocs.
      if (t.startsWith('>')) {
        pousserPara();
        const groupe = [];
        while (i < lignes.length && lignes[i].trim().startsWith('>')) { groupe.push(lignes[i].trim().replace(/^>\s?/, '')); i++; }
        const morceaux = [[]];
        groupe.forEach((g) => { if (g.trim() === '') morceaux.push([]); else morceaux[morceaux.length - 1].push(g.trim()); });
        let pour = null;
        morceaux.filter((m) => m.length).forEach((m) => {
          let texte = m.join(' ');
          if (RE_LIGNE_IMAGE.test(texte)) { A.images(texte).forEach((x) => out.push(blocImage(x, texte))); return; }
          const ap = texte.match(RE_APARTE);
          if (ap) { pour = (ap[1].toLowerCase() === 'à' ? 'à ' : ap[1].toLowerCase() + ' ') + ap[2].trim(); texte = ap[3]; }
          if (/^\[!/.test(texte)) texte = texte.replace(/^\[![^\]]*\][+-]?\s*/, '');
          out.push({ t: pour ? 'lirepj' : 'lire', pour: pour || undefined, texte: enleveItalique(texte) });
        });
        continue;
      }

      // Tableau
      if (t.startsWith('|')) {
        pousserPara();
        const rangs = [];
        while (i < lignes.length && lignes[i].trim().startsWith('|')) { rangs.push(lignes[i].trim()); i++; }
        const cellules = (r) => r.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
        const sep = rangs.findIndex((r) => /^\|?\s*:?-{2,}/.test(r.replace(/\s/g, '')) || /^\|(\s*:?-+:?\s*\|)+\s*$/.test(r));
        let entetes = [];
        let corps = rangs;
        if (sep === 1) { entetes = cellules(rangs[0]); corps = rangs.slice(2); }
        out.push({ t: 'tableau', entetes, lignes: corps.map(cellules) });
        continue;
      }

      // Cases à cocher (Force, etc.)
      if (RE_CASE.test(t)) {
        pousserPara();
        const items = [];
        while (i < lignes.length && RE_CASE.test(lignes[i].trim())) { items.push(lignes[i].trim().match(RE_CASE)[2]); i++; }
        out.push({ t: 'cases', items });
        continue;
      }

      // Indice, seul sur sa ligne. Le secours peut suivre sur la même ligne ou sur la suivante.
      const ind = t.match(RE_INDICE);
      if (ind) {
        pousserPara();
        let texte = ind[2];
        let suite = i + 1;
        while (suite < lignes.length && lignes[suite].trim() === '') suite++;
        const apres = (lignes[suite] || '').trim().replace(/^[-*+]\s+/, '');
        if (!RE_SECOURS.test(texte) && apres.search(RE_SECOURS) === 0) { texte += ' ' + apres; i = suite; }
        const [quoi, secours] = texte.split(RE_SECOURS);
        out.push({ t: 'indice', texte: quoi.trim(), essentiel: !!ind[1] || undefined, secours: (secours || '').trim() || undefined });
        i++;
        continue;
      }

      // Listes à puces
      if (RE_PUCE.test(l) && !/^\*\*|^\*\(/.test(t)) {
        pousserPara();
        const items = [];
        while (i < lignes.length) {
          const li = lignes[i].trimEnd();
          if (li.trim() === '') break;
          const m = li.match(RE_PUCE);
          if (RE_INDICE.test(li.trim())) break;
          if (m && !RE_CASE.test(li.trim())) { items.push({ texte: m[2], niveau: m[1].replace(/\t/g, '  ').length >= 2 ? 1 : 0 }); i++; continue; }
          if (/^\s{2,}\S/.test(li) && items.length) { items[items.length - 1].texte += ' ' + li.trim(); i++; continue; }
          break;
        }
        const it = items.filter((x) => x.texte.trim() !== '');
        if (it.length) out.push(classerPuces(it, opt));
        continue;
      }

      // Lignes spéciales, toujours seules
      const sp = ligneSpeciale(t);
      if (sp) { pousserPara(); sp.forEach((b) => out.push(b)); i++; continue; }

      // Réplique, aparté, consigne : une ligne = un bloc
      if (RE_REPLIQUE_LIEN.test(t) || RE_REPLIQUE_GRAS.test(t) || RE_APARTE.test(t) || /^\*\(.*\)\*\.?$/.test(t) || t.includes('🔒')) {
        pousserPara();
        out.push(classerTexte(t, opt));
        i++;
        continue;
      }
      para.push(t);
      i++;
    }
    pousserPara();
    out.forEach((c, k) => { if (c.t === 'combat') consignesCombat(c, out[k + 1]); });
    return out;
  };

  const blocImage = (x, ligne) => ({ t: 'image', cle: x.cle, nom: x.nom, titre: x.titre, mj: x.mj || /^🔒/u.test(ligne) || undefined });

  function enleveItalique(t) {
    let s = String(t).trim();
    // Texte entièrement en italique : *…* ou _…_
    if (/^\*[^*][\s\S]*\*$/.test(s) && !/^\*\*/.test(s)) {
      const interieur = s.slice(1, -1);
      if (!/(^|[^*])\*([^*]|$)/.test(interieur)) return interieur;
      // Plusieurs segments italiques collés : on enlève seulement les marques de bord.
      return interieur;
    }
    return s;
  }

  function rendreSecret(b) {
    if (b.t === 'note' || b.t === 'lire' || b.t === 'lirepj') return { t: 'secret', texte: b.texte };
    if (b.t === 'puces') return { t: 'secret', texte: b.items.map((x) => x.texte).join('\n') };
    if (b.t === 'replique') return { t: 'secret', texte: (b.nom ? b.nom + ' : ' : '') + '« ' + b.texte + ' »' };
    if (b.t === 'image') return Object.assign({}, b, { mj: true });
    return Object.assign({}, b, { secret: true });
  }

  function classerPuces(items, opt) {
    // Une puce qui commence par 🔒 devient un secret à part entière.
    if (items.every((x) => x.texte.trim().startsWith('🔒'))) return { t: 'secret', texte: items.map((x) => x.texte.replace(/^🔒\s*/, '')).join('\n') };
    return { t: 'puces', items: items.map((x) => ({ texte: x.texte, niveau: x.niveau, secret: x.texte.includes('🔒') || undefined })) };
  }

  function classerTexte(t, opt) {
    let m = t.match(RE_REPLIQUE_LIEN);
    if (m) return { t: 'replique', qui: m[1].trim(), nom: (m[2] || m[1]).trim(), ton: m[3] ? m[3].trim() : undefined, texte: m[4].trim(), apres: m[5] ? m[5].trim() || undefined : undefined };
    m = t.match(RE_REPLIQUE_GRAS);
    if (m && !/^(MUSIQUE|COMBAT|Ensuite|Où|Voix|Veut|Cache|Levier)$/i.test(m[1].trim())) return { t: 'replique', qui: m[1].trim(), nom: m[1].trim(), ton: m[2] ? m[2].trim() : undefined, texte: m[3].trim(), apres: m[4] ? m[4].trim() || undefined : undefined };
    m = t.match(RE_APARTE);
    if (m) {
      const qui = (m[1].toLowerCase() === 'à' ? 'à ' : m[1].toLowerCase() + ' ') + m[2].trim();
      return { t: 'lirepj', pour: qui, texte: enleveItalique(m[3]).replace(/^«\s*|\s*»$/g, ''), aparte: true };
    }
    if (t.startsWith('🔒') || (opt.fiche && t.includes('🔒'))) return { t: 'secret', texte: t.replace(/^🔒\s*/, '') };
    if (/^\*\(.*\)\*\.?$/.test(t)) return { t: 'note', consigne: true, texte: t.replace(/^\*\(/, '(').replace(/\)\*\.?$/, ')') };
    return { t: 'note', texte: t };
  }

  // Lignes MUSIQUE, COMBAT, Ensuite, Où
  function ligneSpeciale(t) {
    const nu = t.replace(/\*\*/g, '');
    let m = nu.match(/^MUSIQUE\b\s*(.*)$/i);
    if (m) return [musique(t, m[1])];
    m = nu.match(/^COMBAT\s*:\s*(.*)$/i);
    if (m) {
      const groupes = [];
      m[1].replace(/(\d+)\s*[×x*]\s*\[\[([^\]|#]+)(?:[^\]]*)\]\]/g, (_, n, f) => { groupes.push({ fiche: f.trim(), nombre: parseInt(n, 10) }); return _; });
      m[1].replace(/(^|,\s*)\[\[([^\]|#]+)(?:[^\]]*)\]\](?!\s*[×x])/g, (_, __, f) => { if (!groupes.some((g) => g.fiche === f.trim())) groupes.push({ fiche: f.trim(), nombre: 1 }); return _; });
      return [{ t: 'combat', groupes, texte: m[1].trim() }];
    }
    m = t.match(/^\*\*Ensuite\*\*\s*(?:→|->|:)\s*(.*)$/i);
    if (m) {
      const cibles = A.liens(m[1]);
      return [{ t: 'ensuite', texte: m[1].trim(), cibles }];
    }
    m = t.match(/^\*\*Où\s*(?:\*\*\s*:|:\s*\*\*)\s*(.*)$/i);
    if (m) return [{ t: 'ou', texte: m[1].trim() }];
    return null;
  }

  // « **MUSIQUE : [T](url)** » · « **MUSIQUE** : la même, [T](url) » · « **MUSIQUE** : silence »
  // « **MUSIQUE** : garder la précédente » · « **MUSIQUE, quand … : [T](url)** » · « … · quand … : [T](url) »
  function musique(brut, reste) {
    const liens = liensMd(brut);
    const sansGras = brut.replace(/\*\*/g, '');
    const items = [];
    let momentTete = '';
    const mt = sansGras.match(/^MUSIQUE\s*,\s*([^:]+):/i);
    if (mt) momentTete = mt[1].trim();
    const apres = sansGras.replace(/^MUSIQUE\s*(,[^:]*)?\s*:?\s*/i, '');
    if (!liens.length) {
      if (/silence|couper/i.test(apres)) return { t: 'musique', items: [{ action: 'silence', moment: momentTete }] };
      if (/garder|même|meme|continuer|précédente/i.test(apres)) return { t: 'musique', items: [{ action: 'continuer', moment: momentTete }], texte: apres.trim() };
      return { t: 'musique', items: [{ action: 'note', moment: momentTete }], texte: apres.trim() };
    }
    // Découpe sur « · » pour trouver le moment de chaque lien
    const parts = brut.split(/\s·\s/);
    parts.forEach((p, k) => {
      const lk = liensMd(p);
      if (!lk.length) return;
      const pNu = p.replace(/\*\*/g, '');
      let moment = k === 0 ? momentTete : '';
      if (k > 0) { const mm = pNu.match(/^\s*([^:[]+):/); if (mm) moment = mm[1].trim(); }
      const continuer = /la même|la meme|continue/i.test(pNu);
      lk.forEach((l) => {
        const id = A.idYoutube(l.url);
        const liste = A.idListe(l.url);
        items.push({ action: continuer ? 'continuer' : 'lancer', titre: l.titre, video: id || undefined, liste: !id && liste ? liste : undefined, debut: departSecondes(l.url), moment });
      });
    });
    if (/silence/i.test(apres) && !items.some((x) => x.action === 'silence')) items.push({ action: 'silence', moment: '' });
    return { t: 'musique', items };
  }

  // ---------- Une note de scène ----------
  // « **But** : … » et « **Présents** : … » : lus seulement avant le premier titre de partie, et retirés du texte.
  function ligneDeTete(lignes, cle) {
    const re = new RegExp('^\\*\\*' + cle + '\\s*(?:\\*\\*\\s*:|:\\s*\\*\\*)\\s*(.+)$', 'i');
    for (let i = 0; i < lignes.length && !RE_TITRE.test(lignes[i].trim()); i++) {
      const m = lignes[i].trim().match(re);
      if (m) { lignes.splice(i, 1, ''); return m[1].trim(); }
    }
    return '';
  }
  // « [[Odile]] (cachée), [[Loups gris]] et le meunier » → un élément par présent
  function decouperPresents(texte) {
    return texte.replace(/\.$/, '').split(/,\s*(?![^(]*\))|\s+et\s+(?=\[\[)/).map((x) => x.trim()).filter(Boolean).map((x) => {
      const m = x.match(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/);
      if (!m) return { nom: x.replace(/\*/g, '') };
      const reste = (x.slice(0, m.index) + x.slice(m.index + m[0].length)).replace(/\*/g, '').replace(/\s+/g, ' ').trim();
      return { nom: (m[2] || m[1]).trim(), qui: m[1].trim(), detail: reste || undefined };
    });
  }
  // La partie « ## Étoffer » d'une scène : détails gardés pour le bouton « Étoffer », retirés du texte.
  // « - **Décor** : … **Creuser** : … », « - **À toucher** : … », « - **Réagir** (Nom) : … ». Une ligne sans mot-clé compte comme un décor.
  const RE_ETOFFER = /^(?:[-*+]\s+)?\*\*(Décor|À toucher|A toucher|Réagir)(?:\s*\(([^)]+)\))?\s*(?:\*\*\s*(?:\(([^)]+)\)\s*)?:|:\s*\*\*)\s*(.+)$/i;
  // Un titre vide tient sa place : il ferme la branche « Si » qui précède, comme le vrai titre le faisait.
  const FERME = '\u2060';
  function partEtoffer(lignes) {
    const r = { decor: [], toucher: [], reagir: [] };
    for (let d; (d = lignes.findIndex((l) => /^#{2,3}\s+[ÉE]toffer\s*$/i.test(l.trim()))) >= 0;) {
      const niveau = lignes[d].trim().match(/^#+/)[0].length;
      let f = d + 1; while (f < lignes.length && !(/^#{1,6}\s/.test(lignes[f].trim()) && lignes[f].trim().match(/^#+/)[0].length <= niveau) && !/^\*\*Ensuite\*\*/i.test(lignes[f].trim())) f++;
      lignes.splice(d, f - d, '## ' + FERME).slice(1).forEach((l) => {
        const t = l.trim(); if (!t || /^-{3,}$/.test(t)) return;
        const m = t.match(RE_ETOFFER); const g = m ? norm(m[1]) : 'decor';
        const [dit, creuser] = (m ? m[4] : t.replace(/^[-*+]\s+/, '')).split(/\*\*Creuser\s*(?:\*\*\s*:|:\s*\*\*)\s*/i);
        r[g === 'reagir' ? 'reagir' : /toucher/.test(g) ? 'toucher' : 'decor'].push({ t: dit.trim(), c: (creuser || '').trim(), pj: m && (m[2] || m[3]) ? (m[2] || m[3]).trim() : undefined });
      });
    }
    return r.decor.length + r.toucher.length + r.reagir.length ? r : null;
  }
  A.scene = function (chemin, texte) {
    const { meta, corps } = A.entete(texte);
    const lignes = corps.split('\n');
    let titre = base(chemin);
    const iT = lignes.findIndex((l) => /^#\s+/.test(l));
    if (iT >= 0) { titre = lignes[iT].replace(/^#\s+/, '').trim(); lignes.splice(iT, 1); }
    // Une note de travail citée en tête (« > Épisode 3, à fusionner… », « > Pages : … ») n'est pas un texte à lire aux joueurs
    for (let i = 0; i < lignes.length && !RE_TITRE.test(lignes[i].trim()); i++) if (/^>\s*(?:Épisode \d|Pages?\s*:|Sources?\s*:|Proposition\b)/i.test(lignes[i])) lignes[i] = lignes[i].replace(/^>\s*(.*)$/, '*($1)*');
    const but = ligneDeTete(lignes, 'But');
    const presents = ligneDeTete(lignes, 'Présents');
    const etoffer = partEtoffer(lignes);
    const blocs = A.blocs(lignes, {});
    const mNum = base(chemin).match(/^(\d+)\s*[.)-]/) || titre.match(/^(\d+)\s*[.)-]/);
    const ou = blocs.find((b) => b.t === 'ou');
    return {
      id: base(chemin), note: base(chemin), meta,
      num: mNum ? parseInt(mNum[1], 10) : null,
      titre: titre.replace(/^\d+\s*[.)-]\s*/, ''),
      lieu: ou ? ou.texte : (meta.lieu || ''),
      but, presents: decouperPresents(presents), etoffer,
      blocs: blocs.filter((b) => b.t !== 'ou' && !(b.t === 'titre' && b.texte === FERME)),
    };
  };

  // ---------- Une fiche (PNJ, créature, groupe, lieu, objet) ----------
  const CLES = ['Voix', 'Veut', 'Cache', 'Levier', 'Sait', 'Ignore', 'Craint', 'Aime', 'Visages', 'En vrai', 'Signe', 'Prochain geste', 'Horloge'];
  A.fiche = function (chemin, texte) {
    const { meta, corps } = A.entete(texte);
    const lignes = corps.split('\n');
    let nom = base(chemin);
    const iT = lignes.findIndex((l) => /^#\s+/.test(l));
    if (iT >= 0) { nom = lignes[iT].replace(/^#\s+/, '').trim(); lignes.splice(iT, 1); }
    // Lignes clés : « **Voix** : … · **Veut** : … » (avec un nom devant, ou une clé par ligne)
    const cles = [];
    const restantes = [];
    lignes.forEach((l) => {
      const t = l.trim();
      const re = new RegExp('\\*\\*(' + CLES.join('|') + ')\\*\\*\\s*:', 'i');
      if (re.test(t) && !t.startsWith('|') && !t.startsWith('>')) {
        let prefixe = '';
        const pm = t.match(/^\*\*([^*]+)\*\*\s*·\s*(?=\*\*)/);
        let reste = t;
        if (pm && !CLES.some((c) => norm(c) === norm(pm[1]))) { prefixe = pm[1].trim(); reste = t.slice(pm[0].length); }
        reste.split(/\s·\s(?=\*\*)/).forEach((morceau) => {
          const mm = morceau.match(/^\*\*([^*]+)\*\*\s*:\s*(.*)$/);
          if (mm) cles.push({ label: (prefixe ? prefixe + ' · ' : '') + mm[1].trim(), cle: norm(mm[1]), valeur: mm[2].trim().replace(/\.$/, ''), secret: /cache|en vrai/i.test(mm[1]) || undefined });
        });
        return;
      }
      restantes.push(l);
    });
    const blocs = A.blocs(restantes, { fiche: true });
    let accroche = '';
    const iL = blocs.findIndex((b) => b.t === 'lire' || b.t === 'titre');
    if (iL >= 0 && blocs[iL].t === 'lire') { accroche = blocs[iL].texte; blocs.splice(iL, 1); }
    const type = Array.isArray(meta.type) ? meta.type[0] : (meta.type || '');
    const alias = [].concat(meta.alias || meta.aliases || []).filter(Boolean);
    return { id: base(chemin), nom, type, alias, statut: meta.statut || '', accroche, cles, blocs, combat: statsCombat(blocs, corps) };
  };

  // Stats de combat lues dans la fiche : Force, protection, types suivis, table d6
  function statsCombat(blocs, corps) {
    const c = { force: null, protection: null, naturelle: false, types: [], d6: [] };
    let titreCourant = '';
    blocs.forEach((b) => {
      if (b.t === 'titre') titreCourant = b.texte;
      if (b.t !== 'tableau') return;
      const e = b.entetes.map(norm);
      if (/attaques?\s*\(?d6/i.test(titreCourant) || (e[0] === 'd6' && e.length >= 3)) {
        const iA = e.findIndex((x) => /attaque/.test(x));
        const iE = e.findIndex((x) => /effet/.test(x));
        const iN = e.findIndex((x) => /narration/.test(x));
        b.lignes.forEach((r) => { const n = parseInt(String(r[0]).replace(/\D/g, ''), 10); if (n >= 1 && n <= 6) c.d6[n - 1] = { n, nom: r[iA >= 0 ? iA : 1] || '', effet: r[iE >= 0 ? iE : 2] || '', narration: iN >= 0 ? r[iN] || '' : '' }; });
        b.d6 = true;
        return;
      }
      const iF = e.findIndex((x) => x === 'force');
      if (iF >= 0) {
        const parType = {};
        b.lignes.forEach((r) => {
          const nomR = String(r[0] || '').replace(/\*\*/g, '').trim();
          const fm = String(r[iF] || '').match(/(\d+)\s*\/\s*(\d+)/);
          if (!fm || !nomR) return;
          const typ = nomR.replace(/\s*\d+\s*$/, '').trim() || nomR;
          if (!parType[typ]) parType[typ] = { nom: typ, force: parseInt(fm[2], 10), nombre: 0 };
          parType[typ].nombre++;
        });
        Object.values(parType).forEach((t) => c.types.push(t));
      }
    });
    const txt = corps.replace(/\r/g, '');
    let m = txt.match(/\*\*Force[^*]*\*\*\s*:\s*(\d+)\s*\/\s*(\d+)/i);
    if (m) c.force = parseInt(m[2], 10);
    if (c.force == null) { m = txt.match(/\*\*F\*\*\s*(\d+)/) || txt.match(/(?:^|[\s*—(])F\s(\d+)\b/m) || txt.match(/\bForce\s+(\d+)\b/); if (m) c.force = parseInt(m[1], 10); }
    if (c.force == null) {
      const iF = txt.search(/\*\*Force[^*]*\*\*/i);
      if (iF >= 0) { const apres = txt.slice(iF).split('\n').slice(1, 14); let n = 0; for (const l of apres) { if (/^\s*-\s*\[[ xX]\]/.test(l)) n++; else if (n && l.trim() !== '') break; } if (n) c.force = n; }
    }
    m = txt.match(/\*\*Protection\*\*\s*:\s*(\d+)/i);
    if (m) { c.protection = parseInt(m[1], 10); c.naturelle = /ne s['’]use pas|naturelle/i.test(txt.slice(m.index, m.index + 120)); }
    if (!c.types.length && c.force != null) c.types.push({ nom: null, force: c.force, nombre: 1 });
    c.d6 = c.d6.filter(Boolean);
    return c;
  }

  // ---------- Fiche de route ----------
  A.route = function (texte) {
    const { corps } = A.entete(texte);
    const lignes = corps.split('\n');
    const t1 = lignes.find((l) => /^#\s+/.test(l));
    const out = { titre: t1 ? t1.replace(/^#\s+/, '').trim() : '', scenes: [], dureeMin: 0, aOuvrir: [] };
    const md = corps.match(/(\d+)\s*h\s*(\d+)?/);
    if (md) out.dureeMin = parseInt(md[1], 10) * 60 + (parseInt(md[2] || '0', 10));
    for (let i = 0; i < lignes.length; i++) {
      const l = lignes[i].trim();
      const m = l.match(/^\*\*\[\[([^\]|#]+)(?:[^\]]*)\]\]\*\*\s*(.*)$/) || l.match(/^(?:[-*]\s+|\d+\.\s+)?\[\[([^\]|#]+)(?:[^\]]*)\]\]\s*(.*)$/);
      if (!m) continue;
      if (/^\*\*À ouvrir/i.test(l)) continue;
      const reste = m[2] || '';
      const dm = reste.match(/(\d+)\s*min/);
      const suivante = (lignes[i + 1] || '').trim();
      out.scenes.push({ note: m[1].trim(), dureeMin: dm ? parseInt(dm[1], 10) : 0, coupable: /à couper|a couper|facultati/i.test(reste), resume: suivante && !/^\*\*\[\[/.test(suivante) && !/^---/.test(suivante) ? suivante : '' });
    }
    const ao = corps.match(/\*\*À ouvrir[^*]*\*\*\s*:?\s*(.*)/i);
    if (ao) out.aOuvrir = A.liens(ao[1]);
    return out;
  };

  // ---------- Récapitulatif musical : réserve par ambiance ----------
  A.reserve = function (texte) {
    const { corps } = A.entete(texte);
    const res = [];
    let dans = false;
    let cour = null;
    corps.split('\n').forEach((l) => {
      const t = l.trim();
      if (/^##\s+/.test(t) && !/^###/.test(t)) { dans = /réserve|reserve|pioche/i.test(t); cour = null; return; }
      if (!dans) return;
      const h = t.match(/^###\s+(.*)$/);
      if (h) { cour = { nom: h[1].replace(/\*\([^)]*\)\*/g, '').replace(/\*/g, '').trim(), cle: '', morceaux: [], pioche: null }; cour.cle = cleAmbiance(cour.nom); res.push(cour); return; }
      if (!cour) return;
      liensMd(t).forEach((lk) => {
        const id = A.idYoutube(lk.url);
        const liste = A.idListe(lk.url);
        if (id) cour.morceaux.push({ titre: lk.titre, video: id, debut: departSecondes(lk.url), pour: t.startsWith('|') ? (t.split('|').map((x) => x.trim()).filter(Boolean).pop() || '') : '' });
        else if (liste) cour.pioche = { titre: lk.titre.replace(/^Pioche\s*:\s*/i, ''), liste };
      });
    });
    return res;
  };
  function cleAmbiance(nom) {
    const n = norm(nom);
    const table = [['calme', /calme|feu de camp|repos/], ['tension', /tension|negociation/], ['combat', /^combat/], ['boss', /boss/], ['malaise', /horreur|malaise/], ['emotion', /emotion|tristesse/], ['mystere', /mystere|mystique|divin/], ['exploration', /exploration|souterrain/], ['voyage', /voyage|ouverture/], ['taverne', /taverne|ville/]];
    const t = table.find(([, re]) => re.test(n));
    return t ? t[0] : n.replace(/\W+/g, '-');
  }
  A.cleAmbiance = cleAmbiance;

  // ---------- Tables de rencontres (d6 ou d66) ----------
  // Une note par table (terrain ou épisode dans l'en-tête), ou une seule note avec un titre par terrain.
  // Colonnes : le dé, la rencontre, puis à lire, pour le meneur et combat, reconnues à leur titre. Une ligne sans rencontre est ignorée.
  A.estRencontres = (chemin, type) => /rencontre/.test(type) || /^rencontres?\b|table de rencontres/i.test(base(chemin));
  const COLONNES = [['lire', /lire|texte|description/], ['combat', /combat|adversaire/], ['titre', /rencontre|titre|nom/]];
  function groupesDe(ligne, colCombat) {
    const res = [];
    const dit = colCombat < 0 ? '' : ligne[colCombat] || '';
    dit.split(/[,;+]|\set\s/).forEach((x) => {
      const m = x.match(/^\s*(?:(\d+)\s*[×x]\s*)?(?:\[\[([^\]|#]+)[^\]]*\]\]|([^\d\s[\]—–-][^[\]]*))/);
      if (m) res.push({ fiche: (m[2] || m[3]).trim(), nombre: parseInt(m[1] || '1', 10) });
    });
    ligne.filter((_, i) => i !== colCombat).join(' · ').replace(/(\d+)\s*[×x]\s*\[\[([^\]|#]+)[^\]]*\]\]/g, (_, n, f) => { res.push({ fiche: f.trim(), nombre: parseInt(n, 10) }); return _; });
    return res;
  }
  A.rencontres = function (chemin, texte) {
    const { meta, corps } = A.entete(texte);
    const nomNote = (corps.match(/^#\s+(.*)$/m) || [0, base(chemin)])[1].trim();
    let titre = '';
    const res = [];
    A.blocs(corps.split('\n'), {}).forEach((b) => {
      if (b.t === 'titre') { titre = b.texte.replace(/\(\s*d\d+\s*\)/i, '').trim(); return; }
      if (b.t !== 'tableau' || !b.lignes.length || !/^(d6|d66|d8|d10|d12|d20|jet|\d)/i.test(norm(b.entetes[0] || b.lignes[0][0]))) return;
      const cols = {};
      b.entetes.slice(1).forEach((h, i) => { const c = COLONNES.find(([k, re]) => cols[k] == null && re.test(norm(h))); if (c) cols[c[0]] = i + 1; });
      const cT = cols.titre || 1; const cL = cols.lire == null ? -1 : cols.lire; const cC = cols.combat == null ? -1 : cols.combat;
      const pleines = b.lignes.filter((r) => /\d/.test(r[0] || '') && (r[cT] || '').trim());
      const lignes = pleines.map((r) => {
        const groupes = groupesDe(r.slice(1), cC - 1); const t = r[cT].trim();
        return { de: r[0].trim(), titre: t, lire: (r[cL] || '').trim(), note: r.filter((c, i) => i && i !== cT && i !== cL && i !== cC && c && c.trim()).join(' · '), groupes, rien: !groupes.length && /^(rien|aucune rencontre|pas de rencontre)\b/.test(norm(t)) };
      });
      if (lignes.some((l) => !l.rien)) res.push({ id: base(chemin) + (titre ? '#' + titre : ''), nom: titre || nomNote, terrain: meta.terrain || titre || nomNote, episode: meta.episode || '', vides: b.lignes.length - pleines.length, lignes });
    });
    return res;
  };
  // Une rencontre écrite en entier une fois suffit : ailleurs, son titre seul reprend le texte et le combat.
  function reprendreRencontres(tables) {
    const lignes = tables.flatMap((t) => t.lignes); const pleine = (l) => l.lire || l.note || l.groupes.length;
    const connues = new Map(); lignes.forEach((l) => { if (pleine(l) && !connues.has(norm(l.titre))) connues.set(norm(l.titre), l); });
    lignes.forEach((l) => { const m = connues.get(norm(l.titre)); if (m && !pleine(l)) Object.assign(l, { lire: m.lire, note: m.note, groupes: m.groupes }); });
  }

  // ---------- Tables d'incidents de voyage ----------
  // Une note de type « incidents », avec une table par titre (Guide, Provisions, Chasse, Pêche, Camp, Mer), ou une note par table.
  const INCIDENTS = [['provisions', /provision/], ['chasse', /chasse/], ['peche', /peche/], ['camp', /\bcamp/], ['mer', /\bmer\b|bateau|sur l.eau/], ['guide', /guide|marche|route/]];
  A.estIncidents = (chemin, type) => /incident/.test(type) || /^incidents?\b/i.test(base(chemin));
  A.incidents = function (chemin, texte) {
    const { corps } = A.entete(texte);
    const sorte = (t) => (INCIDENTS.find(([, re]) => re.test(norm(t))) || [null])[0];
    let titre = (corps.match(/^#\s+(.*)$/m) || [0, ''])[1] + ' ' + base(chemin);
    const res = {};
    A.blocs(corps.split('\n'), {}).forEach((b) => {
      if (b.t === 'titre') { titre = b.texte; return; }
      if (b.t !== 'tableau') return;
      const id = sorte(titre); const lignes = b.lignes.filter((r) => /\d/.test(r[0] || '') && r.slice(1).some((c) => c && c.trim()));
      if (id && lignes.length) res[id] = { lignes: lignes.map((r) => ({ de: r[0].replace(/\*/g, '').trim(), nom: (r[1] || '').replace(/\*\*/g, '').trim(), texte: r.slice(2).filter(Boolean).join(' · ') })) };
    });
    return res;
  };

  // ---------- Construire un épisode à partir des notes d'un paquet ----------
  // paquet = { format, episode, notes: [{ chemin, texte }], pj: [noms] }
  A.episode = function (paquet) {
    const notes = (paquet.notes || []).map((n) => Object.assign({ base: base(n.chemin) }, n, A.entete(n.texte)));
    const parBase = {};
    notes.forEach((n) => { parBase[norm(n.base)] = n; });
    const typeDeNote = (n) => typeDe(n.meta);
    const avert = [];
    const routeNote = notes.find((n) => /fiche de route/.test(typeDeNote(n))) || notes.find((n) => /fiche de route/i.test(n.base));
    const recapNote = notes.find((n) => /recapitulatif/.test(typeDeNote(n))) || notes.find((n) => /récapitulatif/i.test(n.base));
    const boite = notes.find((n) => /boite aux lettres/.test(typeDeNote(n)));
    const route = routeNote ? A.route(routeNote.texte) : { titre: paquet.episode || 'Épisode', scenes: [], dureeMin: 0, aOuvrir: [] };
    if (!routeNote || A.estProvisoire(routeNote)) avert.push({ q: 'Pas de fiche de route', o: 'les scènes sont rangées par numéro' });

    // Scènes : celles de la route, dans l'ordre ; sinon toutes les notes de type « scène »
    let scenesNotes = route.scenes.map((r) => ({ r, n: parBase[norm(r.note)] }));
    scenesNotes.filter((x) => !x.n).forEach((x) => avert.push({ q: 'Scène absente du paquet', o: x.r.note }));
    scenesNotes = scenesNotes.filter((x) => x.n);
    if (!scenesNotes.length) {
      scenesNotes = notes.filter((n) => /scene|evenement/.test(typeDeNote(n))).sort((a, b) => (parseInt(a.base, 10) || 0) - (parseInt(b.base, 10) || 0)).map((n) => ({ r: { note: n.base, dureeMin: 0, coupable: false, resume: '' }, n }));
    }
    const scenes = scenesNotes.map(({ r, n }, k) => {
      const s = A.scene(n.chemin, n.texte);
      s.num = s.num || k + 1;
      s.dureeMin = r.dureeMin; s.coupable = r.coupable; s.resume = r.resume;
      return s;
    });
    const idsScenes = new Set(scenes.map((s) => norm(s.id)));
    // Suites : « Ensuite → … [[Scène]] »
    scenes.forEach((s, k) => {
      s.blocs.forEach(function parcourir(b) {
        if (b.t === 'ensuite') b.suites = b.cibles.filter((c) => idsScenes.has(norm(c))).map((c) => scenes.find((x) => norm(x.id) === norm(c)).id);
        if (b.blocs) b.blocs.forEach(parcourir);
      });
      if (!aBloc(s.blocs, 'ensuite')) s.blocs.push({ t: 'ensuite', texte: '', cibles: [], suites: scenes[k + 1] ? [scenes[k + 1].id] : [] });
    });

    // Fiches : toutes les autres notes du paquet
    const fiches = {};
    const tables = [];
    const incidents = {};
    notes.forEach((n) => {
      if (n === routeNote || n === recapNote || n === boite || idsScenes.has(norm(n.base))) return;
      const ty = typeDeNote(n);
      if (A.estIncidents(n.chemin, ty)) { Object.assign(incidents, A.incidents(n.chemin, n.texte)); return; }
      if (A.estRencontres(n.chemin, ty)) { const t = A.rencontres(n.chemin, n.texte); if (t.length || /rencontre/.test(ty)) { tables.push(...t); return; } }
      if (/brief|methode|modele|glossaire|continuite|guide|^blessures?\b|^(tables? (de |des )?)?tresors$/.test(ty) || /^00\./.test(n.base)) return;
      const f = A.fiche(n.chemin, n.texte);
      fiches[f.id] = f;
    });
    reprendreRencontres(tables);
    // Index de recherche des fiches : nom de fichier, titre, alias
    const index = {};
    Object.values(fiches).forEach((f) => { [f.id, f.nom].concat(f.alias).forEach((k) => { if (k) index[norm(k)] = f.id; }); });
    const pj = (paquet.pj && paquet.pj.length ? paquet.pj : []).slice();

    // Fiches liées par scène, et vérifications
    const pjNorm = new Set(pj.map(norm));
    const manquantes = new Map(); // une seule ligne par fiche, avec toutes ses scènes
    const manque = (nom, num, combat) => {
      const m = manquantes.get(norm(nom)) || { nom, scenes: new Map() };
      m.scenes.set(num, m.scenes.get(num) || !!combat);
      manquantes.set(norm(nom), m);
    };
    scenes.forEach((s) => {
      const liees = [];
      const vus = new Set();
      const tete = s.presents.filter((p) => p.qui).map((p) => '[[' + p.qui + ']]').concat(s.but);
      tete.concat(texteBlocs(s.blocs)).forEach((txt) => A.liens(txt).forEach((c) => {
        const id = index[norm(c)];
        if (id) { if (!vus.has(id)) { vus.add(id); liees.push(id); } } else if (!idsScenes.has(norm(c)) && !pjNorm.has(norm(c)) && !pjNorm.has(norm(c).split(' ')[0])) { manque(c, s.num); }
      }));
      s.blocs.forEach(function rep(b) { if (b.t === 'replique' && b.qui) { const id = index[norm(b.qui)]; if (id && !vus.has(id)) { vus.add(id); liees.push(id); } b.fiche = id || undefined; } if (b.blocs) b.blocs.forEach(rep); });
      s.fiches = liees;
      s.presents.forEach((p) => { if (p.qui) p.fiche = index[norm(p.qui)] || undefined; });
      s.blocs.forEach(function ind(b) { if (b.t === 'indice' && b.essentiel && !b.secours) avert.push({ q: 'Indice essentiel sans secours', o: 'scène ' + s.num + ' · ' + b.texte.replace(/[*[\]]/g, '').slice(0, 60) }); if (b.blocs) b.blocs.forEach(ind); });
      s.blocs.forEach((b) => { const txt = (b.t === 'note' || b.t === 'titre') ? String(b.texte || '').replace(/^[*_(\s]+/, '') : ''; if (/^S['’]ils?\b/.test(txt) && txt.length < 90) avert.push({ q: 'Branche « S\'ils… » hors format ### Si : …', o: 'scène ' + s.num + ' · ' + txt.replace(/\*/g, '').slice(0, 60) }); });
      s.blocs.forEach(function cb(b) { if (b.t === 'combat') b.groupes.forEach((g) => { if (!index[norm(g.fiche)]) manque(g.fiche, s.num, true); else g.fiche = index[norm(g.fiche)]; }); if (b.blocs) b.blocs.forEach(cb); });
    });
    // Images citées par les scènes et les fiches ; celles que l'appareil a reçues sont listées dans le paquet.
    const images = new Map();
    const recues = new Set(paquet.images || []);
    const voirImages = (blocs, ou) => A.imagesDe(blocs).forEach((x) => { const m = images.get(x.cle) || { cle: x.cle, nom: x.nom, ou: new Set() }; m.ou.add(ou); images.set(x.cle, m); });
    scenes.forEach((s) => voirImages(s.blocs, 'scène ' + s.num));
    Object.values(fiches).forEach((f) => voirImages(f.blocs, 'fiche ' + f.nom));
    const imagesManquantes = Array.from(images.values()).filter((m) => !recues.has(m.cle)).map((m) => ({ nom: m.nom, ou: Array.from(m.ou).join(', '), image: true }));
    const fichesManquantes = Array.from(manquantes.values()).map((m) => ({ nom: m.nom, ou: Array.from(m.scenes).map(([num, combat]) => 'scène ' + num + (combat ? ' (combat)' : '')).join(', ') }));
    imagesManquantes.forEach((m) => avert.push({ q: 'Image manquante : ' + m.nom, o: m.ou, fiche: true }));
    fichesManquantes.forEach((m) => avert.push({ q: 'Fiche manquante : ' + m.nom, o: m.ou, fiche: true }));
    Object.values(fiches).forEach((f) => { if (/pas de table/i.test(JSON.stringify(f.blocs)) && f.combat.d6.length) avert.push({ q: 'Fiche contradictoire : « pas de table » mais une table d6', o: f.nom }); });

    // Musique : le morceau prévu de chaque scène (le dernier lancé avant, s'il continue)
    let enCours = null;
    scenes.forEach((s) => {
      const items = [];
      s.blocs.forEach(function m(b) { if (b.t === 'musique') b.items.forEach((x) => items.push(x)); if (b.blocs) b.blocs.forEach(m); });
      const premier = items.find((x) => x.action === 'lancer' || x.action === 'continuer' || x.action === 'silence');
      if (premier && premier.action === 'lancer') s.prevu = { video: premier.video, liste: premier.liste, titre: premier.titre, debut: premier.debut };
      else if (premier && premier.action === 'continuer' && premier.video) s.prevu = { video: premier.video, titre: premier.titre, debut: premier.debut };
      else if (premier && premier.action === 'silence') s.prevu = null;
      else s.prevu = enCours;
      const lances = items.filter((x) => x.action === 'lancer' && (x.video || x.liste));
      const dernier = items.length ? items[items.length - 1] : null;
      if (dernier && dernier.action === 'silence') enCours = null;
      else if (lances.length) { const l = lances[lances.length - 1]; enCours = { video: l.video, liste: l.liste, titre: l.titre, debut: l.debut }; } else if (s.prevu) enCours = s.prevu;
    });

    const reserve = recapNote ? A.reserve(recapNote.texte) : [];
    const ajustements = boite ? lignesAjustements(boite.texte) : [];
    const titre = route.titre || paquet.episode || 'Épisode';
    const dureeMin = route.dureeMin || scenes.reduce((a, s) => a + (s.dureeMin || 0), 0);
    return { id: paquet.id || norm(paquet.episode || titre).replace(/\W+/g, '-'), titre, episode: paquet.episode || '', dureeMin, scenes, fiches, index, reserve, tables, incidents, pj, avertissements: avert, manquantes: fichesManquantes.concat(imagesManquantes), images: Array.from(images.values()).map((m) => ({ cle: m.cle, nom: m.nom })), ajustements, aOuvrir: route.aOuvrir.map((c) => index[norm(c)]).filter(Boolean) };
  };

  function lignesAjustements(texte) {
    const { corps } = A.entete(texte);
    const i = corps.search(/^#+\s*Ajustements/m);
    if (i < 0) return [];
    return corps.slice(i).split('\n').filter((l) => /^\s*-\s+\d{1,2}\/\d{1,2}/.test(l)).map((l) => l.replace(/^\s*-\s+/, '').trim());
  }
  function aBloc(blocs, t) { return blocs.some((b) => b.t === t || (b.blocs && aBloc(b.blocs, t))); }
  function texteBlocs(blocs) {
    const out = [];
    blocs.forEach(function f(b) {
      ['texte', 'titre', 'label', 'secours'].forEach((k) => { if (b[k]) out.push(b[k]); });
      if (b.items) b.items.forEach((x) => out.push(typeof x === 'string' ? x : x.texte || ''));
      if (b.lignes) b.lignes.forEach((r) => r.forEach((c) => out.push(c)));
      if (b.t === 'replique' && b.qui) out.push('[[' + b.qui + ']]');
      if (b.blocs) b.blocs.forEach(f);
    });
    return out;
  }
  A.texteBlocs = texteBlocs;
  // Les images d'une suite de blocs, dans l'ordre de lecture, branches comprises, une seule fois chacune
  A.imagesDe = function (blocs) {
    const out = [];
    const ajouter = (x) => { if (!out.some((y) => y.cle === x.cle)) out.push({ cle: x.cle, nom: x.nom, titre: x.titre, mj: x.mj }); };
    blocs.forEach(function voir(b) {
      if (b.t === 'image') { ajouter(b); return; }
      texteBlocs([Object.assign({}, b, { blocs: null })]).forEach((t) => A.images(t).forEach(ajouter));
      if (b.blocs) b.blocs.forEach(voir);
    });
    return out;
  };

  // Ce qui change entre deux versions du même épisode, note par note.
  A.changements = function (avant, apres) {
    const parNom = (l) => new Map(l.map((n) => [norm(base(n.chemin)), n]));
    const texte = (n) => n.texte.replace(/\r\n/g, '\n').trim();
    const noms = (l) => l.map((n) => base(n.chemin)).sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }));
    const a = parNom(avant); const b = parNom(apres);
    return {
      modifiees: noms([...b].filter(([k, n]) => a.has(k) && texte(a.get(k)) !== texte(n)).map(([, n]) => n)),
      nouvelles: noms([...b].filter(([k]) => !a.has(k)).map(([, n]) => n)),
      retirees: noms([...a].filter(([k]) => !b.has(k)).map(([, n]) => n)),
    };
  };
  // La ligne d'un épisode dans la liste de l'accueil.
  // Le lien vers la discussion Claude de l'épisode : claude.ai seulement.
  A.lienChat = (t) => typeof t === 'string' && /^https:\/\/claude\.ai\/[^\s"'<>]+$/.test(t);
  A.entree = (p, ep, ancien, depuis) => ({ id: p.id, episode: p.episode, titre: ep.titre, scenes: ep.scenes.length, fiches: Object.keys(ep.fiches).length, importe: Date.now(), depuis, diff: ancien ? A.changements(ancien.notes, p.notes) : null });

  if (typeof module !== 'undefined' && module.exports) module.exports = A; else racine.Analyse = A;
})(typeof self !== 'undefined' ? self : this);
