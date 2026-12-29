// Le coffre : un dépôt GitHub privé du MJ, où sont rangés épisodes, images, journal, campagne et séances.
// Sans clé, l'appli garde tout dans la mémoire du navigateur, comme avant (Magasin passe tout droit à localStorage).
// Avec une clé, les données vivent en mémoire vive et dans le coffre. Seul l'épisode ouvert a une copie de secours
// sur l'appareil, pour survivre à une coupure d'Internet ou à une fermeture ; elle est effacée en fin de séance.
// Restent sur l'appareil : la clé, le nom de l'appareil et le volume des sons.
(function (racine) {
  'use strict';
  const Canal = racine.Canal;
  const MEM = Canal.memoire;
  const LOC = MEM + 'local/'; // propre à l'appareil, jamais envoyé
  const SEC = MEM + 'secours/'; // la copie de secours
  const API = 'https://api.github.com';
  const DEPOT = 'ecran-mj-donnees';
  const DOS = Canal.stable ? 'stable/' : 'dev/'; // les deux sites partagent le coffre, chacun dans son dossier
  const KV = MEM + 'verrou';
  const PAUSE = 6 * 3600000; // au-delà, une séance laissée ouverte ailleurs ne bloque plus rien
  const ECART = 40000; // au plus un envoi toutes les 40 s pendant le jeu
  const Im = () => racine.Images;

  const C = { actif: false, lecture: null, etat: { ok: true, raison: '', envoi: false }, depot: DEPOT };
  const mem = new Map();
  let jeton = ''; let chemin = ''; let branche = 'main'; let moi = null;
  let tete = null; let arbre = null; let base = new Map(); // dernier état connu du coffre : chemin → empreinte
  let baseListe = '[]'; // la liste des épisodes à ce moment-là, pour fusionner
  let incomplet = true;
  const sales = new Map(); let tour = 0; // ce qui attend d'être envoyé
  const imagesSales = new Set(); let aPart = [];
  let copie = null; // { eps: [...], ep, rep }
  let aEffacer = false; let retenu = 0; let menage = false;
  let ecouteurs = [];

  const signaler = (e) => ecouteurs.forEach((f) => f(e || {}));
  const erreur = (code, plus) => Object.assign(new Error(code), { code }, plus);
  const lireLoc = (k) => { try { return JSON.parse(localStorage.getItem(LOC + k)); } catch (e) { return null; } };

  // ---------- Noms ----------
  const reste = (k) => k.slice(MEM.length);
  const enc = (t) => encodeURIComponent(t);
  const cheminDe = (k) => DOS + reste(k).split('/').map(enc).join('/') + '.json';
  const cleDe = (p) => MEM + p.slice(DOS.length, -5).split('/').map(decodeURIComponent).join('/');
  const estTexte = (p) => p.startsWith(DOS) && p.endsWith('.json') && !p.startsWith(DOS + 'images/') && !p.startsWith(DOS + 'a-part/');
  const surAppareil = (k) => !k.startsWith(MEM) || k.startsWith(LOC) || k.startsWith(SEC) || /^(volumes-sons|derniere-sauvegarde)$/.test(reste(k));
  const deSeance = (k) => /^(etat\/|campagne$|dernier$|musique$|verrou$)/.test(reste(k));
  const envoyable = (k) => !k.endsWith('#repetition');
  const paresseux = (k) => reste(k) === 'musique'; // la position dans un morceau part avec le reste, jamais seule
  const aPousser = () => imagesSales.size > 0 || aPart.length > 0 || [...sales.keys()].some((k) => !paresseux(k));

  // ---------- Magasin : la même interface que localStorage ----------
  C.getItem = (k) => { if (!C.actif || surAppareil(k)) return localStorage.getItem(k); return mem.has(k) ? mem.get(k) : null; };
  C.setItem = (k, v) => {
    if (!C.actif || surAppareil(k)) { localStorage.setItem(k, v); return; }
    v = String(v);
    if (mem.get(k) === v || (C.lecture && deSeance(k))) return;
    mem.set(k, v); salir(k); copier(k);
  };
  C.removeItem = (k) => {
    if (!C.actif || surAppareil(k)) { localStorage.removeItem(k); return; }
    if (!mem.has(k) || (C.lecture && deSeance(k))) return;
    mem.delete(k); salir(k); copier(k);
  };
  function salir(k) {
    if (!envoyable(k)) return;
    const neuf = !sales.has(k); sales.set(k, ++tour);
    if (neuf) noterMeta();
    if (C.actif && !paresseux(k)) prevoir(Math.max(4000, dernierEnvoi + ECART - Date.now()));
  }

  // ---------- Copie de secours ----------
  const dansCopie = (k) => copie && (/^(paquets|campagne|dernier|verrou|musique)$/.test(reste(k)) || copie.eps.some((ep) => reste(k) === 'paquet/' + ep || reste(k) === 'etat/' + ep || reste(k) === 'etat/' + ep + '#repetition' || reste(k) === 'remarques/' + ep));
  function copier(k) {
    if (!dansCopie(k)) return;
    try { if (mem.has(k)) localStorage.setItem(SEC + reste(k), mem.get(k)); else localStorage.removeItem(SEC + reste(k)); } catch (e) {
      if (!C.etat.ok) throw e; // ni copie ni coffre : le MJ doit le savoir
    }
  }
  function noterMeta() {
    if (!copie) return;
    try { localStorage.setItem(SEC + 'meta', JSON.stringify({ copie, aEffacer, tete, arbre, base: [...base], baseListe, sales: [...sales.keys()].filter(dansCopie), images: [...imagesSales], aPart })); } catch (e) {}
  }
  const clesLocales = (prefixe) => { const l = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(prefixe)) l.push(k); } return l; };
  function recopier() { clesLocales(SEC).forEach((k) => localStorage.removeItem(k)); [...mem.keys()].forEach(copier); noterMeta(); }
  function effacerCopie() { aEffacer = false; copie = null; clesLocales(SEC).forEach((k) => localStorage.removeItem(k)); menage = true; }
  async function nettoyerImages() { if (!menage || retenu || imagesSales.size) return; menage = false; try { await Im().vider(copie ? copie.ep : null); } catch (e) {} }
  // Pendant un import, les images déjà lues ne sont pas encore annoncées : on n'efface rien.
  C.retenir = (oui) => { retenu += oui ? 1 : -1; };

  // ---------- GitHub ----------
  async function gh(url, o) {
    o = o || {};
    if (navigator.onLine === false) throw erreur('reseau');
    const ctl = new AbortController(); const m = setTimeout(() => ctl.abort(), o.long ? 90000 : 20000);
    try {
      const r = await fetch(API + url, { method: o.methode || 'GET', cache: 'no-store', signal: ctl.signal, body: o.corps ? JSON.stringify(o.corps) : undefined,
        headers: Object.assign({ Authorization: 'Bearer ' + jeton, Accept: o.brut ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' }, o.corps ? { 'Content-Type': 'application/json' } : {}) });
      if (r.ok) return o.brut ? await r.blob() : await r.json();
      const t = await r.json().catch(() => ({})); const msg = String(t.message || '');
      const pause = +r.headers.get('retry-after');
      if (r.status === 429 || (r.status === 403 && (pause || r.headers.get('x-ratelimit-remaining') === '0' || /rate limit/i.test(msg)))) throw erreur('attendre', { pause: Math.max(60, pause || 0) * 1000 });
      throw erreur({ 401: 'cle', 403: 'droits', 404: 'absent', 409: 'vide', 422: 'course' }[r.status] || 'reseau', { statut: r.status, msg });
    } catch (e) { throw e.code && typeof e.code === 'string' ? e : erreur('reseau'); } finally { clearTimeout(m); }
  }
  const dep = (url, o) => gh('/repos/' + chemin + url, o);
  // L'empreinte que git donne à un fichier : elle dit sans rien télécharger si un contenu a changé.
  async function empreinte(octets) {
    const tetiere = new TextEncoder().encode('blob ' + octets.length + '\0'); const t = new Uint8Array(tetiere.length + octets.length); t.set(tetiere); t.set(octets, tetiere.length);
    return [...new Uint8Array(await crypto.subtle.digest('SHA-1', t))].map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  const empreinteTexte = (s) => empreinte(new TextEncoder().encode(s));
  const enBase64 = (blob) => new Promise((ok, non) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1] || ''); f.onerror = () => non(f.error); f.readAsDataURL(blob); });
  const lireBlob = (sha) => dep('/git/blobs/' + sha, { brut: true, long: true });
  async function parLots(liste, n, fn) { let i = 0; const out = []; await Promise.all(Array.from({ length: Math.min(n, liste.length) }, async () => { while (i < liste.length) { const k = i++; out[k] = await fn(liste[k], k); } })); return out; }

  async function lireArbre() {
    const ref = (await dep('/git/ref/heads/' + branche)).object.sha;
    if (ref === tete && !incomplet) return null;
    const a = (await dep('/git/commits/' + ref)).tree.sha; const t = await dep('/git/trees/' + a + '?recursive=1');
    if (t.truncated) throw erreur('reseau');
    return { ref, a, neuf: new Map(t.tree.filter((x) => x.type === 'blob' && x.path.startsWith(DOS)).map((x) => [x.path, x.sha])) };
  }
  // Reçoit ce qui a changé dans le coffre.
  async function tirer() {
    const t = await lireArbre(); if (!t) return false;
    const { neuf } = t; const change = (k) => base.get(cheminDe(k)) !== neuf.get(cheminDe(k));
    const texte = async (k) => (await lireBlob(neuf.get(cheminDe(k)))).text();
    let v = null; if (neuf.has(cheminDe(KV)) && change(KV)) { v = await texte(KV); }
    const pris = !!v && JSON.parse(v).id !== moi.id; // un autre appareil a repris la séance
    const lus = [...neuf.keys()].filter(estTexte).map(cleDe).filter((k) => k !== KV && (change(k) || (!mem.has(k) && !sales.has(k)) || (pris && deSeance(k) && sales.has(k))));
    const textes = new Map((await parLots(lus, 6, async (k) => [k, await texte(k)]))); if (v != null) textes.set(KV, v);
    if (pris) { // ce que le MJ vient de toucher pendant la lecture doit aussi être relu
      let l; const manque = () => [...sales.keys()].filter((k) => deSeance(k) && neuf.has(cheminDe(k)) && !textes.has(k));
      while ((l = manque()).length) for (const k of l) textes.set(k, await texte(k));
    }
    // À partir d'ici, plus d'attente : l'appli ne peut rien changer au milieu.
    const perdu = pris && !!copie && !copie.rep;
    if (pris) {
      [...sales.keys()].filter(deSeance).forEach((k) => {
        if (/^(etat\/|campagne$)/.test(reste(k)) && mem.has(k)) aPart.push([reste(k), mem.get(k)]);
        sales.delete(k); if (!neuf.has(cheminDe(k))) mem.delete(k);
      });
    }
    let recu = false;
    textes.forEach((s, k) => {
      if (sales.has(k)) { if (reste(k) === 'paquets' && mem.has(k)) mem.set(k, fusionner(baseListe, mem.get(k), s)); else if (reste(k).startsWith('remarques/') && mem.has(k)) mem.set(k, fusionnerRemarques(mem.get(k), s)); return; } // sinon, ce que cet appareil vient d'écrire l'emporte
      if (mem.get(k) !== s) { mem.set(k, s); recu = true; }
    });
    [...base.keys()].filter((p) => estTexte(p) && !neuf.has(p)).map(cleDe).forEach((k) => { if (!sales.has(k) && mem.delete(k)) recu = true; });
    baseListe = textes.get(MEM + 'paquets') || (neuf.has(cheminDe(MEM + 'paquets')) ? baseListe : '[]');
    base = neuf; tete = t.ref; arbre = t.a; incomplet = false;
    if (copie) recopier();
    if (perdu) { C.lecture = JSON.parse(v).nom; signaler({ perdu: C.lecture }); }
    return recu;
  }
  const fusionnerRemarques = (ici, la) => JSON.stringify(racine.Relecture.fusionner(JSON.parse(ici), JSON.parse(la)));
  // Deux appareils ont touché à la liste des épisodes : on garde les ajouts et les suppressions de chacun.
  function fusionner(avant, ici, la) {
    const a = new Set(JSON.parse(avant).map((x) => x.id)); const i = new Map(JSON.parse(ici).map((x) => [x.id, x])); const l = new Map(JSON.parse(la).map((x) => [x.id, x]));
    const out = [];
    new Set([...i.keys(), ...l.keys()]).forEach((id) => { const x = i.get(id); const y = l.get(id); if (x && y) out.push(x.importe >= y.importe ? x : y); else if (!a.has(id)) out.push(x || y); });
    return JSON.stringify(out.sort((x, y) => y.importe - x.importe));
  }

  // Envoie en une fois tout ce qui attend. Rend false si le coffre a changé entre-temps.
  async function pousser(dire) {
    const lot = [...sales]; const lotIm = [...imagesSales]; const lotPart = aPart.slice(); const entrees = []; const apres = new Map(base);
    const mettre = (path, plus, sha) => { if (base.get(path) !== sha) entrees.push(Object.assign({ path, mode: '100644', type: 'blob' }, plus)); apres.set(path, sha); };
    const oter = (path) => { if (base.has(path)) entrees.push({ path, mode: '100644', type: 'blob', sha: null }); apres.delete(path); };
    const contenu = new Map(lot.map(([k]) => [k, mem.get(k)])); // l'état exact au moment de l'envoi
    for (const [k, s] of contenu) {
      if (s != null) { mettre(cheminDe(k), { content: s }, await empreinteTexte(s)); continue; }
      oter(cheminDe(k));
      if (reste(k).startsWith('paquet/')) { const d = DOS + 'images/' + enc(reste(k).slice(7)); [...base.keys()].filter((p) => p === d + '.json' || p.startsWith(d + '/')).forEach(oter); }
    }
    for (const ep of lotIm) {
      if (!mem.has(MEM + 'paquet/' + ep)) continue;
      const d = DOS + 'images/' + enc(ep); const index = []; const garde = new Set(); const l = await Im().lister(ep); let n = 0;
      for (const x of l) {
        if (dire) dire('Envoi des images… ' + (++n) + ' sur ' + l.length);
        const f = {};
        for (const q of ['blob', 'mini']) {
          const sha = await empreinte(new Uint8Array(await x[q].arrayBuffer())); const p = d + '/' + sha; f[q] = { f: sha, t: x[q].type };
          if (garde.has(p)) continue; garde.add(p);
          if (!base.has(p)) await dep('/git/blobs', { methode: 'POST', long: true, corps: { content: await enBase64(x[q]), encoding: 'base64' } });
          mettre(p, { sha }, sha);
        }
        index.push({ cle: x.cle, nom: x.nom, l: x.l, h: x.h, blob: f.blob, mini: f.mini });
      }
      [...base.keys()].filter((p) => p.startsWith(d + '/') && !garde.has(p)).forEach(oter);
      if (index.length) { const s = JSON.stringify(index); mettre(d + '.json', { content: s }, await empreinteTexte(s)); } else oter(d + '.json');
    }
    const jour = new Date().toISOString().slice(0, 19).replace(/:/g, 'h');
    for (const [r, s] of lotPart) mettre(DOS + 'a-part/' + jour + '-' + enc(moi.id) + '/' + r.split('/').map(enc).join('/') + '.json', { content: s }, await empreinteTexte(s));
    if (entrees.length) {
      try {
        const a = await dep('/git/trees', { methode: 'POST', long: true, corps: { base_tree: arbre, tree: entrees } });
        const c = await dep('/git/commits', { methode: 'POST', corps: { message: 'Écran du MJ, ' + moi.nom, tree: a.sha, parents: [tete] } });
        await dep('/git/refs/heads/' + branche, { methode: 'PATCH', corps: { sha: c.sha, force: false } });
        tete = c.sha; arbre = a.sha; base = apres;
      } catch (e) { if (e.code === 'course') return false; throw e; }
      dernierEnvoi = Date.now();
    }
    lot.forEach(([k, n]) => { if (sales.get(k) === n) sales.delete(k); });
    if (contenu.get(MEM + 'paquets') != null) baseListe = contenu.get(MEM + 'paquets');
    lotIm.forEach((ep) => { imagesSales.delete(ep); menage = true; }); aPart = aPart.slice(lotPart.length);
    return true;
  }
  async function mettreDaccord(dire) {
    let recu = false;
    for (let i = 0; i < 5; i++) { recu = (await tirer()) || recu; if (!aPousser() || await pousser(dire)) return recu; }
    throw erreur('reseau');
  }

  // ---------- Rythme ----------
  let fileDattente = Promise.resolve(); let dernierEnvoi = 0; let echecs = 0; let minuterie = null; let prevuA = 0;
  function prevoir(ms) {
    const a = Date.now() + ms; if (minuterie && prevuA <= a) return;
    clearTimeout(minuterie); prevuA = a; minuterie = setTimeout(() => { minuterie = null; C.accorder().catch(() => {}); }, ms);
  }
  C.accorder = function () {
    const p = fileDattente.then(async () => {
      if (!C.actif) return;
      let recu = false;
      try {
        C.etat = Object.assign({}, C.etat, { envoi: aPousser() }); if (C.etat.envoi) signaler();
        recu = await mettreDaccord();
        echecs = 0; C.etat = { ok: true, raison: '', envoi: false };
        if (copie && !aEffacer && copie.eps.length > 1) { copie.eps = [copie.ep]; menage = true; recopier(); }
        if (aEffacer && !aPousser()) effacerCopie(); else noterMeta();
        await nettoyerImages();
        if (aPousser()) prevoir(4000);
      } catch (e) {
        if (!e.code) { console.error(e); e.code = 'reseau'; }
        C.etat = { ok: false, raison: e.code, envoi: false }; noterMeta();
        prevoir(e.pause || Math.min(60000, 5000 * Math.pow(2, echecs++)));
        throw e;
      } finally { signaler({ recu }); }
    });
    fileDattente = p.catch(() => {});
    return p;
  };
  const vite = () => { if (C.actif) C.accorder().catch(() => {}); };
  racine.addEventListener('online', vite);
  racine.addEventListener('offline', () => { if (C.actif) { C.etat = { ok: false, raison: 'reseau', envoi: false }; signaler(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden || aPousser()) setTimeout(vite, 0); });
  setInterval(() => { if (copie && !document.hidden) vite(); }, 60000);
  racine.addEventListener('beforeunload', (e) => { if (C.actif && !copie && aPousser()) { e.preventDefault(); e.returnValue = ''; } });

  // ---------- Pour l'appli ----------
  C.surChangement = (f) => { ecouteurs.push(f); };
  C.enAttente = aPousser;
  C.enCopie = () => !!copie;
  C.nom = () => (moi ? moi.nom : '');
  C.sansCoffre = (oui) => { if (oui === undefined) return !!lireLoc('sans-coffre'); if (oui) localStorage.setItem(LOC + 'sans-coffre', '1'); else localStorage.removeItem(LOC + 'sans-coffre'); return oui; };
  // Une clé est-elle déjà là ? Reprend aussi la copie laissée par une séance interrompue.
  C.demarrer = function () {
    const c = lireLoc('cle'); if (!c || !c.jeton) return null;
    jeton = c.jeton; chemin = c.chemin; branche = c.branche; moi = c.moi; C.actif = true; menage = true;
    let m = null; try { m = JSON.parse(localStorage.getItem(SEC + 'meta')); } catch (e) {}
    if (!m) { clesLocales(SEC).forEach((k) => localStorage.removeItem(k)); return {}; }
    clesLocales(SEC).forEach((k) => { if (k !== SEC + 'meta') mem.set(MEM + k.slice(SEC.length), localStorage.getItem(k)); });
    copie = m.copie; tete = m.tete; arbre = m.arbre; base = new Map(m.base); baseListe = m.baseListe; aPart = m.aPart || [];
    m.sales.forEach((k) => sales.set(k, ++tour)); m.images.forEach((ep) => imagesSales.add(ep));
    aEffacer = !!m.aEffacer;
    return { copie, finie: aEffacer };
  };
  // Une autre séance est-elle ouverte sur un autre appareil ?
  C.ailleurs = function () {
    if (!C.actif || !mem.has(KV)) return null;
    let v; try { v = JSON.parse(mem.get(KV)); } catch (e) { return null; }
    if (v.id === moi.id) return null;
    let maj = v.depuis; try { maj = Math.max(maj, JSON.parse(mem.get(MEM + 'etat/' + v.ep)).maj || 0); } catch (e) {}
    return Date.now() - maj < PAUSE ? v : null;
  };
  // Ouvre une séance (ou la campagne, sans épisode) : verrou pour les autres appareils, copie de secours pour celui-ci.
  C.prendre = function (ep, rep) {
    aEffacer = false; C.lecture = null;
    copie = { ep: ep || null, eps: [...new Set((copie ? copie.eps : []).concat(ep || []))], rep: !!rep };
    if (!rep) { mem.set(KV, JSON.stringify({ id: moi.id, nom: moi.nom, ep: ep || null, depuis: Date.now() })); salir(KV); }
    recopier();
  };
  // Ferme la séance : tout part dans le coffre, puis la copie de l'appareil est effacée.
  C.finir = function () {
    C.lecture = null; let v = null; try { v = JSON.parse(mem.get(KV)); } catch (e) {}
    if (v && v.id === moi.id) C.removeItem(KV);
    aEffacer = true; noterMeta(); return C.accorder();
  };
  C.imagesChangees = (ep) => { if (!C.actif) return; imagesSales.add(ep); noterMeta(); prevoir(4000); };
  // Fait venir du coffre les images d'un épisode qui ne sont pas encore sur l'appareil.
  C.amenerImages = async function (ep) {
    if (!C.actif || imagesSales.has(ep)) return;
    if (incomplet) throw erreur('reseau');
    const sha = base.get(DOS + 'images/' + enc(ep) + '.json'); if (!sha) return;
    const index = JSON.parse(await (await lireBlob(sha)).text()); const la = new Set((await Im().lister(ep)).map((x) => x.cle));
    await parLots(index.filter((x) => !la.has(x.cle)), 4, async (x) => {
      const [blob, mini] = await Promise.all([x.blob, x.mini].map(async (q) => new Blob([await lireBlob(q.f)], { type: q.t })));
      await Im().garder(ep, [{ cle: x.cle, nom: x.nom, l: x.l, h: x.h, blob, mini }]);
    });
  };

  // ---------- Brancher et débrancher ----------
  // Chrome sur tablette se fait passer pour un ordinateur : le doigt et la taille de l'écran disent mieux la vérité.
  function nomAppareil() { return !(navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches) ? 'le PC' : Math.min(screen.width, screen.height) >= 600 ? 'la tablette' : 'le téléphone'; }
  async function verifierCle(j) {
    jeton = j.trim(); const login = (await gh('/user')).login; chemin = login + '/' + DEPOT;
    let r; try { r = await dep(''); } catch (e) { throw e.code === 'absent' ? erreur('pas-de-coffre') : e; }
    if (!r.private) throw erreur('public');
    branche = r.default_branch || 'main';
    try { await dep('/git/ref/heads/' + branche); } catch (e) { // coffre tout neuf : un premier fichier le met en route
      if (e.code !== 'vide' && e.code !== 'absent') throw e;
      await dep('/contents/LISEZMOI.md', { methode: 'PUT', corps: { message: 'Création du coffre', content: btoa('Coffre de L\'Ecran du MJ. Ces fichiers sont ecrits par l\'appli : ne pas les modifier a la main.\n') } });
      return;
    }
    await dep('/git/blobs', { methode: 'POST', corps: { content: 'ok', encoding: 'utf-8' } }); // la clé sait-elle écrire ?
  }
  const garderCle = () => localStorage.setItem(LOC + 'cle', JSON.stringify({ jeton, chemin, branche, moi }));
  const vierge = () => { mem.clear(); sales.clear(); imagesSales.clear(); aPart = []; base = new Map(); baseListe = '[]'; tete = arbre = null; incomplet = true; };
  const anciennes = () => clesLocales(MEM).filter((k) => !surAppareil(k) && envoyable(k));
  C.aRanger = () => { try { return JSON.parse(localStorage.getItem(MEM + 'paquets') || '[]').length; } catch (e) { return 0; } };
  // Ouvre le coffre et y range ce que l'appareil gardait. Rien n'est effacé ici avant d'avoir relu le coffre.
  // choix : 'coffre' ou 'appareil', quand les deux ont joué le même épisode. L'autre version est mise à part dans le coffre.
  C.brancher = async function (j, choix, dire) {
    dire = dire || (() => {});
    try {
      dire('Vérification de la clé…'); vierge(); moi = { id: Math.random().toString(36).slice(2, 10), nom: nomAppareil() };
      await verifierCle(j); dire('Lecture du coffre…'); await tirer();
      const ici = new Map(anciennes().map((k) => [k, localStorage.getItem(k)]));
      const liste = (s) => JSON.parse(s || '[]'); const KL = MEM + 'paquets'; const la = liste(mem.get(KL)); const l = liste(ici.get(KL));
      const jouees = [...ici.keys()].filter((k) => /^(etat\/|campagne$)/.test(reste(k)) && mem.has(k) && mem.get(k) !== ici.get(k));
      if (jouees.length && !choix) { const titres = l.filter((e) => jouees.includes(MEM + 'etat/' + e.id)).map((e) => e.titre); vierge(); return { question: { titres, campagne: jouees.includes(MEM + 'campagne') } }; }
      ici.forEach((s, k) => {
        if (k === KL) return;
        if (reste(k).startsWith('remarques/') && mem.has(k)) { mem.set(k, fusionnerRemarques(s, mem.get(k))); sales.set(k, ++tour); return; }
        if (jouees.includes(k)) { aPart.push([reste(k), choix === 'appareil' ? mem.get(k) : s]); if (choix !== 'appareil') return; } else if (mem.has(k)) {
          const id = reste(k).replace(/^paquet\//, ''); const a = l.find((e) => e.id === id); const b = la.find((e) => e.id === id);
          if (!reste(k).startsWith('paquet/') || !a || (b && b.importe >= a.importe)) return; // le dernier import l'emporte
        }
        mem.set(k, s); sales.set(k, ++tour); if (reste(k).startsWith('paquet/')) imagesSales.add(reste(k).slice(7));
      });
      if (l.length) { mem.set(KL, la.length ? fusionner('[]', JSON.stringify(l), JSON.stringify(la)) : JSON.stringify(l)); sales.set(KL, ++tour); }
      dire('Envoi dans le coffre…');
      let envoye = false; for (let i = 0; i < 5 && !envoye; i++) { if (i) await tirer(); envoye = await pousser(dire); }
      if (!envoye) throw erreur('reseau');
      dire('Relecture du coffre…'); incomplet = true; const t = await lireArbre();
      for (const [p, sha] of base) if (t.neuf.get(p) !== sha) throw erreur('relecture');
      incomplet = false; garderCle(); C.actif = true; C.etat = { ok: true, raison: '', envoi: false }; C.sansCoffre(false);
      anciennes().concat(clesLocales(MEM).filter((k) => !envoyable(k)), MEM + 'derniere-sauvegarde').forEach((k) => localStorage.removeItem(k)); menage = true; await nettoyerImages();
      return { ranges: l.length };
    } catch (e) { C.actif = false; vierge(); jeton = ''; if (!e.code) { console.error(e); e.code = 'reseau'; } throw e; }
  };
  // La clé a été supprimée ou a expiré : une nouvelle prend sa place, sans toucher à ce qui attend.
  C.changerCle = async function (j) { const avant = [jeton, chemin, branche]; try { await verifierCle(j); if (chemin !== avant[1]) throw erreur('autre-compte'); } catch (e) { [jeton, chemin, branche] = avant; throw e; } garderCle(); await C.accorder(); };
  C.debrancher = async function () {
    if (aPousser() || copie) { aEffacer = true; await C.accorder(); }
    if (aPousser()) throw erreur('reseau');
    C.actif = false; clesLocales(MEM).filter((k) => k.startsWith(SEC) || k === LOC + 'cle').forEach((k) => localStorage.removeItem(k)); try { await Im().vider(null); } catch (e) {}
  };
  C.liens = {
    depot: 'https://github.com/new?name=' + DEPOT + '&visibility=private&description=' + encodeURIComponent('Données de L\'Écran du MJ'),
    cle: 'https://github.com/settings/personal-access-tokens/new?name=' + encodeURIComponent('Ecran du MJ') + '&description=' + encodeURIComponent('Ouvre seulement le coffre ' + DEPOT) + '&expires_in=none&contents=write',
  };

  racine.Coffre = C;
})(window);
