// Lecture d'un fichier .zip dans le navigateur, sans bibliothèque et sans rien envoyer sur Internet.
// Seuls la table du zip et les fichiers demandés sont lus : les images d'un gros coffre ne passent pas en mémoire.
(function (root) {
  'use strict';
  const Z = {};
  // Anciens zips de Windows : noms écrits en page de codes 850 (moitié haute, 0x80 à 0xFF)
  const CP850 = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀ÓßÔÒõÕµþÞÚÛÙýÝ¯´\u00ad±‗¾¶§÷¸°¨·¹³²■\u00a0';
  const abime = () => new Error('le zip est incomplet ou abîmé. Refais-le ou copie-le à nouveau.');
  const lire = async (blob, debut, fin) => {
    if (debut < 0 || fin > blob.size) throw abime();
    return new DataView(await blob.slice(debut, fin).arrayBuffer());
  };
  const octets = (v, debut, long) => new Uint8Array(v.buffer, v.byteOffset + debut, long);
  const grand = (v, p) => Number(v.getBigUint64(p, true));

  function nomDe(o, utf8) {
    let nom;
    try { nom = new TextDecoder('utf-8', { fatal: !utf8 }).decode(o); } catch (e) { nom = Array.from(o, (c) => (c < 128 ? String.fromCharCode(c) : CP850[c - 128])).join(''); }
    return nom.replace(/\\/g, '/').replace(/^(\.?\/)+/, '').normalize('NFC');
  }

  // Un zip se reconnaît à ses premiers octets, même si Android a perdu l'extension.
  Z.est = async function (blob) {
    if (blob.size < 22) return false;
    const s = (await lire(blob, 0, 4)).getUint32(0, true);
    return s === 0x04034b50 || s === 0x06054b50;
  };

  // Liste des fichiers : { chemin, texte(), blob() }
  Z.ouvrir = async function (blob) {
    // La fin du zip dit où est la table ; un commentaire d'au plus 65 535 octets peut la suivre.
    const debut = Math.max(0, blob.size - 65557);
    const fin = await lire(blob, debut, blob.size);
    let p = fin.byteLength - 22;
    while (p >= 0 && !(fin.getUint32(p, true) === 0x06054b50 && p + 22 + fin.getUint16(p + 20, true) <= fin.byteLength)) p--;
    if (p < 0) throw abime();
    let nb = fin.getUint16(p + 10, true); let taille = fin.getUint32(p + 12, true); let place = fin.getUint32(p + 16, true);
    if ((nb === 0xffff || taille === 0xffffffff || place === 0xffffffff) && p >= 20 && fin.getUint32(p - 20, true) === 0x07064b50) { // très gros zip (zip64)
      const ou = grand(fin, p - 12); const g = await lire(blob, ou, ou + 56);
      if (g.getUint32(0, true) !== 0x06064b50) throw abime();
      nb = grand(g, 32); taille = grand(g, 40); place = grand(g, 48);
    }
    const t = await lire(blob, place, place + taille);
    const out = [];
    for (let i = 0, q = 0; i < nb; i++) {
      if (q + 46 > t.byteLength || t.getUint32(q, true) !== 0x02014b50) throw abime();
      const drapeaux = t.getUint16(q + 8, true); const lNom = t.getUint16(q + 28, true); const lPlus = t.getUint16(q + 30, true);
      const f = { methode: t.getUint16(q + 10, true), code: !!(drapeaux & 1), comprime: t.getUint32(q + 20, true), taille: t.getUint32(q + 24, true), place: t.getUint32(q + 42, true) };
      const suite = q + 46 + lNom + lPlus + t.getUint16(q + 32, true);
      if (suite > t.byteLength) throw abime();
      for (let x = q + 46 + lNom; x + 4 <= q + 46 + lNom + lPlus; x += 4 + t.getUint16(x + 2, true)) {
        if (t.getUint16(x, true) !== 1) continue; // valeurs zip64, dans cet ordre, pour les seuls champs saturés
        let y = x + 4;
        ['taille', 'comprime', 'place'].forEach((c) => { if (f[c] === 0xffffffff) { f[c] = grand(t, y); y += 8; } });
      }
      f.chemin = nomDe(octets(t, q + 46, lNom), !!(drapeaux & 0x800));
      f.texte = async () => new TextDecoder().decode(await contenu(blob, f));
      f.blob = async () => new Blob([await contenu(blob, f)]);
      if (!f.chemin.endsWith('/')) out.push(f);
      q = suite;
    }
    return out;
  };

  async function contenu(blob, f) {
    if (f.code) throw new Error('ce zip est protégé par un mot de passe. Refais-le sans mot de passe.');
    if (f.methode !== 0 && f.methode !== 8) throw new Error('ce zip utilise une compression que l\'appli ne lit pas. Refais-le au format zip normal.');
    const e = await lire(blob, f.place, f.place + 30);
    if (e.getUint32(0, true) !== 0x04034b50) throw abime();
    const d = f.place + 30 + e.getUint16(26, true) + e.getUint16(28, true);
    if (d + f.comprime > blob.size) throw abime();
    const brut = blob.slice(d, d + f.comprime);
    let o;
    if (f.methode === 0) o = await brut.arrayBuffer();
    else {
      if (!root.DecompressionStream) throw new Error('ce navigateur est trop ancien pour lire un zip. Mets Chrome à jour, ou importe le dossier.');
      try { o = await new Response(brut.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(); } catch (x) { throw abime(); }
    }
    if (o.byteLength !== f.taille) throw abime();
    return o;
  }

  root.Zip = Z;
})(typeof self !== 'undefined' ? self : this);
