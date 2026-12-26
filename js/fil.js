// Écran du MJ · le fil de la campagne : légendes, factions, objets et déguisements, lus dans les notes du MJ. Sans affichage.
// Aucun contenu de campagne ici. Sert dans l'appli (navigateur) et dans l'outil qui fabrique un paquet (Node).
(function (racine) {
  'use strict';
  const A = typeof module !== 'undefined' && module.exports ? require('./analyse.js') : racine.Analyse;
  const F = {};
  const un = (v) => String(Array.isArray(v) ? v.join(' · ') : v || '');

  // « **Clé** : valeur », seule sur sa ligne, en puce, ou plusieurs séparées par « · ». La première écrite gagne.
  F.cles = function (corps) {
    const r = {};
    String(corps).split('\n').forEach((l) => l.trim().replace(/^[-*+]\s+/, '').split(/\s·\s(?=\*\*)/).forEach((m) => {
      const x = m.match(/^\*\*([^*:]+?)\s*(?:\*\*\s*:|:\s*\*\*)\s*(.+)$/);
      if (x && !/^«/.test(x[2])) { const k = A.norm(x[1]); if (!(k in r)) r[k] = x[2].trim(); }
    }));
    return r;
  };

  // Le texte à lire : les citations, un paragraphe par bloc ; sans citation, le texte courant hors secret.
  function aLire(lignes) {
    const cit = [[]]; const libre = [[]]; let secret = false;
    lignes.forEach((brut) => {
      const l = brut.trim();
      if (l.startsWith('>')) { const t = l.replace(/^>\s?/, '').trim(); if (t) cit[cit.length - 1].push(t); else cit.push([]); return; }
      cit.push([]);
      if (/^#/.test(l)) { secret = /MJ seulement/i.test(l); return; }
      if (!l) libre.push([]); else if (!secret && !l.includes('🔒') && !/^\*\*[^*]+\*\*\s*:|^\*\*[^*]+:\s*\*\*/.test(l)) libre[libre.length - 1].push(l);
    });
    const texte = (g) => g.filter((x) => x.length).map((x) => x.join(' ').replace(/^\*(?!\*)([\s\S]*[^*])\*$/, '$1'));
    const c = texte(cit); return c.length ? c : texte(libre);
  }
  // Une note par légende, ou une seule note avec un titre « ## » par légende.
  function legendes(id, nom, lignes) {
    const faire = (cle, titre, l) => { const k = F.cles(l.join('\n')); return { s: 'legendes', cle, id, nom: titre, lire: aLire(l), parle: k['parle de'] || '', conteur: k.conteur || k['racontee par'] || '' }; };
    const parts = []; lignes.forEach((l) => { const m = l.match(/^##\s+(.+)$/); if (m) parts.push({ titre: m[1].trim(), l: [] }); else if (parts.length) parts[parts.length - 1].l.push(l); });
    const pleines = parts.filter((p) => !/MJ seulement/i.test(p.titre) && p.l.some((x) => x.trim().startsWith('>')));
    if (pleines.length > 1) return pleines.map((p) => faire(A.norm(id + '#' + p.titre), p.titre, p.l));
    const seule = faire(A.norm(id), nom, lignes); return seule.lire.length ? [seule] : [];
  }

  // Une note → ses entrées dans le fil (aucune pour la plupart des notes).
  F.lire = function (note) {
    const id = A.base(note.chemin); const { meta, corps } = A.entete(note.texte); const type = A.norm(Array.isArray(meta.type) ? meta.type[0] : meta.type);
    if (/^00\./.test(id) || /modele/.test(A.norm(id)) || /scene|evenement|route|recapitulatif|boite aux lettres|incident|rencontre/.test(type)) return [];
    const lignes = corps.split('\n'); const iT = lignes.findIndex((l) => /^#\s+/.test(l));
    const nom = iT >= 0 ? lignes[iT].replace(/^#\s+/, '').trim() : id; if (iT >= 0) lignes.splice(iT, 1);
    if (/^legendes?$/.test(type)) return legendes(id, nom, lignes);
    const k = F.cles(corps); const cle = A.norm(id); const out = [];
    const faction = un(meta.faction); const veut = k['qui la veut'] || k['qui le veut'] || k['qui les veut'] || '';
    if (/artefact/.test(type) || (/objet/.test(type) && (veut || k.ou || k.porteur || /dé d['’]artefact/i.test(corps)))) {
      out.push({ s: 'objets', cle, id, nom, ou: k.ou || '', statut: un(meta.statut), veut, parties: k.pierres || k.parties || '', porteur: k.porteur || '' });
      return out;
    }
    if (/faction/.test(type) || k['prochain geste'] || (/groupe/.test(type) && faction && A.norm(faction).startsWith(cle))) out.push({ s: 'factions', cle, id, nom, veut: k.veut || '', cache: k.cache || '', geste: k['prochain geste'] || '', horloge: k.horloge || '' });
    const dit = [un(meta.peuple), faction].join(' · ').match(/se (?:présente|montre) comme ([^)·]+)/i); const off = faction.match(/([^·]+?)\s*\(officiellement\)/i);
    const montre = k.visages || [dit && dit[1].trim(), off && off[1].trim()].filter(Boolean).join(' · ');
    if (/pnj|cr[ée]ature|personnage|monstre|groupe/.test(type) && (montre || k['en vrai'])) out.push({ s: 'visages', cle, id, nom, montre, vrai: k['en vrai'] || k.cache || '', signe: k.signe || '' });
    return out;
  };
  F.concerne = (note) => F.lire(note).length > 0;

  // Toutes les notes connues, de la plus ancienne à la plus récente : la dernière lue remplace les précédentes.
  F.reunir = function (notes) {
    const parNom = new Map(); notes.forEach((n) => parNom.set(A.norm(A.base(n.chemin)), n));
    const r = { legendes: [], factions: [], objets: [], visages: [] };
    parNom.forEach((n) => F.lire(n).forEach((x) => r[x.s].push(x)));
    Object.values(r).forEach((l) => l.sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { numeric: true })));
    return r;
  };

  // Ce qui touche les personnages d'une scène : déguisés présents, et légendes qu'ils peuvent raconter ou qui parlent d'eux.
  F.pourScene = function (fil, noms) {
    const mots = (t) => ' ' + A.norm(t).replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' ';
    const cite = (t) => noms.some((n) => mots(t).includes(mots(n)));
    return {
      visages: fil.visages.filter((x) => [x.nom, x.id].concat(x.montre.split(' · ').map((v) => v.split(',')[0])).some((v) => v && noms.some((n) => mots(A.liens(v)[0] || v) === mots(n)))),
      legendes: fil.legendes.filter((x) => cite(x.conteur) || cite(x.parle)),
    };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = F; else racine.Fil = F;
})(typeof self !== 'undefined' ? self : this);
