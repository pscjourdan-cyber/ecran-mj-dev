// Les images des notes (vues, plans, portraits), gardées sur l'appareil pour marcher hors ligne.
// Elles vont dans la base du navigateur (IndexedDB) : la mémoire des notes (localStorage) est bien trop petite.
// Elles ne quittent l'appareil que pour le coffre privé du MJ (js/coffre.js) ou la sauvegarde qu'il télécharge.
(function (root) {
  'use strict';
  const I = {};
  const COTE = 3000; // au-delà, l'image est réduite : un plan reste net une fois agrandi, sans saturer la tablette
  const POIDS = 1.5e6;
  const MINI = 288; // petit côté de la vignette, en pixels
  const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', avif: 'image/avif', svg: 'image/svg+xml' };
  const nomBase = (memoire) => memoire + 'images';
  const plage = (ep) => IDBKeyRange.bound(ep + '|', ep + '|\uffff');

  function ouvrir(memoire) {
    return new Promise((ok, non) => {
      if (!root.indexedDB) { non(new Error('ce navigateur ne sait pas garder d\'images')); return; }
      const r = indexedDB.open(nomBase(memoire), 1);
      r.onupgradeneeded = () => r.result.createObjectStore('images', { keyPath: 'id' });
      r.onsuccess = () => ok(r.result);
      r.onerror = () => non(r.error);
      r.onblocked = () => non(new Error('base occupée'));
    });
  }
  // Une seule transaction par geste : tout est écrit, ou rien.
  async function avec(mode, fn, memoire) {
    const db = await ouvrir(memoire || root.Canal.memoire);
    try {
      return await new Promise((ok, non) => {
        const t = db.transaction('images', mode); const r = fn(t.objectStore('images'));
        t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => non(t.error || new Error('écriture interrompue'));
      });
    } finally { db.close(); }
  }

  // Une image gardée : { id, ep, cle, nom, blob, mini, l, h }
  I.lister = (ep) => avec('readonly', (s) => s.getAll(plage(ep)));
  I.garder = (ep, liste) => avec('readwrite', (s) => { liste.forEach((x) => s.put(Object.assign({}, x, { ep, id: ep + '|' + x.cle }))); });
  // Retire les images d'un épisode, sauf celles dont la clé est dans « sauf »
  I.oter = (ep, sauf) => avec('readwrite', (s) => { const r = s.getAllKeys(plage(ep)); r.onsuccess = () => r.result.forEach((id) => { if (!sauf || !sauf.has(id.slice(ep.length + 1))) s.delete(id); }); });
  // Efface toutes les images de l'appareil, sauf celles d'un épisode (le coffre les a déjà)
  I.vider = (sauf) => avec('readwrite', (s) => { const r = s.getAllKeys(); r.onsuccess = () => r.result.forEach((id) => { if (!sauf || !id.startsWith(sauf + '|')) s.delete(id); }); });

  // Les images d'un site vers l'autre (dev → stable)
  I.copier = async (de, vers) => { const l = await avec('readonly', (s) => s.getAll(), de); await avec('readwrite', (s) => { l.forEach((x) => s.put(x)); }, vers); return l.length; };

  // Pour la sauvegarde : les images deviennent du texte, et le redeviennent.
  const enTexte = (blob) => new Promise((ok, non) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => non(f.error); f.readAsDataURL(blob); });
  function enBlob(texte) {
    const m = /^data:([\w.+/-]*);base64,(.*)$/.exec(texte); const s = atob(m[2]); const o = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i);
    return new Blob([o], { type: m[1] });
  }
  I.exporter = async () => { const l = await avec('readonly', (s) => s.getAll()); const out = []; for (const x of l) out.push(Object.assign({}, x, { blob: await enTexte(x.blob), mini: await enTexte(x.mini) })); return out; };
  I.lireExport = (l) => l.map((x) => { if (!x.ep || !x.cle) throw new Error('image abîmée'); return { id: x.ep + '|' + x.cle, ep: x.ep, cle: x.cle, nom: String(x.nom), l: +x.l, h: +x.h, blob: enBlob(x.blob), mini: enBlob(x.mini) }; });
  I.remettre = (l) => avec('readwrite', (s) => { l.forEach((x) => s.put(x)); });

  // ---------- Alléger une image et en faire la vignette ----------
  function parBalise(blob) {
    return new Promise((ok, non) => {
      const url = URL.createObjectURL(blob); const i = new Image();
      i.onload = () => { URL.revokeObjectURL(url); ok(i); }; i.onerror = () => { URL.revokeObjectURL(url); non(new Error('image illisible')); };
      i.src = url;
    });
  }
  async function dessiner(source, l, h, qualite) {
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(l)); c.height = Math.max(1, Math.round(h));
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(source, 0, 0, c.width, c.height);
    const b = await new Promise((ok) => c.toBlob(ok, 'image/webp', qualite)); c.width = c.height = 0;
    if (!b) throw new Error('image trop grande');
    return b;
  }
  I.preparer = async function (brut, nom) {
    const type = TYPES[(nom.split('.').pop() || '').toLowerCase()] || brut.type;
    const vecteur = type === 'image/svg+xml';
    const blob = new Blob([await brut.arrayBuffer()], { type }); // une copie : le fichier du coffre peut bouger ou disparaître
    const src = vecteur ? await parBalise(blob) : await createImageBitmap(blob);
    const l = src.width || 1000; const h = src.height || 1000;
    const k = Math.min(1, COTE / Math.max(l, h));
    const reduire = !vecteur && type !== 'image/gif' && (k < 1 || blob.size > POIDS || type === 'image/bmp');
    const km = Math.min(1, MINI / Math.min(l, h), 1200 / Math.max(l, h));
    const out = { blob: reduire ? await dessiner(src, l * k, h * k, 0.88) : blob, mini: await dessiner(src, l * km, h * km, 0.82), l, h };
    if (src.close) src.close();
    return out;
  };

  root.Images = I;
})(typeof self !== 'undefined' ? self : this);
