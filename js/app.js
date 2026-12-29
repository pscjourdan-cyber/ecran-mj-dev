// Écran du MJ · l'appli de séance.
// Aucun contenu de campagne ici : scènes, fiches et musiques viennent d'un paquet d'épisode importé sur l'appareil.
(function () {
  'use strict';
  const A = window.Analyse;
  const M = window.Musique;
  const S = window.Sons;
  const B = window.Banques;
  const P = window.Pnj;
  const V = window.Voyage;
  const X = window.Experience;
  const F = window.Fil;
  const Rl = window.Relance; const Et = window.Etoffer; const Ca = window.Carnet;
  const W = window.Blessures; const Fo = window.Fort; const Hi = window.Histoire; const Li = window.Lieux; const Cal = window.Calendrier; const Re = window.Relecture;
  const Rc = window.Recits; const R = window.Regles;
  const Canal = window.Canal; const Im = window.Images;
  const VERSION = '1.35.0';
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const hhmm = (t) => { const d = new Date(t); return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const Co = window.Coffre; // garde les données : dans le navigateur, ou dans le coffre en ligne du MJ
  const MEM = Canal.memoire;
  const K = { liste: MEM + 'paquets', paquet: (id) => MEM + 'paquet/' + id, etat: (id, rep) => MEM + 'etat/' + id + (rep ? '#repetition' : ''), remarques: (id) => MEM + 'remarques/' + id, dernier: MEM + 'dernier', campagne: MEM + 'campagne', volumes: MEM + 'volumes-sons', sauvegarde: MEM + 'derniere-sauvegarde' };
  const lireJ = (k, d) => { try { const v = Co.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const ecrireJ = (k, v) => { try { Co.setItem(k, JSON.stringify(v)); return true; } catch (e) { alerteStockage(); return false; } };
  function alerteStockage() { G.message = { type: 'alerte', texte: 'Mémoire de l\'appareil pleine : la dernière action n\'a pas pu être gardée.' }; }

  // ---------- État global ----------
  const G = {
    images: {}, imagesDe: null, imagesLues: false,
    ecran: 'accueil', camp: null, ep: null, paquet: null, etat: null, hist: [], repetition: false,
    message: null, suppr: null, ui: { coffre: { cle: '', question: null, enCours: false, erreur: null }, voirRoute: false, tiroir: false, volet: false, bruits: false, combat: null, camp: { regles: [], ajout: null, etatDe: null, supprH: null, finis: false, rappel: false, onglet: 'tenir', sel: {}, ouvert: false }, fort: { sel: null, aj: null, menace: false, tout: false }, cal: { page: 'calendrier', vue: '', n: 7, i: 0, jour: 1, sel: null, suppr: null, res: null, q: '', tout: false }, carnet: { tout: false, dite: false, dit: '' }, regles: { sec: 'jets', ouv: null, q: '' }, voy: { qui: null, reserves: false, ouvert: false }, image: null, onglet: 'ambiance', erreurSon: '', marqueLibre: null, ajout: { fiche: '', n: 1 } }, musique: M.etat(),
  };
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}

  function etatNeuf(ep) {
    return { v: 1, scene: ep.scenes[0] ? ep.scenes[0].id : null, jouees: [], debut: null, debutScene: null, offset: 0, jouesAvantDebut: [],
      branches: {}, cases: {}, lignes: {}, secrets: {}, indices: {}, recents: [], fiche: null, cote: null, image: null, panneau: 'scene', requete: '', zoom: 0,
      nuit: false, ecranAllume: false, journal: [], combat: null, rencontre: { table: null, choix: null }, pj: ep.pj.slice(), joueurs: {}, pnj: null, improvises: [], defil: {}, seance: null, recits: {}, prec: null, precVu: 0, exp: {}, histoire: { k: null, q: {} }, maj: Date.now() };
  }
  function sauver() {
    if (!G.ep || !G.etat) return;
    G.etat.maj = Date.now();
    G.camp.pnj = G.etat.improvises; G.camp.groupe = G.etat.pj.slice();
    ecrireJ(K.etat(G.ep.id, G.repetition), G.etat);
    if (!G.repetition) ecrireJ(K.campagne, G.camp);
  }
  // Toute action qui change la partie passe par ici : on garde l'annulation, on sauvegarde, on redessine.
  function faire(fn, o) {
    o = o || {};
    if (o.hist !== false) { G.hist.push(JSON.stringify([G.etat, G.camp])); if (G.hist.length > 40) G.hist.shift(); }
    fn(G.etat);
    calerSaison();
    sauver();
    rendre();
  }
  // Une séance se termine quand plus rien n'est noté pendant 6 h : chaque ligne du journal garde la séance où elle a été notée.
  const PAUSE = 6 * 3600000;
  const seanceEnCours = () => { const s = G.etat.seance; return s && Date.now() - s.fin < PAUSE ? s : null; };
  function noter(k, t, cle) {
    const t0 = Date.now(); const et = G.etat;
    if (!seanceEnCours()) et.seance = { id: t0 };
    et.seance.fin = t0;
    et.journal.push({ h: hhmm(t0), k, t, cle: cle || undefined, s: et.seance.id, sc: scene().num, j: jourDuJeu() });
  }

  // ---------- Paquets ----------
  function listePaquets() { return lireJ(K.liste, []); }
  function ouvrirEpisode(id, rep) {
    const p = lireJ(K.paquet(id), null);
    if (!p) { G.message = { type: 'alerte', texte: Co.actif ? 'Épisode introuvable dans le coffre.' : 'Épisode introuvable sur cet appareil.' }; G.ecran = 'accueil'; rendre(); return; }
    let ep;
    try { ep = A.episode(p); } catch (e) { G.message = { type: 'alerte', texte: 'Ce paquet n\'a pas pu être lu : ' + e.message }; rendre(); return; }
    G.paquet = p; G.ep = ep; G.repetition = !!rep; G.hist = [];
    let et = rep ? null : lireJ(K.etat(id), null);
    et = recaler(Object.assign(etatNeuf(ep), et), ep);
    if (!et.pj || !et.pj.length) et.pj = ep.pj.slice();
    G.etat = et;
    ouvrirCampagne(id, rep);
    if (!rep) ouvrirPrecedemment();
    if (rep) sauver();
    Co.setItem(K.dernier, id);
    G.ecran = 'seance'; G.ui.image = null; G.ui.relire = null;
    chargerImages();
    if (et.ecranAllume) M.ecranAllume(true);
    S.preparer(B.combat.map(([id]) => id)).catch(() => {}); // les bruits de combat partent sans attendre
    rendre(true);
  }
  // L'épisode a pu changer depuis la dernière fois : si la scène en cours n'existe plus, on reprend à la première pas encore jouée.
  // Le journal et le reste de la partie ne bougent pas.
  function recaler(et, ep) {
    const la = (id) => ep.scenes.some((s) => s.id === id);
    if (!la(et.scene)) et.scene = (ep.scenes.find((s) => !et.jouees.includes(s.id)) || ep.scenes[0] || { id: null }).id;
    return et;
  }
  // L'épisode ouvert a été réécrit dans le coffre : son nouveau texte prend la place de l'ancien, sans quitter la séance.
  function rafraichirEpisode() {
    const p = lireJ(K.paquet(G.ep.id), null); if (!p || JSON.stringify(p) === JSON.stringify(G.paquet)) return false;
    let ep; try { ep = A.episode(p); } catch (e) { return false; }
    if (!ep.scenes.length) return false;
    const d = A.changements(G.paquet.notes, p.notes); const l = d.modifiees.concat(d.nouvelles, d.retirees);
    G.paquet = p; G.ep = ep; if (G.ui.schema) Object.assign(G.ui.schema, { lu: Schema.lire(ep), sel: null, carte: null }); recaler(G.etat, ep);
    G.misAJour = { t: Date.now(), texte: 'Épisode mis à jour' + (l.length === 1 ? ' · ' + l[0] : l.length ? ' · ' + l.length + ' notes' : '') };
    setTimeout(() => { if (G.ecran === 'seance') majPastille(); }, MONTRE + 100);
    return true;
  }
  const MONTRE = 20000;
  function enregistrerPaquet(p) {
    p.id = p.id || A.norm(p.episode || 'episode').replace(/\W+/g, '-');
    const ancien = lireJ(K.paquet(p.id), null);
    if (!p.images && ancien) p.images = ancien.images;
    if (!p.chat && ancien && ancien.chat) p.chat = ancien.chat;
    const ep = A.episode(p);
    const entree = A.entree(p, ep, ancien); ep.diff = entree.diff;
    if (!ecrireJ(K.paquet(p.id), p)) throw new Error('mémoire pleine');
    const l = listePaquets().filter((x) => x.id !== p.id);
    l.unshift(Object.assign(entree, { depuis: Co.nom() || undefined }));
    ecrireJ(K.liste, l); lireFil();
    return ep;
  }
  const SORTES = [['modifiees', 'modifiée'], ['nouvelles', 'nouvelle'], ['retirees', 'retirée']];
  const resumeDiff = (d) => SORTES.filter(([k]) => d[k].length).map(([k, mot], i) => d[k].length + (i ? ' ' : d[k].length > 1 ? ' notes ' : ' note ') + mot + (d[k].length > 1 ? 's' : '')).join(', ');
  const listeDiff = (d) => (resumeDiff(d) ? `<details><summary>Voir ce qui a changé</summary><ul>${SORTES.map(([k, mot]) => d[k].map((n) => `<li><b>${esc(n)}</b> · ${mot}</li>`).join('')).join('')}</ul></details>` : '');

  // ---------- Sauvegarde ----------
  // Un seul fichier avec tout ce que l'appli garde sur l'appareil : épisodes, séances, journal, volumes, positions des morceaux.
  const FORMAT_SAUV = 'ecran-mj/sauvegarde-1';
  const aSauver = (k) => k.startsWith(MEM) && !/^(local|secours)\//.test(k.slice(MEM.length)) && k !== K.sauvegarde && !k.endsWith('#repetition');
  async function sauvegarder() {
    if (G.ecran === 'seance') sauver();
    let images = []; let sansImages = false;
    try { images = await Im.exporter(); } catch (e) { sansImages = true; }
    const donnees = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (aSauver(k)) donnees[Canal.neutre + k.slice(MEM.length)] = localStorage.getItem(k); }
    const d = new Date(); const deux = (n) => String(n).padStart(2, '0');
    const nom = `ecran-mj-sauvegarde-${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}-${deux(d.getHours())}h${deux(d.getMinutes())}.json`;
    const url = URL.createObjectURL(new Blob([JSON.stringify({ format: FORMAT_SAUV, version: VERSION, date: d.getTime(), donnees, images })], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = nom; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    ecrireJ(K.sauvegarde, d.getTime());
    return 'Sauvegarde « ' + nom + ' » envoyée dans les téléchargements de l\'appareil. ' + (sansImages ? 'Attention : les images n\'ont pas pu y être mises. ' : '') + 'Copie-la ailleurs, sur ton PC ou ton Drive. Elle contient tes secrets : ne la partage pas.';
  }
  // Lit une sauvegarde sans rien changer : tout est vérifié avant de proposer la restauration.
  function lireSauvegarde(s) {
    const abimee = () => new Error('cette sauvegarde est incomplète ou abîmée. Rien n\'a été changé.');
    if (s.format !== FORMAT_SAUV) throw new Error('cette sauvegarde vient d\'une version plus récente de l\'appli.');
    const donnees = {}; let episodes; let images;
    try {
      Object.entries(s.donnees).forEach(([neutre, v]) => { if (!neutre.startsWith(Canal.neutre)) return; const k = MEM + neutre.slice(Canal.neutre.length); if (!aSauver(k)) return; if (k !== K.dernier) JSON.parse(v); donnees[k] = String(v); });
      images = Im.lireExport(s.images || []);
      episodes = JSON.parse(donnees[K.liste] || '[]');
      episodes.forEach((e) => A.episode(JSON.parse(donnees[K.paquet(e.id)])));
    } catch (e) { throw abimee(); }
    if (!episodes.length) throw new Error('cette sauvegarde ne contient aucun épisode.');
    const recents = episodes.filter((e) => { const et = lireJ(K.etat(e.id), null); return et && et.maj > s.date && et.journal.length; }).map((e) => e.titre);
    return { type: 'restaurer', donnees, images, episodes, recents, date: s.date };
  }
  // Les épisodes de la sauvegarde reviennent comme ils étaient ; ceux qui n'y sont pas restent en place.
  function restaurer(m) {
    const ids = m.episodes.map((e) => e.id);
    const ecrire = Object.assign({}, m.donnees, { [K.liste]: JSON.stringify(m.episodes.concat(listePaquets().filter((x) => !ids.includes(x.id)))) });
    const oter = ids.map((id) => K.etat(id)).concat(ids.map((id) => K.etat(id, true))).filter((k) => !(k in ecrire));
    const avant = Object.keys(ecrire).concat(oter).map((k) => [k, localStorage.getItem(k)]);
    try {
      oter.forEach((k) => localStorage.removeItem(k));
      Object.entries(ecrire).forEach(([k, v]) => localStorage.setItem(k, v));
    } catch (e) {
      avant.forEach(([k]) => localStorage.removeItem(k));
      avant.forEach(([k, v]) => { if (v != null) localStorage.setItem(k, v); });
      throw new Error('mémoire de l\'appareil pleine. Rien n\'a été changé.');
    }
    G.ep = null; // rien de l'ancienne séance ne doit être réécrit en quittant la page
    const finir = (plus) => { try { sessionStorage.setItem(MEM + 'message', 'Sauvegarde du ' + dateHeure(m.date) + ' restaurée : ' + pl(ids.length, 'épisode') + '.' + plus); } catch (e) {} location.replace(location.pathname); };
    if (!m.images.length) finir(''); else Im.remettre(m.images).then(() => finir(''), () => finir(' Les images n\'ont pas pu être remises : importe à nouveau le dossier.'));
  }
  const dateHeure = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) + ' à ' + hhmm(t);

  // ---------- Import ----------
  // Une « lecture » est une liste de notes { chemin, texte } venue d'un dossier entier ou de fichiers choisis un par un.
  const pl = (n, mot) => n + ' ' + mot + (n > 1 ? 's' : '');
  const dossierDe = (n) => n.chemin.split('/').slice(0, -1).join('/');
  const dansDossier = (n, d) => d !== '' && n.chemin.startsWith(d + '/');
  const memeNote = (a, b) => A.norm(A.base(a.chemin)) === A.norm(A.base(b.chemin));
  const nomEpisode = (route) => route.episode || dossierDe(route).split('/').pop() || A.route(route.texte).titre.split('—')[0].trim() || 'Épisode';

  async function lireFichiers(fichiers) {
    const out = []; let i = 0; let vu = 0;
    const suite = async () => {
      while (i < fichiers.length) {
        const k = i++; const f = fichiers[k];
        out[k] = { chemin: f.chemin, texte: await (await f.ouvrir()).text() };
        if (Date.now() - vu > 250) { vu = Date.now(); attente('Lecture des notes… ' + k + ' sur ' + fichiers.length); }
      }
    };
    await Promise.all(Array.from({ length: 12 }, suite));
    return out;
  }
  function attente(texte) { G.message = { type: 'attente', texte }; const z = $('[data-message]'); if (z) z.innerHTML = rendreMessage(); else rendre(); }
  const visible = (chemin) => !/(^|\/)\./.test(chemin); // ni .obsidian, ni .trash
  const utile = (chemin) => /\.md$/i.test(chemin) && visible(chemin);
  const estImage = (chemin) => A.estImage(chemin) && visible(chemin); // repérées ici, lues seulement si l'épisode les cite

  // Android ouvre un dossier entier avec Chrome 132 ou plus ; sinon, l'ancienne méthode, puis le choix de fichiers.
  async function choisirDossier(cible) {
    if (!window.showDirectoryPicker) { const i = $('#dossier-ancien'); i.dataset.cible = cible || ''; i.click(); return; }
    let d;
    try { d = await window.showDirectoryPicker({ id: 'coffre', mode: 'read' }); } catch (e) {
      if (e.name === 'AbortError') return;
      G.message = { type: 'alerte', texte: 'Ce dossier n\'a pas pu être ouvert (' + e.name + '). Utilise « Choisir des fichiers » à la place.' }; rendre(); return;
    }
    await tenter(async () => {
      attente('Ouverture du dossier « ' + d.name + ' »…');
      const fichiers = []; const images = [];
      const parcourir = async (dir, chemin) => {
        for await (const [nom, h] of dir.entries()) {
          const c = chemin + '/' + nom;
          if (h.kind === 'directory') { if (!nom.startsWith('.')) await parcourir(h, c); } else if (utile(c)) fichiers.push({ chemin: c, ouvrir: () => h.getFile() }); else if (estImage(c)) images.push({ chemin: c, ouvrir: () => h.getFile() });
        }
      };
      await parcourir(d, d.name);
      await importerNotes(await lireFichiers(fichiers), { dossier: true, cible, images });
    });
  }
  // Un zip se lit comme un dossier du même nom, d'où viendraient ses notes.
  async function lireZip(f) {
    attente('Ouverture du zip « ' + f.name + ' »…');
    const dedans = await Zip.ouvrir(f);
    const entrees = (l) => l.map((x) => ({ chemin: x.chemin, ouvrir: () => ({ text: x.texte }) }));
    const md = dedans.filter((x) => utile(x.chemin));
    const images = (prefixe) => dedans.filter((x) => estImage(x.chemin)).map((x) => ({ chemin: prefixe + x.chemin, ouvrir: x.blob }));
    if (!md.length) return { notes: await lireFichiers(entrees(dedans.filter((x) => /\.json$/i.test(x.chemin) && visible(x.chemin)))), images: images('') }; // un paquet d'épisode zippé, ou des images seules
    const notes = await lireFichiers(entrees(md));
    // Notes zippées sans leur dossier : le titre de la fiche de route donne l'épisode, plus sûr que « Archive (1).zip »
    const route = notes.find((n) => !n.chemin.includes('/') && A.estRoute(n));
    const titre = route ? A.route(route.texte).titre.split('—')[0].replace(/\//g, '-').trim() : '';
    const nom = titre || f.name.replace(/\.zip$/i, '') || 'zip';
    return { notes: notes.map((n) => ({ chemin: nom + '/' + n.chemin, texte: n.texte })), images: images(nom + '/') };
  }
  async function tenter(fn) {
    Co.retenir(true);
    try { await fn(); } catch (e) { G.message = { type: 'alerte', texte: 'Import impossible : ' + (e.code ? RAISONS[e.code] || e.message : e.message) }; } finally { Co.retenir(false); }
    rendre();
    if (Co.actif) Co.accorder().catch(() => {}); // un import part tout de suite dans le coffre
  }
  function importer(liste, cible) {
    const fichiers = Array.from(liste).map((f) => ({ chemin: f.webkitRelativePath || f.name, ouvrir: () => f }));
    const parDossier = fichiers.some((f) => f.chemin.includes('/'));
    return tenter(async () => {
      const simples = []; const zips = []; const images = fichiers.filter((f) => estImage(f.chemin));
      if (parDossier) simples.push(...fichiers.filter((f) => utile(f.chemin)));
      else for (const f of fichiers) if (!images.includes(f)) (!/\.(md|json)$/i.test(f.chemin) && (/\.zip$/i.test(f.chemin) || await Zip.est(f.ouvrir())) ? zips : simples).push(f);
      const lus = await lireFichiers(simples);
      for (const z of zips) { const x = await lireZip(z.ouvrir()); lus.push(...x.notes); images.push(...x.images); }
      const dossier = parDossier || zips.length > 0;
      const json = lus.filter((f) => !/\.md$/i.test(f.chemin) && (/\.json$/i.test(f.chemin) || /^\s*\{/.test(f.texte)));
      const paquets = json.map((f) => {
        let p;
        try { p = JSON.parse(f.texte); } catch (e) { throw new Error('« ' + f.chemin + ' » est incomplet ou abîmé.'); }
        if (p && /^ecran-mj\/sauvegarde/.test(p.format)) return p;
        if (!p || !Array.isArray(p.notes)) throw new Error(f.chemin + ' n\'est pas un paquet d\'épisode');
        return p;
      });
      const sauvegarde = paquets.find((p) => p.donnees);
      if (sauvegarde) { G.message = lireSauvegarde(sauvegarde); return; }
      paquets.forEach((p) => { delete p.images; annoncer(p, enregistrerPaquet(p)); }); // seul l'appareil sait quelles images il a
      const md = lus.filter((f) => /\.md$/i.test(f.chemin));
      if (md.length || !json.length || images.length) await importerNotes(md, { dossier, cible: cible || (!md.length && paquets.length ? paquets[0].id : ''), zip: zips.length > 0, images });
    });
  }

  // cible : l'épisode à compléter. Sans cible, la fiche de route trouvée dit quel épisode importer.
  function importerNotes(notes, o) {
    if (!notes.length && o.images.length && lireJ(K.paquet(o.cible || dernierPaquet()), null)) return completer([], [], o); // des images seules
    if (!notes.length) throw new Error(o.zip ? 'ce zip ne contient ni note .md ni paquet .json.' : o.dossier ? 'ce dossier ne contient aucune note .md.' : 'aucune note .md ni paquet .json dans ce choix.');
    const routes = notes.filter(A.estRoute);
    if (o.cible) return completer(notes, routes, o);
    if (!routes.length) {
      const p = lireJ(K.paquet(dernierPaquet()), null);
      const scenes = notes.filter(A.estScene);
      // Aucune scène nouvelle : ces notes complètent ou mettent à jour le dernier épisode
      if (!scenes.some((n) => !p || !p.notes.some((x) => memeNote(x, n)))) return completer(notes, routes, o);
      new Set(scenes.map(dossierDe)).forEach((d) => routes.push(routeSansFiche(d, scenes.filter((n) => dossierDe(n) === d))));
      notes = notes.concat(routes);
    }
    if (routes.length === 1) return importerEpisode(notes, routes, routes[0], o);
    routes.sort((a, b) => nomEpisode(b).localeCompare(nomEpisode(a), 'fr', { numeric: true }));
    G.message = { type: 'choix', texte: 'Quel épisode importer ?', notes, routes, o };
  }
  // L'épisode prend le nom de son dossier ou du zip, sans le numéro de copie : « Le Pont 1.zip », « Le Pont (1).zip ».
  function routeSansFiche(dossier, scenes, episode) {
    const titres = scenes.map((n) => A.scene(n.chemin, n.texte).titre);
    let nom = episode || (dossier.split('/').pop() || titres[0]).replace(/\s*\(\d+\)$/, '');
    const sansCopie = nom.replace(/\s+\d+$/, '');
    if (!episode && titres.some((t) => A.norm(sansCopie).endsWith(A.norm(t)))) nom = sansCopie;
    const ancien = lireJ(K.paquet(idEpisode(nom)), null);
    const avant = ancien ? ancien.notes.find(A.estProvisoire) : null; // les scènes déjà reçues restent dans la route
    const noms = new Set((avant ? A.route(avant.texte).scenes.map((x) => x.note) : []).concat(scenes.map((n) => A.base(n.chemin))));
    return Object.assign(A.routeProvisoire(dossier, nom, [...noms]), { episode: nom });
  }
  const idEpisode = (nom) => A.norm(nom).replace(/\W+/g, '-');
  const dernierPaquet = () => Co.getItem(K.dernier) || (listePaquets()[0] || {}).id;
  // Les notes rangées dans le dossier d'un épisode passent après les autres : à nom égal, la fiche générale gagne.
  function candidates(notes, routes) {
    const ep = (n) => routes.some((r) => dansDossier(n, dossierDe(r)));
    return notes.filter((n) => !ep(n)).concat(notes.filter(ep));
  }
  // Toujours utiles, même sans être citées : le fil de la campagne (js/fil.js), les tables de rencontres, les incidents de voyage, les trésors et la boîte aux lettres (ajustements)
  const sansCitation = (n) => F.concerne(n) || W.estTable(n) || Li.estTable(n) || Fo.estNote(n) || Hi.estNote(n) || A.estIncidents(n.chemin, A.typeNote(n)) || A.estRencontres(n.chemin, A.typeNote(n)) || /boite aux lettres/.test(A.typeNote(n));

  function importerEpisode(notes, routes, route, o) {
    const nom = nomEpisode(route); const id = idEpisode(nom);
    const ancien = lireJ(K.paquet(id), null);
    const rd = dossierDe(route); const num = A.norm(A.entete(route.texte).meta.episode);
    const scenes = new Set(A.route(route.texte).scenes.map((s) => A.norm(s.note)));
    const autres = routes.filter((r) => r !== route);
    // L'épisode : son dossier ; ou, pour des fichiers choisis un par un, ce que la route cite et ce qui porte son numéro
    const deLEpisode = (n) => {
      if (n === route) return true;
      if (autres.includes(n)) return false;
      if (rd) return dansDossier(n, rd) && !autres.some((r) => dossierDe(r) !== rd && !dansDossier(route, dossierDe(r)) && dansDossier(n, dossierDe(r)));
      return scenes.has(A.norm(A.base(n.chemin))) || (num && A.norm(A.entete(n.texte).meta.episode) === num) || (!autres.length && /scene|evenement|recapitulatif/.test(A.typeNote(n)));
    };
    const episode = notes.filter(deLEpisode);
    const pris = new Set(episode);
    const reste = candidates(notes.filter((n) => !pris.has(n)), autres);
    const pj = (ancien || lireJ(K.paquet(dernierPaquet()), null) || {}).pj || []; // le groupe est le même d'un épisode à l'autre
    const images = ancien ? ancien.images : undefined;
    const deja = (ancien ? ancien.notes : []).filter((n) => !A.estProvisoire(n)); // une vraie fiche de route remplace la provisoire
    const suivent = tablesQuiSuivent(id, deja.concat(notes)).filter((n) => !deja.some((x) => memeNote(x, n)));
    return ranger({ format: 'ecran-mj/paquet-1', id, episode: nom, pj, images, notes: deja }, episode, episode, reste.concat(suivent), autres, o);
  }
  // Les tables qui ne sont pas propres à un épisode (rencontres, incidents, blessures, trésors) passent au suivant avec leurs adversaires, s'il n'apporte pas les siennes.
  function tablesQuiSuivent(id, recues) {
    const sortes = [(n) => A.estRencontres(n.chemin, A.typeNote(n)), (n) => A.estIncidents(n.chemin, A.typeNote(n)), W.estTable, Li.estTable];
    const paquets = [...new Set([id, dernierPaquet()].concat(listePaquets().map((e) => e.id)))].map((k) => lireJ(K.paquet(k), null)).filter(Boolean);
    return sortes.flatMap((sorte) => {
      const commune = (notes) => { const d = notes.filter(A.estRoute).map(dossierDe).filter(Boolean); return (n) => sorte(n) && !A.entete(n.texte).meta.episode && !d.some((x) => dansDossier(n, x)); };
      if (recues.some(commune(recues))) return [];
      const p = paquets.find((x) => x.notes.some(commune(x.notes))); if (!p) return [];
      const tables = p.notes.filter(commune(p.notes));
      return tables.concat(sorte === sortes[0] ? A.citees(tables, p.notes.filter((n) => !tables.includes(n))) : []);
    });
  }
  function completer(notes, routes, o) {
    const p = lireJ(K.paquet(o.cible || dernierPaquet()), null);
    if (!p) throw new Error('ces notes n\'ont ni fiche de route ni scène. Choisis le dossier de l\'épisode, ou celui qui contient tout.');
    if (p.notes.some(A.estProvisoire)) { // l'épisode attendait sa fiche de route ou d'autres scènes
      const scenes = notes.filter((n) => A.estScene(n) && !p.notes.some((x) => memeNote(x, n)));
      const route = routes.length === 1 ? Object.assign({}, routes[0], { episode: p.episode }) : !routes.length && scenes.length ? routeSansFiche(dossierDe(scenes[0]), scenes, p.episode) : null;
      if (route) return importerEpisode(notes.filter((n) => n !== routes[0]).concat(route), [route], route, o);
    }
    const ep = A.episode(p);
    const reste = candidates(notes, routes);
    // Une note déjà dans l'épisode est mise à jour, sauf si elle vient du dossier d'un autre épisode
    const maj = notes.filter((n) => !routes.some((r) => r === n || dansDossier(n, dossierDe(r))) && p.notes.some((x) => memeNote(x, n)));
    const semences = p.notes.filter((n) => !ep.fiches[A.base(n.chemin)]).map((n) => maj.find((x) => memeNote(x, n)) || n);
    return ranger(p, maj, semences, reste, routes, o);
  }
  // Garde les notes voulues, les fiches citées, les tables de rencontres et la boîte aux lettres ; le reste du coffre n'encombre pas la tablette.
  async function ranger(p, voulues, semences, reste, routes, o) {
    const connues = p.notes.filter((n) => !voulues.some((x) => memeNote(x, n)));
    const libres = reste.filter((n) => !voulues.includes(n));
    const ailleurs = (n) => routes.some((r) => dansDossier(n, dossierDe(r))); // rangée dans le dossier d'un autre épisode
    const toujours = libres.filter((n) => sansCitation(n) && !ailleurs(n));
    const citees = A.citees(semences.concat(toujours.filter((n) => A.estRencontres(n.chemin, A.typeNote(n)))), libres); // les adversaires des tables viennent avec elles
    const prises = [];
    const prendre = (n) => { if (!prises.some((x) => memeNote(x, n))) prises.push(n); };
    voulues.forEach(prendre);
    toujours.concat(citees).forEach((n) => { if (!ailleurs(n) || !connues.some((x) => memeNote(x, n))) prendre(n); });
    p.notes = connues.filter((n) => !prises.some((x) => memeNote(x, n))).concat(prises);
    p.cree = new Date().toISOString();
    const laissees = libres.filter((n) => !prises.some((x) => memeNote(x, n)));
    const im = await prendreImages(p, o.images || []);
    const ep = enregistrerPaquet(p);
    await rangerImages(ep);
    annoncer(p, ep, { laissees: laissees.length, aGarder: o.dossier ? null : laissees, images: o.images, complement: semences !== voulues, ajoutees: prises.length, im });
  }
  // Parmi les images du dossier, ne lit que celles que l'épisode cite, les allège et les garde sur l'appareil.
  async function prendreImages(p, candidates) {
    const parNom = new Map();
    candidates.forEach((c) => { const cle = A.cleImage(c.chemin); const n = cle.split('/').pop(); parNom.set(n, (parNom.get(n) || []).concat({ cle, c })); });
    const res = { ajoutees: 0, illisibles: [], perdues: false };
    if ((p.images || []).length) await Co.amenerImages(p.id); // celles déjà reçues restent
    const trouvees = A.episode(p).images.map((x) => {
      const l = parNom.get(x.cle.split('/').pop()) || [];
      const chemin = (y) => y.cle === x.cle || y.cle.endsWith('/' + x.cle);
      const pres = (y) => y.c.chemin.startsWith(p.episode + '/') || y.c.chemin.includes('/' + p.episode + '/'); // deux « plan.png » : celui de l'épisode d'abord
      const y = l.find((z) => chemin(z) && pres(z)) || l.find(chemin) || l[0];
      return y && { x, c: y.c };
    }).filter(Boolean);
    for (const { x, c } of trouvees) {
      attente('Lecture des images… ' + (res.ajoutees + res.illisibles.length + 1) + ' sur ' + trouvees.length);
      let im;
      try { im = await Im.preparer(await c.ouvrir(), x.nom); } catch (e) { res.illisibles.push(x.nom); continue; }
      try { await Im.garder(p.id, [Object.assign({ cle: x.cle, nom: x.nom }, im)]); } catch (e) { res.perdues = true; break; }
      p.images = (p.images || []).filter((k) => k !== x.cle).concat(x.cle); res.ajoutees++;
    }
    return res;
  }
  // Oublie les images que l'épisode ne cite plus, et montre tout de suite les nouvelles si l'épisode est ouvert.
  async function rangerImages(ep) {
    try { await Im.oter(ep.id, new Set(ep.images.map((x) => x.cle))); } catch (e) {}
    Co.imagesChangees(ep.id);
    if (G.ep && G.ep.id === ep.id) await chargerImages();
  }
  // Les images de l'épisode ouvert : G.images dit où les afficher. Si l'appareil en a perdu, le paquet est corrigé.
  async function chargerImages() {
    const id = G.ep.id;
    if (G.imagesDe !== id) { oublierImages(); G.imagesDe = id; }
    const montrer = async () => {
      const l = await Im.lister(id); if (!G.ep || G.ep.id !== id) return null;
      oublierImages(); G.imagesDe = id;
      l.forEach((x) => { G.images[x.cle] = { src: URL.createObjectURL(x.blob), mini: URL.createObjectURL(x.mini), l: x.l, h: x.h }; });
      return l;
    };
    let l;
    try {
      if (Co.actif) { // d'abord celles de l'appareil, puis celles du coffre
        G.imagesAttendues = true; if (!(await montrer())) return; if (G.ecran === 'seance' && G.ep.images.length) rendreCalme();
        await Co.amenerImages(id); G.imagesAttendues = false;
      }
      l = await montrer();
    } catch (e) { return; }
    if (!l) return;
    G.imagesLues = true;
    const p = lireJ(K.paquet(id), null); const la = l.map((x) => x.cle).sort();
    if (p && la.join('|') !== (p.images || []).slice().sort().join('|')) { p.images = la; if (ecrireJ(K.paquet(id), p)) { G.paquet = p; G.ep = A.episode(p); } }
    if (G.ecran === 'seance' && G.ep.images.length) rendreCalme();
  }
  function oublierImages() { Object.values(G.images || {}).forEach((x) => { URL.revokeObjectURL(x.src); URL.revokeObjectURL(x.mini); }); G.images = {}; G.imagesDe = null; G.imagesLues = false; }
  function annoncer(p, ep, d) {
    d = d || {}; const im = d.im || { ajoutees: 0, illisibles: [] };
    if (G.ep && G.ep.id === ep.id) { G.ep = ep; G.paquet = p; } // l'épisode ouvert profite tout de suite des notes reçues
    const n = ep.manquantes.length; const autres = ep.avertissements.length - n;
    let texte = d.complement ? `« ${ep.titre} » : ${[d.ajoutees ? pl(d.ajoutees, 'note') + (d.ajoutees > 1 ? ' ajoutées ou mises à jour' : ' ajoutée ou mise à jour') : '', im.ajoutees ? pl(im.ajoutees, 'image') + (im.ajoutees > 1 ? ' ajoutées' : ' ajoutée') : ''].filter(Boolean).join(', ') || 'aucune fiche ni image citée par l\'épisode dans ce choix'}.` : `« ${ep.titre} » est importé : ${pl(ep.scenes.length, 'scène')}, ${pl(Object.keys(ep.fiches).length, 'fiche')}${ep.images.length ? ', ' + pl(ep.images.length - ep.manquantes.filter((m) => m.image).length, 'image') : ''}.`;
    if (im.illisibles.length) texte += ` Illisible : ${im.illisibles.map((n) => '« ' + n + ' »').join(', ')}.`;
    if (im.perdues) texte += ' Les images n\'ont pas toutes pu être gardées : la mémoire de l\'appareil est peut-être pleine.';
    if (ep.diff && !d.complement) texte += resumeDiff(ep.diff) ? ` Depuis le dernier import : ${resumeDiff(ep.diff)}.` : ' Rien n\'a changé depuis le dernier import.';
    if (!n) texte += ep.images.length ? ' Aucune fiche ni image ne manque.' : ' Aucune fiche ne manque.';
    if (autres) texte += ` ${pl(autres, 'point')} à voir dans « Vérifier l'épisode ».`;
    if (d.laissees) texte += d.laissees > 1 ? ` ${d.laissees} autres notes laissées de côté : l'épisode ne les cite pas.` : ' Une autre note laissée de côté : l\'épisode ne la cite pas.';
    G.message = { type: n ? 'alerte' : 'ok', texte, id: ep.id, diff: ep.diff, manquantes: ep.manquantes, aGarder: d.aGarder && d.aGarder.length ? d.aGarder : null, images: d.images };
  }
  const inputFichiers = (a, cible) => `<input type="file" class="cache" data-a="${a}" ${cible ? `data-cible="${esc(cible)}"` : ''} accept="${/zip$/.test(a) ? '' : '.json,.md,application/json,text/markdown,text/plain,' + (/sauvegarde$/.test(a) ? '' : '.png,.jpg,.jpeg,.webp,.gif,.bmp,.avif,.svg,')}.zip,application/zip,application/x-zip-compressed" multiple>`;
  // Le même encadré après un import et dans « Vérifier l'épisode »
  function blocManquantes(id, l) {
    const ni = l.filter((m) => m.image).length; const nf = l.length - ni;
    const quoi = ni && nf ? pl(nf, 'fiche') + ' et ' + pl(ni, 'image') + ' citées' : l.length > 1 ? l.length + (ni ? ' images citées' : ' fiches citées') : ni ? 'une image citée' : 'une fiche citée';
    return `<p><b>Il manque ${quoi} par l'épisode.</b> Choisis le dossier où ${l.length > 1 ? 'elles sont rangées' : 'elle est rangée'}, ou tout ton coffre : l'appli ne prend que ${l.length > 1 ? 'celles-là' : 'celle-là'}.</p>
      <div class="duo"><button class="btn or" data-a="dossier" data-cible="${esc(id)}">Ajouter ${ni && nf ? 'ce qui manque' : ni ? 'les images' : 'les fiches'} depuis un dossier</button><label class="btn">Choisir un zip ou des fichiers${inputFichiers('importer-fiches', id)}</label></div>
      <details><summary>Voir ${l.length > 1 ? 'les ' + l.length + ' noms' : 'le nom'}</summary><ul>${l.map((m) => `<li><b>${esc(m.nom)}</b> · ${esc(m.ou)}</li>`).join('')}</ul></details>`;
  }
  function rendreMessage() {
    const m = G.message;
    if (!m) return '';
    if (m.type === 'ailleurs') return `<div class="message alerte" role="status"><p>${phraseAilleurs(m.v)}</p><div class="duo"><button class="btn" data-a="restaurer-non">Ne rien faire</button><button class="btn or" data-a="forcer">Continuer ici</button></div></div>`;
    if (m.type === 'choix') return `<div class="message" role="status"><p><b>${esc(m.texte)}</b> Ce ${m.o.zip ? 'zip' : 'dossier'} en contient ${m.routes.length}.</p><div class="duo">${m.routes.map((r, i) => `<button class="btn or" data-a="choisir-episode" data-i="${i}">${esc(nomEpisode(r))}</button>`).join('')}</div></div>`;
    if (m.type === 'restaurer') return `<div class="message alerte" role="status"><p><b>Restaurer la sauvegarde du ${esc(dateHeure(m.date))} ?</b> ${m.episodes.length > 1 ? 'Ces épisodes reviennent' : 'Cet épisode revient'} comme ce jour-là, avec journal et séance : ${esc(m.episodes.map((e) => '« ' + e.titre + ' »').join(', '))}. Les autres épisodes de l'appareil ne bougent pas.</p>
      ${m.recents.length ? `<p><b>Attention :</b> tu as joué depuis cette sauvegarde. Ce qui a été noté après sera perdu pour ${esc(m.recents.map((t) => '« ' + t + ' »').join(', '))}.</p>` : ''}
      <div class="duo"><button class="btn" data-a="restaurer-non">Ne rien changer</button><button class="btn rouge" data-a="restaurer-oui">Restaurer</button></div></div>`;
    return `<div class="message ${m.type}" role="status"><p>${esc(m.texte)}</p>${m.diff ? listeDiff(m.diff) : ''}${m.manquantes && m.manquantes.length ? blocManquantes(m.id, m.manquantes) : ''}${m.aGarder ? `<button class="btn" data-a="garder-laissees">${m.aGarder.length > 1 ? 'Garder aussi ces ' + m.aGarder.length + ' notes' : 'Garder aussi cette note'}</button>` : ''}</div>`;
  }

  // ---------- Calculs ----------
  const scene = () => G.ep.scenes.find((s) => s.id === G.etat.scene) || G.ep.scenes[0];
  const fiche = (id) => G.ep.fiches[id];
  function temps() {
    const et = G.etat; const sc = scene();
    const maintenant = Date.now();
    if (!et.debut) return { enSeance: false };
    const ecoule = (maintenant - et.debut) / 60000 + et.offset;
    const scEcoule = Math.max(0, (maintenant - (et.debutScene || et.debut)) / 60000 + ((et.debutScene || 0) > et.debut ? 0 : et.offset));
    const prevuAvant = G.ep.scenes.filter((s) => et.jouees.includes(s.id) && !et.jouesAvantDebut.includes(s.id) && s.id !== sc.id).reduce((a, s) => a + (s.dureeMin || 0), 0);
    const delta = Math.round(ecoule - prevuAvant - Math.min(scEcoule, sc.dureeMin || 0));
    return { enSeance: true, delta, retard: delta >= 5, scEcoule: Math.floor(scEcoule), heure: hhmm(maintenant + et.offset * 60000) };
  }

  // ---------- Texte en ligne : liens, gras, italique, dés ----------
  const COMPETENCES = 'Artisanat|Endurance|Mêlée|Vigueur|Dextérité|Furtivité|Souplesse|Tir|Érudition|Intuition|Perception|Survie|Dressage|Manipulation|Représentation|Soins';
  const RE_DE = new RegExp("(⚪\\s?\\d+(?:\\s?🟤\\s?\\d+)?(?:\\s?⚫\\s?\\d+)?|[+−-]\\d+\\s?dés?(?![a-zà-ÿ])|\\b\\d+\\s?dés?(?![a-zà-ÿ])|dé d'artefact D\\d+|\\bD\\d{1,2}\\b|\\b(?:" + COMPETENCES + ")\\b)", 'g');
  function inl(txt) {
    const images = [];
    let s = esc(A.remplacerImages(txt, (x) => { images.push(x); return '\u0001' + (images.length - 1) + '\u0001'; }));
    s = s.replace(/!?\[\[([^\]|]+?)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g, (_, cible, lib) => {
      const brut = cible.replace(/&amp;/g, '&').replace(/&quot;/g, '"').trim();
      const texte = lib || cible;
      const id = G.ep && G.ep.index[A.norm(brut)];
      if (id) return `<button class="lien ${clsMort(id)}" data-a="fiche" data-id="${esc(id)}">${texte}</button>`;
      const sc = G.ep && G.ep.scenes.find((x) => A.norm(x.id) === A.norm(brut));
      if (sc) return `<button class="lien" data-a="aller" data-id="${esc(sc.id)}">${texte}</button>`;
      return `<span class="sans-fiche">${texte}</span>`;
    });
    s = s.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '$1');
    s = s.replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?=[^*\w]|$)/g, '$1<em class="it">$2</em>');
    // Dés et compétences en doré, hors des balises
    s = s.split(/(<[^>]+>)/).map((p, i) => (i % 2 ? p : p.replace(RE_DE, '<span class="de">$1</span>'))).join('');
    return s.replace(/\u0001(\d+)\u0001/g, (_, i) => `<button class="lien" data-a="image" data-k="${esc(images[i].cle)}">${esc(images[i].titre)}</button>`);
  }

  // Dans un bouton, un nom lié reste du texte : un bouton dans un bouton casse le cadre et répand la suite du texte dehors.
  const inlSansLien = (txt) => inl(txt).replace(/<button class="lien[^>]*>([\s\S]*?)<\/button>/g, '<span class="nom-lie">$1</span>');

  // ---------- Icônes ----------
  const I = {
    crayon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19z"/></svg>',
    bulle: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.6-3A7.5 7.5 0 1 1 20 11.5z"/></svg>',
    sons: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 14v-4M8 17V7M12 21V3M16 17V7M20 14v-4"/></svg>',
    silence: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>',
    note: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',
    voix: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>',
    fourche: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="5" r="2"/><circle cx="18" cy="5" r="2"/><circle cx="12" cy="19" r="2"/><path d="M6 7v2a4 4 0 0 0 4 4h4a4 4 0 0 0 4-4V7M12 13v4"/></svg>',
    oeil: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    bulle: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>',
    loupe: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M20.5 20.5l-5.3-5.3"/></svg>',
    but: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v2M12 13v8M8.5 21h7M4 5h12.5l4 4-4 4H4z"/></svg>',
    joueur: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg>',
    cadenas: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    epee: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2"/></svg>',
    fleche: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    croix: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    route: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
    etoile: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.7 5.8 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3.100 1.200-6.200L3 9.600l6.300-.8z"/></svg>',
    anneaux: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="12" r="5"/><circle cx="16" cy="12" r="5"/></svg>',
    rumeur: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v4h3l8 5V5l-8 5zM18.500 9a4 4 0 0 1 0 6"/></svg>',
    etoffer: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><path d="M19 3v4M17 5h4"/></svg>',
    eclair: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2L5 14h6l-1 8 8-12h-6z"/></svg>',
    signet: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>',
    persos: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14c3 0 5 2 5 5"/></svg>',
    image: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 16l-5-5L6 20"/></svg>',
    agrandir: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="ag"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/></svg>',
    plus: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    moins: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/></svg>',
    entier: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="1"/><path d="M8 9h8v6H8z"/></svg>',
    cote: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M14 5v14"/></svg>',
    refaire: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4L3.5 9.5"/><path d="M3.5 4v5.5H9"/><path d="M4 13a8 8 0 0 0 14.3 4l2.2-2.5"/><path d="M20.5 20v-5.5H15"/></svg>',
    autres: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/></svg>',
    pnj: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="9" r="3.5"/><path d="M2.5 21c0-4 2.8-6.5 6.5-6.5s6.5 2.5 6.5 6.5"/><path d="M18.5 2.5l1.200 3.300 3.300 1.200-3.300 1.200-1.200 3.300-1.200-3.300L14 7l3.300-1.200z"/></svg>',
    couronne: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 18V7l4.500 4L12 5l3.500 6L20 7v11z"/></svg>',
    cloche: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3L2.500 20h19zM12 10v4.500M12 17.300v.2"/></svg>',
    poids: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9h12l2 11H4zM9 9a3 3 0 1 1 6 0"/></svg>',
    chercher: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/></svg>',
    combat: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 5-3.5 8-7 10-3.5-2-7-5-7-10V6z"/><path d="M12 8v8M9 11h6"/></svg>',
    schema: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><circle cx="4.5" cy="5" r="2"/><circle cx="19.5" cy="5" r="2"/><circle cx="5" cy="19.5" r="2"/><path d="M6 6.5L9.8 10M18 6.5L14.2 10M6.5 18l3.4-3.6"/></svg>',
    voyage: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/></svg>',
    regles: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6.5C10 5 7 4.5 3.5 4.5V18.5C7 18.5 10 19 12 20.5 14 19 17 18.5 20.5 18.5V4.5C17 4.5 14 5 12 6.5zM12 6.5V20.5"/></svg>',
    rencontre: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.3" fill="currentColor"/><circle cx="15" cy="15" r="1.3" fill="currentColor"/><circle cx="15" cy="9" r="1.3" fill="currentColor"/><circle cx="9" cy="15" r="1.3" fill="currentColor"/></svg>',
    musiques: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',
    journal: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M9 9h6M9 13h6"/></svg>',
    bilan: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/></svg>',
    calme: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
    tension: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h4l2-5 4 10 2-5h6"/></svg>',
    combatamb: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4l10 10M14 14l2 2M15 18l3-3M20 4L10 14M10 14l-2 2M9 18l-3-3"/></svg>',
    mystere: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    taverne: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 6h10v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M15 9h2a3 3 0 0 1 0 6h-2"/></svg>',
  };

  // ---------- Rendu : accueil ----------
  function rendreAccueil() {
    if (G.ecran === 'coffre') return rendreBranchement();
    if (G.ecran === 'ouverture') return rendreOuverture();
    const l = listePaquets(); const ici = !Co.actif; const v = Co.ailleurs();
    const dernierId = Co.getItem(K.dernier);
    const dernier = l.find((x) => x.id === dernierId) || l[0];
    let rep = '';
    if (dernier) {
      const et = lireJ(K.etat(dernier.id), null);
      let ligne = 'Pas encore commencé';
      if (et) {
        const p = lireJ(K.paquet(dernier.id), null);
        let titreSc = '';
        try { const ep = A.episode(p); const s = ep.scenes.find((x) => x.id === et.scene); if (s) titreSc = 'Scène ' + s.num + ' · ' + s.titre; } catch (e) {}
        ligne = titreSc + ' · ' + depuis(et.maj);
      }
      rep = `<button class="reprendre" data-a="ouvrir" data-id="${esc(dernier.id)}" ${v ? 'data-force="1"' : ''}>
        <span class="lbl" style="color:#d8b865">${v ? 'Séance ouverte ailleurs' : 'Reprendre la séance en cours'}</span>
        <span style="display:flex;flex-direction:column;gap:8px"><span class="ep">${esc(dernier.titre)}</span><span style="font-size:20px;color:#e6d8b8">${esc(ligne)}</span>
        <span class="petit">${ici ? 'Tout est gardé sur cet appareil : lecture, choix, combat ouvert.' : v ? `${esc(maj(v.nom))} la joue depuis ${hhmm(v.depuis)}.` : 'Tout est gardé dans ton coffre : lecture, choix, combat ouvert.'}</span></span>
        <span class="go" style="display:flex;align-items:center;gap:12px">${I.fleche}<span>${v ? 'Continuer ici' : 'Reprendre'}</span></span></button>`;
    }
    const eps = l.map((p) => `<div class="ligne-ep">
        <button class="carte-ep" data-a="ouvrir" data-id="${esc(p.id)}"><b>${esc(p.titre)}</b><span>${pl(p.scenes, 'scène')} · ${pl(p.fiches, 'fiche')} · importé ${depuis(p.importe)}${p.depuis ? ', depuis ' + esc(p.depuis) : ''}</span></button>
        ${G.suppr === p.id ? `<button class="btn rouge" data-a="supprimer" data-id="${esc(p.id)}">Toucher encore pour supprimer</button><button class="btn" data-a="annuler-suppr">Garder</button>` : `<button class="btn" data-a="supprimer" data-id="${esc(p.id)}" aria-label="Supprimer ${esc(p.titre)}">${I.croix}</button>`}
      </div>`).join('');
    return `<div class="accueil">
      <div><h1>${Canal.nom}</h1><div class="sous">Version ${VERSION}${Canal.stable ? '' : ' · site de dev'}</div></div>
      <div data-message>${v && !G.message ? `<div class="message alerte" role="status"><p>${phraseAilleurs(v)}</p></div>` : rendreMessage()}</div>
      <div class="cols">
        ${rep || `<div class="reprendre" style="cursor:default"><span class="lbl" style="color:#d8b865">Premier pas</span><span style="font-size:20px;line-height:1.45">Importe le dossier de ton épisode, ou tout ton coffre, tel quel ou en zip : l'appli prend les scènes et les fiches qu'elles citent. ${ici ? 'Tout reste sur cet appareil.' : 'Tu le retrouveras sur tous tes appareils.'}</span><span></span></div>`}
        <div class="liste">
          ${ici ? '' : `<div data-coffre>${ligneCoffre()}</div>`}
          ${dernier ? `<div class="duo">
            <button class="grand-choix violet" data-a="repeter" data-id="${esc(dernier.id)}"><b>Répéter l'épisode</b><span>La veille : tout se parcourt, rien ne compte comme joué.</span></button>
            <button class="grand-choix verdure" data-a="verifier" data-id="${esc(dernier.id)}"><b>Vérifier l'épisode</b><span>Ce qui manque dans les notes</span></button>
          </div>
          <button class="grand-choix or" data-a="campagne"><b>Campagne</b><span>${esc(resumeCampagne())}</span></button>` : ''}
          ${aEnvoyer().n ? `<button class="grand-choix or" data-a="idees"><b>Né en séance</b><span>${esc(resumeIdees())}, à envoyer dans ton carnet</span></button>` : ''}
          <div class="lbl">${l.length ? 'Ou choisir un épisode' : 'Épisodes'}</div>
          ${eps || `<div class="petit">${ici ? 'Aucun épisode sur cet appareil.' : 'Ton coffre est vide.'}</div>`}
          <div class="lbl">Importer un épisode</div>
          <div class="duo"><button class="btn or" data-a="dossier">Depuis un dossier d'Obsidian</button><label class="btn or">Depuis un zip${inputFichiers('importer-zip')}</label><label class="btn">Choisir des fichiers (.json, .md)${inputFichiers('importer')}</label></div>
          ${!l.length && Canal.stable && lireJ(Canal.neutre + 'paquets', []).length ? '<button class="grand-choix or" data-a="reprendre-dev"><b>Reprendre mes données du site de dev</b><span>Épisodes, journal et campagne sont copiés ici. Le site de dev garde les siens.</span></button>' : ''}
          ${ici ? `<div class="lbl">Tous tes appareils</div>
          <button class="grand-choix or" data-a="vers-coffre"><b>Tout ranger en ligne</b><span>Les mêmes épisodes sur le téléphone, la tablette et le PC</span></button>
          <div class="lbl">Sauvegarde</div>
          <div class="duo">${l.length ? `<button class="btn or" data-a="sauvegarder">Tout sauvegarder</button>` : ''}<label class="btn">Restaurer une sauvegarde${inputFichiers('importer-sauvegarde')}</label></div>
          ${l.length ? `<div class="petit">${lireJ(K.sauvegarde, 0) ? 'Dernière sauvegarde : ' + depuis(lireJ(K.sauvegarde, 0)) + '.' : 'Jamais sauvegardé. Si la tablette tombe en panne, épisodes et journal sont perdus.'}</div>` : ''}` : `<div class="lbl">Cet appareil</div>
          <div class="duo"><button class="btn" data-a="debrancher">Se déconnecter du coffre</button></div>`}
          <div class="petit">${navigator.onLine === false ? 'Hors ligne : tout marche sauf la musique.' : 'En ligne.'}${ici ? ' Les notes ne quittent jamais cet appareil.' : ''}</div>
        </div>
      </div>
    </div>`;
  }
  // ---------- Le coffre en ligne (js/coffre.js) ----------
  const RAISONS = {
    reseau: 'pas d\'Internet, ou GitHub ne répond pas.', attendre: 'GitHub demande de patienter une minute.', cle: 'cette clé n\'est pas acceptée. Recopie-la en entier, ou crée-en une autre.',
    droits: 'cette clé ne permet pas d\'écrire. Crée-en une autre avec le bouton de l\'étape 2, sans changer les réglages.', 'pas-de-coffre': 'la clé marche, mais elle n\'ouvre pas le coffre. Vérifie qu\'il est créé (étape 1) et choisi dans la liste de la clé (étape 2).',
    public: 'ce coffre est public : tout le monde pourrait lire tes notes. Rends-le privé sur GitHub, puis recommence.', relecture: 'le coffre relu n\'est pas identique à ce qui est ici.', 'autre-compte': 'cette clé vient d\'un autre compte GitHub.', absent: 'le coffre est introuvable. A-t-il été supprimé ou renommé ?', vide: 'le coffre est vide ou abîmé.', course: 'le coffre a refusé cet envoi.',
  };
  const raison = (e) => RAISONS[e.code] || 'erreur inattendue (' + e.message + ').';
  const phraseAilleurs = (v) => { const p = v.ep && listePaquets().find((x) => x.id === v.ep); return `<b>${p ? '« ' + esc(p.titre) + ' » est ouvert' : 'La campagne est ouverte'} sur ${esc(v.nom)}.</b> Si tu continues ici, ${esc(v.nom)} passe en lecture seule.`; };
  function ligneCoffre() {
    const e = Co.etat; const l = (t, no) => `<div class="ligne-coffre ${no ? 'no' : ''}">${t}</div>`;
    if (e.envoi) return l('Envoi dans le coffre…');
    if (e.ok) return l(Co.enAttente() ? 'Envoi dans le coffre…' : 'Coffre à jour. Aucune note n\'est gardée sur cet appareil.');
    return l(`Coffre injoignable : ${raison({ code: e.raison })} ${Co.enCopie() ? 'La copie de la séance reste ici, puis s\'effacera une fois envoyée.' : Co.enAttente() ? 'N\'éteins pas l\'appli : ce que tu viens de faire n\'est pas encore envoyé.' : ''}`, true) + (/^(cle|droits|absent)$/.test(e.raison) ? '<button class="btn or plein" style="margin-top:10px" data-a="vers-coffre">Donner une nouvelle clé</button>' : '');
  }
  // En haut de la scène : rien quand tout va bien.
  const majPastille = () => { const z = $('[data-pastille]'); if (z) z.innerHTML = pastilleCoffre(); };
  function pastilleCoffre() {
    if (G.misAJour && Date.now() - G.misAJour.t < MONTRE) return `<span class="pastille-coffre maj" role="status">${esc(G.misAJour.texte)}</span>`;
    if (!Co.actif || G.repetition) return '';
    if (Co.lecture) return `<button class="pastille-coffre" data-a="continuer-ici">Lecture seule : joué sur ${esc(Co.lecture)} · Continuer ici</button>`;
    if (Co.etat.ok) return '';
    const n = Math.max(0, G.etat.journal.length - (G.envoyees || 0));
    return `<span class="pastille-coffre">${Co.etat.raison === 'reseau' ? 'Pas d\'Internet' : 'Coffre injoignable'}${n ? ' · ' + pl(n, 'note') + ' à envoyer' : ''}</span>`;
  }
  function rendreBranchement() {
    const n = Co.actif ? 0 : Co.aRanger(); const b = G.ui.coffre; const q = b.question;
    const etape = (i, t, corps) => `<section class="etape"><h2><i>${i}</i>${t}</h2>${corps}</section>`;
    return `<div class="accueil">
      <div><h1>${Canal.nom}</h1><div class="sous">Version ${VERSION}${Canal.stable ? '' : ' · site de dev'}</div></div>
      <div class="intro">Tes épisodes, ton journal et ta campagne sont rangés dans un coffre privé sur ton compte GitHub. Toi seul peux l'ouvrir.${n ? ` <b>${n > 1 ? 'Les ' + n + ' épisodes' : 'L\'épisode'} de cet appareil ${n > 1 ? 'y seront envoyés' : 'y sera envoyé'}.</b>` : ''}</div>
      <div data-message>${q ? `<div class="message alerte" role="status"><p><b>Le coffre et cet appareil ont chacun leur version</b> de : ${esc(q.titres.map((t) => '« ' + t + ' »').concat(q.campagne ? 'la campagne' : []).join(', '))}. Laquelle garder ? L'autre est mise à part dans le coffre, pas effacée.</p><div class="duo"><button class="btn or" data-a="brancher" data-choix="coffre">Celle du coffre</button><button class="btn or" data-a="brancher" data-choix="appareil">Celle de cet appareil</button></div></div>` : rendreMessage()}</div>
      <div class="etapes">
        ${etape(1, 'Créer le coffre', `<p>GitHub s'ouvre, nom et réglage « privé » déjà remplis. Touche « Create repository ».</p><small>Déjà fait sur un autre appareil ? Passe à l'étape 2.</small><a class="btn or" href="${esc(Co.liens.depot)}" target="_blank" rel="noopener">Ouvrir GitHub</a>`)}
        ${etape(2, 'Créer la clé', `<p>GitHub s'ouvre encore. Sous « Repository access », touche « Only select repositories » et choisis <b>${esc(Co.depot)}</b>. Puis « Generate token », et copie la clé.</p><small>Elle n'ouvre que ce coffre, rien d'autre sur ton compte. Une clé par appareil.</small><a class="btn or" href="${esc(Co.liens.cle)}" target="_blank" rel="noopener">Créer ma clé</a>`)}
        ${etape(3, 'Coller la clé', `<p>L'appli vérifie que le coffre s'ouvre et qu'il est bien privé.</p><input id="cle-coffre" data-a="cle-coffre" type="password" autocomplete="off" aria-label="Clé du coffre" placeholder="Coller ici" value="${esc(b.cle)}"><button class="btn or" data-a="brancher" ${b.enCours ? 'disabled' : ''}>Ouvrir mon coffre</button>`)}
      </div>
      <div class="duo"><button class="btn" data-a="sans-coffre">${Co.actif ? 'Retour' : 'Plus tard : continuer sur cet appareil seulement'}</button></div>
    </div>`;
  }
  function rendreOuverture() {
    const e = G.ui.coffre.erreur;
    return `<div class="accueil"><div><h1>${Canal.nom}</h1><div class="sous">Version ${VERSION}${Canal.stable ? '' : ' · site de dev'}</div></div>
      ${e ? `<div class="message alerte" role="status"><p><b>Le coffre ne s'ouvre pas</b> : ${esc(raison(e))} Tes épisodes y sont toujours.</p><div class="duo"><button class="btn or" data-a="rouvrir">Réessayer</button><button class="btn" data-a="vers-coffre">Donner une nouvelle clé</button></div></div>` : '<div class="message" role="status"><p>Ouverture du coffre…</p></div>'}</div>`;
  }
  function relireTout() { G.camp = lireCampagne(); lireFil(); M.relire(); G.musique = M.etat(); if (G.camp.saisie) G.ui.camp.onglet = 'blessures'; }
  async function ouvrirCoffre(finir) {
    G.ecran = 'ouverture'; G.ui.coffre.erreur = null; rendre();
    try { await (finir ? Co.finir() : Co.accorder()); G.ecran = 'accueil'; } catch (e) { if (finir) G.ecran = 'accueil'; else G.ui.coffre.erreur = e; }
    relireTout(); rendre();
  }
  // Avant une séance : l'état du coffre d'abord, puis le verrou. Sans Internet, on joue avec ce qui est déjà lu.
  async function entrer(ep, o, fn) {
    if (!Co.actif) { fn(); return; }
    if (G.entree) return; G.entree = true; attente('Ouverture…');
    try { await Promise.race([Co.accorder(), new Promise((f) => setTimeout(f, 8000))]); } catch (e) {} finally { G.entree = false; }
    const v = Co.ailleurs();
    if (v && !o.force && !o.rep) { G.forcer = () => entrer(ep, { force: true }, fn); G.message = { type: 'ailleurs', v }; rendre(); return; }
    G.message = null; relireTout();
    if (ep && !Co.getItem(K.paquet(ep))) { G.message = { type: 'alerte', texte: 'Cet épisode n\'est plus dans le coffre.' }; rendre(); return; }
    Co.prendre(ep, o.rep); fn(); G.envoyees = G.etat ? G.etat.journal.length : 0;
    Co.accorder().catch(() => {});
  }
  // Retour à l'accueil : tout part, puis la copie de l'appareil est effacée.
  function quitter() {
    G.ep = null; G.etat = null; G.repetition = false; oublierImages(); relireTout(); rendre();
    const dire = (type, texte) => { if (G.ecran === 'accueil' && (!G.message || G.message.fin)) { G.message = { type, texte, fin: true }; rendre(); } };
    Co.finir().then(() => { if (!Co.enCopie()) dire('ok', 'Tout est rangé dans ton coffre, journal et combat compris. La copie de cet appareil est effacée.'); }, (e) => dire('alerte', 'Pas encore envoyé : ' + raison(e) + ' La copie de la séance reste sur cet appareil. Elle partira toute seule, puis s\'effacera.'));
  }
  Co.surChangement((e) => {
    if (G.ecran === 'seance' && G.ep) {
      if (e.recu) { lireFil(); if (rafraichirEpisode() || G.ui.relire) rendreCalme(); }
      if (Co.etat.ok && !Co.enAttente()) G.envoyees = G.etat.journal.length;
      if (Co.etat.ok && G.imagesAttendues && !Co.etat.envoi) { G.imagesAttendues = false; chargerImages(); }
      majPastille(); if (G.ui.relire) majBandeau();
    } else if (['campagne', 'idees'].includes(G.ecran) && e.perdu) { G.ecran = 'accueil'; G.message = { type: 'alerte', texte: 'La campagne a été reprise sur ' + e.perdu + '.' }; quitter(); } else if (G.ecran === 'accueil') {
      if (G.message && G.message.fin && G.message.type === 'alerte' && !Co.enCopie()) G.message = { type: 'ok', fin: true, texte: 'Tout est rangé dans ton coffre. La copie de cet appareil est effacée.' };
      else if (!e.recu) { const z = $('[data-coffre]'); if (z) z.innerHTML = ligneCoffre(); return; }
      relireTout(); rendre();
    }
  });
  function depuis(t) {
    if (!t) return '';
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return 'à l\'instant';
    if (m < 60) return 'il y a ' + m + ' min';
    const h = Math.round(m / 60);
    if (h < 24) return 'il y a ' + h + ' h';
    const j = Math.round(h / 24);
    return j === 1 ? 'hier' : 'il y a ' + j + ' jours';
  }

  // ---------- Rendu : séance ----------
  // Discret : la discussion où Claude met l'épisode à jour. Le lien est dans le paquet, jamais dans le code ; sans lien, rien.
  const lienChat = () => (A.lienChat(G.paquet.chat) ? `<a class="chat-lien" href="${esc(G.paquet.chat)}" target="_blank" rel="noopener noreferrer" aria-label="Ouvrir la discussion de l'épisode dans Claude" title="Discussion de l'épisode">${I.bulle}</a>` : '');
  function rendreRoute() {
    const et = G.etat; const sc = scene(); const tp = temps();
    const idx = G.ep.scenes.indexOf(sc);
    const suivante = G.ep.scenes[idx + 1];
    const scs = G.ep.scenes.map((s) => {
      const cur = s.id === sc.id; const jouee = et.jouees.includes(s.id); const acouper = s.coupable && tp.retard && !jouee;
      const estSuiv = suivante && s.id === suivante.id && !acouper;
      const cls = cur ? 'encours' : estSuiv ? 'suivante' : acouper ? 'acouper' : jouee ? 'jouee' : s.coupable ? 'coupable' : '';
      const sous = (cur ? 'En cours · ' + (tp.enSeance ? tp.scEcoule + ' / ' : '') : estSuiv ? 'Suivante · ' : jouee ? 'Jouée · ' : acouper ? 'À couper : tu es en retard · ' : s.coupable ? 'À couper si retard · ' : '') + (s.dureeMin ? s.dureeMin + ' min' : '');
      return `<button class="sc ${cls}" data-a="aller" data-id="${esc(s.id)}" ${cur ? 'aria-current="step"' : ''}><span class="num">${jouee ? '✓' : s.num}</span><span class="t"><b>${esc(s.titre)}</b><span>${esc(sous)}</span></span></button>`;
    }).join('');
    const horloge = tp.enSeance
      ? `<div class="horloge ${tp.retard ? 'retard' : ''}"><span style="flex:1">${tp.heure} · ${tp.delta >= 1 ? 'retard +' + tp.delta + ' min' : tp.delta <= -1 ? 'avance ' + -tp.delta + ' min' : 'à l\'heure'}</span>${G.repetition ? '<button class="btn" style="min-height:40px;font-size:13px;padding:0 8px" data-a="plus10">+10 min</button>' : ''}</div>`
      : `<button class="debut" data-a="debut">▶ Début de séance<small>lance l'horloge : avance ou retard</small></button>`;
    return `<div class="route-tete">
        <div class="route-haut"><button class="accueil-lien" data-a="accueil">‹ Accueil</button>${lienChat()}<button class="btn or" data-a="schema" aria-label="Schéma de l'épisode">${I.schema}Schéma</button></div>
        <div class="titre-ep">${esc(G.ep.titre)}</div>
        ${G.repetition ? `<div class="repetition"><span style="flex:1">RÉPÉTITION<br><span style="font-weight:400">rien n'est gardé</span></span><button data-a="fin-repetition">Quitter</button></div>` : ''}
        ${horloge}
        <div class="mini">
          <button data-a="annuler" ${G.hist.length ? '' : 'disabled'} aria-label="Annuler le dernier geste"><span style="font-size:18px">↶</span>Annuler</button>
          <button data-a="nuit" aria-pressed="${et.nuit}" aria-label="Mode nuit"><span style="font-size:16px">☾</span>Nuit</button>
          <button data-a="veille" aria-pressed="${et.ecranAllume}" aria-label="Sans veille : garder l'écran allumé"><span style="font-size:16px">☀</span>Sans veille</button>
        </div>
      </div>
      <div class="scenes defile" data-garde="route">${scs}</div>`;
  }

  // Première lettre en majuscule, pour un texte qui suit « : » dans la note
  const maj = (t) => String(t).replace(/^[a-zà-ÿ]/, (c) => c.toUpperCase());
  // En tête de scène : les présents sur la ligne du titre (toucher un nom ouvre sa fiche), puis le but.
  const rendreBut = (sc) => (sc.but ? `<div class="scene-but"><div class="tete-ligne"><span class="ic" role="img" aria-label="But de la scène" title="But de la scène">${I.but}</span><p>${inl(maj(sc.but))}</p></div></div>` : '');
  function rendrePresents(sc) {
    const noms = sc.presents.map((p) => {
      const lib = esc(p.nom) + (p.detail ? ` <small>${esc(p.detail)}</small>` : '');
      return p.fiche ? `<button class="present ${clsMort(p.fiche)}" data-a="fiche" data-id="${esc(p.fiche)}">${lib}</button>` : `<span class="present sans">${lib}</span>`;
    }).join('');
    return noms ? `<div class="tete-ligne"><span class="ic" role="img" aria-label="Présents" title="Présents">${I.persos}</span><div class="presents">${noms}</div></div>` : '';
  }

  // Toujours sous le doigt en haut du texte : rouvre la dernière image vue dans la scène
  function boutonImages() { const n = imagesScene().length; return n ? `<button class="puce-som images" data-a="images">${I.image}${n > 1 ? 'Images · ' + n : 'Image'}</button>` : ''; }
  function rendreScene() {
    const et = G.etat; const sc = scene();
    const jouee = et.jouees.includes(sc.id);
    const ZS = [1, 0.9, 0.8, 0.72];
    const z = et.zoom || 0;
    const som = [];
    const ctx = { sc, n: 0, som, histoire: histoireScene(sc), rq: G.ui.relire && remarques() };
    const corps = sc.blocs.map((b, i) => bloc(b, sc.id + ':' + i, ctx)).join('');
    const lieu = sc.lieu ? inl(sc.lieu) + ' · ' : '';
    return `<main class="scene defile ${et.panneau === 'scene' ? '' : 'masque'}" data-garde="scene:${esc(sc.id)}" style="--zt:${ZS[z]}">
      <div class="scene-tete"><span class="n" id="haut">Scène ${sc.num}</span><span class="info">${lieu}prévu ${sc.dureeMin || '?'} min${sc.coupable ? ' · à couper si besoin' : ''}</span><span data-pastille>${pastilleCoffre()}</span>${G.ui.relire ? '' : `<button class="rq-ouvrir" data-a="relire">${I.crayon}Relire</button>`}</div>
      <div class="scene-titre"><button class="rond" data-a="jouee" aria-pressed="${jouee}" aria-label="${jouee ? 'Scène jouée : toucher pour annuler' : 'Marquer la scène comme jouée'}">${jouee ? '✓' : ''}</button><h1>${esc(sc.titre)}</h1>${rendrePresents(sc)}</div>
      ${rendreBut(sc)}
      <div class="barre" data-barre>
        <div class="taille" role="group" aria-label="Taille du texte"><button data-a="zoom" data-d="-1" ${z === 0 ? 'disabled' : ''} aria-label="Agrandir le texte">A▲</button><hr><button data-a="zoom" data-d="1" ${z === ZS.length - 1 ? 'disabled' : ''} aria-label="Réduire le texte" style="font-size:11px">A▼</button></div>
        <div class="sep"></div>
        <button class="puce-som etoffe" data-a="etoffer" aria-expanded="${et.cote === 'etoffer' && !et.fiche}">${I.etoffer}Étoffer</button>
        <button class="puce-som cale" data-a="cale" aria-expanded="${et.cote === 'cale' && !et.fiche}">${I.eclair}Ça cale</button>
        ${boutonImages()}<button class="puce-som" data-a="saut" data-id="haut">↑ Début</button>
        ${som.map((s) => `<button class="puce-som" data-a="saut" data-id="${s.id}">${esc(s.t)}</button>`).join('')}
      </div>
      ${G.ui.relire ? '' : bandeDate() + alertesBlessures() + rappelFort() + rendreRappel(sc) + rappelsPj(ctx.histoire.haut)}<div class="blocs">${corps}</div>
    </main>`;
  }

  const avecSi = (t) => (/^ils?\s/i.test(t) ? 'S\'' + t.replace(/^I/, 'i') : 'Si ' + t);
  // Chaque bloc porte sa clé, pour que la recherche puisse y mener.
  const bloc = (b, cle, ctx) => (ctx.rq ? blocRelu(b, cle, ctx) : blocJoue(b, cle, ctx));
  const blocJoue = (b, cle, ctx) => rendreBloc(b, cle, ctx).replace(/^<(\w+)/, (m) => m + ' data-b="' + esc(cle) + '"') + (ctx.histoire ? rappelsPj(ctx.histoire[cle]) : '');
  function rendreBloc(b, cle, ctx) {
    const et = G.etat;
    switch (b.t) {
      case 'titre': {
        const id = 'sec-' + (ctx.n++);
        if (b.niveau === 2) ctx.som.push({ id, t: b.texte });
        return `<h3 class="b-titre n${b.niveau}" id="${id}">${inl(b.texte)}</h3>`;
      }
      case 'lire': case 'lirepj':
      {
        const pj = b.t === 'lirepj';
        const quoi = pj ? (b.aparte ? 'À dire à un seul joueur' : 'À lire à un seul joueur') : 'À lire à voix haute';
        return `<section class="b-lire ${pj ? 'pj' : ''}"><span class="pastille" role="img" aria-label="${quoi}" title="${quoi}">${pj ? I.joueur : I.voix}</span>${b.pour ? `<span class="pour">${esc(b.pour)}</span>` : ''}<p>${inl(b.texte)}</p></section>`;
      }
      case 'replique': {
        const nom = b.fiche ? `<button class="nom" data-a="fiche" data-id="${esc(b.fiche)}">${esc(b.nom)}</button>` : `<span class="nom">${esc(b.nom)}</span>`;
        return `<section class="b-rep"><span class="pastille" role="img" aria-label="Un PNJ parle" title="Un PNJ parle">${I.bulle}</span><div class="qui">${nom}${b.ton ? `<span class="ton">· ${esc(b.ton)}</span>` : ''}</div><p>« ${inl(b.texte)} »${b.apres ? ' <span class="apres">' + inl(b.apres) + '</span>' : ''}</p></section>`;
      }
      case 'note':
        if (b.consigne) return `<p class="b-note consigne"><span class="oeil" role="img" aria-label="Consigne pour le MJ" title="Consigne pour le MJ">${I.oeil}</span>${inl(b.texte.replace(/^\(\s*/, '').replace(/\s*\)$/, ''))}</p>`;
        return `<p class="b-note">${inl(b.texte)}</p>`;
      case 'image': return rendreImage(b);
      case 'puces':
        return `<ul class="b-puces">${b.items.map((x) => `<li class="n${x.niveau || 0}">${inl(x.texte)}</li>`).join('')}</ul>`;
      case 'secret': {
        const vu = !!et.secrets[cle] || !!ctx.rq;
        // Tout le cadre se touche, mais seul le cadenas est un bouton, car le texte peut contenir des liens. Flouté, ses liens dorment (inert).
        return `<section class="b-secret ${vu ? 'vu' : ''}" data-a="secret" data-k="${esc(cle)}"><button class="pastille" data-a="secret" data-k="${esc(cle)}" aria-pressed="${vu}" aria-label="Secret, MJ seul : ${vu ? 'touche pour cacher' : 'touche pour voir'}" title="Secret · MJ seul">${I.cadenas}</button><p ${vu ? '' : 'inert'}>${inl(b.texte)}</p></section>`;
      }
      case 'indice': {
        const vu = et.indices[cle];
        const titre = vu ? 'Trouvé · ' + vu : b.essentiel ? 'Indice essentiel' : 'Indice';
        return `<section class="b-indice ${vu ? 'trouve' : b.essentiel ? 'essentiel' : ''}"><span class="pastille" aria-hidden="true">${I.loupe}</span><span class="titre-bord">${esc(titre)}</span>
          <div class="corps"><button class="rond" data-a="indice" data-k="${esc(cle)}" aria-pressed="${!!vu}" aria-label="${vu ? 'Indice trouvé : toucher pour annuler' : 'Marquer l\'indice comme trouvé'}">${vu ? '✓' : ''}</button><p>${inl(maj(b.texte))}</p></div>
          ${b.secours && !vu ? `<p class="secours"><b>Secours</b> · ${inl(b.secours)}</p>` : ''}</section>`;
      }
      case 'musique': {
        const cur = G.musique.courant;
        const items = b.items.map((x, k) => {
          if (x.action === 'note') return `<span class="moment">Musique : ${inl(b.texte || '')}</span>`;
          const actif = cur && x.video && cur.video === x.video && G.musique.statut === 'ailleurs';
          const lib = x.action === 'silence' ? 'Silence' : x.action === 'continuer' ? (x.titre ? 'Continuer · ' + esc(x.titre) : 'Garder · ' + esc((ctx.sc && ctx.sc.prevu && ctx.sc.prevu.titre) || 'la musique en cours')) : esc(x.titre || 'morceau');
          return `${x.moment ? `<span class="moment">${esc(x.moment)}</span>` : ''}<button class="cue ${x.action === 'silence' ? 'silence' : ''} ${actif ? 'joue' : ''}" title="${x.action === 'silence' ? 'Silence' : 'Ouvrir dans YouTube'}" data-a="cue" data-k="${esc(cle)}" data-i="${k}">${x.action === 'silence' ? I.silence : I.note}<span>${lib}${actif ? ' · dans YouTube' : ''}</span></button>`;
        }).join('');
        return `<div class="b-musique">${items}</div>`;
      }
      case 'tableau': return tableau(b, cle);
      case 'cases': {
        // Cases numérotées à rebours (5, 4, 3…) : la première case libre dit ce qui reste.
        const chiffres = b.items.every((x) => /^\s*\d+\s*$/.test(x));
        const n = b.items.length;
        // Du texte à côté des cases (une horloge, une liste) : une ligne par case, le texte à droite.
        if (b.items.some((x) => x.trim().length > 3)) return `<div class="b-cases-t">${b.items.map((x, k) => { const on = !!et.cases[cle + '.' + k]; return `<div class="${on ? 'cochee' : ''}"><button class="case" data-a="case" data-k="${esc(cle + '.' + k)}" aria-pressed="${on}" aria-label="${esc(inl(x).replace(/<[^>]+>/g, '').slice(0, 80))}">${on ? '✕' : ''}</button><span>${inl(x)}</span></div>`; }).join('')}</div>`;
        return `<div class="b-cases">${b.items.map((x, k) => { const on = !!et.cases[cle + '.' + k]; const lib = chiffres ? String(n - k) : x; return `<button class="case" data-a="case" data-k="${esc(cle + '.' + k)}" aria-pressed="${on}" aria-label="${esc(lib)}">${on ? '✕' : esc(lib)}</button>`; }).join('')}</div>`;
      }
      case 'combat':
        return `<div class="b-combat-l"><button class="b-combat" data-a="combat-bloc" data-k="${esc(cle)}" title="Ouvrir le combat">${I.epee}<b>Combat</b><span>· ${inlSansLien(b.groupes.map((g) => g.nombre + ' × ' + ((fiche(g.fiche) || {}).nom || g.fiche)).join(', ') || b.texte)}</span></button></div>`;
      case 'branche': {
        const ouvert = !!et.branches[cle] || !!ctx.rq; // en relecture, tout est ouvert sans rien noter
        const tete = `<button class="branche" data-a="branche" data-k="${esc(cle)}" data-l="${esc(b.label)}" aria-expanded="${ouvert}"><span class="pastille" aria-hidden="true">${I.fourche}</span><span>${inlSansLien(avecSi(b.label))}</span><span class="fl">${ouvert ? '▾' : '▸'}</span></button>`;
        return ouvert ? `<section class="branche-cadre">${tete}<div class="branche-corps">${b.blocs.map((x, k) => bloc(x, cle + '.' + k, ctx)).join('')}</div></section>` : tete;
      }
      case 'ensuite': {
        const suites = (b.suites || []).map((id) => { const s = G.ep.scenes.find((x) => x.id === id); return `<button class="btn" data-a="ensuite" data-id="${esc(id)}">Scène ${s.num} · ${esc(s.titre)}${s.coupable ? ' (à couper)' : ''}</button>`; });
        if (!suites.length) suites.push(`<button class="btn or" data-a="fin-episode">Fin de l'épisode</button>`);
        const phrase = b.texte ? b.texte.replace(/\[\[[^\]]+\]\]\s*$/, '').replace(/[:\s]+$/, '') : '';
        return `<section class="b-ensuite"><span class="pastille" aria-hidden="true">${I.fleche}</span><b class="titre-bord">Ensuite</b>${phrase ? `<p>${inl(phrase)}</p>` : ''}<div class="suites">${suites.join('')}</div></section>`;
      }
      default: return '';
    }
  }

  // ---------- « Relire » : une remarque sur un passage (js/relecture.js) ----------
  // Rien ne change dans les notes. Les remarques partent dans le coffre comme le reste, ou attendent Internet sur l'appareil.
  const remarques = () => Re.vives(lireJ(K.remarques(G.ep.id), []));
  function blocRelu(b, cle, ctx) {
    const r = Re.pour(ctx.rq, ctx.sc, cle, b); const sel = G.ui.relire.cle === cle;
    return `<div class="rq-b ${sel ? 'sel' : ''}" data-rq="${esc(cle)}" tabindex="0" role="button" aria-pressed="${sel}">${r ? `<span class="rq-n">${esc(r.note)}</span>` : ''}${rendreBloc(b, cle, ctx).replace(/^<(\w+)/, (m) => m + ' data-b="' + esc(cle) + '"')}</div>`;
  }
  const remarqueOuverte = () => { const u = G.ui.relire; return u.id ? remarques().find((r) => r.id === u.id) : null; };
  function choisirPassage(cle) {
    const u = G.ui.relire; const sc = scene(); const l = remarques(); const b = cle === 'scene' ? null : Re.bloc(sc, cle);
    const r = b ? Re.pour(l, sc, cle, b) : l.find((x) => x.sc === sc.id && !x.passage);
    if (u.cle === cle) return;
    // Le passage est retenu tel qu'il est lu : si l'épisode est réécrit pendant la frappe, la remarque reste sur le bon texte.
    u.vise = { sc: sc.id, num: sc.num, titre: sc.titre, cle: b ? cle : '', genre: b ? b.t : '', passage: b ? Re.texte(b) : '' };
    Object.assign(u, { cle, id: r ? r.id : null, note: r ? r.note : '', liste: false, rate: false }); rendre();
  }
  function ecrireRemarque(r) { return ecrireJ(K.remarques(G.ep.id), Re.fusionner(lireJ(K.remarques(G.ep.id), []), [r])); }
  // Une remarque en cours de frappe n'est jamais perdue en touchant ailleurs : elle est gardée.
  function garderRemarque() {
    const u = G.ui.relire; if (!u || !u.cle) return true;
    const note = u.note.trim(); const avant = remarqueOuverte(); if (!note || (avant && avant.note === note)) return true;
    const t = Date.now();
    const r = Object.assign({}, avant || Object.assign({ id: 'r' + t + Math.random().toString(36).slice(2, 5) }, u.vise), { note, maj: Math.max(t, avant ? avant.maj + 1 : 0) });
    u.rate = !ecrireRemarque(r); if (!u.rate) u.id = r.id; return !u.rate;
  }
  function panneauRelire() {
    const u = G.ui.relire; const l = remarques();
    if (!u.cle) {
      return `<div class="rq"><div class="rq-t"><h2>${l.length ? 'Tes remarques' : 'Touche un passage'}</h2><button class="btn rq-tel" data-a="relire-liste">Fermer</button></div>${l.length ? '' : '<p>Tu notes ce qui ne va pas. Ça marche sans Internet, et rien ne change dans ton texte.</p>'}
        <button class="btn plein" data-a="relire-scene">Une remarque sur toute la scène</button>
        ${l.map((r) => `<button class="rq-l" data-a="relire-aller" data-id="${esc(r.id)}"><b>${esc(r.note)}</b><span>Scène ${esc(r.num)} · ${esc(r.passage ? sansMarques(r.passage).slice(0, 80) : 'toute la scène')}</span></button>`).join('')}
        ${l.length ? `<button class="btn plein" data-a="relire-copier">${u.copie ? 'Copié ✓ · colle-le dans la discussion' : 'Copier toutes les remarques'}</button>` : ''}</div>`;
    }
    const r = remarqueOuverte(); const v = r || u.vise; const passage = sansMarques(v.passage);
    return `<div class="rq"><div class="rq-t"><h2>${u.cle === 'perdu' ? 'Passage changé depuis' : passage ? Re.GENRES[v.genre] || 'Texte' : 'Toute la scène'}</h2><button class="btn" data-a="relire-fermer">Fermer</button></div>
      ${passage ? `<blockquote>${esc(passage)}</blockquote>` : ''}<label class="lbl" for="rq-note">Ce que tu veux changer</label>
      <div class="rq-m">${Re.MOTS.map((t) => `<button class="btn" data-a="relire-mot" data-t="${t}">${t}</button>`).join('')}</div>
      <textarea id="rq-note" class="champ idee" data-a="relire-note" rows="4" placeholder="Ou avec tes mots">${esc(u.note)}</textarea>
      ${u.rate ? '<p class="rq-rate" role="alert">Pas gardée : la mémoire de l\'appareil est pleine. Copie ton texte ailleurs.</p>' : ''}
      <button class="btn or plein" data-a="relire-garder">Garder la remarque</button>${r ? '<button class="btn plein" data-a="relire-effacer">Effacer la remarque</button>' : ''}</div>`;
  }
  function bandeauRelire() {
    const n = remarques().length; const attend = !Co.actif ? 'sur cet appareil' : Co.etat.ok && !Co.enAttente() && navigator.onLine !== false ? 'dans ton coffre' : 'ici, envoi au retour d\'Internet';
    return `<div class="rq-bas"><span role="status"><b>${n ? pl(n, 'remarque') : 'Relecture'}</b>${n ? '<small>' + attend + '</small>' : '<small>touche un passage</small>'}</span><button class="btn rq-tel" data-a="route-relire">Scènes</button><button class="btn rq-tel" data-a="relire-liste">Voir</button><button class="btn or" data-a="relire-fin">Terminer</button></div>`;
  }

  // ---------- Images et plans ----------
  const MJ_SEUL = `<small class="mj">${I.cadenas}MJ seulement</small>`;
  function rendreImage(b) {
    const im = G.images[b.cle];
    if (!im && G.imagesLues) return `<div class="im absente"><span class="vide">${I.image}</span><span class="nom">${esc(b.titre)}<small>Cette image n'est pas sur l'appareil</small></span></div>`;
    return `<button class="im" data-a="image" data-k="${esc(b.cle)}" aria-label="Agrandir : ${esc(b.titre)}${b.mj ? ', MJ seulement' : ''}">${im ? `<img src="${im.mini}" alt="" decoding="sync" draggable="false">` : '<span class="vide"></span>'}<span class="nom">${esc(b.titre)}${b.mj ? MJ_SEUL : ''}</span>${I.agrandir}</button>`;
  }
  // Le portrait d'un personnage : la première image de sa fiche, si elle n'est pas réservée au MJ
  const portraitDe = (f) => { const b = estPerso(f) && f.blocs.find((x) => x.t === 'image'); return b && !b.mj && G.images[b.cle] ? b : null; };
  const imagesScene = () => A.imagesDe(scene().blocs).filter((x) => G.images[x.cle]);
  // Les images à parcourir autour de celle qui est ouverte : celles de la scène, sinon celles de la fiche ouverte
  function autour(cle) {
    const f = G.etat.fiche && fiche(G.etat.fiche); const la = (l) => l.some((x) => x.cle === cle);
    const deFiche = f ? A.imagesDe(f.blocs).filter((x) => G.images[x.cle]) : [];
    const l = [G.ui.imageFiche ? deFiche : [], imagesScene(), deFiche].find(la);
    if (l) return l;
    for (const x of G.ep.scenes.concat(Object.values(G.ep.fiches))) { const y = A.imagesDe(x.blocs).find((z) => z.cle === cle); if (y) return [y]; }
    return [{ cle, titre: 'Image' }];
  }
  const infoImage = (cle) => autour(cle).find((x) => x.cle === cle);
  const vue = (cle, ou) => `<div class="visu" data-vue="${ou}" data-k="${esc(cle)}"><img src="${G.images[cle].src}" alt="${esc(infoImage(cle).titre)}" draggable="false"></div>`;
  // En grand : tout l'écran sauf le bandeau. Rien de la route ni du texte ne dépasse : l'écran peut se montrer aux joueurs.
  function rendreGrand() {
    const cle = G.ui.image;
    if (!cle || !G.images[cle]) return '';
    const l = autour(cle); const x = infoImage(cle);
    const b = (a, ic, lib, plus) => `<button class="btn" data-a="${a}" ${plus || ''}>${ic}<span>${lib}</span></button>`;
    return `<section class="gd" aria-label="Image agrandie">
      <div class="gd-tete">${l.map((y) => `<button class="btn" data-a="image" data-k="${esc(y.cle)}" aria-pressed="${y.cle === cle}">${esc(y.titre)}</button>`).join('')}${x.mj ? MJ_SEUL : ''}</div>
      <div class="gd-cm">${b('image-fermer', I.croix, 'Fermer')}${b('image-zoom', I.plus, 'Zoom', 'data-f="1.5"')}${b('image-zoom', I.moins, 'Recul', 'data-f="0.667"')}${b('image-zoom', I.entier, 'Entier', 'data-f="0"')}${b('image-cote', I.cote, 'À côté du texte')}</div>
      ${vue(cle, 'grand')}</section>`;
  }
  function rendreImageCote(cle) {
    return `<div class="im-cote">${infoImage(cle).mj ? MJ_SEUL : ''}${vue(cle, 'cote')}<button class="btn" data-a="image" data-k="${esc(cle)}">Agrandir</button></div>`;
  }
  // Un doigt déplace, deux doigts zooment, deux touchers rapprochés zooment ou reviennent. Chaque image garde sa position tant que l'appli est ouverte.
  const vues = {};
  function brancherVue(vu) {
    const cle = vu.dataset.k; const im = G.images[cle]; const img = vu.firstElementChild; const r = im.l / im.h;
    const W = vu.clientWidth; const H = vu.clientHeight;
    const lw = W - 16; const lh = H - 16; const w0 = Math.min(lw, lh * r); const cx = W / 2; const cy = H / 2;
    const MAX = 6;
    const e = vues[vu.dataset.vue + cle] = vues[vu.dataset.vue + cle] || { s: 1, x: 0, y: 0 }; // x, y : décalage du centre, en part de la largeur de départ
    const poser = () => {
      const w = w0 * e.s; const h = w / r; const mx = Math.max(0, (w - lw) / 2); const my = Math.max(0, (h - lh) / 2);
      e.x = Math.max(-mx / w0, Math.min(mx / w0, e.x)); e.y = Math.max(-my / w0, Math.min(my / w0, e.y));
      img.style.width = w + 'px'; img.style.left = cx + e.x * w0 - w / 2 + 'px'; img.style.top = cy + e.y * w0 - h / 2 + 'px';
      if (vu.dataset.vue === 'grand') document.querySelectorAll('.gd [data-f]').forEach((b) => { b.disabled = +b.dataset.f > 1 ? e.s >= MAX : e.s <= 1; });
    };
    const vers = (f, px, py) => { const s = Math.max(1, Math.min(MAX, e.s * f)); const q = s / e.s; const dx = (px - cx) / w0; const dy = (py - cy) / w0; e.x = dx + (e.x - dx) * q; e.y = dy + (e.y - dy) * q; e.s = s; poser(); };
    vu.zoomer = (f) => { if (f) vers(f, cx, cy); else { e.s = 1; e.x = e.y = 0; poser(); } };
    const doigts = new Map(); let bouge = 0; let dernier = 0;
    const ici = (ev) => { const b = vu.getBoundingClientRect(); return [ev.clientX - b.left, ev.clientY - b.top]; };
    vu.onpointerdown = (ev) => { try { vu.setPointerCapture(ev.pointerId); } catch (x) {} bouge = doigts.size ? 99 : 0; doigts.set(ev.pointerId, ici(ev)); };
    vu.onpointermove = (ev) => {
      if (!doigts.has(ev.pointerId)) return;
      const a = doigts.get(ev.pointerId); const b = ici(ev); const autre = [...doigts].find(([i]) => i !== ev.pointerId);
      bouge += Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (autre) {
        const c = autre[1]; const d = (p) => Math.hypot(p[0] - c[0], p[1] - c[1]) || 1;
        e.x += (b[0] - a[0]) / 2 / w0; e.y += (b[1] - a[1]) / 2 / w0; vers(d(b) / d(a), (b[0] + c[0]) / 2, (b[1] + c[1]) / 2);
      } else { e.x += (b[0] - a[0]) / w0; e.y += (b[1] - a[1]) / w0; poser(); }
      doigts.set(ev.pointerId, b);
    };
    vu.onpointerup = vu.onpointercancel = (ev) => {
      doigts.delete(ev.pointerId);
      if (doigts.size || bouge > 10 || ev.type === 'pointercancel') return;
      const p = ici(ev); const t = Date.now();
      if (t - dernier < 350) { dernier = 0; if (e.s > 1.05) vu.zoomer(0); else vers(2.5, p[0], p[1]); } else dernier = t;
    };
    vu.onwheel = (ev) => { ev.preventDefault(); const p = ici(ev); vers(ev.deltaY < 0 ? 1.2 : 1 / 1.2, p[0], p[1]); };
    poser();
  }
  const brancherVues = () => document.querySelectorAll('.visu').forEach(brancherVue);

  function tableau(b, cle) {
    const et = G.etat;
    const aCases = b.lignes.some((r) => r.some((c) => /☐/.test(c)));
    const rangs = b.lignes.map((r, j) => {
      const k = cle + '.' + j;
      const cellules = r.map((c, ci) => {
        if (!/☐/.test(c)) return `<td>${inl(c)}</td>`;
        let n = 0;
        const html = esc(c).replace(/☐/g, () => { const kk = k + '.' + ci + '.' + (n++); const on = !!et.cases[kk]; return `<button class="case" data-a="case" data-k="${esc(kk)}" aria-pressed="${on}" aria-label="Case">${on ? '✕' : ''}</button>`; });
        return `<td>${html}</td>`;
      }).join('');
      if (aCases) return `<tr>${cellules}</tr>`;
      const on = !!et.lignes[k];
      return `<tr class="tap ${on ? 'allume' : ''}" data-a="ligne" data-k="${esc(k)}">${cellules}</tr>`;
    }).join('');
    return `<div class="b-tableau"><table>${b.entetes.length ? `<thead><tr>${b.entetes.map((h) => `<th scope="col">${inl(h)}</th>`).join('')}</tr></thead>` : ''}<tbody>${rangs}</tbody></table></div>`;
  }

  // ---------- Panneaux du centre ----------
  function rendrePanneau() {
    const p = G.etat.panneau;
    if (p === 'scene' || p === 'precedemment' || p === 'schema') return '';
    const onglet = (id, lib) => `<button class="btn" data-a="panneau" data-p="${id}" aria-pressed="${p === id}">${lib}</button>`;
    if (p === 'campagne' && G.ui.camp.onglet === 'fort') return `<section class="panneau defile p-fort" data-garde="panneau:fort">${pageFort()}</section>`;
    const retour = p === 'rencontre' && G.etat.rencontre.voyage ? `<button class="btn retour" data-a="panneau" data-p="voyage">‹ Retour au voyage</button>` : ['calendrier', 'journal', 'campagne'].includes(p) ? `<div class="camp-tete"><button class="btn" data-a="panneau" data-p="scene">‹ Scène</button>${onglet('calendrier', 'Calendrier')}${onglet('journal', 'Journal')}${onglet('campagne', 'Campagne')}${p === 'campagne' ? '' : `<button class="btn cal-fin" data-a="panneau" data-p="experience">Fin de séance</button>`}</div>` : p === 'experience' || p === 'bilan' ? `<div class="camp-tete"><button class="btn" data-a="panneau" data-p="journal">‹ Journal</button><h2>Fin de séance</h2>${onglet('experience', 'Expérience')}${onglet('bilan', 'Bilan')}</div>` : `<button class="btn retour" data-a="panneau" data-p="scene">‹ Retour à la scène</button>`;
    const corps = { combat: panneauCombat, rencontre: panneauRencontre, musiques: panneauMusiques, journal: panneauJournal, calendrier: (retour) => retour + pageCalendrier(), campagne: (retour) => retour + pageCampagne(), experience: panneauExperience, bilan: panneauBilan, verifier: panneauVerifier }[p];
    if (p === 'voyage') return `<section class="panneau voyage">${ecranVoyage()}</section>`;
    if (p === 'rencontre' && G.ep.tables.length) return `<section class="panneau rencontre">${ecranRencontre()}</section>`;
    if (p === 'combat' && G.etat.combat) return `<section class="panneau combat">${ecranCombat()}</section>`;
    return `<section class="panneau defile p-${p}" data-garde="panneau:${p}">${corps ? corps(retour) : retour}</section>`;
  }

  function nouveauCombat(groupes, consignes) {
    const lignes = G.etat.pj.map((n) => ({ id: 'pj:' + n, nom: n, pj: true, carte: '', marques: [] }));
    groupes.forEach((g) => ajouterAdversaires(lignes, g.fiche, g.nombre, g.type));
    return { round: 1, lignes, tour: null, sel: null, d6: null, consignes: consignes || null, ouvert: Date.now() };
  }
  // Un combat neuf s'ouvre sur la distribution des cartes, sans fiche par-dessus.
  function ouvrirCombat(et, combat) {
    if (combat) { et.combat = combat; donnerCartes(et); }
    et.panneau = 'combat'; et.fiche = null; et.cote = null;
  }
  // G.ui.combat : ce que montre la colonne de droite. null = le combattant choisi ; sinon { carte: id }, { ajout: true }, ou { fiche: true } (téléphone).
  function donnerCartes(et) { const l = et.combat.lignes.find((x) => x.carte === ''); G.ui.combat = l ? { carte: l.id } : null; }
  function ajouterAdversaires(lignes, ficheId, nombre, typeNom) {
    const f = fiche(ficheId);
    if (!f) return;
    const types = f.combat.types.length ? f.combat.types : [{ nom: null, force: f.combat.force || 3, nombre: 1 }];
    const ty = types.find((t) => t.nom === typeNom) || types[0];
    const baseNom = ty.nom || f.nom;
    const deja = lignes.filter((l) => l.base === baseNom).length;
    for (let i = 1; i <= nombre; i++) {
      const n = deja + i;
      lignes.push({ id: ficheId + ':' + baseNom + ':' + n + ':' + Date.now() % 100000, nom: baseNom + (nombre > 1 || deja ? ' ' + n : ''), base: baseNom, fiche: f.id, force: ty.force || 0, max: ty.force || 0, prot: f.combat.protection, naturelle: f.combat.naturelle, carte: '', marques: [] });
    }
  }
  const MARQUES = ['à terre', 'agrippé', 'brisé', 'saigne', 'en feu', 'empoisonné'];
  function panneauCombat(retour) { return retour + `<h2>Combat</h2><p>Aucun combat ouvert.</p>${choixAdversaires('combat-creer')}`; }
  const enOrdre = (cb) => cb.lignes.slice().sort((a, b) => (a.carte === '' ? 99 : +a.carte) - (b.carte === '' ? 99 : +b.carte));
  const debout = (l) => l.pj || l.force > 0;
  const ligneCombat = (id) => G.etat.combat.lignes.find((l) => l.id === id);
  // Qui joue après : les adversaires tombés sont passés ; revenir en haut de la liste change de round.
  function suivant(cb) {
    const t = enOrdre(cb); const i = t.findIndex((l) => l.id === cb.tour);
    for (let k = 1; k <= t.length; k++) { const l = t[(i + k) % t.length]; if (debout(l)) return { l, tourne: i >= 0 && i + k >= t.length }; }
    return null;
  }
  function avancer(cb) {
    const s = suivant(cb); if (!s) return;
    if (s.tourne) { cb.round++; W.round(G.camp.blessures); }
    cb.tour = cb.sel = s.l.id; cb.d6 = cb.issue = null;
    cb.lignes.forEach((l) => { if (l.recit && !l.recit.fin) l.recit = null; });
  }
  function blesser(et, l, d) {
    const avant = l.force;
    l.force = Math.max(0, Math.min(l.max, l.force - d));
    if (avant > 0 && l.force === 0) noter('Mort', l.nom + ' (round ' + et.combat.round + ')', 'mort:' + l.id);
    if (avant === 0 && l.force > 0) et.journal = et.journal.filter((j) => j.cle !== 'mort:' + l.id);
    if (d < 0) l.recit = null;
    else if (avant > 0) {
      const fin = l.force === 0 ? 'meurt' : null;
      l.recit = { fin, grave: d >= 3 || l.force <= l.max / 3, arme: armeDuTour(et) };
      raconter(l);
      if (et.combat.sel !== l.id) { et.combat.sel = l.id; et.combat.d6 = et.combat.issue = null; if (G.ui.combat && !G.ui.combat.carte) G.ui.combat = null; }
    }
  }
  // La phrase proposée après un coup, ou quand l'adversaire tombe. Elle est gardée avec lui : « Annuler » la retire aussi.
  const recents = () => (G.ui.recits = G.ui.recits || []);
  // L'arme du PJ dont c'est le tour, retenue d'un combat à l'autre. Sinon, l'appli demande « Avec quoi ? » plutôt que de deviner.
  const pjDuTour = (et) => { const t = et.combat.lignes.find((x) => x.id === et.combat.tour); return t && t.pj ? t.nom : null; };
  const armeDuTour = (et) => { const n = pjDuTour(et); return (n && et.armes && et.armes[n]) || null; };
  function raconter(l) {
    const f = l.fiche && fiche(l.fiche); const r = l.recit;
    const s = Rc.sorte([l.nom, f && f.nom, f && f.type].concat(f ? f.combat.d6.map((x) => x.nom) : []).join(' '));
    r.t = !r.arme ? null : r.fin ? Rc.horsCombat(s, r.arme, r.fin, recents()) : Rc.coup(s, r.arme, r.grave, recents());
  }
  // Un adversaire tombé sans phrase (combat ouvert avant la v1.13, par exemple) en reçoit une.
  function direTombe(et, l) { if (l.pj || !l.max || l.force > 0 || l.recit) return; l.recit = { fin: 'meurt', grave: true, arme: null }; raconter(l); }
  // Quand la colonne de droite n'est pas là (téléphone, ou fiche ouverte), la phrase se lit sous la ligne de l'adversaire.
  function sousLigne(l, cb, sel) {
    if (l.pj) return '';
    const f = l.fiche && fiche(l.fiche); let h = '';
    if (l === sel && l.recit) h += corpsRecit(l);
    if (l.id === cb.tour && debout(l)) h += f && f.combat.d6.length
      ? `<button class="btn plein" data-a="choisir" data-id="${esc(l.id)}">Son attaque au D6 ›</button>`
      : blocIssue(l, cb, null);
    return h ? `<div class="cbt-dit">${h}</div>` : '';
  }
  const voirDit = () => ['.cbt-dit', '.cb-fiche .recit'].forEach((q) => { const x = $(q); if (!x || !x.offsetParent) return; x.scrollIntoView({ block: 'nearest' }); const d = x.querySelector('.rc-dit'); if (d) d.scrollIntoView({ block: 'nearest' }); });
  const estPeur = (att) => !!att && /\b(peur|terreur|effroi)\b/.test(A.norm(att.nom + ' ' + att.effet));
  const attaqueLue = (cb) => { const l = ligneCombat(cb.sel || cb.tour); const f = l && l.fiche && fiche(l.fiche); return f && cb.d6 ? f.combat.d6.find((x) => x.n === cb.d6) : null; };
  const puces = (a, choix, actif, id, cls) => `<div class="rc-puces ${cls || ''}">${choix.map(([k, nom]) => `<button data-a="${a}" data-id="${esc(id)}" data-v="${k}" aria-pressed="${k === actif}">${nom}</button>`).join('')}</div>`;
  const phrase = (a, id, t) => `<div class="rc-dit"><p>${esc(t)}</p><button class="btn" data-a="${a}" data-id="${esc(id)}" aria-label="Une autre phrase">↻</button></div>`;
  const armes = (a, l, arme) => puces(a, Object.entries(Rc.ARMES), arme, l.id, 'armes');
  const corpsRecit = (l) => { const r = l.recit; return `<div class="lbl">${(r.fin ? 'Hors combat' : 'Le coup') + (r.t ? ', à raconter' : ' : avec quoi ?')}</div>${r.t ? phrase('recit-autre', l.id, r.t) : ''}${r.fin && r.t ? puces('recit-fin', Object.entries(Rc.FINS), r.fin, l.id) : ''}${armes('recit-arme', l, r.arme)}`; };
  const blocRecit = (l) => (l.recit ? `<div class="recit ${l.recit.fin ? 'fin' : ''}">${corpsRecit(l)}</div>` : '');
  // Ce qui arrive à la cible d'un adversaire. La nature vient de l'attaque choisie dans la fiche ; elle se corrige d'un toucher.
  const natureDe = (l, att) => (att ? Rc.nature(att.nom, att.effet, att.narration) : l.arme || null);
  const blocIssue = (l, cb, att) => { const peur = estPeur(att); const i = cb.issue && l.id === cb.sel ? cb.issue : null;
    return `<div class="lbl">Son attaque : ce qui arrive</div>${puces('issue', peur ? [['touche', 'Pris de peur'], ['esquive', 'Tient bon']] : Object.entries(Rc.ISSUES), i && i.k, l.id)}${i ? phrase('issue-autre', l.id, i.t) + (peur ? '' : armes('issue-arme', l, i.arme)) : ''}`; };
  function ecranCombat() {
    const cb = G.etat.combat; const ui = G.ui.combat || {};
    const tri = enOrdre(cb); const carteDe = ui.carte && ligneCombat(ui.carte);
    const sel = ligneCombat(cb.sel) || ligneCombat(cb.tour) || tri[0]; const s = suivant(cb);
    if (sel) direTombe(G.etat, sel);
    const lignes = tri.map((l) => {
      const joue = l.id === cb.tour && !carteDe;
      return `<div class="cbt ${l.pj ? 'pj' : ''} ${debout(l) ? '' : 'mort'} ${joue || l === carteDe ? 'tour' : ''} ${l === sel && !carteDe && !ui.ajout ? 'choisi' : ''}">
        <button class="carte-i" data-a="carte-voir" data-id="${esc(l.id)}" aria-label="Carte d'initiative de ${esc(l.nom)}">${l.carte === '' ? '–' : l.carte}</button>
        <button class="qui" data-a="choisir" data-id="${esc(l.id)}" ${joue ? 'aria-current="true"' : ''}><b>${esc(l.nom)}</b>${joue ? '<i class="joue">joue</i>' : ''}${l.pj ? etatBlesse(l.nom) : ''}${l.marques.length ? `<span>${l.marques.map(esc).join(' · ')}</span>` : ''}</button>
        ${l.pj ? '' : `<div class="force"><b>${l.force} / ${l.max}</b><button class="moins" data-a="force" data-id="${esc(l.id)}" data-d="1" aria-label="Retirer 1 Force à ${esc(l.nom)}">−</button></div>`}
      </div>${carteDe || ui.ajout ? '' : sousLigne(l, cb, sel)}`;
    }).join('');
    const c = cb.consignes;
    return `<div class="cb-tete"><button class="btn" data-a="panneau" data-p="scene">‹ Scène</button><h2><span class="mot">Combat · </span>Round ${cb.round}</h2><button class="btn" data-a="regles" data-v="combat" aria-label="Règles de combat" aria-pressed="${G.etat.cote === 'regles' && !G.etat.fiche}">${I.regles}<span class="mot"> Règles</span></button><button class="btn" data-a="ajout-voir" aria-label="Ajouter un adversaire" aria-pressed="${!!ui.ajout}">+<span class="mot"> Adversaire</span></button><button class="btn rouge" data-a="combat-fin">Terminer</button></div>
      ${c ? `<div class="cb-but">${[['but', 'But'], ['fin', 'Fin'], ['decor', 'Décor']].filter(([k]) => c[k]).map(([k, lib]) => `<div><b>${lib}</b> · ${inl(c[k])}</div>`).join('')}</div>` : ''}
      <div class="cb-corps">
        <div class="combattants defile" data-garde="combattants">${lignes}</div>
        <div class="cb-bar">${G.ui.bruits ? `<div class="coups" role="group" aria-label="Bruits de combat">${B.combat.map(boutonSon).join('')}</div>` : ''}<button class="btn or suivant" data-a="suivant" ${s ? '' : 'disabled'}><span>${s && s.l.id === cb.tour ? 'Round ' + (cb.round + 1) : (cb.tour ? 'Suivant' : 'Commencer') + (s ? ' : ' + esc(s.l.nom) : '')} ›</span></button><button class="btn" data-a="bruits" aria-expanded="${G.ui.bruits}">Bruits ${G.ui.bruits ? '▾' : '▴'}</button></div>
        <div class="cb-cote ${G.ui.combat ? 'ouvert' : ''}"><div class="cb-fiche defile" data-garde="cb:${esc(carteDe ? 'carte' : ui.ajout ? 'ajout' : sel ? sel.id : '')}">${carteDe ? grilleCartes(carteDe) : ui.ajout ? `<div class="cb-nom"><h3>Ajouter</h3><button class="btn" data-a="cb-fermer">Fermer</button></div>${choixAdversaires('combat-ajouter')}` : sel ? ficheCombat(sel, cb) : ''}</div>
          ${carteDe || ui.ajout || !sel ? '' : `<div class="marques defile" data-garde="cbm:${esc(sel.id)}">${marquesDe(sel)}</div>`}</div>
      </div>`;
  }
  function marquesDe(l) {
    const toutes = MARQUES.concat(l.marques.filter((m) => !MARQUES.includes(m)));
    return toutes.map((m) => `<button class="marque" data-a="marque" data-id="${esc(l.id)}" data-m="${esc(m)}" aria-pressed="${l.marques.includes(m)}">${esc(m)}</button>`).join('') +
      (G.ui.marqueLibre === l.id ? `<input class="champ" data-a="marque-libre" data-id="${esc(l.id)}" placeholder="ex. loup" aria-label="Marqueur libre"><button class="marque" data-a="marque-ok" data-id="${esc(l.id)}">OK</button>` : `<button class="marque" data-a="marque-ouvrir" data-id="${esc(l.id)}">autre…</button>`) +
      (l.pj ? '' : `<button class="marque" data-a="retirer" data-id="${esc(l.id)}" aria-label="Retirer ${esc(l.nom)} du combat">retirer</button>`);
  }
  // Une carte déjà donnée reste possible : à plus de dix combattants, il faut en partager.
  function grilleCartes(l) {
    const cb = G.etat.combat; const prises = cb.lignes.filter((x) => x !== l && x.carte !== '').map((x) => +x.carte);
    const groupe = l.pj ? [] : cb.lignes.filter((x) => x.base === l.base && x.carte === '');
    return `<div class="cb-nom"><h3>Carte : ${esc(l.nom)}</h3><button class="btn" data-a="cb-fermer">Plus tard</button></div>
      <div class="cartes">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<button data-a="carte" data-n="${n}" class="${prises.includes(n) ? 'prise' : ''}" aria-pressed="${+l.carte === n}" ${prises.includes(n) ? `aria-label="${n}, déjà donnée"` : ''}>${n}</button>`).join('')}</div>
      ${groupe.length > 1 ? `<button class="btn plein" data-a="carte-groupe" aria-pressed="${!!G.ui.combat.groupe}">Une seule carte pour les ${groupe.length} « ${esc(l.base)} »</button>` : ''}
      ${l.carte !== '' ? '<button class="btn plein" data-a="carte" data-n="">Reprendre sa carte</button>' : ''}`;
  }
  function ficheCombat(l, cb) {
    const six = (a, cls) => `<div class="${cls}">${[1, 2, 3, 4, 5, 6].map((n) => `<button data-a="${a}" data-id="${esc(l.id)}" data-n="${n}" data-d="${n}" ${a === 'd6' ? `aria-pressed="${cb.d6 === n}"` : `aria-label="${n} dégâts"`}>${n}</button>`).join('')}</div>`;
    const f = l.fiche && fiche(l.fiche); const att = f && cb.d6 ? f.combat.d6.find((x) => x.n === cb.d6) : null;
    const fermer = '<button class="btn tel" data-a="cb-fermer">Fermer</button>';
    if (l.pj) return `<div class="cb-nom"><h3>${esc(l.nom)}</h3>${fermer}</div>${G.etat.joueurs[l.nom] ? `<p>${esc(G.etat.joueurs[l.nom])}</p>` : ''}<div class="duo bl-zero">${[['Force', 'plaies'], ['Esprit', 'psychiques']].map(([t, ty]) => `<button class="btn rouge" data-a="bl-neuve" data-n="${esc(l.nom)}" data-t="${ty}">${t} à 0</button>`).join('')}</div>${blessuresDe(l.nom).map((b) => ligneBlessure(b)).join('') || '<p class="petit">Aucune blessure critique.</p>'}`;
    return `<div class="cb-nom"><h3>${esc(l.nom)}</h3>${f ? `<button class="btn" data-a="fiche" data-id="${esc(f.id)}">Sa fiche</button>` : ''}${fermer}</div>
      <div class="cb-stats"><span>Force <b>${l.force} / ${l.max}</b></span><button class="btn" data-a="force" data-id="${esc(l.id)}" data-d="-1" aria-label="Rendre 1 Force à ${esc(l.nom)}">+1</button>${l.prot != null ? `<span class="prot">Protection <b>${l.prot}</b>${l.naturelle ? '<small> ne s\'use pas</small>' : ''}</span>${l.naturelle || !l.prot ? '' : `<button class="btn" data-a="usure" data-id="${esc(l.id)}" aria-label="User la protection de 1">S'use</button>`}` : ''}</div>
      ${debout(l) ? `<div class="lbl">Dégâts reçus, en une fois</div>${six('force', 'd6 degats')}` : ''}
      ${blocRecit(l)}
      ${debout(l) && f && f.combat.d6.length ? `<div class="lbl">Attaque : lance un D6, touche le résultat</div>${six('d6', 'd6 jet')}
        ${att ? `<div class="attaque"><b>${inl(att.nom)}</b><div class="eff">${inl(att.effet)}</div>${att.narration ? `<div class="nar">${inl(att.narration)}</div>` : ''}</div>` : ''}` : ''}
      ${debout(l) ? blocIssue(l, cb, att) : ''}
      ${f && /monstre|creature/.test(A.norm(f.type || '')) ? '<button class="btn plein" data-a="regles" data-v="monstres">Règles des monstres</button>' : ''}`;
  }
  function choixAdversaires(action) {
    const options = Object.values(G.ep.fiches).filter((f) => f.combat.force != null || f.combat.d6.length).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    const opts = [];
    options.forEach((f) => { (f.combat.types.length > 1 ? f.combat.types : [null]).forEach((t) => opts.push(`<option value="${esc(f.id + '|' + (t ? t.nom : ''))}">${esc(f.nom + (t ? ' · ' + t.nom : ''))}</option>`)); });
    if (!opts.length) return '<p class="petit">Aucune fiche avec des stats de combat dans cet épisode.</p>';
    return `<div class="ajout"><select data-a="ajout-fiche" aria-label="Adversaire">${opts.join('')}</select>
      <select data-a="ajout-n" aria-label="Nombre">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 16].map((n) => `<option ${G.ui.ajout.n === n ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <button class="btn or" data-a="${action}">${action === 'combat-creer' ? 'Ouvrir le combat' : 'Ajouter'}</button></div>`;
  }

  function tablesRencontre() {
    const tables = G.ep.tables;
    const ep = tables.filter((t) => t.episode && A.norm(t.episode).includes(A.norm(G.ep.episode).replace(/^episode\s*/, '')));
    return { ep, terrain: tables.filter((t) => !ep.includes(t)) };
  }
  // La table de l'épisode d'abord, sinon celle du terrain où marche le groupe, sinon la première ; null : ce terrain n'a pas de table.
  function tableRencontre() {
    const r = G.etat.rencontre; const { ep, terrain } = tablesRencontre(); const toutes = ep.concat(terrain);
    const choisie = toutes.find((t) => t.id === r.table); if (choisie) return choisie;
    if (ep.length) return ep[0];
    const ici = terrain.find((t) => V.terrainDe(t.terrain) === G.camp.voyage.terrain);
    return ici || (r.voyage ? null : terrain[0] || null);
  }
  const cleRencontre = (l) => A.norm(sansMarques(l.titre));
  const dejaTiree = (l) => (l.rien ? null : G.camp.rencontres[cleRencontre(l)]);
  function panneauRencontre(retour) {
    return retour + `<h2>Rencontre aléatoire</h2><p>Cet épisode n'a pas de table de rencontres, ni de table de terrain.</p><p class="petit">Pour en avoir : une note « Rencontres par terrain » avec un titre par terrain, et dessous un tableau (D66, Rencontre, À lire, Pour toi, Combat). Range-la dans ton coffre et réimporte l'épisode.</p><div class="encadre">${choixAdversaires('combat-creer')}</div>`;
  }
  // Toute la table à l'écran, puis la rencontre touchée à sa place.
  function ecranRencontre() {
    const r = G.etat.rencontre; const { ep, terrain } = tablesRencontre(); const t = tableRencontre();
    const l = t && r.choix != null ? t.lignes[r.choix] : null;
    const option = (x) => `<option value="${esc(x.id)}" ${x === t ? 'selected' : ''}>${esc(x.nom)}</option>`;
    const tete = `<div class="re-tete">${l ? '<button class="btn" data-a="r-table-voir">‹ Table</button>' : r.voyage ? '<button class="btn" data-a="panneau" data-p="voyage">‹ Voyage</button>' : '<button class="btn" data-a="panneau" data-p="scene">‹ Scène</button>'}
      <h2>${r.voyage ? 'Jour ' + G.camp.voyage.jour + ', ' + V.QUARTS[G.camp.voyage.q].toLowerCase() : 'Rencontre'}</h2>
      ${ep.length ? `<button class="btn" data-a="r-episode" aria-pressed="${ep.includes(t)}">Épisode</button>` : ''}
      ${terrain.length || ep.length > 1 ? `<select class="champ ${t && !ep.includes(t) ? 'on' : ''}" data-a="r-table" aria-label="Table de rencontres">${!t || ep.includes(t) ? '<option value="">Terrain…</option>' : ''}${terrain.map(option).join('')}${ep.length > 1 ? `<optgroup label="Épisode">${ep.map(option).join('')}</optgroup>` : ''}</select>` : ''}</div>`;
    if (!t) return tete + `<div class="encadre"><p>Pas de table pour ce terrain : ${esc(V.TERRAINS[G.camp.voyage.terrain][0])}.</p><p class="petit">Choisis-en une autre en haut, ou complète ta note « Rencontres par terrain » et réimporte l'épisode.</p></div>`;
    return tete + (l ? carteRencontre(l) : listeRencontres(t));
  }
  function listeRencontres(t) {
    const rang = (l, i) => { const d = dejaTiree(l); return `<button class="re-ligne ${d ? 'tiree' : ''}" data-a="r-choix" data-i="${i}"><span class="n">${esc(l.de)}</span><span class="t">${esc(sansMarques(l.titre))}</span>${d ? `<small>${esc(d.q)} ✓</small>` : ''}${l.groupes.length ? I.epee : ''}</button>`; };
    const rangs = t.lignes.map(rang); const m = rangs.length > 8 ? Math.ceil((rangs.length + 3) / 2) : rangs.length;
    const max = Math.max(...(t.lignes.flatMap((l) => l.de.match(/\d+/g) || []).map(Number)));
    return `<div class="re-corps re-table"><div class="defile" data-garde="re-gauche">${rangs.slice(0, m).join('')}</div><div class="defile" data-garde="re-droite">${rangs.slice(m).join('')}</div>
      <div class="re-aide"><p>Lance un D${max}, puis touche la ligne.</p><p>Pointillés et ✓ : déjà tirée.</p>${t.lignes.some((l) => l.groupes.length) ? `<p>${I.epee} Combat possible.</p>` : ''}${t.vides ? `<p>${pl(t.vides, 'ligne')} encore ${t.vides > 1 ? 'vides' : 'vide'} dans ta note.</p>` : ''}</div></div>`;
  }
  const nomGroupe = (g) => { const f = G.ep.index[A.norm(g.fiche)]; return g.nombre + ' × ' + (f ? fiche(f).nom : g.fiche); };
  function carteRencontre(l) {
    const r = G.etat.rencontre; const deja = !r.note && dejaTiree(l); const retour = r.voyage ? ['voyage', 'Retour au voyage'] : ['scene', 'Retour à la scène'];
    const sortir = `<button class="btn or" data-a="panneau" data-p="${retour[0]}">${retour[1]} ›</button>`;
    if (l.rien) return `<div class="re-corps re-carte"><div class="re-texte vide"><h3>${esc(sansMarques(l.titre))}</h3>${l.lire || l.note ? `<p>${inl(l.lire || l.note)}</p>` : '<p>Le temps passe sans rencontre.</p>'}</div><div class="re-bas">${sortir}</div></div>`;
    const absents = l.groupes.filter((g) => !G.ep.index[A.norm(g.fiche)]);
    const bloque = deja && !r.suite ? 'disabled' : '';
    const g = r.voyage ? V.qui(G.camp.voyage, G.etat.pj, 'garder')[0] : null;
    const garde = !l.groupes.length ? '' : `<div class="re-garde">${r.garde ? `<b>${r.garde === 'ok' ? 'Danger vu à temps.' : 'Personne n\'a rien vu.'}</b><p>${esc(r.garde === 'ok' ? V.REUSSI.garder.replace(/^[^:]*: l/, 'L') : V.RATE.garder)}</p><button class="btn" data-a="r-garde" data-v="">Changer</button>`
      : r.voyage && !g ? `<b>Personne ne monte la garde</b><p>${esc(V.RATE.garder)}</p>`
        : `<b>${g ? esc(g) + ' monte la garde' : 'Quelqu\'un monte la garde ?'}</b><p>Perception, avant de lire le texte.</p><div class="duo"><button class="btn vert" data-a="r-garde" data-v="ok">Réussi</button><button class="btn rouge" data-a="r-garde" data-v="non">Raté</button></div>`}</div>`;
    const choix = [['suite', 'La suite', 'les mêmes reviennent'], ['variante', 'Une variante', 'même idée, autre visage']].map(([k, a, b]) => `<button class="btn" data-a="r-suite" data-v="${k}" aria-pressed="${r.suite === k}">${a}<small>${b}</small></button>`).join('');
    const combat = !l.groupes.length || absents.length === l.groupes.length ? '' : G.etat.combat
      ? '<button class="btn rouge" data-a="panneau" data-p="combat"><span>Combat en cours<small>finis-le d\'abord</small></span></button>'
      : `<button class="btn rouge" data-a="r-combat" ${bloque}><span>Ouvrir le combat<small>${esc(l.groupes.filter((x) => !absents.includes(x)).map(nomGroupe).join(', '))}</small></span></button>`;
    return `<div class="re-corps re-carte">${garde}<div class="re-texte defile" data-garde="re-texte">
      ${r.note ? `<div class="re-fait"><span>${esc(r.note.t)}</span><button class="btn" data-a="r-annuler">Annuler</button></div>` : deja ? `<div class="re-deja"><b>Déjà tirée</b> : ${esc(deja.q + ', ' + deja.o)}.<div>${choix}<button class="btn" data-a="r-table-voir">Relancer<small>on oublie ce jet</small></button></div></div>` : ''}
      <h3><span>${esc(l.de)}</span> ${inl(l.titre)}</h3>${l.lire ? `<p class="lire">${inl(l.lire)}</p>` : ''}${l.note ? `<p><b>Pour toi</b> : ${inl(l.note)}</p>` : ''}${absents.length ? `<p class="petit">Fiche absente de l'épisode : ${esc(absents.map((x) => x.fiche).join(', '))}.</p>` : ''}</div>
      <div class="re-bas">${r.note ? sortir : (combat ? `<button class="btn sec" data-a="r-jouer" ${bloque}>On la joue sans combat</button>${combat}` : `<button class="btn or" data-a="r-jouer" ${bloque}>On la joue ›</button>`)}</div></div>`;
  }
  // Jouée : marquée tirée pour toute la campagne, et notée au journal. « Relancer » ne marque rien.
  function jouerRencontre(et, combat) {
    const r = et.rencontre; const t = tableRencontre(); const l = t.lignes[r.choix]; const k = cleRencontre(l); const avant = G.camp.rencontres[k] || null;
    if (avant && !r.suite) return false;
    const cle = 'rencontre:' + Date.now(); const jour = new Date();
    G.camp.rencontres[k] = { q: r.voyage ? 'jour ' + G.camp.voyage.jour : jour.getDate() + '/' + String(jour.getMonth() + 1).padStart(2, '0'), o: t.nom };
    noter('Rencontre', t.nom + ' · ' + sansMarques(l.titre) + (avant ? ' (' + (r.suite === 'suite' ? 'la suite' : 'variante') + ')' : '') + (combat ? ' · combat' : ''), cle);
    r.note = { k, cle, avant, t: combat ? 'Combat ouvert, rencontre notée au journal.' : 'Notée au journal.' };
    return l;
  }

  // ---------- Voyage : à gauche le groupe et « Quart suivant », à droite le PJ choisi ----------
  // L'état vit dans la campagne : le jour, le Quart et les réserves passent d'un épisode à l'autre.
  function faireVoyage(fn) { faire((et) => { const v = G.camp.voyage; V.completer(v, et.pj); fn(v, et.pj); }); }
  const cleIncident = (v, n) => 'voyage:' + v.jour + ':' + v.q + ':' + n;
  function oublierIncident(v, n) { G.etat.journal = G.etat.journal.filter((l) => l.cle !== cleIncident(v, n)); }
  const deTexte = (d) => (d == null ? '?' : d ? 'd' + d : 'vide');
  const ASTRE = [
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-label="obscurité"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-label="lumière"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.7 1.7M17.3 17.3 19 19M19 5l-1.7 1.7M6.700 17.3 5 19"/></svg>',
  ];
  function ecranVoyage() {
    const v = V.completer(G.camp.voyage, G.etat.pj); const noms = G.etat.pj;
    if (v.fin) return finDeJournee(v, noms);
    const liste = (a, l, cur, nom) => `<select class="champ" data-a="${a}" aria-label="${nom}">${l.map(([k, t]) => `<option value="${k}" ${String(k) === String(cur) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
    const tete = `<div class="vo-tete"><button class="btn" data-a="panneau" data-p="scene">‹ Scène</button>
      ${Cal.regle(G.camp.cal) ? `<button class="btn vo-date" data-a="cal-aller">Jour ${v.jour} · ${V.SAISONS[v.saison][0]}</button>` : `<label class="vo-jour">Jour <input class="champ" type="number" inputmode="numeric" min="1" value="${v.jour}" data-a="vo-jour" aria-label="Jour de voyage"></label>
      ${liste('vo-saison', V.SAISONS.map((s, i) => [i, s[0]]), v.saison, 'Saison')}`}${liste('vo-terrain', Object.keys(V.TERRAINS).map((k) => [k, V.TERRAINS[k][0]]), v.terrain, 'Terrain')}
      <button class="btn" data-a="vo-cheval" aria-pressed="${v.cheval}">${v.cheval ? 'À cheval' : 'À pied'}</button></div>
      <div class="vo-quarts" role="group" aria-label="Quart de jour">${V.QUARTS.map((q, i) => `<button data-a="vo-quart" data-v="${i}" class="${i < v.q ? 'passe' : ''}" aria-pressed="${i === v.q}">${ASTRE[V.SAISONS[v.saison][1][i]]}<span>${q}</span></button>`).join('')}</div>`;
    if (!noms.length) return tete + `<div class="encadre"><p>Le tableau suit chaque PJ : ajoute d'abord les noms du groupe.</p><button class="btn or" data-a="outil" data-p="persos">Ouvrir Persos</button></div>`;
    if (!noms.includes(G.ui.voy.qui)) G.ui.voy.qui = noms[0];
    const b = V.bilan(v, noms);
    const ligne = (n) => {
      const p = v.pj[n]; const j = V.jet(v, noms, n);
      return `<button class="vo-pj" data-a="vo-pj" data-n="${esc(n)}" aria-pressed="${n === G.ui.voy.qui}"><span class="vo-qui"><b>${esc(n)}</b><small>Nourriture ${deTexte(p.no)} · Eau ${deTexte(p.ea)}${p.e.length ? ` <i>${p.e.join(', ')}</i>` : ''}</small></span>
        <span class="vo-act">${V.nomActivite(v, p.a)}<small class="${p.r || ''}">${p.r === 'ok' ? 'réussi' : p.r === 'non' ? 'raté' : j ? j.c + ' ' + V.signe(j.total) : p.a === 'camp' ? 'aide' : 'pas de jet'}</small></span></button>`;
    };
    const tire = v.tirages.includes(v.q) || (!b.avance && v.tirages.length);
    return tete + `<div class="vo-corps">
      <div class="vo-groupe defile" data-garde="vo-groupe">${noms.map(ligne).join('')}<div class="vo-info ${b.alerte ? 'alerte' : ''}">${b.lignes.map((l) => `<p>${esc(l)}</p>`).join('')}</div>${alertesBlessures()}</div>
      <div class="vo-bas"><button class="btn" data-a="vo-rencontre"><span>Rencontre<small>${tire ? 'déjà tirée ✓' : b.avance ? '1 tirage ce Quart' : '1 tirage par jour'}</small></span></button><button class="btn or" data-a="vo-suivant"><span>${v.q < 3 ? 'Quart suivant : ' + V.QUARTS[v.q + 1] : 'Finir la journée'}&nbsp;›</span></button></div>
      <div class="vo-cote defile ${G.ui.voy.reserves ? 'reserves' : ''} ${G.ui.voy.ouvert ? 'ouvert' : ''}" data-garde="vo-cote">${G.ui.voy.reserves ? reservesVoyage(v, G.ui.voy.qui) : quartVoyage(v, noms, G.ui.voy.qui)}</div></div>`;
  }
  const ongletsVoyage = (n) => `<div class="vo-nom"><h3>${esc(n)}</h3>${[['0', 'Ce Quart'], ['1', 'Réserves et états']].map(([k, t]) => `<button class="btn" data-a="vo-page" data-v="${k}" aria-pressed="${G.ui.voy.reserves === (k === '1')}">${t}</button>`).join('')}<button class="btn tel" data-a="vo-fermer" aria-label="Fermer">✕</button></div>`;
  function quartVoyage(v, noms, n) {
    const p = v.pj[n]; const j = V.jet(v, noms, n); const tous = V.TOUS[p.a] && noms.length > 1 && noms.some((x) => v.pj[x].a !== p.a && !(p.a === 'marcher' && V.enMarche(v, v.pj[x].a)) && !(['camp', 'reposer', 'dormir'].includes(p.a) && v.pj[x].a === 'garder'));
    const grille = p.r === 'non' && j && j.table ? '' : `<div class="vo-grille">${Object.keys(V.ACTIVITES).map((a) => `<button class="btn" data-a="vo-activite" data-n="${esc(n)}" data-v="${a}" aria-pressed="${p.a === a}">${V.nomActivite(v, a)}</button>`).join('')}</div>`;
    const pourTous = tous ? `<button class="btn plein" data-a="vo-tous" data-v="${p.a}">${V.TOUS[p.a]}</button>` : '';
    if (!j) return ongletsVoyage(n) + `<p class="vo-note">${esc(V.pourquoiPasDeJet(v, noms, n))}</p>` + (p.a === 'camp' ? `<button class="btn plein" data-a="vo-lance" data-n="${esc(n)}">C'est ${esc(n)} qui lance</button>` : '') + pourTous + grille;
    const b = (a, val, cls, t) => `<button class="btn ${cls}" data-a="${a}" data-n="${esc(n)}" data-v="${val}">${t}</button>`;
    const changer = b('vo-jet', '', '', 'Changer');
    let suite;
    if (!p.r) suite = `<div class="duo">${b('vo-jet', 'ok', 'vert', 'Réussi')}${b('vo-jet', 'non', 'rouge', 'Raté')}</div>`;
    else if (p.r === 'ok') suite = `<p><b class="ok">Réussi.</b> ${esc(V.REUSSI[p.a])}</p><div class="duo">${p.a === 'provisions' ? '<button class="btn vert" data-a="vo-eau">Eau : tout le monde à d12</button>' : ''}${changer}</div>`;
    else if (!j.table) suite = `<p><b class="non">Raté.</b> ${esc(V.RATE[p.a])}</p>${changer}`;
    else suite = incidentVoyage(j, p, b, changer);
    return ongletsVoyage(n) + `<div class="vo-jet"><div class="q">${esc(n)} : ${j.c} ${V.signe(j.total)}</div><div class="m">${esc(j.mods.map(([l, m]) => l + ' ' + V.signe(m)).concat(j.note).join(' · '))}</div>${suite}</div>${pourTous}${grille}`;
  }
  // Raté : l'incident se lit dans les notes du meneur. Sans table, l'appli dit où la trouver.
  function incidentVoyage(j, p, b, changer) {
    const [nom, page] = V.TABLES[j.table]; const t = G.ep.incidents[j.table]; const secret = j.table === 'camp' ? ' Lance en secret, tu le déclenches quand tu veux.' : '';
    if (!t) return `<p><b class="non">Raté : un incident arrive.</b>${secret} La table « ${nom} » n'est pas dans tes notes. Elle est dans le Manuel du joueur, ${page}.</p>${changer}`;
    const fini = p.inc && (j.de !== 66 || p.inc > 10);
    if (!fini) return `<p><b class="non">Raté : un incident arrive.</b>${secret} ${j.de === 66 ? (p.inc ? `Dizaine : ${p.inc}. Touche le dé des unités.` : 'Lance un D66, touche le dé des dizaines.') : 'Lance un D6, touche le résultat.'}</p><div class="vo-d6">${[1, 2, 3, 4, 5, 6].map((d) => b('vo-de', d, '', d)).join('')}</div>${changer}`;
    const l = V.ligne(t, p.inc);
    return `<p class="vo-incident"><b class="non">${p.inc}${l ? ' · ' + inl(l.nom) : ''}</b> ${l ? inl(l.texte) : 'Ta table n\'a pas de ligne pour ce résultat.'}</p><div class="duo">${b('vo-de', 0, '', 'Autre résultat')}${changer}</div>`;
  }
  function reservesVoyage(v, n) {
    const p = v.pj[n];
    const des = (k, t) => `<div class="vo-res"><span>${t}</span>${V.DES.map((d) => `<button class="btn" data-a="vo-reserve" data-n="${esc(n)}" data-k="${k}" data-v="${d}" aria-pressed="${p[k] === d}">${d ? 'd' + d : 'Vide'}</button>`).join('')}</div>`;
    return ongletsVoyage(n) + `<div class="vo-suivi"><div class="vo-lots">${des('no', 'Nourriture')}${des('ea', 'Eau')}</div><div class="vo-etats">${Object.keys(V.ETATS).map((e) => `<button class="btn" data-a="vo-etat" data-n="${esc(n)}" data-v="${e}" aria-pressed="${p.e.includes(e)}">${e}</button>`).join('')}</div><div class="vo-effets">${p.e.map((e) => `<p class="vo-note"><b class="non">${e}.</b> ${esc(V.ETATS[e])}</p>`).join('') || '<p class="vo-note">Un lot de plus fait monter le dé d\'un cran, jusqu\'à d12.</p>'}</div></div>`;
  }
  function finDeJournee(v, noms) {
    const cel = (n, k, e) => {
      const p = v.pj[n]; const avant = v.fin[n + '|' + k]; const b = (cls, t) => `<button class="btn ${cls}" data-a="vo-baisse" data-n="${esc(n)}" data-k="${k}">${t}</button>`;
      if (p[k] == null) return `<div class="c"><b>?</b><button class="btn" data-a="vo-regler" data-n="${esc(n)}">Régler</button></div>`;
      if (avant === 'mange') return `<div class="c fait"><b>${k === 'no' ? 'A mangé' : 'A bu'}</b>${b('', 'Annuler')}</div>`;
      if (avant != null) return `<div class="c fait"><b>${p[k] ? 'd' + p[k] : 'Vide'}</b>${b('', 'Annuler')}</div>`;
      return p[k] ? `<div class="c"><b>d${p[k]}</b>${b('rouge', 'Baisse')}</div>` : `<div class="c vide"><b>${e}</b>${b('', k === 'no' ? 'A mangé' : 'A bu')}</div>`;
    };
    const chaque = noms.map((n) => { const l = v.pj[n].e.filter((e) => V.PAR_JOUR[e]).map((e) => V.PAR_JOUR[e] + ' (' + e + ')'); return l.length ? n + ' : ' + l.join(', ') : ''; }).filter(Boolean);
    return `<div class="vo-tete"><button class="btn" data-a="vo-retour">‹ Voyage</button><h2>Fin du jour ${v.jour}</h2></div>
      <div class="vo-fin"><div class="defile" data-garde="vo-fin"><p>Chacun lance son dé de nourriture et son dé d'eau. Sur 1 ou 2, touche « Baisse ».</p>
      <div class="vo-table"><span></span><span>Nourriture</span><span>Eau</span><span>Sommeil</span>${noms.map((n) => `<b class="n">${esc(n)}</b>${cel(n, 'no', 'Affamé')}${cel(n, 'ea', 'Assoiffé')}<div class="c ${v.dormi[n] ? '' : 'vide'}"><b>${v.dormi[n] ? 'A dormi' : 'Épuisé'}</b><button class="btn" data-a="vo-dormi" data-n="${esc(n)}">${v.dormi[n] ? 'Annuler' : 'A dormi'}</button></div>`).join('')}</div>
      ${chaque.length ? `<div class="vo-info alerte"><p><b>À appliquer aujourd'hui</b></p>${chaque.map((l) => `<p>${esc(l)}</p>`).join('')}</div>` : ''}</div>
      <div class="vo-bas"><button class="btn or" data-a="vo-jour-suivant"><span>Jour ${v.jour + 1} ›</span></button></div></div>`;
  }

  const AMB5 = [['calme', 'Calme', '#8fc0e0', 'calme'], ['tension', 'Tension', '#e8b84a', 'tension'], ['combat', 'Combat', '#ee7b6c', 'combatamb'], ['mystere', 'Mystère', '#b9a0ec', 'mystere'], ['taverne', 'Taverne', '#e0a066', 'taverne']];
  // Une playlist YouTube par ambiance, réglée une fois pour toute la campagne : camp.playlists[ambiance] = le lien collé.
  function maPlaylist(cle) { const t = (G.camp.playlists || {})[cle]; const video = A.idYoutube(t || ''); const liste = A.idListe(t || ''); return video || liste ? { video: video || undefined, liste: liste || undefined, amb: cle } : null; }
  const etatPlaylist = (cle) => { const t = (G.camp.playlists || {})[cle]; const m = maPlaylist(cle); return !t ? '' : !m ? 'Ce lien ne vient pas de YouTube.' : !m.liste ? 'Une seule vidéo, pas une playlist.' : m.video ? 'Prête.' : 'Prête. YouTube s\'ouvrira sur la playlist, à lancer d\'un toucher.'; };
  function panneauMusiques(retour) {
    const cur = G.musique.courant || {};
    const prevus = [];
    G.ep.scenes.forEach((s) => s.blocs.forEach(function f(b) { if (b.t === 'musique') b.items.forEach((x) => { if (x.video && !prevus.some((p) => p.video === x.video)) prevus.push(Object.assign({ scene: s.num }, x)); }); if (b.blocs) b.blocs.forEach(f); }));
    const morceau = (m, sous) => `<button class="morceau" data-a="jouer" data-v="${esc(m.video)}" data-t="${esc(m.titre)}" data-d="${m.debut || 0}" aria-pressed="${cur.video === m.video}"><b>${esc(m.titre)}</b><span>${sous}</span></button>`;
    const res = G.ep.reserve.map((r) => `<h3>${esc(r.nom)}</h3>
      <div class="morceaux">${r.pioche ? `<button class="morceau" data-a="jouer-pioche" data-cle="${esc(r.cle)}" aria-pressed="${cur.liste === r.pioche.liste}"><b>Pioche · ${esc(r.pioche.titre)}</b><span>Playlist entière</span></button>` : ''}
      ${r.morceaux.map((m) => morceau(m, esc(m.pour || ''))).join('')}</div>`).join('');
    return retour + `<h2>Mes playlists</h2>
      <p class="petit">Une playlist YouTube par ambiance, pour tous les épisodes. Dans YouTube, ouvre la première vidéo de la playlist, copie son lien et colle-le ici.</p>
      <div class="playlists">${AMB5.map(([cle, lib, c, ic]) => `<label style="--c:${c}">${I[ic]}<b>${lib}</b><input class="champ" data-a="playlist" data-cle="${cle}" value="${esc((G.camp.playlists || {})[cle] || '')}" placeholder="Colle le lien ici" inputmode="url" autocomplete="off" aria-label="Playlist ${lib}"><small data-pl="${cle}">${esc(etatPlaylist(cle))}</small></label>`).join('')}</div>
      ${prevus.length ? `<h3>Prévus dans l'épisode</h3><div class="morceaux">${prevus.map((m) => morceau(m, 'Scène ' + m.scene + (m.moment ? ' · ' + esc(m.moment) : ''))).join('')}</div>` : ''}
      ${res}`;
  }

  function panneauJournal(retour) {
    return retour + `<div class="cal-notes"><div class="ajout"><input id="note-rapide" class="champ" style="flex:1" data-a="note" placeholder="Note rapide, ex. ils ont promis de revenir" aria-label="Note rapide" enterkeyhint="done"><button class="btn or" data-a="ajouter-note">Ajouter</button><button class="btn" data-a="note-tenir">À tenir</button></div>
      ${seancePassee() ? '<button class="btn" data-a="prec-ouvrir">Précédemment : la dernière séance</button>' : ''}</div>` + pageChronique();
  }

  // ---------- Calendrier : la roue de l'année, ce qui vient, et les journaux de tous les épisodes à la suite (js/calendrier.js) ----------
  // Une seule date : le jour du voyage. camp.cal dit où il tombe dans l'année ; la saison du voyage suit.
  const jourDuJeu = () => (G.camp && Cal.regle(G.camp.cal) ? G.camp.voyage.jour : undefined);
  function calerSaison() { const c = G.camp; if (c && c.cal && Cal.regle(c.cal)) c.voyage.saison = Cal.date(c.cal, c.voyage.jour).saison; }
  const aVenir = (a, b) => Cal.venir(G.camp.cal, G.camp.blessures, G.camp.voyage.jour, a, b);
  // Hors séance, ce qui arrive va dans camp.entre : aucun épisode n'est ouvert.
  function noterTemps(k, t) { if (G.ecran === 'seance') noter(k, t); else { const m = Date.now(); G.camp.entre.push({ h: hhmm(m), k, t, s: new Date(m).setHours(0, 0, 0, 0), j: jourDuJeu() }); } }
  function noterJour() { const j = G.camp.voyage.jour; if (!Cal.regle(G.camp.cal)) return; Cal.venir(G.camp.cal, [], j, j, j).forEach((e) => noterTemps(e.k, e.t)); }
  // Jour après jour, pour que chaque ligne du journal porte le bon jour. Les réserves et les états des PJ ne bougent pas : le voyage est en pause.
  function passerJours(n) {
    const v = G.camp.voyage; const de = v.jour;
    const vus = aVenir(de, de + n).filter((e) => e.j > de || e.k === 'Danger');
    noterTemps('Temps', n > 1 ? n + ' jours passent' : 'Un jour passe');
    for (let i = 0; i < n; i++) { v.jour++; passerTemps(24); noterJour(); }
    Object.assign(v, { q: 0, marches: 0, camp: false, fin: null, dormi: {}, marche: {}, tirages: [] });
    Object.values(v.pj).forEach((p) => { p.r = null; p.inc = null; });
    G.ui.cal.res = { n, vus }; G.ui.cal.vue = ''; G.ui.cal.sel = null;
  }
  const ongletsAccueil = () => [['calendrier', 'Calendrier'], ['journal', 'Journal'], ['campagne', 'Campagne']].map(([k, t]) => `<button class="btn" data-a="cal-page" data-v="${k}" aria-pressed="${G.ui.cal.page === k}">${t}</button>`).join('');
  const pageAccueilCampagne = () => ({ calendrier: pageCalendrier, journal: pageChronique }[G.ui.cal.page] || pageCampagne)();
  const pasAPas = (a, t, moins) => `<div class="cal-pas"><button class="btn" data-a="${a}" data-d="-1" ${moins ? '' : 'disabled'} aria-label="Un de moins">−</button><b>${t}</b><button class="btn" data-a="${a}" data-d="1" aria-label="Un de plus">+</button></div>`;
  function pageCalendrier() {
    const cal = G.camp.cal; const u = G.ui.cal; const j = G.camp.voyage.jour; const regle = Cal.regle(cal);
    const marques = regle ? aVenir(j + 1, j + 300).filter((e) => e.k !== 'Fête').map((e) => e.j) : [];
    const vue = !regle || u.vue === 'date' ? reglerDate() : u.vue === 'temps' ? choisirTemps() : u.vue === 'ech' ? choisirEcheance() : calAujourdhui();
    return `<div class="cal ${!regle || u.vue ? 'choix' : ''}"><div>${Cal.roue(cal, j, marques, esc)}</div><div class="cal-cote" data-garde="cal">${vue}</div></div>`;
  }
  function calAujourdhui() {
    const cal = G.camp.cal; const u = G.ui.cal; const j = G.camp.voyage.jour; const res = u.res;
    return `<h2>Aujourd'hui, jour ${j} de la campagne</h2><p>${esc(Cal.phrase(cal, j))}.</p>
      ${res ? `<div class="message ok" role="status"><p><b>${res.n > 1 ? res.n + ' jours ont passé.' : 'Un jour a passé.'}</b>${res.vus.length ? ' ' + res.vus.map((e) => esc(e.k === 'Danger' ? e.t + ' (délai écoulé, à toi de trancher)' : e.k === 'Guérison' ? e.t + ' (guérie)' : e.t)).join(' · ') : ' Rien de prévu n\'est arrivé.'}</p>${G.ecran === 'seance' ? '<button class="btn" data-a="annuler">Annuler</button>' : ''}</div>` : ''}
      <div class="duo"><button class="btn or" data-a="cal-vue" data-v="temps">Passer du temps</button><button class="btn" data-a="cal-vue" data-v="ech">+ Échéance</button></div>
      <h2>À venir</h2>${aVenir(j, j + 200).map((e) => ligneVenir(e, j)).join('')}
      <button class="btn cal-regler" data-a="cal-vue" data-v="date">Régler la date</button>`;
  }
  const genre = (e) => ({ 'Échéance': 'Échéance, jour ' + e.j, 'Guérison': 'Guérison, jour ' + e.j, Danger: e.fini ? 'Délai écoulé, à toi de trancher' : 'Avant la mort' }[e.k] || 'Fête, jour ' + e.j);
  const corpsVenir = (e, j) => `<i>${Cal.dans(e.j - j)}</i><span>${e.k === 'Fête' ? `<b>${esc(e.t)}</b>` : esc(e.t)}<small>${genre(e)}</small></span>`;
  function ligneVenir(e, j) {
    const u = G.ui.cal; const cle = e.k + e.cle; const ouvert = u.sel === cle;
    if (e.k === 'Guérison' || e.k === 'Danger') return `<button class="cal-l ${e.k === 'Danger' ? 'danger' : ''}" data-a="bl-voir" data-id="${esc(e.cle)}">${corpsVenir(e, j)}</button>`;
    const pas = (d, t) => `<button class="btn" data-a="cal-bouger" data-k="${e.k}" data-id="${esc(e.cle)}" data-d="${d}" ${d < 0 && e.j <= j ? 'disabled' : ''}>${t}</button>`;
    return `<button class="cal-l" data-a="cal-ouvrir" data-v="${esc(cle)}" aria-expanded="${ouvert}">${corpsVenir(e, j)}</button>${ouvert ? `<div class="cal-plus"><div class="duo">${pas(-1, 'Un jour plus tôt')}${pas(1, 'Un jour plus tard')}${e.k === 'Échéance' ? `<button class="btn ${u.suppr === e.cle ? 'rouge' : ''}" data-a="cal-suppr" data-id="${esc(e.cle)}">${u.suppr === e.cle ? 'Supprimer ?' : 'Supprimer'}</button>` : ''}</div>${e.k === 'Fête' ? `<label>Son nom <input class="champ" data-a="cal-nom" data-i="${e.cle % 8}" value="${esc(e.t)}" enterkeyhint="done"></label>` : ''}</div>` : ''}`;
  }
  function choisirTemps() {
    const u = G.ui.cal; const j = G.camp.voyage.jour; const f = Cal.fetes(G.camp.cal, j + 1, j + 420)[0]; const l = aVenir(j, j + u.n).filter((e) => e.j > j || e.k === 'Danger');
    const choix = [[1, '1 jour'], [7, '1 semaine'], [14, '2 semaines'], [30, '30 jours']].filter(([n]) => n !== f.j - j).concat([[f.j - j, 'Jusqu\'à : ' + f.t]]);
    return `<h2>Combien de temps passe ?</h2><div class="cal-choix">${choix.map(([n, t]) => `<button class="btn" data-a="cal-n" data-v="${n}" aria-pressed="${u.n === n}">${esc(t)}</button>`).join('')}</div>
      ${pasAPas('cal-n', pl(u.n, 'jour'), u.n > 1)}<div class="duo"><button class="btn" data-a="cal-vue" data-v="">Fermer</button><button class="btn or" data-a="cal-passer">Passer ${pl(u.n, 'jour')}</button></div>
      <h2>Ce qui arrive pendant ce temps</h2>${l.map((e) => `<div class="cal-l ${e.k === 'Danger' ? 'danger' : ''}">${corpsVenir(e, j)}</div>`).join('') || '<p>Rien de prévu.</p>'}`;
  }
  function choisirEcheance() {
    const u = G.ui.cal;
    return `<h2>Une échéance</h2><input class="champ plein" data-a="cal-ech" value="${esc(u.t || '')}" placeholder="Ex. le bateau repart" aria-label="Ce qui arrive" enterkeyhint="done"><div class="cal-choix">${[1, 3, 7, 14, 30, 45].map((n) => `<button class="btn" data-a="cal-n" data-v="${n}" aria-pressed="${u.n === n}">${n === 1 ? 'Demain' : 'Dans ' + n + ' jours'}</button>`).join('')}</div>
      ${pasAPas('cal-n', 'Dans ' + pl(u.n, 'jour'), u.n > 1)}<div class="duo"><button class="btn" data-a="cal-vue" data-v="">Fermer</button><button class="btn or" data-a="cal-ajouter">Ajouter</button></div>`;
  }
  function reglerDate() {
    const u = G.ui.cal; const regle = Cal.regle(G.camp.cal); const j = G.camp.voyage.jour; const max = Cal.duree(u.i);
    return `<h2>Où en est ta campagne ?</h2><p>${regle ? 'Les échéances gardent leur jour de campagne. Les fêtes décalées reviennent à leur date normale.' : 'Choisis la période en cours dans ton histoire.'}</p>
      <div class="cal-choix deux">${Cal.FETES.map((f, i) => `<button class="btn" data-a="cal-periode" data-v="${i}" aria-pressed="${u.i === i}">${esc(f[2])}</button>`).join('')}</div>
      <div class="cal-pas"><button class="btn" data-a="cal-jour" data-d="-5" ${u.jour > 1 ? '' : 'disabled'} aria-label="Cinq jours plus tôt">−5</button><button class="btn" data-a="cal-jour" data-d="-1" ${u.jour > 1 ? '' : 'disabled'} aria-label="Un jour plus tôt">−</button><b>Jour ${u.jour} sur ${max}</b><button class="btn" data-a="cal-jour" data-d="1" ${u.jour < max ? '' : 'disabled'} aria-label="Un jour plus tard">+</button><button class="btn" data-a="cal-jour" data-d="5" ${u.jour < max ? '' : 'disabled'} aria-label="Cinq jours plus tard">+5</button></div>
      <div class="duo">${regle ? '<button class="btn" data-a="cal-vue" data-v="">Fermer</button>' : ''}<button class="btn or" data-a="cal-regler">C'est la bonne date</button></div>
      <label class="cal-num">Jour de la campagne <input class="champ" type="number" inputmode="numeric" min="1" max="9999" id="cal-num" value="${u.num || j}"></label>`;
  }
  // En haut de chaque scène : la date et la prochaine chose qui arrive (choix de Pascal, 28/12). Le « et n autres » compte les trois jours qui viennent.
  function bandeDate() {
    if (!Cal.regle(G.camp.cal)) return '';
    const j = G.camp.voyage.jour; const l = aVenir(j, j + 420).filter((e) => e.k !== 'Danger'); const pres = l.filter((e) => e.j <= Math.max(j + 3, l[0].j)).length - 1;
    const d = Cal.date(G.camp.cal, j);
    return `<button class="cal-bande" data-a="cal-aller"><b>${esc(d.periode)}, jour ${d.n}</b><span>${esc(l[0].t)}${pres ? ` <small>et ${pl(pres, 'autre')}</small>` : ''}</span><i>${Cal.dans(l[0].j - j)}</i></button>`;
  }

  // Les journaux des autres épisodes ne changent pas pendant la séance : relus seulement si leur texte a changé.
  const journauxLus = new Map();
  function journalDe(id) {
    const brut = Co.getItem(K.etat(id)); const vu = journauxLus.get(id);
    if (!vu || vu.brut !== brut) { let l = []; try { l = (JSON.parse(brut) || {}).journal || []; } catch (e) {} journauxLus.set(id, { brut, l }); }
    return journauxLus.get(id).l;
  }
  function chronique() {
    const ici = G.ecran === 'seance' ? G.ep.id : null;
    const l = listePaquets().map((p) => ({ id: p.id, titre: p.titre, l: p.id === ici ? G.etat.journal : journalDe(p.id) }));
    if (ici && !l.some((x) => x.id === ici)) l.push({ id: ici, titre: G.ep.titre, l: G.etat.journal });
    return Cal.chronique(l.concat(G.camp.journaux.map((x, i) => ({ id: 'garde' + i, titre: x.titre, l: x.l })), { id: 'entre', titre: 'Entre deux séances', l: G.camp.entre }));
  }
  // Supprimer un épisode n'efface pas ce qui a été joué.
  function garderJournal(id) { const l = journalDe(id); const p = listePaquets().find((x) => x.id === id); if (l.length) G.camp.journaux.push({ titre: p ? p.titre : 'Épisode supprimé', l: l.map(({ h, k, t, s, j }) => ({ h, k, t, s, j })) }); }
  const SEANCES = 6; // au-delà, un bouton montre la suite : la page reste légère
  function listeChronique() {
    const q = G.ui.cal.q.trim(); let l = chronique();
    const marque = (t) => { const m = q && Cal.trouver(t, q); return m ? m.map((x, i) => (i % 2 ? '<mark>' + esc(x) + '</mark>' : esc(x))).join('') : esc(t); };
    if (q) l = l.map((g) => Object.assign({}, g, { l: g.l.filter((x) => Cal.trouver(sansMarques(x.t), q)) })).filter((g) => g.l.length);
    const n = l.reduce((x, g) => x + g.l.length, 0); const vus = q || G.ui.cal.tout ? l : l.slice(0, SEANCES);
    if (!n) return `<p class="petit">${q ? 'Rien dans les journaux pour « ' + esc(q) + ' ».' : 'Rien pour l\'instant. Il se remplit tout seul : scènes jouées, choix, indices trouvés, morts.'}</p>`;
    const quand = (g) => (g.quand ? new Date(g.quand).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : 'date non notée');
    return (q ? `<p class="petit">${pl(n, 'ligne')} dans tous les épisodes</p>` : '') + vus.map((g) => `<h2 class="cal-seance">${esc(g.titre)}<small>${quand(g)}</small></h2><div class="journal">${g.l.slice().reverse().map((x) => `<div class="jl ${esc(x.k.split(' ')[0])}"><span class="h">${x.j ? 'Jour ' + x.j : esc(x.h)}</span><span class="k">${esc(x.k)}</span><span>${q ? marque(sansMarques(x.t)) : inl(x.t)}</span></div>`).join('')}</div>`).join('')
      + (vus.length < l.length ? `<button class="btn plein" style="margin-top:14px" data-a="cal-tout">Voir ${pl(l.length - vus.length, 'séance')} de plus</button>` : '');
  }
  const pageChronique = () => `<div class="cal-cherche"><input class="champ" type="search" data-a="cal-q" value="${esc(G.ui.cal.q)}" placeholder="Retrouver un nom dans tous les épisodes" aria-label="Retrouver un nom dans tous les épisodes"></div><div data-chronique>${listeChronique()}</div>`;

  // ---------- Expérience : dix questions, un tableau. et.exp garde, par séance, seulement ce que le meneur a touché ----------
  // La séance racontée est la dernière notée, même quand on remplit le tableau le lendemain.
  const seanceExp = () => (G.etat.seance ? G.etat.seance.id : 'avant');
  const estMonstre = (l) => { const f = l.cle && fiche(l.cle.split(':')[1]); return !!f && (/cr[ée]ature|monstre/i.test(f.type || '') || f.combat.d6.some(Boolean)); };
  const journalExp = (id) => X.selonJournal(G.etat.journal.filter((l) => idSeance(l) === id), estMonstre);
  // Toucher une case ou ouvrir le bilan met l'expérience de cette séance dans le bilan.
  function reponsesExp(et) {
    if (!et.seance && !et.journal.length) { const t = Date.now(); et.seance = { id: t, fin: t }; }
    const id = seanceExp(); return (et.exp[id] = et.exp[id] || {});
  }
  const depenser = () => X.DEPENSER.map(([q, c]) => `<p><b>${q}</b> : ${c}</p>`).join('');
  function panneauExperience(retour) {
    const noms = G.etat.pj; const id = seanceExp(); const rep = G.etat.exp[id] || {}; const j = journalExp(id);
    if (!noms.length) return retour + '<div class="encadre"><p>Le tableau compte les points de chaque PJ : ajoute d\'abord les noms du groupe.</p><button class="btn or" data-a="outil" data-p="persos">Ouvrir Persos</button></div>';
    return retour + `<div class="xp" style="--n:${noms.length}"><div class="xp-t defile" data-garde="xp"><div class="xp-l tete"><span>Touche la question pour tout le groupe</span>${noms.map((n) => `<div class="xp-n ${X.oui(rep, j, 'present', n) ? '' : 'absent'}"><span>${esc(n)}</span><b>${X.total(rep, j, n)}</b></div>`).join('')}</div>
      ${X.QUESTIONS.map(([q, t]) => `<div class="xp-l"><button class="xp-q" data-a="xp-tous" data-q="${q}">${t}${j[q] ? `<small>${esc(j[q].indice)}</small>` : ''}</button>${noms.map((n) => { const o = X.oui(rep, j, q, n); return `<button class="xp-c" data-a="xp" data-q="${q}" data-n="${esc(n)}" aria-pressed="${o}" aria-label="${esc(n)} : ${esc(t)}" ${q !== 'present' && !X.oui(rep, j, 'present', n) ? 'disabled' : ''}>${o ? '✓' : ''}</button>`; }).join('')}</div>`).join('')}</div>
      <div class="xp-d"><button class="btn or" data-a="panneau" data-p="bilan">Voir le bilan ›</button><h3>Dépenser</h3>${depenser()}<p>Un niveau à la fois, pendant un Quart de repos ou de sommeil.</p></div></div>`;
  }
  function bilanExp() {
    const ids = Object.keys(G.etat.exp); const noms = G.etat.pj; if (!noms.length) return [];
    return ids.map((id) => '### Expérience' + (ids.length > 1 && +id ? ' · ' + new Date(+id).toLocaleDateString('fr-FR') : '') + '\n' + X.markdown(G.etat.exp[id], journalExp(id === 'avant' ? id : +id), noms) + '\n');
  }

  function bilanMd() {
    const et = G.etat;
    const d = new Date();
    const groupes = [['Scène jouée', 'Scènes jouées'], ['Choix', 'Choix des joueurs'], ['Indice', 'Indices trouvés'], ['Fort', 'Le fort'], ['Blessure', 'Blessures critiques'], ['Mort', 'Morts'], ['Hors combat', 'Hors combat, encore en vie'], ['Voyage', 'Voyage'], ['Temps', 'Le temps qui passe'], ['Fête', 'Fêtes'], ['Échéance', 'Échéances arrivées'], ['Incident', 'Incidents de voyage'], ['Légende', 'Légendes entendues'], ['Objet', 'Objets de la campagne'], ['Percé', 'Déguisements percés'], ['Réglé', 'Promesses et conséquences réglées'], ['Horloge', 'Horloges arrivées au bout'], ['PNJ', 'PNJ improvisés'], ['Lieu', 'Lieux improvisés'], ['Trésor', 'Trésors trouvés'], ['Relance', 'Relances utilisées'], ['Histoire', 'L\'histoire des PJ'], ['Note', 'Notes']];
    const parties = groupes.map(([k, titre]) => { const it = et.journal.filter((l) => l.k === k); return it.length ? '### ' + titre + '\n' + it.map((l) => '- ' + l.h + ' · ' + l.t).join('\n') + '\n' : ''; }).filter(Boolean);
    const sautees = G.ep.scenes.filter((s) => !et.jouees.includes(s.id)).map((s) => '- Scène ' + s.num + ' · ' + s.titre);
    if (sautees.length) parties.push('### Scènes non jouées\n' + sautees.join('\n') + '\n');
    const reste = G.camp.tenir.filter((l) => !l.fait);
    const blessures = G.camp.blessures.filter((b) => !['fin', 'mort'].includes(b.s));
    if (blessures.length) parties.push('### Blessures en cours\n' + blessures.map((b) => '- ' + b.pj + ' : ' + b.nom + ' (' + (b.s === 'danger' ? W.alerte(b) : b.s === 'guerison' ? 'guérison, ' + W.temps(b) : b.s === 'lancer' ? 'guérison à lancer' : 'séquelle') + ')' + (b.effet ? ' · ' + sansMarques(b.effet) : '')).join('\n') + '\n');
    if (reste.length) parties.push('### Reste à tenir\n' + reste.map((l) => '- ' + l.t + (l.o ? ' (' + l.o + ')' : '')).join('\n') + '\n');
    return '## Bilan · ' + G.ep.titre + ' · ' + d.toLocaleDateString('fr-FR') + '\n\n' + (bilanExp().concat(parties).join('\n') || '*Rien de noté.*\n');
  }
  function panneauBilan(retour) {
    const id = seanceExp(); const rep = G.etat.exp[id]; const j = journalExp(id);
    return retour + (rep && G.etat.pj.length ? `<div class="xp-tot">${G.etat.pj.map((n) => `<div>${esc(n)}<b>${X.oui(rep, j, 'present', n) ? '+' + X.total(rep, j, n) : 'absent'}</b></div>`).join('')}</div>` : '') + `<p class="petit" style="margin:0 0 12px">Copie le bilan, puis colle-le dans Obsidian. L'appli n'écrit jamais dans ton coffre.</p>
      <button class="btn or plein" style="min-height:72px;font-size:20px" data-a="copier-bilan">${G.ui.copie ? 'Copié ✓ · colle-le dans Obsidian' : 'Copier le bilan (Markdown)'}</button>
      ${G.etat.journal.length ? '<button class="btn plein" style="margin-top:10px" data-a="prec-preparer">Préparer le prochain « Précédemment »</button>' : ''}
      ${G.repetition ? '' : boutonEnvoi()}
      ${G.repetition || Co.actif ? '' : `<button class="btn plein" style="margin-top:10px" data-a="sauvegarder">Tout sauvegarder</button>${G.ui.sauve ? `<div class="message ok" role="status" style="margin-top:10px"><p>${esc(G.ui.sauve)}</p></div>` : ''}`}
      <pre class="md">${esc(bilanMd())}</pre>`;
  }

  // ---------- Campagne : ce qui passe d'un épisode à l'autre ----------
  // tenir : promesses et conséquences ; indices : jamais trouvés dans les autres épisodes ; horloges ; etats : par nom ; pnj, lieux : improvisés gardés.
  // En répétition, G.camp est une copie qui n'est jamais écrite.
  const lireCampagne = () => Object.assign({ v: 1, tenir: [], indices: [], horloges: [], etats: {}, pnj: [], voyage: V.neuf(), fil: { legendes: {}, objets: {}, visages: {} }, notesFil: [], rencontres: {}, groupe: [], carnet: [], idee: '', etoffe: {}, blessures: [], saisie: null, fort: null, cal: Cal.neuf(), entre: [], journaux: [], lieux: [] }, lireJ(K.campagne, {}));
  const idCampagne = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const titreCourt = (t) => String(t).split(/\s+[—–]\s+/)[0];
  const sansMarques = (t) => String(t || '').replace(/!?\[\[(?:[^\]|]*\|)?([^\]|#]+)(?:#[^\]|]*)?\]\]/g, '$1').replace(/\*+/g, '').trim();
  // Depuis l'accueil, il n'y a pas de séance ouverte : seule la campagne est écrite.
  function faireCampagne(fn) {
    if (G.ecran === 'seance') { faire(fn); return; }
    fn(); calerSaison(); ecrireJ(K.campagne, G.camp); rendre();
  }
  function noterCampagne(k, t, cle, oui) {
    if (G.ecran !== 'seance') return;
    G.etat.journal = G.etat.journal.filter((l) => l.cle !== cle);
    if (oui) noter(k, t, cle);
  }
  // Ce qu'on vient de régler reste barré sous les yeux jusqu'à la scène suivante.
  function basculerRegle(id) { const c = G.ui.camp; c.regles = c.regles.includes(id) ? c.regles.filter((x) => x !== id) : c.regles.concat(id); }
  function ajouterTenir(t, o, cle, sc) {
    const ici = sc || (G.ecran === 'seance' ? scene() : null);
    G.camp.tenir.push({ de: ici ? G.ep.id + '|' + ici.id : '', id: idCampagne(), t, o: o || (G.ecran === 'seance' ? titreCourt(G.ep.titre) + ' · scène ' + scene().num : ''), cle: cle || null, fait: null });
  }
  function basculerIndice(et, k) {
    const cleJ = 'indice:' + k; const sc = G.ep.scenes.find((s) => k.startsWith(s.id + ':')) || scene();
    if (et.indices[k]) { delete et.indices[k]; et.journal = et.journal.filter((l) => l.cle !== cleJ); }
    else { et.indices[k] = hhmm(Date.now()); noter('Indice', 'Scène ' + sc.num + ' · ' + maj(trouverBloc(k).texte), cleJ); }
  }
  // « **Conséquence** : … » dans la branche choisie ; les branches rangées dedans attendent d'être choisies à leur tour.
  function garderConsequences(k) {
    const b = trouverBloc(k); if (!b || !b.blocs) return;
    const sc = G.ep.scenes.find((s) => k.startsWith(s.id + ':')); const cle = G.ep.id + '|' + k;
    b.blocs.filter((x) => x.t !== 'branche').forEach((x) => [x.texte].concat((x.items || []).map((i) => i.texte)).forEach((t) => {
      const m = /\*\*Conséquences?\s*(?:\*\*\s*:|:\s*\*\*)\s*(.+)$/i.exec(t || '');
      if (m) ajouterTenir(maj(sansMarques(m[1])), titreCourt(G.ep.titre) + (sc ? ' · scène ' + sc.num : '') + ' · ' + avecSi(sansMarques(b.label)), cle, sc);
    }));
  }
  function indicesDe(ep) {
    const l = [];
    ep.scenes.forEach((sc) => (function voir(blocs, chemin) { blocs.forEach((b, i) => { const k = chemin + i; if (b.t === 'indice') l.push({ k, b, sc }); if (b.blocs) voir(b.blocs, k + '.'); }); })(sc.blocs, sc.id + ':'));
    return l;
  }
  // Un épisode commencé laisse à la campagne les indices manqués de ses scènes jouées, et tous ses indices essentiels.
  function reporterIndices(id) {
    const et = lireJ(K.etat(id), null); if (!et || !et.jouees || !et.jouees.length) return;
    let ep; try { ep = A.episode(lireJ(K.paquet(id), null)); } catch (e) { return; }
    indicesDe(ep).forEach(({ k, b, sc }) => {
      const cle = id + '|' + k; const trouve = (et.indices || {})[k]; const deja = G.camp.indices.find((x) => x.cle === cle);
      if (trouve) { if (deja && !deja.fait) G.camp.indices = G.camp.indices.filter((x) => x !== deja); return; }
      if (!deja && (b.essentiel || et.jouees.includes(sc.id))) G.camp.indices.push({ id: idCampagne(), cle, t: maj(sansMarques(b.texte)), secours: sansMarques(b.secours), essentiel: !!b.essentiel, o: titreCourt(ep.titre) + ' · scène ' + sc.num, fait: null });
    });
  }
  function ouvrirCampagne(id, rep) {
    const et = G.etat; G.camp = lireCampagne(); G.ui.camp.regles = []; if (G.camp.saisie) G.ui.camp.onglet = 'blessures'; else if (fortAttend() && G.camp.fort.et >= 0) G.ui.camp.onglet = 'fort';
    listePaquets().forEach((p) => { if (p.id !== id) reporterIndices(p.id); });
    // Les indices de l'épisode ouvert se lisent dans ses scènes, pas dans le report.
    G.camp.indices = G.camp.indices.filter((x) => { if (!x.cle.startsWith(id + '|')) return true; const k = x.cle.slice(id.length + 1); if (x.fait && !rep) et.indices[k] = et.indices[k] || hhmm(x.fait); return false; });
    if (!et.campVu) {
      et.campVu = true;
      et.improvises.forEach((x) => { x.de = id; if (!G.camp.pnj.some((y) => y.id === x.id)) G.camp.pnj.push(x); });
      Object.keys(et.branches).forEach(garderConsequences);
    }
    et.improvises = G.camp.pnj;
  }

  const ETATS = ['Allié', 'Neutre', 'Hostile', 'Disparu', 'Mort'];
  const estPerso = (f) => /pnj|cr[ée]ature|groupe|monstre|personnage/i.test(f.type || '');
  const statutLu = (t) => (/\bmorte?s?\b/i.test(t) ? 'Mort' : /disparu|perdu/i.test(t) ? 'Disparu' : /hostile|ennemi/i.test(t) ? 'Hostile' : /alli[ée]/i.test(t) ? 'Allié' : /neutre/i.test(t) ? 'Neutre' : '');
  // L'état choisi à la main passe avant le statut écrit dans la fiche.
  function etatDe(nom, f) { const e = G.camp.etats[A.norm(nom)]; return e ? e.etat : f && estPerso(f) ? statutLu(f.statut || '') : ''; }
  const clsMort = (id) => { const f = G.ep && fiche(id); return f && etatDe(f.nom, f) === 'Mort' ? 'etat-mort' : ''; };
  const choixEtat = (nom, f) => `<div class="etats" role="group" aria-label="État de ${esc(nom)}">${ETATS.map((e) => `<button class="e-${A.norm(e)}" data-a="etat" data-nom="${esc(nom)}" data-e="${e}" aria-pressed="${etatDe(nom, f) === e}">${e}</button>`).join('')}</div>`;

  const ligneCampagne = (l) => `<div class="camp-l ${l.fait ? 'fait' : ''}"><button class="btn ${l.fait ? '' : 'or'}" data-a="${l.a}" ${l.a === 'camp-indice' ? `data-k="${esc(l.id)}"` : `data-id="${esc(l.id)}"`} aria-label="${l.fait ? 'Annuler' : l.mot} : ${esc(l.t)}">${l.fait ? 'Annuler' : l.mot}</button><div><span class="tx">${l.essentiel ? '<b class="es">Essentiel · </b>' : ''}${esc(l.t)}</span>${l.secours && !l.fait ? `<small>Secours : ${esc(l.secours)}</small>` : ''}${l.o ? `<small>${esc(l.o)}</small>` : ''}</div></div>`;
  const lignesTenir = () => G.camp.tenir.map((l) => Object.assign({ a: 'camp-regler', mot: 'Réglé' }, l));
  function lignesIndices() {
    const vivants = G.ecran === 'seance' ? indicesDe(G.ep).map(({ k, b, sc }) => ({ id: k, a: 'camp-indice', mot: 'Trouvé', sc, essentiel: b.essentiel, t: maj(sansMarques(b.texte)), secours: sansMarques(b.secours), o: 'Scène ' + sc.num + (G.etat.jouees.includes(sc.id) ? ' · manqué' : ''), fait: G.etat.indices[k] })) : [];
    return vivants.concat(G.camp.indices.map((l) => Object.assign({ a: 'camp-regler', mot: 'Trouvé' }, l)));
  }
  const aVoir = (l) => !l.fait || G.ui.camp.regles.includes(l.id);
  function resumeCampagne() {
    const n = G.camp.tenir.filter((l) => !l.fait).length; const h = G.camp.horloges.length; const p = Object.keys(G.camp.etats).length;
    const lg = G.fil.legendes.filter((x) => !entendue(x)).length;
    const d = W.dangers(G.camp.blessures).length;
    return [d && d + ' en danger de mort', fortAttend() && 'le fort attend son début de séance', n && n + ' à tenir', lg && pl(lg, 'légende') + ' à placer', h && pl(h, 'horloge'), p && pl(p, 'personnage') + ' suivi' + (p > 1 ? 's' : '')].filter(Boolean).join(' · ') || 'Promesses, indices, horloges et personnages, d\'un épisode à l\'autre';
  }
  function personnagesSuivis() {
    const vus = new Map(); const seance = G.ecran === 'seance';
    if (seance) Object.values(G.ep.fiches).filter(estPerso).forEach((f) => { const e = etatDe(f.nom, f); if (e) vus.set(A.norm(f.nom), { nom: f.nom, e, a: `data-a="fiche" data-id="${esc(f.id)}"` }); });
    G.camp.pnj.forEach((x) => { if (!vus.has(A.norm(x.nom))) vus.set(A.norm(x.nom), { nom: x.nom, qui: x.qui || 'improvisé', e: etatDe(x.nom), a: seance ? `data-a="pnj-voir" data-id="${esc(x.id)}"` : '' }); });
    Object.entries(G.camp.etats).forEach(([k, x]) => { if (!vus.has(k)) vus.set(k, { nom: x.nom, e: x.etat }); });
    return [...vus.values()].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  }
  const casesHorloge = (h) => `<div class="cases-h">${Array.from({ length: h.n }, (_, i) => `<button data-a="camp-case" data-id="${h.id}" data-n="${i + 1}" aria-pressed="${i < h.k}" aria-label="Case ${i + 1} sur ${h.n}"></button>`).join('')}</div>`;
  function pageCampagne() {
    const u = G.ui.camp; const tenir = lignesTenir(); const indices = lignesIndices(); const finis = tenir.concat(indices).filter((l) => !aVoir(l)); const persos = personnagesSuivis();
    const vide = (t) => `<p class="petit">${t}</p>`;
    if (u.onglet === 'blessures') return G.camp.saisie ? saisieBlessure() : ongletsCampagne() + pageBlessures();
    if (u.onglet === 'fort') return pageFort();
    if (u.onglet !== 'tenir') return ongletsCampagne() + pageFil(u.onglet);
    return ongletsCampagne() + `<div class="camp">
      <section data-garde="camp:g"><div class="camp-t"><h2>À tenir</h2><button class="btn" data-a="camp-ajout" data-k="tenir" aria-expanded="${u.ajout === 'tenir'}">+ Ajouter</button></div>
        ${u.ajout === 'tenir' ? '<div class="ajout"><input class="champ" data-a="camp-texte" placeholder="Ex. Odile attend des nouvelles de son fils" aria-label="Promesse ou conséquence" enterkeyhint="done"><button class="btn or" data-a="camp-tenir">Ajouter</button></div>' : ''}
        ${tenir.filter(aVoir).map(ligneCampagne).join('') || vide('Rien en attente. Les lignes « Conséquence » des branches choisies arrivent ici.')}
        <div class="camp-t"><h2>Indices restants</h2></div>
        ${indices.filter(aVoir).map(ligneCampagne).join('') || vide(G.ecran === 'seance' ? 'Aucun indice en attente.' : 'Aucun indice manqué dans les épisodes passés. Ceux de l\'épisode en cours se voient en séance.')}
        ${finis.length ? `<button class="btn plein" data-a="camp-finis" aria-expanded="${u.finis}">Déjà réglé · ${finis.length} ${u.finis ? '▾' : '▸'}</button>${u.finis ? finis.map(ligneCampagne).join('') : ''}` : ''}</section>
      <section data-garde="camp:d"><div class="camp-t"><h2>Horloges</h2><button class="btn" data-a="camp-ajout" data-k="horloge" aria-expanded="${u.ajout === 'horloge'}">+ Horloge</button></div>
        ${u.ajout === 'horloge' ? `<div class="ajout"><input class="champ" data-a="camp-texte" placeholder="Ce qui avance, ex. le barrage cède" aria-label="Nom de l'horloge"><input class="champ" data-a="camp-fin" placeholder="À la fin, ex. le village est inondé" aria-label="Ce qui arrive à la fin" enterkeyhint="done">${[4, 6, 8].map((n) => `<button class="btn" data-a="camp-taille" data-n="${n}" aria-pressed="${n === 6}">${n} cases</button>`).join('')}<button class="btn or" data-a="camp-horloge">Créer</button></div>` : ''}
        ${G.camp.horloges.map((h) => `<div class="compte ${h.k >= h.n ? 'pleine' : ''}"><div class="camp-t"><b>${esc(h.t)}</b><button class="btn ${u.supprH === h.id ? 'rouge' : ''}" data-a="camp-suppr" data-id="${h.id}" aria-label="Supprimer l'horloge ${esc(h.t)}">${u.supprH === h.id ? 'Supprimer ?' : '✕'}</button></div>${h.fin ? `<small>${h.k >= h.n ? 'Maintenant' : 'À la fin'} : ${esc(h.fin)}</small>` : ''}${casesHorloge(h)}</div>`).join('') || vide('Une menace qui avance case par case, quand tu le décides.')}
        <div class="camp-t"><h2>Personnages</h2></div>
        <div class="camp-p">${persos.map((x) => `<button ${x.a || `data-a="camp-etat" data-nom="${esc(x.nom)}" aria-expanded="${u.etatDe === x.nom}"`}><span class="${x.e === 'Mort' ? 'etat-mort' : ''}">${esc(x.nom)}</span>${x.qui ? `<small>${esc(x.qui)}</small>` : ''}${x.e ? `<i class="e-${A.norm(x.e)}">${x.e}</i>` : ''}</button>${u.etatDe === x.nom && !x.a ? choixEtat(x.nom) : ''}`).join('') || vide('L\'état d\'un personnage se choisit sur sa fiche.')}</div></section></div>`;
  }

  // ---------- Blessures critiques : la plus pressée en haut (js/blessures.js) ----------
  // Elles vivent dans la campagne et suivent d'un épisode à l'autre. G.camp.saisie garde la blessure en cours de saisie, même si l'appli se ferme.
  const trouverBlessure = (id) => G.camp.blessures.find((b) => b.id === id);
  const enCours = () => G.camp.blessures.filter((b) => b.s !== 'fin' && b.s !== 'mort');
  const blessuresDe = (n) => W.dangers(G.camp.blessures, n).concat(G.camp.blessures.filter((b) => b.pj === n && !['danger', 'fin'].includes(b.s)));
  const signe = (n) => (n ? ' −' + -n : '');
  function ligneBlessure(b, sel, nom) {
    return `<button class="fil-l bl-${b.s}" data-a="bl-voir" data-id="${b.id}" ${sel ? `aria-pressed="${sel === b}"` : ''}><span><b>${nom ? esc(b.pj) + ' · ' : ''}${esc(b.nom)}</b><small>${esc(sansMarques(b.effet))}</small></span><span class="bl-t">${W.temps(b)}</span></button>`;
  }
  function etatBlesse(n) {
    const d = W.dangers(G.camp.blessures, n)[0]; if (d) return `<span class="bl-alerte">${d.reste > 0 ? 'meurt dans ' + W.temps(d) : 'délai écoulé'}</span>`;
    const l = blessuresDe(n); return l.some((b) => b.s === 'mort') ? '<span class="bl-alerte">mort</span>' : l.length ? `<span>${pl(l.length, 'blessure')}</span>` : '';
  }
  // Dans la scène et en voyage : seulement ceux qui vont mourir.
  const alertesBlessures = () => W.dangers(G.camp.blessures).map((b) => `<button class="bl-bande" data-a="bl-voir" data-id="${b.id}"><b>${esc(b.pj)}</b> · ${esc(b.nom)}<span>${W.alerte(b)}</span></button>`).join('');
  function rappelBlessures() {
    const l = W.dangers(G.camp.blessures).concat(enCours().filter((b) => b.s !== 'danger'));
    return l.length ? `<div class="bl-prec"><h2>Blessures en cours</h2>${l.map((b) => ligneBlessure(b, null, true)).join('')}</div>` : '';
  }
  // Une ligne au journal par blessure et par séance : elle se corrige au lieu de s'empiler.
  function noterBlessure(b, t) {
    if (G.ecran !== 'seance') return;
    const cle = 'blessure:' + b.id; const ec = seanceEnCours();
    G.etat.journal = G.etat.journal.filter((l) => !(l.cle === cle && ec && l.s === ec.id));
    if (t) noter('Blessure', b.pj + ' · ' + b.nom + ' : ' + t, cle);
  }
  function direBlessure(b) {
    const g = b.s === 'guerison' ? 'guérison, ' + W.temps(b) : b.s === 'lancer' ? 'hors de danger' : b.s === 'sequelle' ? 'séquelle, pour toujours' : b.s === 'mort' ? 'mort' : b.s === 'fin' ? 'guérison terminée' : W.alerte(b);
    noterBlessure(b, g);
  }
  const passerTemps = (h) => W.passer(G.camp.blessures, h).forEach(direBlessure);
  const des6 = (n, a, cur, d) => `<div class="d6 bl-des">${Array.from({ length: n * 5 + 1 }, (_, i) => i + n).map((k) => `<button data-a="${a}" data-v="${k}" ${d || ''} aria-pressed="${cur === k}">${k}</button>`).join('')}</div>`;
  function pageBlessures() {
    const u = G.ui.camp; const l = G.camp.blessures; const d = W.dangers(l); const par = (...s) => l.filter((b) => s.includes(b.s));
    const ordre = d.concat(par('lancer', 'guerison'), par('sequelle'), par('mort'), par('fin')); const x = ordre.find((b) => b.id === u.sel.blessures) || ordre[0];
    const partie = (t, m, c) => (m.length ? `<h2 class="${c || ''}">${t}</h2>${m.map((b) => ligneBlessure(b, x, true)).join('')}` : '');
    const temps = l.some((b) => b.s === 'danger' || b.s === 'guerison') ? `<div class="bl-temps"><span>Temps passé</span>${[[1, '1 heure'], [6, '1 Quart'], [24, '1 jour']].map(([h, t]) => `<button class="btn" data-a="bl-temps" data-v="${h}">${t}</button>`).join('')}</div>` : '';
    return `<div class="fil bless ${u.ouvert && x ? 'ouvert' : ''}"><div class="fil-liste" data-garde="fil:blessures"><button class="btn or plein" data-a="bl-neuve">+ Blessure</button>
      ${partie('En danger de mort', d, 'bl-rouge')}${partie('En guérison', par('lancer', 'guerison'))}${partie('Séquelles', par('sequelle'))}${partie('Morts', par('mort'), 'bl-rouge')}${partie('Guéries', par('fin'))}${temps}</div>
      <article class="fil-detail" data-garde="fil:blessures:${x ? x.id : ''}">${x ? `<button class="btn fil-retour" data-a="fil-liste">‹ Liste</button>${detailBlessure(x)}` : `<p>Personne n'est blessé. Quand la Force ou l'Esprit d'un PJ tombe à 0, touche « + Blessure », ou son nom en combat.</p>${Object.keys(G.table).length ? '' : '<p class="petit">Ta table des blessures n\'est pas encore importée : tu peux taper chaque blessure à la main.</p>'}`}</article></div>`;
  }
  function detailBlessure(b) {
    const d = `data-id="${b.id}"`; const bouton = (a, cls, t, plus) => `<button class="btn ${cls}" data-a="${a}" ${d} ${plus || ''}>${t}</button>`;
    const compteur = (c) => `<div class="bl-compte">${bouton('bl-regler', '', '−', 'data-v="-1" aria-label="Retirer 1"')}<b class="${c}">${W.temps(b)}</b>${bouton('bl-regler', '', '+', 'data-v="1" aria-label="Ajouter 1"')}</div>`;
    let h = `<h3>${esc(b.pj)} · ${esc(b.nom)}</h3>${b.effet ? `<p>${txtFil(b.effet)}</p>` : ''}`; const suppr = G.ui.camp.supprB === b.id;
    if (b.s === 'danger') {
      h += `<h2 class="bl-rouge">Avant la mort</h2>${compteur('bl-rouge')}`;
      if (b.reste <= 0) h += `<p>Le délai est passé. À toi de trancher.</p><div class="duo">${bouton('bl-mort', 'rouge', esc(b.pj) + ' meurt')}${bouton('bl-sauve', 'vert', 'En vie, de justesse')}</div>`;
      else {
        h += `<h2>Qui tente les Soins ? Un seul essai chacun</h2><div class="fil-puces">${groupe().filter((n) => n !== b.pj).concat('Un PNJ', b.pj).map((n) => bouton('bl-soigneur', '', (n === b.pj ? 'Soi-même' : esc(n)) + signe(W.malus(b, n)), `data-n="${esc(n)}" aria-pressed="${b.soigneur === n}" ${b.essais.includes(n) ? 'disabled' : ''}`)).join('')}</div>`;
        if (b.soigneur) h += `<div class="vo-jet"><p><b>${esc(b.soigneur)}</b> lance Soins${signe(W.malus(b, b.soigneur))}.${b.soigneur === b.pj ? ' Possible seulement après avoir récupéré au moins 1 point.' : ''}</p><div class="duo">${bouton('bl-sauve', 'vert', 'Réussi')}${bouton('bl-rate', 'rouge', 'Raté')}</div></div>`;
      }
    }
    if (b.s === 'lancer') h += `<h2>Hors de danger. Guérison : lance ${b.de}d6, en jours</h2>${des6(b.de, 'bl-guerison', null, d)}`;
    if (b.s === 'guerison') h += `<h2>Guérison</h2>${compteur('bl-vert')}<p>L'effet dure jusque-là.</p>${bouton('bl-demi', '', b.demi ? 'Déjà raccourcie par des Soins' : 'Soins réussis : moitié moins', b.demi ? 'disabled' : '')}`;
    if (b.s === 'sequelle') h += `<h2>Séquelle</h2><p>Pour toujours.</p>`;
    if (b.o) h += `<p class="petit">Reçue : ${esc(b.o)}</p>`;
    if (['danger', 'lancer', 'guerison'].includes(b.s)) h += bouton('bl-magie', '', 'Guérie par magie') + (b.s === 'danger' ? '<p class="petit">Sort Cicatrisation : Puissance 2 au moins sur une blessure fatale.</p>' : '');
    return h + `<div>${bouton('bl-suppr', suppr ? 'rouge' : '', suppr ? 'Toucher encore pour effacer' : b.s === 'fin' ? 'Retirer de la liste' : 'Effacer')}</div>`;
  }
  // La saisie : qui, quels dégâts, deux D6, puis le dé du délai ou de la guérison. Sans ligne dans la table, on la tape.
  function ligneSaisie(s) {
    if (s.main) return Object.assign({ nom: '', effet: '', fatale: 0, malus: 0, unite: null, guerison: 0 }, s.main);
    if (s.type === 'autres') return (G.table.autres || [])[s.i] || null;
    return s.type && s.a && s.b ? W.ligne(G.table, s.type, s.a * 10 + s.b) : null;
  }
  function saisieBlessure() {
    const s = G.camp.saisie; const noms = groupe(); const x = ligneSaisie(s); const sans = s.type && !G.table[s.type];
    const puces = (k, l) => `<div class="fil-puces">${l.map(([v, t]) => `<button class="btn" data-a="bl-saisie" data-k="${k}" data-v="${esc(v)}" aria-pressed="${s[k] === v}">${esc(t)}</button>`).join('')}</div>`;
    const six = (k) => `<div class="d6">${[1, 2, 3, 4, 5, 6].map((n) => `<button data-a="bl-saisie" data-k="${k}" data-v="${n}" aria-pressed="${s[k] === n}">${n}</button>`).join('')}</div>`;
    const choix = (k, l) => `<div class="fil-puces">${l.map(([v, t]) => `<button class="btn" data-a="bl-main" data-k="${k}" data-v="${v}" aria-pressed="${String(x[k]) === String(v)}">${t}</button>`).join('')}</div>`;
    let gauche = noms.length ? `<h2>Qui ?</h2>${puces('pj', noms.map((n) => [n, n]))}` : '<p>Les noms des joueurs manquent : ajoute-les d\'abord dans « Persos ».</p>';
    gauche += `<h2>Quels dégâts ?</h2>${puces('type', Object.entries(W.TYPES).map(([k, t]) => [k, t[0]]))}`;
    if (s.main) gauche += '';
    else if (sans) gauche += `<p>Cette table n'est pas dans tes notes. Elle est dans le Manuel du joueur, ${W.TYPES[s.type][1]}.</p>`;
    else if (s.type === 'autres') gauche += `<h2>Laquelle ?</h2>${G.table.autres.map((l, i) => `<button class="fil-l" data-a="bl-saisie" data-k="i" data-v="${i}" aria-pressed="${s.i === i}"><span><b>${esc(l.nom)}</b></span></button>`).join('')}`;
    else gauche += `<h2>Premier dé, les dizaines</h2>${six('a')}<h2>Second dé, les unités</h2>${six('b')}`;
    gauche += `<button class="btn" data-a="bl-main-ouvrir">${s.main ? 'Revenir à la table' : 'Taper la blessure à la main'}</button>`;
    const attend = !s.pj ? 'Choisis d\'abord le blessé.' : !s.type && !s.main ? 'Choisis le type de dégâts.' : '';
    let r;
    if (!x) r = `<p>${attend || (sans ? 'Touche « Taper la blessure à la main ».' : s.type === 'autres' ? 'Choisis la blessure.' : s.a && s.b ? `Aucune ligne pour ${s.a}${s.b} dans ta table (Manuel du joueur, ${W.TYPES[s.type][1]}). Tape-la à la main.` : 'Fais lancer deux D6, puis touche les deux résultats.')}</p>`;
    else {
      const de = x.fatale === 1 ? 1 : x.fatale ? 0 : x.guerison === 'P' ? 0 : x.guerison; const pret = s.pj && x.nom && (!de || s.d) && (x.fatale !== 1 || x.unite || s.u);
      if (s.main) {
        r = `<label class="lbl" for="bl-nom">Blessure</label><input id="bl-nom" class="champ" data-a="bl-texte" data-k="nom" value="${esc(x.nom)}" placeholder="Ex. bras cassé" autocomplete="off"><label class="lbl" for="bl-effet">Effet</label><input id="bl-effet" class="champ" data-a="bl-texte" data-k="effet" value="${esc(x.effet)}" placeholder="Ex. pas d'arme à deux mains" autocomplete="off">
          <h2>Fatale ?</h2>${choix('fatale', [[0, 'Non'], [1, 'Oui'], [2, 'Sur le coup']])}${x.fatale === 1 ? `<h2>Malus aux Soins</h2>${choix('malus', [[0, 'Aucun'], [1, '−1']])}` : ''}${x.fatale === 2 ? '' : `<h2>Guérison</h2>${choix('guerison', [[0, 'Rien'], [1, '1d6'], [2, '2d6'], [3, '3d6'], ['P', 'Pour toujours']])}`}`;
      } else r = `<h3>${esc(x.nom)}</h3>${x.effet ? `<p>${txtFil(x.effet)}</p>` : ''}${x.fatale === 1 ? `<p class="bl-rouge"><b>Fatale${x.malus ? ', Soins à −' + x.malus : ''}</b></p>` : ''}`;
      if (x.fatale === 1) { const u = x.unite || s.u; if (!x.unite) r += `<h2>Le délai se compte en</h2>${puces('u', W.UNITES.map((k) => [k, k + 's']))}`; if (u) r += `<h2 class="bl-rouge">Avant la mort : lance 1d6, en ${u}s</h2>${des6(1, 'bl-saisie', s.d, 'data-k="d"')}`; } else if (de) r += `<h2>Guérison : lance ${de}d6, en jours</h2>${des6(de, 'bl-saisie', s.d, 'data-k="d"')}`;
      r += `${attend ? `<p>${attend}</p>` : ''}<button class="btn ${x.fatale === 2 ? 'rouge' : 'or'} plein" data-a="bl-garder" ${pret ? '' : 'disabled'}>${x.fatale === 2 ? 'Noter la mort' : x.fatale ? 'Lancer le compte à rebours' : x.guerison === 'P' ? 'Garder la séquelle' : x.guerison ? 'Suivre la guérison' : 'Noter au journal'}</button>`;
    }
    return `<div class="bl-tete"><button class="btn" data-a="bl-annuler">‹ Annuler</button><h2>Nouvelle blessure</h2></div><div class="bl-saisie"><div class="defile" data-garde="bl-g">${gauche}</div><div class="bl-res defile" data-garde="bl-d">${r}</div></div>`;
  }
  // Ouvrir la page Blessures depuis n'importe où, en séance comme depuis l'accueil.
  function allerBlessures(id) { const u = G.ui.camp; u.onglet = 'blessures'; u.supprB = null; if (id) u.sel.blessures = id; u.ouvert = !!id; if (G.ecran === 'seance') { G.etat.panneau = 'campagne'; G.etat.fiche = null; G.etat.cote = null; } }
  function finirSaisie() { const s = G.camp.saisie; G.camp.saisie = null; if (s && s.retour && G.ecran === 'seance' && G.etat.combat) G.etat.panneau = s.retour; }
  const toucherBlessure = (el, fn) => { G.ui.camp.supprB = null; faireCampagne(() => { const b = trouverBlessure(el.dataset.id); if (b) fn(b); }); };

  // ---------- Le fort : on reçoit, on lance les dés, on choisit deux experts (règles dans js/fort.js) ----------
  // Les habitants se lisent dans la note du fort (G.noteFort) ; G.camp.fort garde la partie. Rien n'est lancé par l'appli.
  const gensFort = () => Fo.gens(G.camp.fort, G.noteFort);
  const desFort = () => Math.max(1, Math.min(6, groupe().length || 4));
  // Un début de séance attend : jamais commencé, resté au milieu, ou dernier fait il y a plus de 6 h.
  const fortAttend = () => { const f = G.camp.fort; return !!f && (f.et !== 3 || Date.now() - f.quand > PAUSE); };
  function allerFort() { const u = G.ui.fort; u.sel = null; u.aj = null; u.menace = null; u.tout = false; G.ui.camp.onglet = 'fort'; if (G.ecran === 'seance') { G.etat.panneau = 'campagne'; G.etat.fiche = null; G.etat.cote = null; } }
  function rappelFort() {
    if (!fortAttend()) return '';
    const f = G.camp.fort; const quoi = f.as || f.men === '?' ? 'Un assaut est en cours' : f.et === 3 || f.et === 0 ? 'Vos experts ont préparé leur envoi' : 'Le début de séance du fort est à faire';
    return `<button class="fo-bande" data-a="fort-voir"><b>${esc(f.nom)}</b><span>${quoi}</span></button>`;
  }
  // Sur la fiche d'un PNJ : l'accueillir au fort, ou le retrouver s'il y est déjà.
  const memeHabitant = (f, h) => { const n = A.norm(f.nom); return n === h.id || n.split(/[ ,]/)[0] === h.id || f.alias.some((a) => A.norm(a) === h.id); };
  function boutonFort(f) {
    if (!G.camp.fort || !/pnj|personnage/i.test(f.type || '')) return '';
    const h = gensFort().find((x) => memeHabitant(f, x)); const la = h && h.la;
    return `<button class="btn plein fo-fiche" data-a="fo" data-k="${la ? 'fiche' : 'accueil'}" data-v="${esc(h ? h.id : f.nom)}">${la ? 'Au fort' : 'Accueillir au fort'}</button>`;
  }
  const foB = (k, v, t, o) => { o = o || {}; return `<button class="${o.cls || 'btn'}" data-a="fo" data-k="${k}" ${v == null ? '' : `data-v="${esc(v)}"`} ${o.n == null ? '' : `data-n="${esc(o.n)}"`} ${o.on == null ? '' : `aria-pressed="${!!o.on}"`} ${o.lib ? `aria-label="${esc(o.lib)}"` : ''} ${o.non ? 'disabled' : ''}>${t}</button>`; };
  const foCarte = (k, v, titre, sous, o) => foB(k, v, `<b>${titre}</b><small>${sous}</small>`, Object.assign({ cls: 'fo-choix' }, o));
  const foCases = (k, n, neuves, cls, lib) => `<div class="fo-cases ${cls || ''}" role="img" aria-label="${lib || ''}${k} cases sur ${n}">${Array.from({ length: n }, (_, j) => `<i class="${j < k ? (j >= k - (neuves || 0) ? 'n' : 'p') : ''}"></i>`).join('')}</div>`;
  const foMurs = (n, m) => foCases(n, m, 0, 'murs', 'Murs : ');
  const foCompte = (k, t, n, min, max, sous) => `<div class="fo-compte"><span>${t}${sous ? `<small>${sous}</small>` : ''}</span>${foB(k, -1, '−', { lib: t + ' : un de moins', non: n <= min })}<output>${n}</output>${foB(k, 1, '+', { lib: t + ' : un de plus', non: n >= max })}</div>`;
  const foNombres = (k, cur, de0, a, max) => `<div class="fo-nombres" style="--k:${a - de0 + 1}">${Array.from({ length: a - de0 + 1 }, (_, i) => i + de0).map((j) => foB(k, j, j, { on: cur === j, non: j > max })).join('')}</div>`;
  function pageFort() {
    const f = G.camp.fort; const seance = G.ecran === 'seance'; const u = G.ui.fort;
    const tete = `<div class="fo-tete">${seance ? '<button class="btn" data-a="panneau" data-p="scene">‹ Scène</button>' : '<button class="btn" data-a="accueil">‹ Accueil</button>'}<button class="btn" data-a="fil-onglet" data-v="tenir">Campagne</button><h2>${f ? esc(f.nom) + `<span> · séance ${f.se}</span>` : 'Le fort'}</h2>${f && f.et >= 0 && !f.as ? foB('accueil', '', '+ Accueillir') : ''}</div>`;
    if (!f) return `<div class="fort">${tete}${fonderFort()}</div>`;
    const g = gensFort(); const page = u.menace || u.aj || (u.sel && g.some((h) => h.id === u.sel && h.la)); const calme = f.et === 2 && !page;
    const gauche = f.et < 0 ? premierChantier(f, g) : page ? foGens(f, g) + (u.menace ? choixMenace(f) : u.aj ? foAccueil(f, g) : foHabitant(f, g.find((h) => h.id === u.sel)) + `<div class="fo-bas">${foB('retour', '', '‹ Le fort')}</div>`)
      : (calme ? '' : foGens(f, g)) + `<div class="fo-pas">${['On reçoit', 'Les dés', 'On choisit'].map((t, j) => `<span class="${j === f.et ? 'ici' : j < f.et ? 'ok' : ''}">${t}</span>`).join('')}</div>` + [foRecoit, foJet, foChoix, foParti][f.et](f, g);
    return `<div class="fort">${tete}<div class="fo-corps"><div>${f.as || (calme && f.men === '?') ? '' : `<div class="fo-plan">${Fo.dessin(f)}</div>`}${gauche}</div><div>${foEtat(f, g)}</div></div></div>`;
  }
  const NOTE_FORT = '---\ntype: fort\n---\n# Nom du fort\n\n**Péons** : 6\n**Menace** : Nom de la faction\n\n| Nom | Métier | Pouvoir | Phrase | Péons | Au fort |\n| --- | --- | --- | --- | --- | --- |\n| Odile | pêcheuse | rations | « Mangez-le vite. » | 1 | oui |\n| Renaud | forgeron | matériel |  | 0 | à venir |\n| Lise | boulangère |  |  | 1 | oui |';
  function fonderFort() {
    const n = G.noteFort; const u = G.ui.fort; const x = n && n.gens.filter((h) => h.la);
    if (n) return `<div class="fo-fonder"><p class="fo-gros">${esc(n.nom)}</p><p>${pl(x.filter((h) => h.pouvoir).length, 'expert')} sur place, ${pl(n.peons, 'péon')}, 4 cases de mur.</p>${foB('fonder', '', 'Ouvrir le fort', { cls: 'btn or' })}</div>`;
    u.neuf = u.neuf || { nom: '' };
    return `<div class="fo-fonder"><p>À chaque séance, les joueurs reçoivent ce que deux de leurs experts ont préparé, lancent un dé chacun pour le fort, puis choisissent les deux experts suivants.</p>
      <label class="lbl" for="fo-nom">Nom du fort</label><input id="fo-nom" class="champ" data-a="fo-texte" data-k="neuf" data-c="nom" value="${esc(u.neuf.nom)}" maxlength="60" autocomplete="off"><button class="btn or" data-a="fo" data-k="fonder" data-fo-ok ${u.neuf.nom.trim() ? '' : 'disabled'}>Ouvrir le fort</button>
      <p>Ou écris ses habitants dans une note Obsidian, puis importe-la depuis l'accueil. Pouvoirs reconnus : rations, péons, chantier, menace, question, tonneau, matériel, murs, entraînement. Tout autre texte est affiché tel quel. Une case Pouvoir vide : un simple habitant.</p><pre>${esc(NOTE_FORT)}</pre></div>`;
  }
  const foChantiers = (f, g, k, cur) => `<div class="fo-deux">${Fo.chantiers(f, g).map((x) => foCarte(k, x, `${Fo.nom(x)} · ${Fo.cases(x)} cases`, esc(Fo.effet(g, x)), { on: cur === x })).join('')}</div>`;
  const premierChantier = (f, g) => `<h3 class="fo-gros">Par quoi commencer ?</h3><p>La première case est offerte. Le choix du chantier décide de ce que le fort devient.</p>${foChantiers(f, g, 'commencer', null)}`;
  function foEtat(f, g) {
    const k = f.ch; const fini = k && Fo.fini(f, k);
    return `<div class="fo-carte"><b>Murs : ${pl(Fo.murs(f), 'case')}${f.br ? ` sur ${Fo.mursMax(f)}` : ''}</b>${foMurs(Fo.murs(f), Fo.mursMax(f) + f.tmp)}${foCompte('peons', 'Péons', f.pe, 0, 99, `une case de mur de plus à ${(Math.floor(f.pe / 10) + 1) * 10}`)}</div>
      ${k ? `<div class="fo-carte"><small>${fini ? 'Chantier terminé' : 'Chantier en cours'}</small><b>${Fo.nom(k)}</b>${foCases(f.pr[k], Fo.cases(k), f.et === 2 ? f.av : 0)}<small>${esc(Fo.effet(g, k))}</small>${Fo.peutDonner(f) && f.et !== 0 ? foB('don', '', 'Don du groupe : +1 case', { cls: 'btn plein' }) : ''}</div>` : ''}
      <div class="fo-carte"><b>Menace</b>${foCases(Math.min(f.me, Fo.menaceMax(f)), Fo.menaceMax(f), 0, 'mal')}${foB('menace', '', esc(f.menace || 'Qui menace le fort ?'), { cls: 'btn plein' })}</div>`;
  }
  const foGens = (f, g) => { const sans = g.filter((h) => h.la && !h.pouvoir); return `<div class="fo-gens">${Fo.experts(g).map((h) => foB('fiche', h.id, esc(h.nom), { cls: (h.st ? 'mal ' : '') + (Fo.pret(f, h) ? '' : 'attend'), on: G.ui.fort.sel === h.id })).join('')}${sans.map((h) => foB('fiche', h.id, esc(h.nom), { cls: 'sans', on: G.ui.fort.sel === h.id })).join('')}</div>`; };
  const foPhrase = (h) => (h.phrase ? `<q>${esc(h.phrase)}</q>` : '');
  const foRecoit = (f, g) => `<h3 class="fo-gros">Le fort vous a envoyé</h3>${Fo.recus(f, g).map((h) => `<div class="fo-don"><b>${esc(h.nom)}${h.metier ? ', ' + esc(h.metier) : ''}</b>${esc(Fo.arrive(h))}${h.pouvoir === 'question' && f.q ? ` <b>« ${esc(f.q)} »</b>` : ''}${foPhrase(h)}</div>`).join('')}<div class="fo-bas">${foB('recu', '', 'C\'est donné, on passe aux dés', { cls: 'btn or' })}</div>`;
  function foJet(f, g) {
    const n = desFort(); const b = Fo.envoie(f, g, 'chantier'); const v = Fo.envoie(f, g, 'menace');
    return `<h3 class="fo-gros">${groupe().length === 1 ? 'Lance un dé pour le fort' : 'Chaque joueur lance un dé pour le fort'}</h3><p class="petit">${pl(n, 'dé')}. Le chantier avance de ${b ? '3 cases, dont 2 grâce à ' + esc(b.nom) : '1 case'}, plus 1 par 6.</p>
      <div class="fo-jet"><b>Combien de 6 ?<small>Une case de plus chacun</small></b>${foNombres('x6', f.x6, 0, n, n - f.x1)}</div><div class="fo-jet"><b>Combien de 1 ?<small>La Menace monte${v ? ', mais ' + esc(v.nom) + ' en arrête un' : ' d\'autant'}</small></b>${foNombres('x1', f.x1, 0, n, n - f.x6)}</div>
      ${f.br ? `<div class="fo-deux">${foCarte('reparer', '', 'Réparer les murs d\'abord', pl(f.br, 'case') + ' abîmée' + (f.br > 1 ? 's' : ''), { on: f.rep })}</div>` : ''}<div class="fo-bas">${foB('jet', '', 'Voir ce qui a bougé', { cls: 'btn or' })}</div>`;
  }
  const foBilan = (f) => `<ul class="fo-bilan">${f.bi.map(([a, b]) => `<li><b>${esc(a)}</b> : ${esc(b)}</li>`).join('')}</ul>`;
  function foChoix(f, g) {
    if (f.as) return foAssaut(f);
    const corriger = foB('corriger', '', '‹ Corriger les dés'); const qui = esc(f.menace || 'l\'ennemi');
    if (f.men === '?') return `<div class="fo-alerte"><b>La Menace frappe. Devant le fort : ${qui}.</b> Qui défend les murs ?<div class="fo-deux">${foCarte('defend', 'dpj', 'Les PJ rentrent', '+1 dé, mais il faut revenir', { on: f.dpj })}${foCarte('defend', 'dex', 'Les experts se battent', '+2 dés, mais aucun envoi la prochaine fois', { on: f.dex })}</div>${foB('preparer', '', 'Préparer l\'assaut', { cls: 'btn or plein' })}</div>${foBilan(f)}<div class="fo-bas">${corriger}</div>`;
    const n = Fo.aChoisir(f, g); const ex = Fo.experts(g); const attend = ex.filter((h) => !Fo.pret(f, h)); const fini = Fo.fini(f, f.ch) && Fo.chantiers(f, g).length;
    return `${f.men ? `<div class="fo-alerte">${esc(f.men)}</div>` : ''}${foBilan(f)}${fini ? `<h4>Prochain chantier</h4>${foChantiers(f, g, 'suite', f.suite)}` : ''}
      ${f.mob ? '<p><b class="fo-or">Les experts se reposent.</b> Ils se sont battus : pas d\'envoi la prochaine fois.</p>' : ex.length ? `<h4>${n === 1 ? 'Un expert' : 'Deux experts'} pour la prochaine séance (${f.pick.length} sur ${n})</h4><div class="fo-experts">${ex.filter((h) => Fo.pret(f, h)).map((h) => foCarte('expert', h.id, esc(h.nom), h.st ? Fo.ETATS[h.st] : f.rec.includes(h.id) ? 'Vient de servir' : esc(Fo.choix(h)), { on: f.pick.includes(h.id), non: !Fo.libre(f, h) || (!f.pick.includes(h.id) && f.pick.length >= n) })).join('')}</div>` : '<p>Aucun expert au fort pour l\'instant : touche « + Accueillir ».</p>'}
      ${f.pick.some((id) => { const h = g.find((x) => x.id === id); return h && h.pouvoir === 'question'; }) ? `<input class="champ" id="fo-q" maxlength="160" data-a="fo-question" aria-label="La question posée" placeholder="La question posée" value="${esc(f.q)}" autocomplete="off">` : ''}
      ${attend.length ? `<p class="petit">Attendent leur atelier : ${attend.map((h) => esc(h.nom) + ' (' + Fo.nom(Fo.atelier(h)).toLowerCase() + ')').join(', ')}.</p>` : ''}<div class="fo-bas">${corriger}${foB('partir', '', f.mob || !n ? 'Continuer' : 'C\'est choisi', { cls: 'btn or', non: !Fo.pretAPartir(f, g) })}</div>`;
  }
  function foParti(f, g) {
    const l = f.pick.map((id) => g.find((h) => h.id === id)).filter(Boolean); const p = Fo.parPigeon(f, g); const deja = l.find((h) => h.id === f.deja); const attend = fortAttend();
    const pigeon = !Fo.fini(f, 'pigeonnier') || !l.length || attend ? '' : deja ? `<div class="fo-don"><b>Par pigeon : ${esc(deja.nom)}</b>${esc(Fo.arrive(deja))}${foPhrase(deja)}</div>` : p.length ? `<h4>Pigeonnier : recevoir un envoi tout de suite ?</h4><div class="fo-deux">${p.map((h) => foCarte('pigeon', h.id, esc(h.nom), esc(Fo.choix(h)))).join('')}</div>` : '';
    return `<h3 class="fo-gros">${attend ? 'Nouvelle séance ?' : 'C\'est parti, bonne séance'}</h3><p>${l.length ? `${l.map((h) => esc(h.nom)).join(' et ')} ${l.length > 1 ? 'se mettent' : 'se met'} au travail. Vous recevrez ${l.length > 1 ? 'leur' : 'son'} envoi à la séance ${f.se + 1}.` : 'Aucun envoi la prochaine fois. Le fort avancera quand même.'}</p>${pigeon}
      <div class="fo-bas">${f.retour && !f.deja && !attend ? foB('rouvrir', '', '‹ Changer') : ''}${foB('suivante', '', 'Commencer la séance ' + (f.se + 1), { cls: attend ? 'btn or' : 'btn' })}</div>
      <h4>Ce qui s'est passé</h4><ul class="fo-hist">${f.jo.slice(0, 6).map(([s, t]) => `<li><b>Séance ${s}.</b> ${esc(t)}</li>`).join('')}</ul>`;
  }
  function foAssaut(f) {
    const a = f.as; const qui = esc(f.menace || 'L\'ennemi');
    if (a.st === 0) {
      const b = ['tir', 'forge', 'armes'].filter((k) => Fo.fini(f, k));
      return `<h3 class="fo-gros">L'assaut se prépare</h3><p>${a.pj ? 'Les PJ sont sur les murs : +1 dé.' : 'Le fort se bat sans les PJ.'}${a.ex ? ' Les experts se battent : +2 dés.' : ''}</p><div class="fo-carte">${foCompte('attaque', 'Dés d\'Attaque de l\'ennemi', a.A, 1, 12)}<small>${a.sug} conseillés : 4 au premier assaut, puis 1 de plus à chaque fois. C'est toi qui décides.</small></div>${b.length ? `<h4>Vos bâtiments vous aident</h4><ul class="fo-bilan">${b.map((k) => `<li><b>${Fo.nom(k)}</b> : ${Fo.BATIMENTS[k][2]}</li>`).join('')}</ul>` : ''}<div class="fo-bas">${foB('abandon', '', '‹ Retour')}${foB('assaillir', '', 'Commencer l\'assaut', { cls: 'btn or' })}</div>`;
    }
    if (a.st === 1) return `<h3 class="fo-gros">Assaut, tour ${a.tour}</h3><div class="fo-deux"><div class="fo-carte"><b>Le fort lance ${pl(Fo.des(f), 'dé')}</b><small>${Fo.force(f).map(([t, n]) => t + ' ' + n).join(' · ')}</small>${foMurs(a.m, a.m0)}</div><div class="fo-carte"><b>L'ennemi lance ${pl(a.A, 'dé')}</b><small>${qui}</small>${foCases(a.A, a.A0, 0, 'mal')}</div></div>
      <div class="fo-jet"><b>Les 6 du fort</b>${foNombres('hd', a.hd, 0, 6, Fo.des(f))}</div><div class="fo-jet"><b>Les 6 de l'ennemi</b>${foNombres('ha', a.ha, 0, 6, a.A)}</div><p class="petit">Chaque 6 enlève une case en face. Les deux jets comptent en même temps.</p><div class="fo-bas">${foB('tour', '', a.hd >= a.A || a.ha >= a.m ? 'Finir l\'assaut' : 'Tour suivant', { cls: 'btn or' })}</div>`;
    const b = Fo.pertes(f); const s = b.cases > 1 ? 's' : '';
    return `<h3 class="fo-gros">${b.tenu ? 'Le fort a tenu' : 'Les murs ont cédé'}</h3><p>${b.cases ? `${pl(b.cases, 'case')} de mur perdue${s}.` : 'Pas une pierre n\'est tombée.'}${b.tenu ? '' : ' L\'ennemi est entré : un bâtiment est abîmé et un expert est blessé. Choisis lequel en touchant son nom.'}</p>${b.cases && f.pe ? `<div class="fo-carte"><b>Lance ${b.cases}d6 pour les péons</b>${foCompte('total', 'Total des dés', a.tot, b.cases, b.cases * 6)}<small>${pl(b.absents, 'péon')} à l'appel. ${b.tenu ? 'La moitié revient : ' + b.reviennent + '.' : 'Personne ne revient, les murs ont cédé.'} Il en reste ${f.pe - b.net}.</small></div>` : ''}<div class="fo-bas">${foB('finir', '', 'Continuer', { cls: 'btn or' })}</div>`;
  }
  function foHabitant(f, h) {
    const at = Fo.atelier(h);
    return `<h3 class="fo-gros">${esc(h.nom)}${h.metier ? ', ' + esc(h.metier) : ''}</h3>${h.pouvoir ? `<p><b class="fo-or">Son pouvoir.</b> ${esc(Fo.choix(h))}.</p>` : '<p>Habite au fort, sans pouvoir à choisir.</p>'}${at ? `<p class="petit">${Fo.fini(f, at) ? Fo.nom(at) + ' : construit.' : 'Il faut encore son atelier : ' + Fo.nom(at).toLowerCase() + '.'}</p>` : ''}
      <h4>Son état</h4><div class="fo-puces">${Fo.ETATS.map((t, j) => foB('etat', j, t, { n: h.id, on: h.st === j })).join('')}</div>${h.st && h.pouvoir ? '<p class="petit">En attendant, on ne peut pas faire appel à ses services.</p>' : ''}${foB('partir-du-fort', h.id, 'Quitte le fort')}`;
  }
  function foAccueil(f, g) {
    const x = G.ui.fort.aj; const l = g.filter((h) => !h.la); const connu = l.find((h) => h.id === A.norm(x.nom));
    const libres = Object.keys(Fo.POUVOIRS).filter((k) => !g.some((h) => h.pouvoir === k));
    return `<h3 class="fo-gros">Accueillir quelqu'un</h3>${l.length ? `<div class="fo-puces">${l.map((h) => foB('arrivant', h.id, esc(h.nom), { on: connu === h })).join('')}</div>` : ''}
      ${connu ? `<p>${connu.pouvoir ? esc(Fo.choix(connu)) + '.' : 'Habitera au fort, sans pouvoir.'}${Fo.atelier(connu) ? ' Atelier : ' + Fo.nom(Fo.atelier(connu)).toLowerCase() + '.' : ''}</p>` : ''}
      <label class="lbl" for="fo-n">${l.length ? 'Ou quelqu\'un d\'autre' : 'Son nom'}</label><input id="fo-n" class="champ" data-a="fo-texte" data-k="aj" data-c="nom" value="${esc(connu ? '' : x.nom)}" placeholder="Nom" maxlength="60" autocomplete="off">
      ${connu ? '' : `<input class="champ" data-a="fo-texte" data-k="aj" data-c="metier" aria-label="Métier" value="${esc(x.metier)}" placeholder="Métier" maxlength="60" autocomplete="off">${libres.length ? `<h4>Son pouvoir</h4><div class="fo-experts">${foCarte('pouvoir', '', 'Aucun', 'Un habitant', { on: !x.pouvoir })}${libres.map((k) => foCarte('pouvoir', k, esc(Fo.POUVOIRS[k][0]), Fo.POUVOIRS[k][3] ? 'Avec : ' + Fo.nom(Fo.POUVOIRS[k][3]).toLowerCase() : 'Tout de suite', { on: x.pouvoir === k })).join('')}</div>` : ''}`}
      <div class="fo-carte">${foCompte('amenes', 'Péons amenés', x.peons, 0, 20)}</div><div class="fo-bas">${foB('retour', '', 'Annuler')}<button class="btn or" data-a="fo" data-k="accueillir" data-fo-ok ${x.nom.trim() ? '' : 'disabled'}>Accueillir</button></div>`;
  }
  function choixMenace(f) {
    const x = G.ui.fort.menace;
    return `<h3 class="fo-gros">Qui menace le fort ?</h3>${G.fil.factions.length ? `<div class="fo-puces">${G.fil.factions.map((y) => foB('menacer', y.nom, esc(y.nom), { on: f.menace === y.nom })).join('')}</div>` : ''}<label class="lbl" for="fo-m">${G.fil.factions.length ? 'Ou quelqu\'un d\'autre' : 'Son nom'}</label><input id="fo-m" class="champ" data-a="fo-texte" data-k="menace" data-c="nom" value="${esc(x.nom)}" maxlength="60" autocomplete="off"><div class="fo-bas">${foB('retour', '', 'Annuler')}<button class="btn or" data-a="fo" data-k="menacer" data-fo-ok ${x.nom.trim() ? '' : 'disabled'}>C'est noté</button></div>`;
  }
  // Tous les gestes du fort. Ceux de « vue » ne changent que l'écran ; les autres s'enregistrent et s'annulent.
  function toucherFort(k, v, n) {
    const u = G.ui.fort; const f = G.camp.fort; const g = f && gensFort(); let haut = false;
    const vue = {
      fiche: () => { allerFort(); u.sel = v; }, retour: () => { u.sel = u.aj = u.menace = null; }, menace: () => { u.sel = u.aj = null; u.menace = { nom: '' }; },
      accueil: () => { const h = v && g.find((x) => x.id === v); const fi = v && G.ecran === 'seance' && fiche(G.etat.fiche); allerFort(); u.aj = { nom: h ? h.nom : v || '', metier: '', pouvoir: null, peons: h ? h.peons : 0 }; if (fi && !h) u.aj.nom = fi.nom; },
      arrivant: () => { const h = g.find((x) => x.id === v); u.aj = { nom: h.nom, metier: '', pouvoir: null, peons: h.peons }; }, pouvoir: () => { u.aj.pouvoir = v || null; }, amenes: () => { u.aj.peons += +v; },
    }[k];
    if (vue) { vue(); if (G.ecran === 'seance') sauver(); rendre(); if (!['pouvoir', 'amenes', 'arrivant'].includes(k)) hautFort(); return; }
    const jeu = {
      fonder: () => { G.camp.fort = Fo.neuf(G.noteFort || { nom: u.neuf.nom.trim() }); }, commencer: () => Fo.commencer(f, v), recu: () => Fo.donner(f, g), x6: () => { f.x6 = +v; }, x1: () => { f.x1 = +v; }, reparer: () => { f.rep = !f.rep; },
      jet: () => Fo.jet(f, g), corriger: () => Fo.revenir(f, 'avant'), rouvrir: () => { noterFort(null); Fo.revenir(f, 'retour'); }, suite: () => { f.suite = v; }, expert: () => { if (!f.pick.includes(v) && (g.find((h) => h.id === v) || {}).pouvoir === 'question') f.q = ''; Fo.choisir(f, g, v); },
      partir: () => noterFort(Fo.partir(f, g, Date.now())), pigeon: () => Fo.pigeon(f, g, v), suivante: () => Fo.suivante(f, g), don: () => Fo.don(f), peons: () => Fo.peons(f, +v),
      defend: () => { f[v] = !f[v]; }, preparer: () => Fo.preparer(f), abandon: () => { f.as = null; }, assaillir: () => Fo.assaillir(f), attaque: () => { f.as.A += +v; }, hd: () => { f.as.hd = +v; }, ha: () => { f.as.ha = +v; }, tour: () => Fo.tour(f), total: () => { f.as.tot += +v; }, finir: () => Fo.finir(f),
      etat: () => Fo.etat(f, n, +v), 'partir-du-fort': () => { Fo.quitter(f, v); u.sel = null; }, accueillir: () => { const x = u.aj; Fo.accueillir(f, G.noteFort, x); u.aj = null; }, menacer: () => { f.menace = v || u.menace.nom.trim(); u.menace = null; },
    }[k];
    haut = !/^(x6|x1|reparer|suite|expert|don|peons|defend|attaque|hd|ha|total|etat|pigeon)$/.test(k);
    faireCampagne(jeu); if (haut) hautFort();
  }
  // Une ligne au journal par séance du fort. Depuis l'accueil, elle ne reste que dans l'historique du fort.
  function noterFort(t) { const cle = 'fort:' + G.camp.fort.se; if (G.ecran !== 'seance') return; G.etat.journal = G.etat.journal.filter((l) => l.cle !== cle); if (t) noter('Fort', t, cle); }
  function hautFort() { document.querySelectorAll('.p-fort, .fo-corps > div').forEach((e) => { e.scrollTop = 0; }); if (G.ecran !== 'seance') window.scrollTo(0, 0); }
  // Sur téléphone, le dessin défile : le chantier en cours reste au milieu.
  function montrerChantier() { const c = $('.fo-plan'); const x = c && c.querySelector('g.c'); if (!x || c.scrollWidth <= c.clientWidth) return; const r = x.getBoundingClientRect(); c.scrollLeft += r.left + r.width / 2 - c.getBoundingClientRect().left - c.clientWidth / 2; }

  // ---------- Le fil de la campagne : légendes, factions, objets, visages ----------
  // Les textes viennent des notes de tous les épisodes gardés (js/fil.js) ; G.camp.fil ne garde que ce que le MJ touche.
  const ONGLETS = [['tenir', 'À tenir'], ['blessures', 'Blessures'], ['fort', 'Fort'], ['legendes', 'Légendes'], ['factions', 'Factions'], ['objets', 'Objets'], ['visages', 'Visages']];
  function lireFil() {
    const paquets = listePaquets().map((x) => lireJ(K.paquet(x.id), null)).filter(Boolean).sort((a, b) => String(a.cree || '').localeCompare(String(b.cree || '')));
    const notes = ((G.camp && G.camp.notesFil) || []).concat(...paquets.map((p) => p.notes));
    G.fil = F.reunir(notes);
    G.table = Object.assign({}, ...notes.filter(W.estTable).map((n) => W.lireTable(n.texte)));
    const tr = notes.filter(Li.estTable).pop(); G.tresors = tr ? Li.lireTable(tr.texte) : null;
    const fort = notes.filter(Fo.estNote).pop(); G.noteFort = fort ? Fo.lireNote(fort) : null;
    G.notesPj = notes.filter(Hi.estNote);
  }
  // Un épisode supprimé laisse à la campagne ses notes du fil : rien de ce qui a été suivi ne disparaît.
  function garderNotesFil(id) {
    const p = lireJ(K.paquet(id), null); if (!p) return;
    const notes = p.notes.filter((n) => F.concerne(n) || W.estTable(n) || Li.estTable(n) || Fo.estNote(n) || Hi.estNote(n)); const cle = (n) => A.norm(A.base(n.chemin));
    G.camp.notesFil = G.camp.notesFil.filter((x) => !notes.some((n) => cle(n) === cle(x))).concat(notes);
  }
  const suivi = (x) => (G.camp.fil[x.s] || {})[x.cle] || {}; // une faction n'a que son horloge
  function suivre(x, val) { G.camp.fil[x.s][x.cle] = Object.assign({}, suivi(x), val); }
  const entendue = (x) => (suivi(x).e || []).length > 0;
  const entree = (el) => G.fil[el.dataset.s].find((x) => x.cle === el.dataset.k);
  const groupe = () => (G.ecran === 'seance' ? G.etat.pj : G.camp.groupe);
  const txtFil = (t) => (G.ecran === 'seance' ? inl(t) : esc(sansMarques(t)));
  const horlogeDe = (x) => G.camp.horloges.find((h) => h.fil === x.cle);
  const SAVOIR = ['Ignore', 'Doute', 'Sait'];
  const perce = (x) => { const sa = suivi(x).sa || {}; return Object.keys(sa).filter((n) => sa[n]).map((n) => n + (sa[n] === 2 ? ' sait' : ' doute')).join(', '); };
  // Le porteur touché en séance passe avant celui écrit dans la note.
  function porteurDe(x) {
    const p = suivi(x).p; if (p) return p;
    const n = sansMarques(x.porteur); if (!n) return '';
    return groupe().find((g) => A.norm(n).split(/[^\p{L}\p{N}'-]+/u).includes(A.norm(g))) || 'Un autre';
  }
  function sousTitre(x) {
    if (x.s === 'legendes') { const e = suivi(x).e || []; const g = groupe(); return e.length ? 'Entendue par ' + (g.length && g.every((n) => e.includes(n)) ? 'tous' : e.join(', ')) : x.conteur ? 'Peut la raconter : ' + sansMarques(x.conteur) : x.parle ? 'Parle de : ' + sansMarques(x.parle) : ''; }
    if (x.s === 'factions') return sansMarques(x.geste || x.veut);
    if (x.s === 'objets') { const p = porteurDe(x); return p === 'Pas trouvé' ? 'Pas encore trouvé' : p === 'Un autre' ? (x.porteur && !suivi(x).p ? 'Porteur : ' + sansMarques(x.porteur) : 'Chez quelqu\'un d\'autre') : p ? 'Porteur : ' + p : sansMarques(x.statut || x.ou); }
    return perce(x) || 'Personne ne se doute de rien';
  }
  function ongletsCampagne() {
    const cur = G.ui.camp.onglet;
    return `<div class="fil-onglets" role="group" aria-label="Rubriques de la campagne">${ONGLETS.map(([k, t]) => `<button data-a="fil-onglet" data-v="${k}" aria-pressed="${k === cur}">${t}</button>`).join('')}</div>`;
  }
  function pageFil(s) {
    const u = G.ui.camp; const l = G.fil[s];
    if (!l.length) return `<div class="fil-vide"><p>${AIDE_FIL[s][0]}</p><pre>${esc(AIDE_FIL[s][1])}</pre><p class="petit">Réimporte ensuite l'épisode, ou tout ton coffre.</p></div>`;
    const ordre = s === 'legendes' ? l.filter((x) => !entendue(x)).concat(l.filter(entendue)) : l;
    const x = l.find((y) => y.cle === u.sel[s]) || ordre[0];
    const ligne = (y) => { const h = s === 'factions' && horlogeDe(y); return `<button class="fil-l ${s === 'legendes' && entendue(y) ? 'fait' : ''}" data-a="fil-choisir" data-s="${s}" data-k="${esc(y.cle)}" aria-pressed="${y === x}"><span><b>${esc(y.nom)}</b><small>${esc(sousTitre(y))}</small></span>${h ? `<span class="fil-mini" role="img" aria-label="Horloge : ${h.k} sur ${h.n}">${Array.from({ length: h.n }, (_, i) => `<i class="${i < h.k ? 'on' : ''}"></i>`).join('')}</span>` : ''}</button>`; };
    const partie = (t, m) => (m.length ? `<h2>${t} · ${m.length}</h2>${m.map(ligne).join('')}` : '');
    const liste = s === 'legendes' ? partie('À placer', l.filter((y) => !entendue(y))) + partie('Déjà entendues', l.filter(entendue)) : l.map(ligne).join('');
    return `<div class="fil ${u.ouvert ? 'ouvert' : ''}"><div class="fil-liste" data-garde="fil:${s}">${liste}</div><article class="fil-detail" data-garde="fil:${s}:${esc(x.cle)}"><button class="btn fil-retour" data-a="fil-liste">‹ Liste</button>${detailFil(x)}</article></div>`;
  }
  const AIDE_FIL = {
    legendes: ['Aucune légende dans les notes importées. Écris une note par légende dans Obsidian :', '---\ntype: légende\n---\n# Titre de la légende\n\n**Conteur** : [[Nom]]\n**Parle de** : [[Nom]]\n\n> *Le texte à lire à voix haute.*'],
    factions: ['Aucune faction dans les notes importées. Ajoute « Prochain geste » à la fiche d\'un groupe ou d\'un puissant :', '**Veut** : le but affiché\n**Cache** : le vrai but\n**Prochain geste** : ce qu\'ils font ensuite\n**Horloge** : ce qui approche'],
    objets: ['Aucun objet de campagne dans les notes importées. L\'appli lit les fiches de type artefact :', '---\ntype: artefact\n---\n# Nom de l\'objet\n\n**Où** : le lieu\n**Porteur** : [[Nom]]\n**Qui la veut** : [[Nom]]'],
    visages: ['Aucun déguisement dans les notes importées. Ajoute ces lignes à la fiche du personnage :', '**Visages** : un nom · un autre nom\n**En vrai** : qui il est\n**Signe** : ce qui le trahit'],
  };
  function detailFil(x) {
    const d = `data-s="${x.s}" data-k="${esc(x.cle)}"`; const noms = groupe(); const st = suivi(x);
    const kv = (l) => { const m = l.filter(([, v]) => v); return m.length ? `<dl class="fil-kv">${m.map(([k, v, secret]) => `<dt class="${secret ? 'secret' : ''}">${k}</dt><dd>${txtFil(v)}</dd>`).join('')}</dl>` : ''; };
    const sansGroupe = '<p class="petit">Les noms des joueurs manquent : ouvre un épisode et ajoute-les dans l\'écran de combat.</p>';
    const puces = (l, on, a) => `<div class="fil-puces">${l.map((n) => `<button class="btn" data-a="${a}" ${d} data-n="${esc(n)}" aria-pressed="${on(n)}">${esc(n)}</button>`).join('')}</div>`;
    let h = `<h3>${esc(x.nom)}</h3>`;
    if (x.s === 'legendes') {
      const e = st.e || []; const tous = noms.concat(e.filter((n) => !noms.includes(n)));
      h += `<div class="fil-lu">${x.lire.map((t) => `<p>${txtFil(t)}</p>`).join('')}</div>` + kv([['Parle de', x.parle], ['Conteur', x.conteur]]);
      h += e.length ? `<h2>Qui l'a entendue ?</h2>${puces(tous, (n) => e.includes(n), 'fil-pj')}${st.o ? `<p class="petit">${esc(st.o)}</p>` : ''}<button class="btn" data-a="fil-entendue" ${d}>Pas encore entendue</button>` : noms.length ? `<button class="btn or" data-a="fil-entendue" ${d}>Entendue</button>` : sansGroupe;
    } else if (x.s === 'factions') {
      const c = horlogeDe(x); const nom = sansMarques(x.horloge);
      h += kv([['Montre', x.veut], ['Cache', x.cache, true], ['Prochain geste', x.geste]]);
      h += c ? `<h2>${esc(c.t)}</h2>${casesHorloge(c)}` : `<h2>Horloge${nom ? ' : ' + esc(nom) : ''}</h2><p class="petit">Une menace qui avance case par case, quand tu le décides.</p><div class="fil-puces">${[4, 6, 8].map((n) => `<button class="btn" data-a="fil-horloge" ${d} data-n="${n}">${n} cases</button>`).join('')}</div>`;
    } else if (x.s === 'objets') {
      const p = porteurDe(x);
      h += kv([['Où', x.ou], ['État', x.statut], ['Porteur', p === 'Un autre' && !st.p ? x.porteur : ''], ['Qui le veut', x.veut], ['Parties', x.parties]]);
      h += `<h2>Qui le porte ?</h2>${puces(noms.concat('Un autre', 'Pas trouvé'), (n) => p === n, 'fil-porteur')}`;
    } else {
      const sa = st.sa || {};
      h += kv([['Se montre', x.montre], ['En vrai', x.vrai, true], ['Signe', x.signe]]);
      h += `<h2>Qui a percé quoi ?</h2>${noms.length ? `<div class="fil-savoir">${noms.map((n) => `<b>${esc(n)}</b><div role="group" aria-label="${esc(n)}">${SAVOIR.map((t, i) => `<button data-a="fil-sait" ${d} data-n="${esc(n)}" data-v="${i}" aria-pressed="${(sa[n] || 0) === i}">${t}</button>`).join('')}</div>`).join('')}</div>` : sansGroupe}`;
    }
    return h + (G.ecran === 'seance' && fiche(x.id) ? `<button class="btn fil-fiche" data-a="fiche" data-id="${esc(x.id)}">Ouvrir la ${x.s === 'legendes' ? 'note' : 'fiche'}</button>` : '');
  }
  // Une seule ligne par séance et par sujet dans le journal : on corrige, on n'empile pas.
  function noterFil(k, x, t) {
    if (G.ecran !== 'seance') return;
    const cle = 'fil:' + x.s + ':' + x.cle; const ec = seanceEnCours();
    G.etat.journal = G.etat.journal.filter((l) => !(l.cle === cle && ec && l.s === ec.id));
    if (t) noter(k, x.nom + ' · ' + t, cle);
  }
  function rappelFil(noms) {
    const f = F.pourScene(G.fil, noms); const legendes = f.legendes.filter((x) => !entendue(x));
    const ligne = (x, mot, t, petits) => `<div class="camp-l"><button class="btn ${x.s === 'legendes' ? 'or' : ''}" data-a="fil-voir" data-s="${x.s}" data-k="${esc(x.cle)}" aria-label="${mot} : ${esc(x.nom)}">${mot}</button><div><span class="tx">${t}</span>${petits.filter(Boolean).map((p) => `<small>${esc(sansMarques(p))}</small>`).join('')}</div></div>`;
    return f.visages.map((x) => ligne(x, 'Ouvrir', `<b>${esc(x.nom)}</b>${x.montre ? ' se montre : ' + esc(sansMarques(x.montre)) : ' n\'est pas ce qu\'il paraît'}`, [x.signe && 'Signe : ' + x.signe, sousTitre(x)]))
      .concat(legendes.map((x) => ligne(x, 'Raconter', `Légende à placer : <b>${esc(x.nom)}</b>`, [sousTitre(x)])));
  }

  // Les personnages de la scène (les présents, sinon ceux qu'elle cite), leurs noms, et de quoi savoir si une ligne parle d'eux.
  function autourDe(sc) {
    const ids = (sc.presents.length ? sc.presents.map((p) => p.fiche).filter(Boolean) : sc.fiches).filter((id, i, l) => fiche(id) && estPerso(fiche(id)) && l.indexOf(id) === i);
    const noms = sc.presents.map((p) => p.nom).concat(...ids.map((id) => [fiche(id).nom, id].concat(fiche(id).alias))).map((n) => A.norm(sansMarques(n))).filter((n, i, l) => n.length > 2 && l.indexOf(n) === i);
    const cite = (l) => { const t = ' ' + A.norm(l.t + ' ' + (l.secours || '')).replace(/[^\p{L}\p{N}]+/gu, ' ') + ' '; return noms.some((n) => t.includes(' ' + n.replace(/[^\p{L}\p{N}]+/gu, ' ') + ' ')); };
    return { ids, noms, cite };
  }
  // En haut d'une scène : seulement ce qui concerne les personnages présents.
  function rendreRappel(sc) {
    const { ids, noms, cite } = autourDe(sc);
    const rang = G.ep.scenes.indexOf(sc);
    const l = lignesTenir().filter((x) => x.de !== G.ep.id + '|' + sc.id).concat(lignesIndices().filter((x) => !x.sc || (x.sc !== sc && (x.essentiel || G.ep.scenes.indexOf(x.sc) < rang)))).filter((x) => aVoir(x) && cite(x));
    const absents = ids.map(fiche).filter((f) => ['Mort', 'Disparu'].includes(etatDe(f.nom, f)));
    const fil = rappelFil(noms);
    if (!l.length && !absents.length && !fil.length) return '';
    const n = l.filter((x) => !x.fait).length + absents.length + fil.length; const ouvert = G.ui.camp.rappel;
    return `<section class="rappel"><button class="rappel-t" data-a="camp-rappel" aria-expanded="${ouvert}"><span>À te rappeler ici${n ? ' · ' + n : ' · tout est réglé'}</span><span>${ouvert ? '▾' : '▸'}</span></button>${ouvert ? absents.map((f) => `<p><b>${esc(f.nom)}</b> · noté « ${etatDe(f.nom, f).toLowerCase()} »</p>`).join('') + fil.join('') + l.map(ligneCampagne).join('') : ''}</section>`;
  }

  // ---------- « Ça cale » : trois relances tirées de la scène ----------
  function placesRelance() {
    const et = G.etat; const sc = scene(); const { ids, cite } = autourDe(sc); const rang = G.ep.scenes.indexOf(sc);
    // Un indice rangé dans une branche ne compte que si les joueurs l'ont prise.
    const ouvert = (k) => { const m = k.slice(k.lastIndexOf(':') + 1).split('.'); const debut = k.slice(0, k.lastIndexOf(':') + 1); return m.slice(0, -1).every((_, i) => { const p = debut + m.slice(0, i + 1).join('.'); const b = trouverBloc(p); return !b || b.t !== 'branche' || et.branches[p]; }); };
    // D'abord ceux de la scène, puis les indices essentiels manqués avant ; les essentiels en tête à chaque fois.
    const indices = indicesDe(G.ep).filter(({ k, b, sc: s }) => !et.indices[k] && (s === sc || (b.essentiel && et.jouees.includes(s.id) && G.ep.scenes.indexOf(s) < rang)) && ouvert(k))
      .map((x, i) => ({ x, r: (x.sc === sc ? 0 : 2000) + (x.b.essentiel ? 0 : 1000) + i })).sort((a, b) => a.r - b.r)
      .map(({ x: { k, b, sc: s } }) => ({ s: 'indice', cle: 'indice:' + k, essentiel: b.essentiel, ou: s === sc ? '' : 'scène ' + s.num, lignes: [['Indice', b.texte]].concat(b.secours ? [['Secours', b.secours]] : []) }));
    const persos = [].concat(...ids.map(fiche).filter((f) => !['Mort', 'Disparu'].includes(etatDe(f.nom, f))).map(Rl.personnes)).filter((x) => !['Mort', 'Disparu'].includes(etatDe(x.nom)));
    const attente = lignesTenir().filter((l) => !l.fait && l.de !== G.ep.id + '|' + sc.id);
    const tenir = attente.filter(cite).concat(attente.filter((l) => !cite(l))).map((l) => ({ s: 'tenir', cle: 'tenir:' + l.id, ou: (l.o || '').split(' · ').slice(0, 2).join(' · '), lignes: [['Promesse', l.t]] }));
    return Rl.places({ indices, persos, tenir });
  }
  function ouvrirRelance(et) {
    let r = et.relance;
    if (!r || r.scene !== et.scene) r = et.relance = { scene: et.scene, base: Math.floor(Math.random() * 24), tours: [0, 0, 0], faites: {} };
    // Rouvrir ne remontre pas une relance déjà utilisée.
    const places = placesRelance();
    [0, 1, 2].forEach((j) => { for (let n = 0; n < 24 && r.faites[Rl.carte(places, r, j).id]; n++) r.tours[j]++; });
    et.fiche = null; et.cote = 'cale';
  }
  const SOURCES = { indice: ['loupe', () => 'Indice pas trouvé'], perso: ['persos', (x) => 'Ce que veut ' + esc(x.nom)], tenir: ['signet', () => 'Promesse en attente'], imprevu: ['eclair', () => 'Imprévu'] };
  function panneauRelance() {
    const r = G.etat.relance; const places = placesRelance();
    return [0, 1, 2].map((j) => {
      const x = Rl.carte(places, r, j); const fait = !!r.faites[x.id]; const [ic, titre] = SOURCES[x.s];
      const lignes = x.lignes.length ? x.lignes.map(([a, b]) => `<p class="re-note"><b>${esc(a)}</b> : ${esc(sansMarques(b))}</p>`).join('') : '<p class="re-note">Passe-partout, hors de tes notes.</p>';
      return `<section class="relance r-${x.s} ${fait ? 'faite' : ''}"><button class="rond" data-a="cale-prendre" data-j="${j}" aria-pressed="${fait}" aria-label="${fait ? 'Annuler' : 'Je m\'en sers'} : ${esc(x.amorce)}">${fait ? '✓' : ''}</button>
        <div><p class="re-source">${I[ic]}<span>${titre(x)}${x.essentiel ? ' · essentiel' : ''}${x.ou ? ' · ' + x.ou : ''}</span></p><p class="re-amorce">${esc(x.amorce)}</p>${lignes}</div>
        <button class="re-autre" data-a="cale-autre" data-j="${j}" aria-label="Changer seulement cette relance">${I.refaire}</button></section>`;
    }).join('');
  }

  // ---------- L'histoire des PJ : Atout, secret, relation, Réputation (js/histoire.js) ----------
  // Un repère sous le passage qui contient un mot du PJ. Rien ne s'ouvre seul ; ce qui est joué vit dans le journal.
  const pjs = () => Hi.reunir(G.notesPj || [], G.etat.pj);
  const ligneHistoire = (x, sc) => { const cle = Hi.cle(x, sc.id); return G.etat.journal.find((l) => l.cle === cle); };
  function histoireScene(sc) {
    const l = pjs(); if (!l.some((p) => p.items.length)) return {};
    const s = seanceEnCours(); const deja = new Set(s ? G.etat.journal.filter((j) => j.k === 'Histoire' && idSeance(j) === s.id).map((j) => { const [, k, pj, , n] = j.cle.split('|'); return [k, pj, n].join('|'); }) : []);
    const r = Hi.pourScene(sc.blocs, sc.id, l, (x) => (ligneHistoire(x, sc) ? 'ici' : deja.has([x.k, x.pj, x.n].join('|')) ? 'seance' : ''), sc.presents.map((p) => p.nom + ' ' + (p.fiche || '')).join(' '));
    // Première entrée dans un lieu habité : aucune scène d'avant ne porte le même « Où ».
    const ou = A.norm(sansMarques(sc.lieu)); const avant = G.ep.scenes.slice(0, G.ep.scenes.indexOf(sc));
    const connu = Hi.plusConnu(l); if (connu && Hi.habite(lieuDevine(sc), [sc.lieu || '', sc.titre]) && !(ou && avant.some((y) => A.norm(sansMarques(y.lieu)) === ou))) r.haut = [connu].concat(r.haut || []);
    return r;
  }
  const IC_HISTOIRE = { secret: 'cadenas', atout: 'etoile', relation: 'anneaux', reputation: 'rumeur' };
  const cleRappel = (x) => [x.k, x.pj, x.n].join('|');
  function rappelsPj(l) {
    if (!l || !l.length) return ''; const et = G.etat; const sc = scene();
    return `<div class="hi-l">${l.map((x) => { const fait = !!ligneHistoire(x, sc); const k = cleRappel(x); return `<button class="hi-p ${fait ? 'fait' : ''}" data-a="histoire" data-k="${esc(k)}" aria-expanded="${et.cote === 'histoire' && !et.fiche && et.histoire.k === k}">${I[IC_HISTOIRE[x.k]]}<b>${esc(x.pj)}</b><span>${Hi.GENRES[x.k]}${fait ? ' · joué' : ''}</span></button>`; }).join('')}</div>`;
  }
  const rappelOuvert = () => Object.values(histoireScene(scene())).flat().find((x) => cleRappel(x) === G.etat.histoire.k);
  const questionHistoire = (x) => { const l = Hi.QUESTIONS[x.k]; return l[(G.etat.histoire.q[cleRappel(x)] || 0) % l.length]; };
  function panneauHistoire() {
    const x = rappelOuvert(); if (!x) return '<p class="petit">Rien à rappeler ici.</p>';
    const fait = !!ligneHistoire(x, scene());
    const regle = x.k === 'reputation' ? `${esc(x.pj)} est le PJ le plus connu : ${pl(x.score, 'dé')} à lancer pour tout le groupe. Un 6, et son nom est connu ici. Chez un autre peuple, la Réputation compte 2 de moins.`
      : x.k === 'atout' ? 'Après un jet raté en lien avec ça : 1d12 de plus, une fois par séance. Si ça échoue encore, l\'Atout est perdu.' : '';
    return `<section class="hi"><p class="re-source">${I[IC_HISTOIRE[x.k]]}<span>${esc(x.pj)} · ${Hi.GENRES[x.k]}${x.k === 'reputation' ? ' ' + x.score : ''}</span></p>${x.t ? `<p class="hi-t">${inl(maj(x.t))}</p>` : ''}
      ${x.mot ? `<p class="hi-r">Dans la scène : « ${esc(x.mot)} »</p>` : ''}${regle ? `<p class="hi-r">${regle}</p>` : ''}<p class="hi-q">« ${esc(questionHistoire(x))} »</p>
      <div class="etf-b"><button class="btn" data-a="histoire-joue" aria-pressed="${fait}">${fait ? 'Joué ✓' : 'Joué'}</button><button class="btn" data-a="histoire-question">Autre question</button></div></section>`;
  }
  // Dans Persos : ce que l'appli a compris de chaque note, et le modèle à copier.
  function etatHistoire() {
    const l = pjs(); if (!l.length) return '';
    const dire = (p) => { if (p.absent) return 'pas encore de note'; const n = p.items.filter((x) => x.mots.length && x.k !== 'reputation').length; const sans = p.items.filter((x) => !x.mots.length && x.k !== 'reputation').length; return [n ? pl(n, 'rappel') : '', sans ? sans + ' sans mots' : '', p.score ? 'réputation ' + p.score : ''].filter(Boolean).join(', ') || 'note vide'; };
    return `<div class="lbl" style="margin:16px 0 6px">Leur histoire</div>${l.map((p) => `<p class="hi-e"><b>${esc(p.pj)}</b> : ${dire(p)}</p>`).join('')}${l.every((p) => !p.absent && p.items.length) ? '' : `<button class="btn plein" style="margin:6px 0 14px" data-a="histoire-modele">${G.ui.modeleCopie ? 'Modèle copié ✓' : 'Copier le modèle de note'}</button>`}`;
  }

  // ---------- « Étoffer » : un détail de décor, une chose à toucher, une question pour un PJ (js/etoffer.js) ----------
  // Le rang de chaque réserve vit dans la campagne : un détail ne revient qu'une fois toute la liste vue.
  const lieuDevine = (sc) => Et.deviner([sc.lieu, sc.titre]) || 'route';
  const rangsEtoffer = (e) => (e.lieu === 'ici' ? e.rangs : G.camp.etoffe);
  function carteEtoffer(genre) {
    const e = G.etat.etoffer; const l = Et.liste(scene().etoffer || {}, e.lieu, genre); if (!l.length) return null;
    const cle = Et.cle(e.lieu, genre, e.scene); const n = (rangsEtoffer(e)[cle] || 0) % l.length;
    return Object.assign({ cle, n, seule: l.length < 2, id: cle + ':' + n }, l[n]);
  }
  function avancerEtoffer(genre) {
    const e = G.etat.etoffer; const l = Et.liste(scene().etoffer || {}, e.lieu, genre); if (!l.length) return;
    const cle = Et.cle(e.lieu, genre, e.scene); const r = rangsEtoffer(e);
    r[cle] = r[cle] == null ? (e.lieu === 'ici' ? 0 : Math.floor(Math.random() * l.length)) : (r[cle] + 1) % l.length;
  }
  // Un lieu ouvert pour la première fois dans cette scène montre du neuf ; y revenir remontre la même chose.
  function choisirLieu(lieu) {
    const e = G.etat.etoffer; e.lieu = lieu; if (e.vus.includes(lieu)) return;
    e.vus.push(lieu); Et.GENRES.forEach(([g]) => { if (g !== 'reagir' || lieu === 'ici' || !e.vus.some((x) => x !== 'ici' && x !== lieu)) avancerEtoffer(g); });
  }
  function ouvrirEtoffer(et) {
    const sc = scene();
    if (!et.etoffer || et.etoffer.scene !== sc.id) { et.etoffer = { scene: sc.id, lieu: '', vus: [], rangs: {}, creuse: {}, qui: et.etoffer ? et.etoffer.qui + 1 : 0 }; choisirLieu(sc.etoffer ? 'ici' : lieuDevine(sc)); }
    else if (et.etoffer.lieu === 'ici' && !sc.etoffer) choisirLieu(lieuDevine(sc));
    et.fiche = null; et.cote = 'etoffer';
  }
  const quiReagit = (x) => sansMarques(x.pj || '') || (G.etat.pj.length ? G.etat.pj[G.etat.etoffer.qui % G.etat.pj.length] : '');
  const ideeDe = (g, x) => { const q = g === 'reagir' ? quiReagit(x) : ''; return { cle: 'etoffer:' + x.id + (q ? ':' + q : ''), k: g, t: (q ? q + ' : ' : '') + maj(sansMarques(x.t)) + (x.c ? ' ' + maj(sansMarques(x.c)) : '') }; };
  function panneauEtoffer() {
    const et = G.etat; if (et.etoffer.scene !== et.scene) { ouvrirEtoffer(et); sauver(); }
    const sc = scene(); const e = et.etoffer; const devine = lieuDevine(sc);
    const lieux = (sc.etoffer ? [['ici', 'Cette scène']] : []).concat(Et.LIEUX.slice().sort((a, b) => (b[0] === devine) - (a[0] === devine)));
    return `<div class="et-lieux" role="group" aria-label="Type de lieu">${lieux.map(([k, t]) => `<button class="btn" data-a="etoffer-lieu" data-v="${k}" aria-pressed="${k === e.lieu}">${t}</button>`).join('')}</div>` + Et.GENRES.map(([g, titre]) => {
      const x = carteEtoffer(g); if (!x) return '';
      const q = g === 'reagir' ? quiReagit(x) : ''; const garde = G.camp.carnet.some((i) => i.cle === ideeDe(g, x).cle); const ouvert = !!e.creuse[x.id];
      return `<section class="etf e-${g}"><p class="re-source">${titre}${q ? ' · ' + esc(q) : ''}</p><p class="etf-t">${esc(maj(sansMarques(x.t)))}</p>${ouvert && x.c ? `<p class="etf-c">${esc(maj(sansMarques(x.c)))}</p>` : ''}
        <div class="etf-b">${g === 'reagir' ? (x.pj || et.pj.length < 2 ? '' : '<button class="btn" data-a="etoffer-qui">Autre PJ</button>') : x.c ? `<button class="btn" data-a="etoffer-creuser" data-id="${esc(x.id)}" aria-expanded="${ouvert}">${ouvert ? 'Replier' : 'Creuser'}</button>` : ''}
        <button class="btn" data-a="etoffer-garder" data-g="${g}" aria-pressed="${garde}">${garde ? 'Gardé ✓' : 'Garder'}</button>${x.seule ? '' : `<button class="btn re-autre" data-a="etoffer-autre" data-g="${g}" aria-label="Autre proposition : ${titre.toLowerCase()}">${I.refaire}</button>`}</div></section>`;
    }).join('') + `<label class="lbl" for="idee-vite" style="display:block;margin:12px 0 6px">Une idée te vient ?</label><textarea id="idee-vite" class="champ idee" data-a="idee-texte" rows="2" placeholder="Trois mots suffisent">${esc(G.camp.idee)}</textarea><button class="btn or plein" style="margin-top:8px;min-height:50px" data-a="idee-garder" ${G.camp.idee.trim() ? '' : 'disabled'}>Garder cette idée</button><p class="petit" style="margin-top:8px">${G.ui.carnet.dite ? 'Gardée ✓ ' : ''}Tout ce que tu gardes part dans ton carnet en fin de séance.</p>`;
  }

  // ---------- Né en séance : gardé ici le temps de partir dans le carnet du MJ (js/carnet.js) ----------
  // e : déjà envoyé. Rien n'est envoyé deux fois, et rien n'est effacé tant que ce n'est pas parti.
  const aEnvoyer = () => { const i = G.camp.carnet.filter((x) => !x.e); const p = G.camp.tenir.filter((x) => !x.fait && !x.e); return { i, p, n: i.length + p.length }; };
  const resumeIdees = () => { const { i, p } = aEnvoyer(); return [i.length && pl(i.length, 'idée'), p.length && pl(p.length, 'promesse')].filter(Boolean).join(' et '); };
  // Une répétition ne garde rien, sauf une idée : elle est écrite aussi dans la vraie campagne.
  function changerCarnet(fn) {
    if (G.ecran !== 'seance') { fn(G.camp); ecrireJ(K.campagne, G.camp); rendre(); return; }
    faire(() => { fn(G.camp); if (G.repetition) { const c = lireCampagne(); fn(c); ecrireJ(K.campagne, c); } });
  }
  const depuisOu = () => (G.ecran === 'seance' ? titreCourt(G.ep.titre) + ' · scène ' + scene().num : '');
  const boutonEnvoi = () => (aEnvoyer().n ? `<button class="btn or plein envoi" data-a="idees-envoyer">${navigator.share ? 'Envoyer vers Keep' : 'Copier pour Keep'}<small>${esc(resumeIdees())}</small></button>` : '') + (G.ui.carnet.dit ? `<div class="message ok" role="status" style="margin-top:10px"><p>${esc(G.ui.carnet.dit)}</p></div>` : '');
  function pageIdees() {
    const { i, p, n } = aEnvoyer(); const partis = G.camp.carnet.filter((x) => x.e).reverse(); const u = G.ui.carnet;
    const ligne = (x, titre, k) => `<div class="idee-l g-${k}"><div><small><b>${titre}</b>${x.o ? ' · ' + esc(x.o) : ''}</small><span>${esc(x.t)}</span></div>${k === 'promesse' ? '' : x.e ? `<button class="btn" data-a="idee-remettre" data-id="${x.id}">Renvoyer</button>` : `<button class="btn" data-a="idee-suppr" data-id="${x.id}" aria-label="Retirer : ${esc(x.t)}">${I.croix}</button>`}</div>`;
    return `<div class="accueil page-idees" data-garde="idees"><div class="camp-tete"><button class="btn" data-a="accueil">‹ Accueil</button><h1>Né en séance</h1></div>
      <p class="petit">Touche le bouton, puis choisis Keep, ou directement Claude. Ce qui est parti n'est plus proposé.</p>${boutonEnvoi()}
      ${i.map((x) => ligne(x, Ca.GENRES[x.k] || 'Idée', x.k)).join('')}${p.map((x) => ligne(x, 'Promesse', 'promesse')).join('')}${n ? '' : '<p class="petit">Rien à envoyer.</p>'}
      ${partis.length ? `<button class="btn plein" data-a="idees-parties" aria-expanded="${u.tout}">Déjà envoyées · ${partis.length} ${u.tout ? '▾' : '▸'}</button>${u.tout ? '<div style="height:6px"></div>' + partis.map((x) => ligne(x, Ca.GENRES[x.k] || 'Idée', x.k + ' servie')).join('') : ''}` : ''}</div>`;
  }

  // ---------- « Précédemment » : ce qui s'est passé à la dernière séance ----------
  // et.prec = { seance, retour } : la séance racontée, et le panneau où l'on revient en fermant.
  const idSeance = (l) => l.s || 'avant'; // « avant » : lignes notées avant que l'appli ne sépare les séances
  function seancePassee() {
    const ec = seanceEnCours();
    const l = G.etat.journal.filter((x) => !ec || idSeance(x) !== ec.id).pop();
    return l ? idSeance(l) : null;
  }
  // À la reprise un autre jour, l'écran s'ouvre tout seul, une fois.
  function ouvrirPrecedemment() {
    const et = G.etat;
    if (et.panneau === 'precedemment' && et.prec && Date.now() - et.maj < PAUSE) return;
    if (et.panneau === 'precedemment') et.panneau = (et.prec && et.prec.retour) || 'scene';
    const id = seancePassee();
    if (!id || seanceEnCours() || Date.now() - et.precVu < PAUSE) return;
    et.prec = { seance: id, retour: et.panneau === 'combat' ? 'combat' : 'scene' };
    et.panneau = 'precedemment';
    G.ui.recit = false;
  }
  const RACONTES = ['Choix', 'Indice', 'Blessure', 'Mort', 'Hors combat', 'Note', 'Rencontre'];
  function pointsDe(id) {
    const points = [];
    G.etat.journal.forEach((l, i) => {
      if (idSeance(l) !== id || !RACONTES.includes(l.k)) return;
      const m = /^Scène (\S+) · (.*)$/.exec(l.k === 'Choix' || l.k === 'Indice' ? l.t : '');
      const num = m ? m[1] : l.sc;
      let texte = m ? m[2] : l.t;
      if (l.k === 'Mort' || l.k === 'Hors combat') {
        // « Loup 1 », « Loup 2 »… tombés dans la même scène ne font qu'une ligne
        const nom = texte.replace(/ \(round \d+\)$/, ''); const base = nom.replace(/ \d+(?=,|$)/, '');
        const deja = points.find((p) => p.k === l.k && p.base === base && p.num === num && p.prive === !!l.prive);
        if (deja) { deja.lignes.push(i); deja.texte = base + ' × ' + deja.lignes.length; return; }
        points.push({ k: l.k, num, base, texte: nom, lignes: [i], prive: !!l.prive });
        return;
      }
      points.push({ k: l.k, num, texte: maj(texte), lignes: [i], prive: !!l.prive });
    });
    return points;
  }
  const scenesJoueesDe = (id) => G.etat.journal.filter((l) => idSeance(l) === id && l.k === 'Scène jouée').map((l) => l.t);
  const etiquette = (p) => (p.num ? 'Scène ' + p.num + ' · ' : '') + p.k.toLowerCase();
  // Les lignes sous cadenas ne partent jamais dans ce texte.
  function consigneRecit(id) {
    const jouees = scenesJoueesDe(id);
    return `Écris le « Précédemment » que je lirai à voix haute à mes joueurs au début de la prochaine séance.
- Ton de conteur, adressé aux joueurs (« vous »), au passé, environ une minute de lecture (150 à 200 mots).
- Raconte seulement ce qui est noté ci-dessous. N'invente rien, ne révèle aucun secret et n'annonce pas la suite.
- Termine sur l'endroit où les joueurs se sont arrêtés.
- Réponds avec le texte seul, sans titre ni commentaire.

Épisode : ${G.ep.titre}
${jouees.length ? '\nScènes jouées :\n' + jouees.map((t) => '- ' + t).join('\n') + '\n' : ''}
Ce qui s'est passé, dans l'ordre :
${pointsDe(id).filter((p) => !p.prive).map((p) => '- ' + etiquette(p) + ' : ' + p.texte).join('\n') || '- (rien de noté)'}
`;
  }
  // Le texte collé vient souvent d'une citation Obsidian en italique : on retire les signes, on garde les paragraphes.
  const paragraphes = (t) => t.split(/\n/).map((l) => l.replace(/^\s*>\s?/, '')).join('\n').split(/\n\s*\n/).map((x) => x.trim().replace(/^(\*{1,3}|_)([\s\S]*)\1$/, '$2')).filter(Boolean);
  function generique() {
    const s = G.ep.scenes[0];
    return s && s.prevu && s.blocs.some((b) => b.t === 'titre' && A.norm(b.texte).startsWith('precedemment')) ? s.prevu : null;
  }
  function rendrePrecedemment() {
    const et = G.etat; const id = et.prec.seance; const sc = scene();
    const points = pointsDe(id); const recit = (et.recits[id] || '').trim(); const edite = G.ui.recit;
    const jouees = scenesJoueesDe(id); const g = generique(); const apresBilan = et.prec.retour === 'bilan';
    const ligne = (p) => `<div class="pt ${p.prive ? 'prive' : esc(p.k)}"><button class="verrou" data-a="prec-cadenas" data-l="${p.lignes.join(',')}" aria-pressed="${p.prive}" aria-label="${p.prive ? 'Remettre cette ligne à raconter' : 'Garder cette ligne pour moi'}">${I.cadenas}</button><div><span>${esc(etiquette(p))}</span><b>${inl(p.texte)}</b></div></div>`;
    const dire = points.filter((p) => !p.prive); const garder = points.filter((p) => p.prive);
    const quand = id === 'avant' ? '' : new Date(id).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    return `<section class="prec defile" data-garde="panneau:precedemment" aria-label="Précédemment">
      <div class="prec-cote">
        <span class="petit">${esc(G.ep.titre)}</span><h1>Précédemment</h1>
        <p class="petit">${quand ? 'Séance du ' + esc(quand) + '. ' : ''}Arrêt : scène ${esc(sc.num)}.</p>
        ${g ? `<button class="cue" data-a="prec-generique">${I.note}<span>Générique · ${esc(g.titre || 'morceau')}</span></button>` : ''}
        <button class="btn or prec-suite" data-a="prec-fermer">${apresBilan ? '‹ Retour au bilan' : `<span>${et.prec.retour === 'combat' ? 'Reprendre le combat' : 'Reprendre la scène ' + esc(sc.num)}<small>${esc(sc.titre)}</small></span>`}</button>
        ${rappelFort()}
        ${rappelBlessures()}
        <button class="btn" data-a="prec-recit">${edite ? '‹ Revenir aux points' : recit ? 'Changer le récit' : 'Ajouter un récit à lire'}</button>
      </div>
      <div class="prec-corps">${edite ? `
        <h2>Préparer le récit, entre deux séances</h2>
        <p>1. Copie le journal. La consigne d'écriture est dedans, et les lignes sous cadenas n'y sont pas.</p>
        <button class="btn or" data-a="prec-copier">${G.ui.copieRecit ? 'Copié ✓ · colle-le dans ton projet « Jeu de rôle »' : 'Copier pour l\'IA'}</button>
        <label for="recit">2. Colle ici le récit reçu. Il est gardé tout de suite. Relis-le avant la séance.</label>
        <textarea id="recit" class="champ" data-a="recit" rows="9">${esc(et.recits[id] || '')}</textarea>` : `
        ${recit ? `<section class="b-lire"><span class="pastille" role="img" aria-label="À lire à voix haute">${I.voix}</span>${paragraphes(recit).map((x) => `<p>${inl(x)}</p>`).join('')}</section>` : ''}
        ${dire.length ? `<p class="petit">À raconter avec tes mots, dans l'ordre. Le cadenas garde une ligne pour toi.</p>${dire.map(ligne).join('')}` : `<p class="petit">${points.length ? 'Toutes les lignes sont sous cadenas.' : 'Aucun choix, indice, mort ou note pendant cette séance.'}</p>`}
        ${garder.length ? `<h2 class="rouge">Pour toi seul, à ne pas dire</h2>${garder.map(ligne).join('')}` : ''}
        ${jouees.length ? `<h2>Scènes jouées</h2><ul class="b-puces">${jouees.map((t) => `<li>${inl(t)}</li>`).join('')}</ul>` : ''}`}
      </div>
    </section>`;
  }

  function panneauVerifier(retour) {
    const paquet = listePaquets().find((p) => p.id === G.ep.id) || {};
    const manquantes = G.ep.manquantes; const total = G.ep.avertissements.length;
    const av = G.ep.avertissements.filter((a) => !a.fiche);
    const msg = G.message && !(G.message.manquantes && G.message.manquantes.length) ? rendreMessage() : G.message ? `<div class="message"><p>${esc(G.message.texte)}</p></div>` : '';
    return retour + `<h2>Vérifier l'épisode</h2><p class="petit" style="margin:0 0 12px">L'appli relit tes notes et signale ce qui lui manque pour mener la séance.</p>
      <div data-message>${msg}</div>
      ${manquantes.length ? `<div class="message alerte">${blocManquantes(G.ep.id, manquantes)}</div>` : ''}
      ${av.length ? av.map((a) => `<div class="verif"><span class="i">⚠</span><span><b style="color:#efe3c8">${esc(a.q)}</b><br><span class="petit">${esc(a.o)}</span></span></div>`).join('') : total ? '' : '<div class="message ok">Rien à signaler : les fiches, les combats et les branches sont en ordre.</div>'}
      ${total ? `<button class="btn vert plein" style="margin-top:10px" data-a="copier-verif">${G.ui.copieVerif ? 'Copié ✓ · colle-le dans « 00.À compléter - Écran du MJ »' : 'Copier la liste pour la boîte aux lettres'}</button>` : ''}
      <h3>Ajustements reçus du projet Jeu de rôle</h3>
      ${G.ep.ajustements.length ? `<ul class="b-puces">${G.ep.ajustements.map((l) => `<li>${inl(l)}</li>`).join('')}</ul>` : '<p class="petit">Aucun dans ce paquet.</p>'}
      <h3>Contenu du paquet</h3><p class="petit">${G.ep.scenes.length} scènes, ${Object.keys(G.ep.fiches).length} fiches, ${G.ep.reserve.length} ambiances en réserve. Importé ${depuis(paquet.importe)}.${paquet.diff ? (resumeDiff(paquet.diff) ? ' Changé au dernier import : ' + resumeDiff(paquet.diff) + '.' : ' Rien n\'a changé au dernier import.') : ''}</p>
      ${paquet.diff ? listeDiff(paquet.diff) : ''}
      <div class="lbl" style="margin-bottom:8px">Ajouter ou mettre à jour des notes</div>
      <div class="duo"><button class="btn" data-a="dossier" data-cible="${esc(G.ep.id)}">Depuis un dossier</button><label class="btn">Choisir un zip ou des fichiers${inputFichiers('importer', G.ep.id)}</label></div>`;
  }

  // ---------- Colonne de droite : fiche, personnages, recherche ----------
  function rendreFiche() {
    const et = G.etat;
    const tabs = et.recents.filter((id) => fiche(id)).map((id) => `<button role="tab" data-a="fiche" data-id="${esc(id)}" aria-selected="${et.fiche === id}">${esc(fiche(id).nom)}</button>`).join('');
    const cote = et.cote === 'image' && G.images[et.image] ? `<button role="tab" data-a="image-cote" data-k="${esc(et.image)}" aria-selected="${!et.fiche}">${esc(infoImage(et.image).titre)}</button>` : '';
    let corps = '';
    if (!et.fiche && et.cote === 'regles') return colonneRegles();
    const cale = !et.fiche && et.cote === 'cale';
    const etoffer = !et.fiche && et.cote === 'etoffer';
    const histoire = !et.fiche && et.cote === 'histoire';
    if (cale) corps = panneauRelance();
    else if (histoire) corps = panneauHistoire();
    else if (etoffer) corps = panneauEtoffer();
    else if (!et.fiche && et.cote === 'pnj') corps = ongletsImpro() + (improDe(et) === 'lieu' ? panneauLieu() : improDe(et) === 'tresor' ? panneauTresor() : panneauPnj());
    else if (et.fiche && fiche(et.fiche)) {
      const f = fiche(et.fiche);
      const stats = [];
      if (f.combat.types.length && f.combat.force != null) stats.push(f.combat.types.map((t) => (t.nom ? t.nom + ' ' : '') + 'Force ' + t.force + (t.nombre > 1 ? ' (' + t.nombre + ')' : '')).join(' · ') + (f.combat.protection != null ? ' · protection ' + f.combat.protection : ''));
      const po = portraitDe(f);
      const titre = `<div class="lbl">${esc(f.type || 'fiche')}${f.statut ? ' · ' + esc(f.statut) : ''}</div>
        <h2 class="${clsMort(f.id)}">${esc(f.nom)}</h2>`;
      corps = `${po ? `<div class="fiche-tete"><button class="portrait" data-a="image" data-k="${esc(po.cle)}" data-fiche="1" aria-label="Agrandir le portrait"><img src="${G.images[po.cle].mini}" alt="" decoding="sync" draggable="false"></button><div>${titre}</div></div>` : titre}
        ${estPerso(f) ? choixEtat(f.nom, f) + boutonFort(f) : ''}
        ${f.accroche ? `<p class="accroche">${inl(f.accroche)}</p>` : ''}
        ${f.cles.map((k) => `<div class="cle ${k.secret ? 'secret' : ''}"><div class="lbl">${esc(k.label)}</div><div>${inl(k.valeur)}</div></div>`).join('')}
        ${stats.length ? `<div class="cle"><div class="lbl">Combat</div><div>${esc(stats.join(' '))}</div></div>` : ''}
        <div class="blocs">${f.blocs.map((b, i) => b === po ? '' : bloc(b, 'f:' + f.id + ':' + i, { sc: null, n: 1000, som: [] })).join('')}</div>`;
    } else {
      const mode = et.cote;
      const titre = mode === 'persos' ? 'Fiches de la scène' : 'Dans cette scène';
      corps = `${mode === 'chercher' ? ongletsChercher(false) + `<label for="cherche" class="lbl" style="display:block;margin-bottom:6px">Chercher un nom ou un mot</label><input id="cherche" class="champ" data-a="requete" value="${esc(et.requete || '')}" placeholder="3 lettres suffisent" autocomplete="off">` : ''}
        ${mode === 'persos' ? tablePj() : ''}
        ${mode === 'chercher' ? '' : titreListe(titre)}
        <div data-resultats>${mode === 'chercher' ? chercher(et.requete) : resultats(scene().fiches)}</div>
        ${mode === 'persos' && et.improvises.length ? `<div class="lbl" style="margin:14px 0 8px">PNJ improvisés</div>${et.improvises.slice().reverse().map(ligneImprovise).join('')}` : ''}`;
    }
    const im = !et.fiche && et.cote === 'pnj' ? improDe(et) : '';
    const pied = im === 'lieu' ? piedImpro('lieu', !!lieuGarde(et.lieu.carte), et.lieu.avant) : im === 'tresor' ? piedImpro('tresor', tresorGarde(et.tresor.carte), et.tresor.avant) : `<div class="fiche-pied"><button class="btn" data-a="fermer-fiche">${I.croix}<span>Fermer</span></button></div>`;
    const onglets = !cale && !etoffer && !histoire && (et.fiche || et.cote !== 'pnj') && (tabs || cote) ? `<div class="tabs" role="tablist" aria-label="Dernières fiches">${tabs}${cote}</div>` : '';
    if (cote && !et.fiche) return onglets + rendreImageCote(et.image) + pied;
    return `${onglets}<div class="fiche-corps defile" data-garde="fiche:${esc(et.fiche || im || et.cote || '')}">${corps}</div>${pied}`;
  }
  // ---------- Aide-mémoire : les règles, dans la colonne de « Chercher », pour garder la scène ou le combat sous les yeux ----------
  const ongletsChercher = (regles) => `<div class="ru-onglets" role="group" aria-label="Où chercher"><button data-a="chercher-episode" aria-pressed="${!regles}">Épisode</button><button data-a="regles" aria-pressed="${regles}">Règles</button></div>`;
  // En début de mot ; les règles dont le titre répond passent devant.
  function reglesTrouvees(q) {
    const mots = plat(q).split(/[^a-z0-9]+/).filter(Boolean); if (!mots.length || q.trim().length < 2) return [];
    const a = (t) => { const x = ' ' + plat(t).split(/[^a-z0-9]+/).join(' '); return mots.every((m) => x.includes(' ' + m)); };
    const toutes = [].concat(...R.SECTIONS.map((s) => s.regles));
    const titres = toutes.filter((r) => a(r.t + ' ' + (r.m || '')));
    return titres.concat(toutes.filter((r) => !titres.includes(r) && a([r.t, r.m || ''].concat(r.l || [], ...(r.tab || [])).join(' '))));
  }
  function regle(r) {
    const ouv = G.ui.regles.ouv === r.t; const sec = R.SECTIONS.find((s) => s.regles.includes(r));
    const mot = (l) => esc(l).replace(/^([^:.]{2,34}) :/, '<b>$1</b> :');
    return `<div class="ru ${ouv ? 'ouv' : ''}"><button data-a="regle" data-t="${esc(r.t)}" aria-expanded="${ouv}">${esc(r.t)}</button>${ouv ? `<div class="ru-d">
      ${r.tab ? `<table><thead><tr>${r.tab[0].map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${r.tab.slice(1).map((l) => `<tr>${l.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}
      ${(r.l || []).map((l) => `<p>${mot(l)}</p>`).join('')}<small>${sec.livre ? 'Livre du meneur' : 'Manuel du joueur'}, p. ${esc(r.p)}</small></div>` : ''}</div>`;
  }
  function listeRegles() {
    const u = G.ui.regles;
    const l = u.q.trim().length > 1 ? reglesTrouvees(u.q) : R.SECTIONS.find((s) => s.id === u.sec).regles;
    return l.map(regle).join('') || '<p class="petit">Aucune règle trouvée. Essaie un autre mot.</p>';
  }
  function colonneRegles() {
    const u = G.ui.regles;
    return `<div class="ru-tete">${ongletsChercher(true)}<input id="cherche-regle" class="champ" data-a="requete-regle" value="${esc(u.q)}" placeholder="Chercher une règle" aria-label="Chercher une règle" autocomplete="off">
      <div class="ru-sections" role="group" aria-label="Sections">${R.SECTIONS.map((s) => `<button class="btn" data-a="regles" data-v="${s.id}" aria-pressed="${!u.q && u.sec === s.id}">${s.nom}</button>`).join('')}</div></div>
      <div class="fiche-corps defile" data-garde="regles:${u.sec}" data-regles>${listeRegles()}</div>
      <div class="fiche-pied"><button class="btn" data-a="fermer-fiche">${I.croix}<span>Fermer</span></button></div>`;
  }
  function resultats(liste, scenesTrouvees, improvises) {
    return ((improvises || []).map(ligneImprovise).join('') + liste.map((id) => fiche(id)).filter(Boolean).map((f) => `<button class="perso" data-a="fiche" data-id="${esc(f.id)}"><b class="${clsMort(f.id)}">${esc(f.nom)}</b><span>${esc(f.type || '')}${etatDe(f.nom, f) ? ' · ' + esc(etatDe(f.nom, f).toLowerCase()) : ''}</span></button>`).join('') +
      (scenesTrouvees || []).map((s) => `<button class="perso" data-a="aller" data-id="${esc(s.id)}"><b>Scène ${s.num} · ${esc(s.titre)}</b><span>scène</span></button>`).join('')) || '<p class="petit">Rien.</p>';
  }
  // La recherche regarde les noms (2 lettres), puis tout le texte des scènes et des fiches (3 lettres, en début de mot).
  const titreListe = (t) => `<div class="lbl" style="margin:14px 0 8px">${t}</div>`;
  const MAX_PASSAGES = 30;
  function chercher(requete) {
    const q = A.norm(requete || '');
    if (q.length < 2) return titreListe('Dans cette scène') + resultats(scene().fiches);
    const fiches = Object.values(G.ep.fiches).filter((f) => [f.nom, f.id].concat(f.alias).some((n) => A.norm(n).includes(q))).map((f) => f.id);
    const scenes = G.ep.scenes.filter((s) => A.norm(s.titre).includes(q));
    const passages = q.length >= 3 ? passagesTrouves(q) : [];
    const noms = fiches.length || scenes.length || improvisesTrouves(q).length;
    const regles = q.length >= 3 ? reglesTrouvees(requete).slice(0, 3) : [];
    const aideMemoire = regles.length ? titreListe('Dans les règles') + regles.map((r) => `<button class="ru-lien" data-a="regle-voir" data-t="${esc(r.t)}">${esc(r.t)}</button>`).join('') : '';
    if (!passages.length) return (noms || !regles.length ? titreListe('Résultats') + resultats(fiches, scenes, improvisesTrouves(q)) : '') + aideMemoire;
    return (noms ? titreListe('Noms') + resultats(fiches, scenes, improvisesTrouves(q)) : '') + titreListe('Dans le texte') +
      passages.slice(0, MAX_PASSAGES).map((p) => `<button class="perso" data-a="passage" data-id="${esc(p.id)}" data-k="${esc(p.cle || '')}" data-f="${p.fiche ? 1 : ''}"><span>${esc(p.ou)}</span>${p.secret ? `<b class="extrait">${I.cadenas} Passage secret</b>` : `<b class="extrait">${extrait(p.texte, p.pos, p.mot)}</b>`}</button>`).join('') +
      (passages.length > MAX_PASSAGES ? `<p class="petit">${passages.length - MAX_PASSAGES} autres passages : précise ta recherche.</p>` : '') + aideMemoire;
  }
  // Sans accents ni majuscules, lettre pour lettre : les positions restent celles du texte affiché.
  const plat = (t) => Array.from(t, (c) => (c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() + c).slice(0, c.length)).join('').replace(/’/g, '\'');
  const nu = (t) => A.remplacerImages(t, (x) => x.titre).normalize('NFC').replace(/!?\[\[(?:[^\]|]*\|)?([^\]|]+)\]\]/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*+/g, '').replace(/\s+/g, ' ').trim();
  function passages() {
    if (G.ep.passages) return G.ep.passages;
    const out = [];
    const ajouter = (o, texte) => { const t = nu(texte); if (t) out.push(Object.assign({ texte: t, plat: plat(t) }, o)); };
    const parcourir = (blocs, base, o, secret) => blocs.forEach((b, i) => {
      const cle = base + i; const s = secret || b.t === 'secret';
      ajouter(Object.assign({ cle, secret: s }, o), A.texteBlocs([Object.assign({}, b, { blocs: null })]).join(' '));
      if (b.blocs) parcourir(b.blocs, cle + '.', o, s);
    });
    G.ep.scenes.forEach((s) => {
      const o = { id: s.id, ou: 'Scène ' + s.num + ' · ' + s.titre };
      ajouter(o, [s.lieu, s.but].concat(s.presents.map((p) => p.nom + ' ' + (p.detail || ''))).filter(Boolean).join(' · '));
      parcourir(s.blocs, s.id + ':', o);
    });
    Object.values(G.ep.fiches).forEach((f) => {
      const o = { id: f.id, fiche: true, ou: f.nom };
      ajouter(o, f.accroche || '');
      f.cles.forEach((k) => ajouter(Object.assign({ secret: k.secret }, o), k.label + ' : ' + k.valeur));
      parcourir(f.blocs, 'f:' + f.id + ':', o);
    });
    G.ep.passages = out;
    return out;
  }
  function passagesTrouves(q) {
    const mots = plat(q.replace(/’/g, '\'')).split(/\s+/).filter(Boolean);
    const debut = (t, m) => { let i = t.indexOf(m); while (i > 0 && /[\p{L}\p{N}]/u.test(t[i - 1])) i = t.indexOf(m, i + 1); return i; };
    return passages().map((p) => { const pos = mots.map((m) => debut(p.plat, m)); return pos.every((i) => i >= 0) ? Object.assign({ pos: pos[0], mot: mots[0].length }, p) : null; }).filter(Boolean);
  }
  function extrait(t, pos, long) {
    let a = Math.max(0, pos - 45); if (a) a = t.indexOf(' ', a) + 1;
    if (a > pos) a = pos;
    let b = Math.min(t.length, pos + long + 70); if (b < t.length) b = Math.max(pos + long, t.lastIndexOf(' ', b));
    return (a ? '… ' : '') + esc(t.slice(a, pos)) + '<mark>' + esc(t.slice(pos, pos + long)) + '</mark>' + esc(t.slice(pos + long, b)) + (b < t.length ? ' …' : '');
  }
  // Mène au passage trouvé et l'entoure un instant. Dans une branche fermée, on s'arrête sur la branche : l'ouvrir noterait un choix.
  function viser(boite, cle) {
    if (!boite) return;
    let el = null;
    for (let k = cle; k && !el; k = /\.\d+$/.test(k) ? k.replace(/\.\d+$/, '') : '') el = boite.querySelector('[data-b="' + CSS.escape(k) + '"]');
    if (!el) { boite.scrollTop = 0; return; }
    const barre = boite.querySelector('[data-barre]');
    boite.scrollTop += el.getBoundingClientRect().top - boite.getBoundingClientRect().top - (barre ? barre.offsetHeight : 0) - 26;
    el.classList.add('vise'); setTimeout(() => el.classList.remove('vise'), 4000);
  }
  const improvisesTrouves = (q) => G.etat.improvises.concat(G.camp.lieux).filter((x) => A.norm(x.nom + ' ' + (x.voit ? nomType(x.type) : x.qui || '')).includes(q));
  const ligneImprovise = (x) => x.voit ? `<button class="perso" data-a="lieu-voir" data-id="${esc(x.id)}"><b>${esc(x.nom)} · ${nomType(x.type).toLowerCase()}</b><span>${esc(x.cloche)}</span></button>` : `<button class="perso" data-a="pnj-voir" data-id="${esc(x.id)}"><b>${esc(x.nom)}${x.qui ? ' · ' + esc(x.qui) : ''}</b><span>${esc(x.ton)} · ${esc(x.trait)}</span></button>`;

  // ---------- PNJ improvisé : un nom, un ton, un trait ----------
  // Les noms des fiches, des PJ et des PNJ déjà gardés ne ressortent jamais.
  function nomsPris() {
    const et = G.etat;
    return [].concat(...Object.values(G.ep.fiches).map((f) => [f.nom, f.id].concat(f.alias)), et.pj, et.improvises.map((x) => x.nom));
  }
  function tirerNom(p, genre) { return P.nom(p.peuple, genre, p.recents, nomsPris()); }
  function tirerPnj(p) {
    const g = Math.random() < 0.5 ? 'f' : 'h';
    p.avant = p.carte || null;
    p.carte = { g, nom: tirerNom(p, g), ton: P.ton(p.recents), trait: P.trait(p.recents) };
  }
  function panneauPnj() {
    const p = G.etat.pnj; const c = p.carte;
    const garde = c.id && G.etat.improvises.find((x) => x.id === c.id);
    return `<div class="pnj-tete"><select data-a="pnj-peuple" aria-label="Peuple">${P.peuples.map(([id, nom]) => `<option value="${id}" ${id === p.peuple ? 'selected' : ''}>${nom}</option>`).join('')}</select></div>
      <section class="pnj-carte" aria-live="polite">
        <div class="pnj-nom"><h2>${esc(c.nom)}</h2><button data-a="pnj-change" data-k="nom" aria-label="Changer seulement le nom">${I.refaire}</button></div>
        <button class="pnj-ligne" data-a="pnj-change" data-k="ton" aria-label="Ton : ${esc(c.ton)}. Toucher pour changer">${I.voix}<span>${esc(c.ton)}</span></button>
        <button class="pnj-ligne" data-a="pnj-change" data-k="trait" aria-label="Trait : ${esc(c.trait)}. Toucher pour changer">${I.oeil}<span>${esc(c.trait)}</span></button>
      </section>
      <div class="pnj-actions"><button class="btn or" data-a="pnj-autre">Un autre</button>${garde ? `<button class="btn vert" data-a="pnj-garder" aria-pressed="true">Gardé ✓</button>` : `<button class="btn" data-a="pnj-garder">Garder</button>`}<button class="btn" data-a="pnj-avant" aria-label="Revenir au précédent" ${p.avant ? '' : 'disabled'}>↶</button></div>
      ${garde ? `<input class="champ" style="margin-top:8px" data-a="pnj-qui" value="${esc(garde.qui || '')}" placeholder="Qui est-ce ? (facultatif)" aria-label="Qui est ${esc(c.nom)}" enterkeyhint="done">${choixEtat(garde.nom)}` : ''}`;
  }
  // ---------- « Improviser » : trois onglets dans la colonne, PNJ, lieu, trésor (js/lieux.js). Un autre, Garder et Fermer sont dessous. ----------
  const improDe = (et) => et.impro || 'pnj';
  const nomType = (t) => Li.TYPES.find((x) => x[0] === t)[1];
  const choixIm = (liste, a, v, nom, cls) => `<div class="ru-onglets ${cls || ''}" role="group" aria-label="${nom}">${liste.map(([k, t]) => `<button data-a="${a}" data-v="${k}" aria-pressed="${k === v}">${t}</button>`).join('')}</div>`;
  const ongletsImpro = () => choixIm([['pnj', 'PNJ'], ['lieu', 'Lieu'], ['tresor', 'Trésor']], 'impro', improDe(G.etat), 'Improviser');
  function tirerLieu(type) {
    const l = G.etat.lieu = G.etat.lieu || { type: 'village', recents: [], carte: null, avant: null };
    l.type = type || l.type; l.avant = l.carte; l.carte = Object.assign({ type: l.type }, Li.lieu(l.type, l.recents, nomsPris().concat(G.camp.lieux.map((x) => x.nom))));
  }
  function tirerTresor(val) {
    const t = G.etat.tresor = G.etat.tresor || { rang: 'simple', ou: G.etat.lieu ? 'cache' : 'poche', recents: [], carte: null, avant: null };
    Object.assign(t, val); t.avant = t.carte; t.carte = Li.tresor(G.tresors, t.rang, t.ou, t.recents);
  }
  // Ouvrir un onglet déjà utilisé retrouve sa carte ; seul le PNJ est neuf à chaque ouverture du bandeau, comme avant.
  function ouvrirImpro(et, neuf) {
    if (improDe(et) === 'lieu') { if (!et.lieu) tirerLieu(); return; }
    if (improDe(et) === 'tresor') { if (!et.tresor) tirerTresor(); return; }
    et.pnj = et.pnj || { peuple: 'humain', recents: [], carte: null }; if (neuf || !et.pnj.carte) tirerPnj(et.pnj);
  }
  const lieuGarde = (c) => c.id && G.camp.lieux.find((x) => x.id === c.id);
  const tresorGarde = (c) => !!c.id && G.etat.journal.some((l) => l.cle === 'tresor:' + c.id);
  const piedImpro = (k, garde, avant) => `<div class="fiche-pied im-pied"><div><button class="btn or" data-a="${k}-autre">Un autre</button><button class="btn" data-a="${k}-avant" aria-label="Revenir au précédent" ${avant ? '' : 'disabled'}>↶</button></div>
      <button class="btn ${garde ? 'vert' : ''}" data-a="${k}-garder" aria-pressed="${garde}">${garde ? 'Gardé ✓' : 'Garder'}</button><button class="btn" data-a="fermer-fiche">Fermer</button></div>`;
  function panneauLieu() {
    const { type, carte: c, avant } = G.etat.lieu; const garde = !!lieuGarde(c);
    const ligne = (k, nom, ic) => `<button class="im-ligne" data-a="lieu-change" data-k="${k}" aria-label="${nom} : ${esc(c[k])} Toucher pour changer">${ic}<span>${esc(c[k])}</span></button>`;
    const autres = G.camp.lieux.filter((x) => x.id !== c.id).reverse();
    return `${choixIm(Li.TYPES, 'lieu-type', type, 'Type de lieu', 'im-types')}
      <section class="im-carte" aria-live="polite"><div class="pnj-nom"><h2>${esc(c.nom)}</h2><button data-a="lieu-change" data-k="nom" aria-label="Changer seulement le nom">${I.refaire}</button></div>
        ${ligne('voit', 'À lire', I.oeil)}${ligne('qui', 'Qui décide', I.couronne)}${ligne('cloche', 'Ce qui cloche', I.cloche)}</section>
      ${autres.length ? titreListe('Lieux gardés') + autres.map(ligneImprovise).join('') : ''}`;
  }
  const DE = '<svg class="im-de" viewBox="0 0 34 34" aria-hidden="true"><rect x="2" y="2" width="30" height="30" rx="6"/><circle cx="10" cy="10" r="2.900"/><circle cx="24" cy="10" r="2.900"/><circle cx="17" cy="17" r="2.900"/><circle cx="10" cy="24" r="2.900"/><circle cx="24" cy="24" r="2.900"/></svg>';
  function panneauTresor() {
    const { rang, ou, carte: c } = G.etat.tresor; const lieu = G.etat.lieu && G.etat.lieu.carte;
    const des = Li.valeur(c.valeur).map((v) => `<div class="im-des" role="img" aria-label="Lance ${v.n} D6 : ${esc(Li.pieces(v.piece))}"><b>Lance</b>${v.n > 4 ? `<b>${v.n} ×</b>${DE}` : DE.repeat(v.n)}<span>${Li.pieces(v.piece)}</span></div>`).join('');
    return `${choixIm(Li.RANGS, 'tresor-rang', rang, 'Valeur du trésor', 'im-types')}
      <section class="im-carte" aria-live="polite"><button class="im-ou" data-a="tresor-ou" aria-label="${esc(Li.OU[ou])}. Toucher pour changer d'endroit">${esc(Li.OU[ou])}${ou === 'cache' && lieu ? ' · ' + esc(lieu.nom) : ''}<span aria-hidden="true">⇄</span></button>
        <h2>${esc(c.nom)}</h2>${des || (c.valeur && !/^[–—-]$/.test(c.valeur) ? `<div class="im-des">${esc(c.valeur)}</div>` : '')}
        ${c.poids && !/^[–—-]$/.test(c.poids) ? `<div class="im-ligne">${I.poids}<span>${esc(/^\d+$/.test(c.poids) ? 'Très lourd, encombrement ' + c.poids : c.poids)}</span></div>` : ''}
        <button class="im-ligne" data-a="tresor-etrange" aria-label="Étrangeté : ${esc(c.etrange || 'rien de spécial')}. Toucher pour changer">${I.etoffer}<span>${esc(c.etrange || 'Rien de spécial')}${c.effet ? `<small>${esc(c.effet)}</small>` : ''}</span></button></section>`;
  }
  function noterImpro(k, cle, t) { const l = G.etat.journal.find((j) => j.cle === cle); if (l) l.t = t; else noter(k, t, cle); }
  const finie = (t) => String(t).replace(/([^.!?…»])$/, '$1.');
  const noterLieu = (x) => { if (!x.de || x.de === G.ep.id) noterImpro('Lieu', 'lieu:' + x.id, 'Scène ' + x.scene + ' · ' + x.nom + ' (' + nomType(x.type).toLowerCase() + '). ' + [x.voit, x.qui, x.cloche].map(finie).join(' ')); };
  const noterTresor = (c) => noterImpro('Trésor', 'tresor:' + c.id, 'Scène ' + c.scene + ' · ' + c.nom + (c.valeur && !/^[–—-]$/.test(c.valeur) ? ' (' + c.valeur + ')' : '') + (c.etrange ? '. ' + finie(c.etrange) + (c.effet ? ' ' + finie(c.effet) : '') : ''));
  function tablePj() {
    const et = G.etat;
    return `<div class="lbl" style="margin:4px 0 6px">La table · PJ et joueurs</div>
      ${et.pj.map((n, i) => `<div class="table-pj"><b>${esc(n)}</b><input value="${esc(et.joueurs[n] || '')}" data-a="joueur" data-n="${esc(n)}" placeholder="joueur ou joueuse" aria-label="Joueur de ${esc(n)}"><button data-a="pj-retirer" data-i="${i}" aria-label="Retirer ${esc(n)} de la table">${I.croix}</button></div>`).join('')}
      <div class="ajout"><input class="champ" style="flex:1;min-height:48px" data-a="pj-nom" placeholder="Ajouter un PJ" aria-label="Nom du PJ à ajouter"><button class="btn" data-a="pj-ajouter">Ajouter</button></div>${etatHistoire()}`;
  }

  // ---------- Sons : le tiroir (à la place de la route) et les bruits du combat ----------
  const iconeSon = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${B.icones[id]}"/></svg>`;
  const estAmbiance = {};
  B.ambiance.forEach(([, l]) => l.forEach(([id, nom]) => { estAmbiance[id] = nom; }));
  function boutonSon([id, nom]) {
    return `<button class="son ${estAmbiance[id] ? '' : 'bruit'}" data-a="son" data-son="${id}" ${estAmbiance[id] ? `aria-pressed="${S.enCours(id)}"` : ''}>${iconeSon(id)}<span>${esc(nom)}</span></button>`;
  }
  function rendreTiroir() {
    const o = G.ui.onglet;
    const curseur = (g, nom) => { const v = Math.round(S.volume(g) * 100); return `<label class="vol ${g}"><input type="range" min="0" max="100" value="${v}" style="--v:${v}%" data-a="volume" data-groupe="${g}" aria-label="Volume : ${nom}"><span>${nom}<output>${v}</output></span></label>`; };
    return `<div class="onglets-sons">${[['ambiance', 'Ambiances'], ['bruit', 'Bruits']].map(([id, nom]) => `<button data-a="onglet-sons" data-o="${id}" aria-pressed="${o === id}">${nom}</button>`).join('')}</div>
      <div class="liste-sons defile" data-garde="sons:${o}">${B[o].map(([titre, l]) => `<h2>${titre}</h2><div class="grille-sons">${l.map(boutonSon).join('')}</div>`).join('')}</div>
      <div class="mixage"><p class="erreur-son" role="status">${esc(G.ui.erreurSon)}</p>${curseur('ambiance', 'Ambiances')}${curseur('bruit', 'Bruits')}</div>`;
  }
  function rendreSonsEnCours() {
    // Le bandeau est étroit : trois ambiances au plus, le reste se coupe dans le tiroir.
    return Object.keys(estAmbiance).filter(S.enCours).slice(0, 3).map((id) => `<button class="son-en-cours" data-a="son" data-son="${id}" aria-label="Arrêter : ${esc(estAmbiance[id])}">${iconeSon(id)}<i aria-hidden="true">✕</i></button>`).join('');
  }
  function majSons() {
    document.querySelectorAll('.son[aria-pressed]').forEach((b) => b.setAttribute('aria-pressed', S.enCours(b.dataset.son)));
    majBandeau();
  }
  function lancerSon(el) {
    const id = el.dataset.son;
    if (!estAmbiance[id]) { el.classList.add('touche'); setTimeout(() => el.classList.remove('touche'), 220); }
    const dire = (t) => { G.ui.erreurSon = t; const e = $('.erreur-son'); if (e) e.textContent = t; };
    S.jouer(id).then(() => { if (G.ui.erreurSon) dire(''); }, () => dire('Ce son n\'est pas encore gardé sur l\'appareil. Reconnecte-toi à Internet une fois.'));
  }
  // Garde tous les sons sur l'appareil, un par un et sans gêner, pour qu'ils marchent hors ligne.
  async function garderSons() {
    if (!window.caches) return;
    try {
      const c = await caches.open(B.cache);
      const deja = new Set((await c.keys()).map((r) => r.url));
      for (const f of B.tousLesFichiers()) if (!deja.has(new URL(f, location.href).href)) await c.add(f);
    } catch (e) {} // pas d'Internet : on reprendra à la prochaine ouverture
  }

  // ---------- Schéma de l'épisode : la carte mentale, par-dessus la route et la scène ----------
  // G.ui.schema : sel = la case touchée, vus = les genres montrés, z = l'agrandissement, x / y = le défilement, carte = le dernier placement.
  const trait = (d) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const GENRES = {
    p: ['Personnages', trait('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 4-7 8-7s8 2 8 7"/>')], l: ['Lieux', trait('<path d="M12 22s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12z"/><circle cx="12" cy="10" r="2.4"/>')],
    o: ['Objets', trait('<path d="M6 4h12l4 6-10 11L2 10zM2 10h20"/>')], i: ['Indices', trait('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>')], a: ['Autres fiches', trait('<path d="M6 3h9l4 4v14H6zM9 12h7M9 16h7"/>')],
  };
  const etroit = () => window.innerWidth < 1000;
  const schemaNeuf = () => ({ ep: G.ep.id, lu: Schema.lire(G.ep), sel: null, vus: { p: true, l: true, o: true, i: true, a: true }, filtres: false, z: null, x: 0, y: 0, carte: null, cadrer: false });
  function schemaVisible() {
    const u = G.ui.schema; const noeuds = u.lu.noeuds.filter((n) => n.genre === 's' || u.vus[n.genre]); const ids = new Set(noeuds.map((n) => n.id));
    return { noeuds, liens: u.lu.liens.filter((l) => ids.has(l.a) && ids.has(l.b)) };
  }
  const voisins = (v, id) => v.liens.filter((l) => l.a === id || l.b === id).map((l) => ({ n: v.noeuds.find((n) => n.id === (l.a === id ? l.b : l.a)), l }));
  const abreger = (t, n) => (t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '…' : t);
  function rendreSchema() {
    if (!G.ui.schema || G.ui.schema.ep !== G.ep.id) G.ui.schema = schemaNeuf();
    const u = G.ui.schema; const et = G.etat; const v = schemaVisible(); const sel = v.noeuds.find((n) => n.id === u.sel) || null; const vois = sel ? voisins(v, sel.id) : [];
    const allumes = new Set(vois.map((x) => x.n.id).concat(sel ? sel.id : []));
    const num = (n) => G.ep.scenes[n.scenes[0]].num;
    const boutonCase = (n) => {
      const jouee = n.genre === 's' && et.jouees.includes(n.ref); const ici = n.genre === 's' && n.ref === et.scene; const trouve = n.genre === 'i' && et.indices[n.ref];
      const cls = ['sch-n', 'g-' + n.genre, jouee ? 'fait' : '', ici ? 'ici' : '', trouve ? 'vu' : '', allumes.has(n.id) ? 'on' : '', sel === n ? 'sel' : ''].join(' ');
      const nom = n.genre === 'i' ? abreger(n.nom, 34) : n.nom;
      return `<button class="${cls}" data-a="sch-voir" data-n="${esc(n.id)}" aria-pressed="${sel === n}">${n.genre === 's' ? `<span class="nu">${jouee && !ici ? '✓' : num(n)}</span>` : GENRES[n.genre][1]}<span class="${n.genre !== 's' && n.genre !== 'i' ? clsMort(n.ref) : ''}">${esc(nom)}</span>${ici ? '<span class="invisible"> (en cours)</span>' : jouee ? '<span class="invisible"> (jouée)</span>' : trouve ? '<span class="invisible"> (trouvé)</span>' : ''}</button>`;
    };
    const carte = `<div class="sch-zone" data-schema><div class="sch-toile ${sel ? 'choisi' : ''}"><div class="sch-titre" data-n="titre">${esc(titreCourt(G.ep.titre))}</div>${v.noeuds.map(boutonCase).join('')}</div></div>`;
    const genres = Object.entries(GENRES).map(([g, [nom, ic]]) => { const n = u.lu.noeuds.filter((x) => x.genre === g).length; return n || g !== 'a' ? `<button class="sch-g g-${g}" data-a="sch-genre" data-g="${g}" aria-pressed="${u.vus[g]}" ${n ? '' : 'disabled'}>${ic}<span>${nom}</span>${n}</button>` : ''; }).join('');
    const zoom = `<div class="sch-zoom" role="group" aria-label="Taille de la carte"><button data-a="sch-zoom" data-d="-1" aria-label="Réduire">−</button><button data-a="sch-zoom" data-d="1" aria-label="Agrandir">+</button><button data-a="sch-zoom" data-d="0">Tout</button></div>`;
    const retour = '<button class="btn" data-a="panneau" data-p="scene">‹ Scène</button>';
    let cote;
    if (!sel) cote = etroit() ? '<h2>Vue d\'ensemble</h2><p>Touche une case : ses liens s\'allument.</p>' : `${retour}<h2>${esc(titreCourt(G.ep.titre))}</h2><p class="petit">Touche une case : ses liens s'allument.</p>${genres}${zoom}`;
    else {
      const f = 'ploa'.includes(sel.genre) ? fiche(sel.ref) : null; const sc = sel.genre === 's' ? G.ep.scenes[sel.scenes[0]] : null;
      const phrase = f ? f.accroche : sc ? sc.but || sc.resume : sel.nom; const cache = f && f.cles.find((c) => c.secret);
      const aller = f ? `data-a="fiche" data-id="${esc(sel.ref)}">Ouvrir la fiche` : sc ? (sel.ref === et.scene ? 'data-a="panneau" data-p="scene">Revenir à la scène' : `data-a="aller" data-id="${esc(sel.ref)}">Aller à la scène`) : `data-a="passage" data-id="${esc(sel.scene)}" data-k="${esc(sel.ref)}">Aller à l'indice`;
      const quoi = f ? f.type || GENRES[sel.genre][0] : sc ? 'Scène ' + sc.num + (sel.ref === et.scene ? ' · en cours' : et.jouees.includes(sel.ref) ? ' · jouée' : '') : 'Indice · scène ' + num(sel) + (et.indices[sel.ref] ? ' · trouvé' : '');
      const sens = (l) => (l.sorte === 'route' ? (l.a === sel.id ? 'Ensuite' : 'Avant') : l.sorte === 'branche' ? (l.a === sel.id ? 'Peut mener là' : 'Peut venir de là') : '');
      const rangs = vois.map(({ n, l }) => `<button class="sch-l g-${n.genre}" data-a="sch-voir" data-n="${esc(n.id)}">${n.genre === 's' ? `<span class="nu">${num(n)}</span>` : GENRES[n.genre][1]}<span>${esc(n.genre === 'i' ? abreger(n.nom, 60) : n.nom)}${sens(l) ? `<small>${sens(l)}</small>` : ''}</span></button>`).join('');
      const nom = sel.genre === 'i' ? 'Indice' : sel.nom;
      const texte = `${phrase ? `<p>${esc(abreger(maj(sansMarques(phrase)), 180))}</p>` : ''}${cache ? `<p class="sch-cache">🔒 ${esc(abreger(maj(sansMarques(cache.valeur)), 140))}</p>` : ''}`;
      cote = etroit() ? `<div class="sch-dit defile"><h2>${esc(nom)}</h2>${texte}</div><button class="btn or" ${aller}</button>`
        : `<button class="btn" data-a="sch-tout">‹ Tout le schéma</button><h2>${esc(nom)}</h2><p class="petit">${esc(maj(quoi).replace(/^Pnj$/, 'PNJ'))}</p>${texte}<button class="btn or" ${aller}</button>${rangs}`;
    }
    return `<section class="sch" aria-label="Schéma de l'épisode"><div class="sch-cote ${etroit() ? '' : 'defile'}" data-garde="schema:${esc(u.sel || '')}">${cote}</div>
      ${etroit() ? `<div class="sch-haut">${retour}<button class="btn" data-a="sch-filtres" aria-pressed="${u.filtres}">Filtres</button>${zoom}</div>` : ''}${carte}${etroit() && u.filtres ? `<div class="sch-filtres">${genres}</div>` : ''}</section>`;
  }
  const policesSchema = () => ['700 16px "Alegreya Sans"', '700 20px Alegreya'].every((x) => document.fonts.check(x));
  // Après chaque rendu : mesurer les cases, les placer, tracer les liens, puis remettre la carte où elle était.
  function poserSchema() {
    const zone = $('[data-schema]'); if (!zone) return;
    const u = G.ui.schema; const toile = zone.firstElementChild; const v = schemaVisible();
    const elems = Array.from(toile.children); const tel = etroit(); const cote = $('.sch-cote');
    // La colonne d'une fiche ouverte ne redessine pas la carte : elle en cache seulement une partie.
    const W = tel ? Math.max(680, zone.clientWidth) : window.innerWidth - cote.offsetWidth; const H = tel ? Math.max(1000, zone.clientHeight) : zone.clientHeight;
    const cle = [W, H, v.noeuds.map((n) => n.id).join('|'), policesSchema()].join('§');
    const mesurer = () => elems.map((e) => { const n = v.noeuds.find((x) => x.id === e.dataset.n); return { id: e.dataset.n, w: e.offsetWidth, h: e.offsetHeight, anneau: n && n.genre === 's' ? n.scenes[0] : null, scenes: n ? n.scenes : [] }; });
    if (!u.carte || u.carte.cle !== cle) { u.carte = Object.assign(Schema.placer(mesurer(), { W, H, coin: tel ? 0 : 224 }), { cle }); if (!tel || u.z == null) u.z = null; }
    const { places: P } = u.carte; toile.style.width = u.carte.W + 'px'; toile.style.height = u.carte.H + 'px';
    elems.forEach((e) => { const p = P[e.dataset.n]; e.style.left = p.x - p.w + 'px'; e.style.top = p.y - p.h + 'px'; });
    const c = P.titre; const genre = (id) => v.noeuds.find((n) => n.id === id).genre;
    const rayons = v.noeuds.filter((n) => n.genre === 's').map((n) => `<path class="rayon" d="M${c.x} ${c.y}L${P[n.id].x} ${P[n.id].y}"/>`);
    const courbes = v.liens.map((l) => { const a = P[l.a]; const b = P[l.b]; const x = (a.x + b.x) / 2 + (b.y - a.y) * 0.09; const y = (a.y + b.y) / 2 - (b.x - a.x) * 0.09; return `<path class="${l.sorte} g-${genre(l.b)} ${u.sel === l.a || u.sel === l.b ? 'on' : ''}" d="M${a.x} ${a.y}Q${x} ${y} ${b.x} ${b.y}"/>`; });
    toile.insertAdjacentHTML('afterbegin', `<svg class="sch-traits" width="${u.carte.W}" height="${u.carte.H}" aria-hidden="true">${rayons.concat(courbes).join('')}</svg>`);
    if (u.z == null) { // première ouverture : tout sur la tablette, la scène en cours sur le téléphone
      u.z = tel ? 1 : zoomTout(); toile.style.zoom = u.z; centrerSchema(P['s:' + G.etat.scene]);
    } else { toile.style.zoom = u.z; zone.scrollLeft = u.x; zone.scrollTop = u.y; }
    if (u.cadrer && P[u.sel]) cadrerSchema(v);
    u.cadrer = false; garderDefilSchema();
    zone.addEventListener('scroll', garderDefilSchema, { passive: true });
    let ecart = 0; let z0 = 1; const doigts = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    zone.addEventListener('touchstart', (e) => { if (e.touches.length === 2) { ecart = doigts(e); z0 = u.z; } }, { passive: true });
    zone.addEventListener('touchmove', (e) => { if (e.touches.length === 2 && ecart) { e.preventDefault(); zoomerSchema(z0 * doigts(e) / ecart); } }, { passive: false });
  }
  function garderDefilSchema() { const z = $('[data-schema]'); if (z) { G.ui.schema.x = z.scrollLeft; G.ui.schema.y = z.scrollTop; } }
  const zoomTout = () => { const zone = $('[data-schema]'); const { W, H } = G.ui.schema.carte; return Math.min(1, zone.clientWidth / W, zone.clientHeight / H); };
  function centrerSchema(p) { const zone = $('[data-schema]'); const { z } = G.ui.schema; zone.scrollLeft = p.x * z - zone.clientWidth / 2; zone.scrollTop = p.y * z - zone.clientHeight / 2; }
  function zoomerSchema(z) {
    const u = G.ui.schema; const zone = $('[data-schema]'); const p = { x: (zone.scrollLeft + zone.clientWidth / 2) / u.z, y: (zone.scrollTop + zone.clientHeight / 2) / u.z };
    u.z = Math.max(zoomTout(), Math.min(1.6, z)); zone.firstElementChild.style.zoom = u.z; centrerSchema(p); garderDefilSchema();
  }
  // Quand la carte dépasse de l'écran, elle se recadre sur la case touchée et ses liens.
  function cadrerSchema(v) {
    const u = G.ui.schema; const zone = $('[data-schema]'); const { W, H, places: P } = u.carte;
    if (W * u.z <= zone.clientWidth + 1 && H * u.z <= zone.clientHeight + 1) return;
    const q = [u.sel].concat(voisins(v, u.sel).map((x) => x.n.id)).map((id) => P[id]);
    const x0 = Math.min(...q.map((p) => p.x - p.w)); const x1 = Math.max(...q.map((p) => p.x + p.w)); const y0 = Math.min(...q.map((p) => p.y - p.h)); const y1 = Math.max(...q.map((p) => p.y + p.h));
    if (etroit()) { u.z = Math.max(0.72, Math.min(1, (zone.clientWidth - 16) / (x1 - x0), (zone.clientHeight - 16) / (y1 - y0))); zone.firstElementChild.style.zoom = u.z; }
    const tient = (x1 - x0) * u.z <= zone.clientWidth && (y1 - y0) * u.z <= zone.clientHeight;
    centrerSchema(tient ? { x: (x0 + x1) / 2, y: (y0 + y1) / 2 } : P[u.sel]);
  }

  // ---------- Bandeau du bas ----------
  // Téléphone tenu debout : les huit outils ne tiennent pas sur une rangée ; quatre restent en bas, « Plus » ouvre les quatre autres.
  const bandeauCourt = () => window.innerWidth < 720;
  const COURT = ['route', 'persos', 'chercher', 'combat'];
  const outilActif = () => { const et = G.etat; return et.fiche ? '' : et.cote ? (et.cote === 'regles' ? 'chercher' : et.cote) : ['experience', 'bilan', 'campagne', 'calendrier'].includes(et.panneau) ? 'journal' : et.panneau; };
  const boutonOutil = ([id, lib, cls]) => `<button class="outil ${cls || ''}" data-a="outil" data-p="${id}" aria-pressed="${id === 'route' ? G.ui.voirRoute : outilActif() === id}">${I[id]}<span>${lib}</span></button>`;
  const ROUTE = ['route', 'Route', 'tel'];
  const plusActif = () => [].concat(...FAMILLES).some(([id]) => !COURT.includes(id) && id === outilActif());
  function rendreOutils() {
    if (!bandeauCourt()) return `<div class="outils" role="group" aria-label="Outils">${boutonOutil(ROUTE)}${FAMILLES.map((l) => l.map(boutonOutil).join('')).join('<div class="vsep"></div>')}</div>`;
    return `<div class="outils court" role="group" aria-label="Outils">${[ROUTE].concat(...FAMILLES).filter(([id]) => COURT.includes(id)).map(boutonOutil).join('')}<button class="outil" data-a="plus" aria-expanded="${G.ui.volet === 'plus'}" aria-pressed="${plusActif() || G.ui.volet === 'plus'}" aria-label="Plus d'outils">${I.autres}<span>Plus</span></button></div>`;
  }
  function rendreBandeau() {
    if (G.ui.relire) return bandeauRelire();
    const mu = G.musique; const cur = mu.courant; const sc = scene(); const amb = cur && AMB5.find(([cle]) => cur.amb === cle);
    const regle = AMB5.some(([cle]) => maPlaylist(cle)); const muet = mu.statut === 'silence';
    const [titre, sous] = !cur ? (sc.prevu ? ['Prévu : ' + sc.prevu.titre, navigator.onLine === false ? 'Pas d\'Internet' : 'À lancer dans le texte'] : ['Musique', regle ? 'Choisis une ambiance' : 'Régler mes playlists'])
      : [amb ? amb[1] : cur.titre || 'Morceau', navigator.onLine === false ? 'Pas d\'Internet' : muet ? 'Silence demandé' : mu.statut === 'ailleurs' ? (amb ? 'Ma playlist, dans YouTube' : 'Dans YouTube') : 'Dernière musique'];
    const couleur = navigator.onLine === false ? '#f2c48d' : muet ? '#f0a49c' : amb ? amb[2] : '#d8b865';
    const nbSons = Object.keys(estAmbiance).filter(S.enCours).length;
    return `<button class="outil b-sons" data-a="tiroir" aria-pressed="${G.ui.tiroir}" aria-label="Sons${nbSons ? ', ' + nbSons + ' en cours' : ''}">${I.sons}<span>Sons</span>${nbSons ? `<i class="nb">${nbSons}</i>` : ''}</button>
      <button class="lecture" ${amb && !muet ? `style="--c:${amb[2]}"` : ''} data-a="volet" aria-expanded="${G.ui.volet === true}" aria-label="Musique${amb ? ', dernière ambiance : ' + amb[1] : ''}">${I[amb && !muet ? amb[3] : 'musiques']}</button>
      <button class="silence" data-a="silence" aria-label="Silence">${I.silence}<span>Silence</span></button>
      ${rendreSonsEnCours()}<button class="morceau-en-cours" data-a="outil" data-p="musiques" aria-pressed="${outilActif() === 'musiques'}" aria-label="${esc(titre + ', ' + sous)}. Ouvrir mes playlists"><b>${esc(titre)}</b><span style="color:${couleur}">${esc(sous)}</span></button>
      ${rendreOutils()}`;
  }
  // Après le son, les outils rangés par famille : personnages, action, suivi.
  const FAMILLES = [[['persos', 'Persos'], ['chercher', 'Chercher'], ['pnj', 'Improviser']], [['combat', 'Combat'], ['rencontre', 'Rencontre'], ['voyage', 'Voyage']], [['journal', 'Journal']]];
  // Le volet des ambiances s'ouvre au-dessus du bandeau.
  function rendreVolet() {
    if (!G.ui.volet) return '';
    if (G.ui.volet === 'plus') return `<div class="volet plus" role="group" aria-label="Autres outils">${[].concat(...FAMILLES).filter(([id]) => !COURT.includes(id)).map(boutonOutil).join('')}</div>`;
    const cur = G.musique.courant;
    return `<div class="volet" role="group" aria-label="Ambiances">${AMB5.map(([cle, lib, c, ic]) => { const pret = !!maPlaylist(cle); return `<button class="${pret ? '' : 'vide'}" style="--c:${c}" data-a="ambiance" data-cle="${cle}" aria-pressed="${!!cur && cur.amb === cle && G.musique.statut === 'ailleurs'}" ${pret ? '' : `aria-label="${lib}, playlist à régler"`}>${I[ic]}<span>${lib}</span></button>`; }).join('')}
      <button style="--c:#ece4d6" data-a="youtube" aria-label="Ouvrir YouTube">${I.musiques}<span>YouTube</span></button></div>`;
  }
  function ouvrirVolet(oui) { G.ui.volet = oui; majBandeau(); }

  // ---------- Rendu général (garde les positions de défilement) ----------
  function rendre(nouveau) {
    if (G.ui.relire && (G.ecran !== 'seance' || !G.ep || G.etat.panneau !== 'scene')) G.ui.relire = null;
    const app = $('#app');
    const pos = {};
    app.querySelectorAll('[data-garde]').forEach((el) => { pos[el.dataset.garde] = el.scrollTop; });
    const focus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.a : null;
    document.body.classList.toggle('sur-accueil', G.ecran !== 'seance');
    if (G.ecran !== 'seance' || !G.ep) {
      app.className = '';
      app.innerHTML = G.ecran === 'campagne' && G.ui.camp.onglet === 'fort' ? `<div class="accueil page-fort">${pageFort()}</div>` : G.ecran === 'campagne' ? `<div class="accueil"><div class="camp-tete"><button class="btn" data-a="accueil">‹ Accueil</button><h1>Campagne</h1>${ongletsAccueil()}</div>${pageAccueilCampagne()}</div>` : G.ecran === 'idees' ? pageIdees() : rendreAccueil();
      montrerOnglet(); montrerChantier(); app.querySelectorAll('[data-garde]').forEach((el) => { if (pos[el.dataset.garde] != null && !nouveau) el.scrollTop = pos[el.dataset.garde]; });
      return;
    }
    const et = G.etat;
    if (et.cote === 'image' && !et.fiche && G.imagesLues && !G.images[et.image]) et.cote = null;
    const aside = G.ui.relire ? 'relire' : !!(et.fiche || (et.cote && (et.cote !== 'image' || G.images[et.image])));
    app.className = et.nuit ? 'nuit' : '';
    app.innerHTML = `<div class="seance ${aside ? 'avec-fiche' : ''} ${G.ui.relire ? 'relire' + (G.ui.relire.cle || G.ui.relire.liste ? ' rq-ouvert' : '') : ''} ${G.ui.voirRoute ? 'voir-route' : ''}">
      <nav class="route" aria-label="Route de l'épisode">${rendreRoute()}</nav>
      ${G.ui.tiroir ? `<aside class="tiroir" aria-label="Sons">${rendreTiroir()}</aside>` : ''}
      <div class="centre">${rendreScene()}${rendrePanneau()}</div>
      ${et.panneau === 'precedemment' && et.prec ? rendrePrecedemment() : ''}
      ${et.panneau === 'schema' ? rendreSchema() : ''}
      ${aside ? `<aside class="fiche" aria-label="${G.ui.relire ? 'Remarque' : 'Fiches'}">${G.ui.relire ? panneauRelire() : rendreFiche()}</aside>` : ''}
      ${rendreGrand()}
      <footer class="bandeau" aria-label="Musique et outils">${rendreBandeau()}</footer>
      <div data-volet>${rendreVolet()}</div>
    </div>`;
    app.querySelectorAll('[data-garde]').forEach((el) => {
      const k = el.dataset.garde;
      if (pos[k] != null && !nouveau) el.scrollTop = pos[k];
      else if (k.startsWith('scene:') && et.defil[scene().id] != null) el.scrollTop = et.defil[scene().id];
    });
    const cur = app.querySelector('.sc.encours');
    if (cur && nouveau) cur.scrollIntoView({ block: 'nearest' });
    if (focus === 'requete') { const i = $('#cherche'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
    surlignerSommaire(); montrerOnglet(); montrerChantier(); brancherVues(); poserSchema();
  }
  // Ce qui arrive tout seul (images, retour d'Internet) attend la fin de la frappe : redessiner effacerait la note en cours.
  let calme = null;
  function rendreCalme() {
    clearTimeout(calme); const f = document.activeElement;
    if (f && f.matches('#app textarea, #app input:not([type="file"]):not([type="range"])')) calme = setTimeout(rendreCalme, 400); else rendre();
  }
  // Sur téléphone, les rubriques de la campagne défilent : celle qui est ouverte reste visible.
  function montrerOnglet() { const o = $('.fil-onglets [aria-pressed="true"]'); if (o) { const c = o.parentElement; c.scrollLeft = o.offsetLeft - c.offsetLeft - (c.clientWidth - o.offsetWidth) / 2; } }
  function majBandeau() { const f = $('footer.bandeau'); if (f && G.ep) { f.innerHTML = rendreBandeau(); $('[data-volet]').innerHTML = rendreVolet(); } }

  // Sommaire : la partie en cours est surlignée pendant le défilement
  function surlignerSommaire() {
    const main = $('main.scene');
    if (!main) return;
    const titres = Array.from(main.querySelectorAll('h3.b-titre.n2'));
    const barre = main.querySelector('[data-barre]');
    const haut = main.getBoundingClientRect().top + (barre ? barre.offsetHeight : 60) + 10;
    let ici = 'haut';
    titres.forEach((h) => { if (h.getBoundingClientRect().top <= haut + 4) ici = h.id; });
    main.querySelectorAll('.puce-som').forEach((p) => p.classList.toggle('ici', p.dataset.id === ici));
    const actif = main.querySelector('.puce-som.ici');
    if (actif && barre) { const r = actif.getBoundingClientRect(); const rb = barre.getBoundingClientRect(); if (r.right > rb.right || r.left < rb.left + 60) barre.scrollLeft += r.left - rb.left - 70; }
  }

  // ---------- Musique ----------
  function jouerMorceau(m) { M.jouer(m); }
  function jouerAmbiance(cle) {
    const m = maPlaylist(cle);
    if (m) { M.jouer(m); return; }
    faire((et) => { et.panneau = 'musiques'; if (window.innerWidth < 1000) { et.fiche = null; et.cote = null; } }, { hist: false });
    const i = $(`[data-a="playlist"][data-cle="${cle}"]`); if (i) i.focus();
  }
  function jouerPioche(cle) { const r = G.ep.reserve.find((x) => x.cle === cle); if (r && r.pioche) M.jouer({ liste: r.pioche.liste, titre: 'Pioche · ' + r.pioche.titre }); }
  // La playlist se garde pendant la frappe, sans redessiner. Une répétition la garde aussi : c'est un réglage, pas du jeu.
  function garderPlaylist(cle, t) {
    const poser = (c) => { c.playlists = Object.assign({}, c.playlists, { [cle]: t.trim() }); if (!t.trim()) delete c.playlists[cle]; };
    poser(G.camp); if (G.repetition) { const c = lireCampagne(); poser(c); ecrireJ(K.campagne, c); } sauver();
    $(`[data-pl="${cle}"]`).textContent = etatPlaylist(cle); majBandeau();
  }
  M.surChangement((e) => { G.musique = e; if (G.ecran === 'seance') { majBandeau(); majCues(); } });
  function majCues() {
    // Met à jour l'état « dans YouTube » des boutons de musique sans redessiner la scène
    document.querySelectorAll('.cue[data-k]').forEach((b) => {
      const item = trouverCue(b.dataset.k, +b.dataset.i);
      const cur = G.musique.courant;
      const actif = item && cur && item.video && cur.video === item.video && G.musique.statut === 'ailleurs';
      b.classList.toggle('joue', !!actif);
    });
  }
  function trouverBloc(cle) {
    const i = cle.lastIndexOf(':');
    const id = cle.slice(0, i); const chemin = cle.slice(i + 1);
    let racineBlocs = null;
    if (id.startsWith('f:')) { const f = fiche(id.slice(2)); racineBlocs = f && f.blocs; } else { const sc = G.ep.scenes.find((s) => s.id === id); racineBlocs = sc && sc.blocs; }
    if (!racineBlocs) return null;
    let b = { blocs: racineBlocs };
    for (const n of chemin.split('.')) { b = b.blocs ? b.blocs[+n] : null; if (!b) return null; }
    return b;
  }
  function trouverCue(cle, i) { const b = trouverBloc(cle); return b && b.items ? b.items[i] : null; }

  // ---------- Actions ----------
  function allerScene(id, marquer) {
    faire((et) => {
      const sc = scene();
      if (marquer && !et.jouees.includes(sc.id)) { et.jouees.push(sc.id); noter('Scène jouée', 'Scène ' + sc.num + ' · ' + sc.titre); }
      et.scene = id; et.panneau = 'scene'; et.debutScene = Date.now(); et.fiche = null; et.cote = null;
      G.ui.camp.regles = []; G.ui.camp.rappel = false;
    });
    G.ui.voirRoute = false;
    const main = $('main.scene'); if (main) main.scrollTop = G.etat.defil[id] || 0;
    rendre();
  }
  function ouvrirFiche(id) {
    faire((et) => { et.recents = et.recents.filter((x) => x !== id).concat(id).slice(-3); et.fiche = id; }, { hist: false });
  }
  // La règle ouverte remonte en haut de la colonne, pour se lire d'un coup.
  function montrerRegle() { const o = $('.ru.ouv'); const c = $('[data-regles]'); if (o && c) c.scrollTop += o.getBoundingClientRect().top - c.getBoundingClientRect().top - 4; }
  const ACT = {
    'cal-page': (el) => { Object.assign(G.ui.cal, { page: el.dataset.v, vue: '', sel: null, res: null, q: '', tout: false }); rendre(true); },
    'cal-aller': () => { Object.assign(G.ui.cal, { vue: '', sel: null, res: null }); faire((et) => { et.panneau = 'calendrier'; et.fiche = null; et.cote = null; }, { hist: false }); },
    'cal-vue': (el) => {
      const u = G.ui.cal; u.vue = el.dataset.v; u.res = null; u.n = 7; u.t = ''; u.sel = null; u.num = null;
      if (u.vue === 'date') { const d = Cal.date(G.camp.cal, G.camp.voyage.jour); u.i = d.i; u.jour = d.n; }
      rendre();
    },
    'cal-n': (el) => { const u = G.ui.cal; u.n = Math.max(1, Math.min(365, el.dataset.v ? +el.dataset.v : u.n + +el.dataset.d)); rendre(); },
    'cal-passer': () => faireCampagne(() => passerJours(G.ui.cal.n)),
    'cal-ajouter': () => { const u = G.ui.cal; const t = (u.t || '').trim(); if (!t) { $('[data-a="cal-ech"]').focus(); return; } faireCampagne(() => { G.camp.cal.ech.push({ id: idCampagne(), j: G.camp.voyage.jour + u.n, t }); u.vue = ''; u.t = ''; }); },
    'cal-ouvrir': (el) => { const u = G.ui.cal; u.sel = u.sel === el.dataset.v ? null : el.dataset.v; u.suppr = null; rendre(); },
    'cal-bouger': (el) => faireCampagne(() => { const c = G.camp.cal; const d = +el.dataset.d; if (el.dataset.k === 'Fête') Cal.decaler(c, +el.dataset.id, d); else { const e = c.ech.find((x) => x.id === el.dataset.id); if (e) e.j += d; } }),
    'cal-suppr': (el) => { const u = G.ui.cal; const id = el.dataset.id; if (u.suppr !== id) { u.suppr = id; rendre(); return; } faireCampagne(() => { G.camp.cal.ech = G.camp.cal.ech.filter((e) => e.id !== id); u.suppr = null; u.sel = null; }); },
    'cal-periode': (el) => { const u = G.ui.cal; u.i = +el.dataset.v; u.jour = Math.min(u.jour, Cal.duree(u.i)); rendre(); },
    'cal-jour': (el) => { const u = G.ui.cal; u.jour = Math.max(1, Math.min(Cal.duree(u.i), u.jour + +el.dataset.d)); rendre(); },
    'cal-regler': () => { const u = G.ui.cal; const n = Math.max(1, Math.min(9999, parseInt($('#cal-num').value, 10) || G.camp.voyage.jour)); faireCampagne(() => { const c = G.camp; const e = n - c.voyage.jour; c.cal.ech.forEach((x) => { x.j += e; }); c.voyage.jour = n; Cal.regler(c.cal, n, u.i, u.jour); u.vue = ''; u.num = null; }); },
    'cal-tout': () => { G.ui.cal.tout = true; rendre(); },
    ouvrir: (el) => { const { id, force } = el.dataset; G.message = null; entrer(id, { force }, () => ouvrirEpisode(id)); },
    repeter: (el) => { const { id } = el.dataset; G.message = null; entrer(id, { rep: true }, () => ouvrirEpisode(id, true)); },
    verifier: (el) => { const { id } = el.dataset; G.message = null; entrer(id, {}, () => { ouvrirEpisode(id); faire((et) => { et.panneau = 'verifier'; }, { hist: false }); }); },
    forcer: () => { G.message = null; G.forcer(); },
    'continuer-ici': () => { const { id } = G.ep; const et = G.etat; entrer(id, { force: true }, () => { et.panneau = 'scene'; ouvrirEpisode(id); }); },
    'vers-coffre': () => { G.ecran = 'coffre'; G.message = null; rendre(); },
    'sans-coffre': () => { if (!Co.actif) Co.sansCoffre(true); G.ui.coffre.question = null; G.ui.coffre.cle = ''; G.message = null; G.ecran = Co.actif && G.ui.coffre.erreur ? 'ouverture' : 'accueil'; rendre(); },
    rouvrir: () => ouvrirCoffre(),
    brancher: async (el) => {
      const b = G.ui.coffre; if (b.enCours) return; b.question = null;
      if (!b.cle.trim()) { G.message = { type: 'alerte', texte: 'Colle d\'abord la clé dans la case de l\'étape 3.' }; rendre(); return; }
      b.enCours = true; G.message = { type: 'attente', texte: 'Vérification de la clé…' }; rendre();
      const { choix } = el.dataset;
      try {
        if (Co.actif) { await Co.changerCle(b.cle); G.message = { type: 'ok', texte: 'Nouvelle clé acceptée.' }; G.ecran = 'accueil'; } else {
          const x = await Co.brancher(b.cle, choix, attente);
          if (x.question) { b.question = x.question; G.message = null; } else { G.ecran = 'accueil'; G.message = { type: 'ok', texte: x.ranges ? 'Coffre ouvert. ' + (x.ranges > 1 ? 'Les ' + x.ranges + ' épisodes de cet appareil y sont rangés' : 'L\'épisode de cet appareil y est rangé') + ', et rien n\'est resté ici.' : 'Coffre ouvert.' }; }
        }
        if (!b.question) { b.cle = ''; b.erreur = null; relireTout(); }
      } catch (e) { G.message = { type: 'alerte', texte: 'Le coffre ne s\'ouvre pas : ' + raison(e) + (Co.actif ? '' : ' Rien n\'a changé sur cet appareil.') }; }
      b.enCours = false; rendre();
    },
    debrancher: async () => {
      attente('Déconnexion…');
      try { await Co.debrancher(); location.replace(location.pathname); } catch (e) { G.message = { type: 'alerte', texte: 'Pas de déconnexion : ce qui attend n\'a pas pu être envoyé, ' + raison(e) }; rendre(); }
    },
    'fin-repetition': () => { Co.removeItem(K.etat(G.ep.id, true)); G.repetition = false; G.camp = lireCampagne(); G.ecran = 'accueil'; G.ep = null; M.silence(); S.toutArreter(); if (Co.actif) quitter(); else rendre(); },
    supprimer: (el) => {
      const id = el.dataset.id; const v = Co.ailleurs();
      if (v) { G.message = { type: 'alerte', texte: 'Une séance est ouverte sur ' + v.nom + ' : termine-la avant de supprimer un épisode.' }; rendre(); return; }
      if (G.suppr !== id) { G.suppr = id; rendre(); return; }
      reporterIndices(id); garderNotesFil(id); garderJournal(id); ecrireJ(K.campagne, G.camp);
      Co.removeItem(K.paquet(id)); Co.removeItem(K.etat(id)); Co.removeItem(K.etat(id, true)); Co.removeItem(K.remarques(id));
      ecrireJ(K.liste, listePaquets().filter((x) => x.id !== id));
      if (Co.getItem(K.dernier) === id) Co.removeItem(K.dernier);
      Im.oter(id).catch(() => {}); if (G.imagesDe === id) oublierImages();
      lireFil(); G.suppr = null; G.message = { type: 'ok', texte: Co.actif ? 'Épisode supprimé du coffre.' : 'Épisode supprimé de cet appareil.' }; rendre();
    },
    dossier: (el) => { choisirDossier(el.dataset.cible); },
    'choisir-episode': (el) => { const m = G.message; tenter(async () => importerEpisode(m.notes, m.routes, m.routes[+el.dataset.i], m.o)); },
    'garder-laissees': () => { const { id, aGarder, images } = G.message; tenter(async () => { const p = lireJ(K.paquet(id), null); p.notes = p.notes.concat(aGarder); const im = await prendreImages(p, images || []); const ep = enregistrerPaquet(p); await rangerImages(ep); annoncer(p, ep, { complement: true, ajoutees: aGarder.length, im }); }); },
    sauvegarder: async () => {
      const texte = await sauvegarder();
      if (G.ecran === 'accueil') G.message = { type: 'ok', texte }; else G.ui.sauve = texte;
      rendre();
    },
    'restaurer-non': () => { G.message = null; rendre(); },
    'restaurer-oui': () => { const m = G.message; try { restaurer(m); } catch (e) { G.message = { type: 'alerte', texte: 'Restauration impossible : ' + e.message }; rendre(); } },
    relire: () => { G.ui.relire = { cle: null, id: null, note: '', liste: false }; G.ui.tiroir = false; G.ui.volet = false; faire((et) => { et.panneau = 'scene'; et.fiche = null; et.cote = null; }, { hist: false }); },
    'relire-fin': () => { if (!fermerPassage()) return; G.ui.relire = null; rendre(); },
    'relire-fermer': () => { if (fermerPassage()) rendre(); },
    'relire-garder': () => { if (!G.ui.relire.note.trim()) { $('#rq-note').focus(); return; } if (fermerPassage()) rendre(); },
    'relire-liste': () => { if (!fermerPassage()) return; G.ui.voirRoute = false; G.ui.relire.liste = !G.ui.relire.liste; rendre(); },
    'route-relire': () => { if (!fermerPassage()) return; G.ui.relire.liste = false; G.ui.voirRoute = !G.ui.voirRoute; rendre(); },
    'relire-scene': () => choisirPassage('scene'),
    'relire-mot': (el) => { const u = G.ui.relire; const t = u.note.trim(); u.note = t ? t + ', ' + el.dataset.t.toLowerCase() : el.dataset.t; rendre(); },
    'relire-effacer': () => { const r = remarqueOuverte(); if (r && !ecrireRemarque(Object.assign({}, r, { effacee: true, maj: Math.max(Date.now(), r.maj + 1) }))) return; Object.assign(G.ui.relire, { cle: null, id: null, note: '' }); rendre(); },
    'relire-copier': () => { copier(Re.enTexte(G.ep.titre, remarques())); G.ui.relire.copie = true; rendre(); },
    'relire-aller': (el) => {
      const r = remarques().find((x) => x.id === el.dataset.id); const sc = r && G.ep.scenes.find((s) => s.id === r.sc); if (!r) return;
      if (sc && sc.id !== scene().id) allerScene(sc.id, false);
      const b = sc && r.cle && Re.bloc(sc, r.cle); let cle = r.passage ? (b && Re.texte(b) === r.passage ? r.cle : null) : 'scene';
      if (!cle && sc) { const x = [...document.querySelectorAll('[data-rq]')].find((e) => { const y = Re.bloc(sc, e.dataset.rq); return y && Re.texte(y) === r.passage; }); if (x) cle = x.dataset.rq; }
      Object.assign(G.ui.relire, { cle: cle || 'perdu', vise: r, id: r.id, note: r.note, liste: false }); rendre(); if (cle && cle !== 'scene') viser($('main.scene'), cle);
    },
    'annuler-suppr': () => { G.suppr = null; rendre(); },
    accueil: () => { G.ui.volet = false; G.ui.voirRoute = false; if (G.ecran === 'seance') sauver(); if (G.repetition) G.camp = lireCampagne(); S.toutArreter(); G.ecran = 'accueil'; G.message = null; if (Co.actif) quitter(); else rendre(); },
    aller: (el) => { if (G.ui.relire && !fermerPassage()) return; allerScene(el.dataset.id, false); },
    passage: (el) => {
      const { id, k, f } = el.dataset;
      if (f) { ouvrirFiche(id); viser($('.fiche-corps'), k); return; }
      if (id !== scene().id) allerScene(id, false); else faire((et) => { et.panneau = 'scene'; et.fiche = null; et.cote = null; }, { hist: false });
      viser($('main.scene'), k);
    },
    ensuite: (el) => allerScene(el.dataset.id, true),
    'fin-episode': () => faire((et) => { const sc = scene(); if (!et.jouees.includes(sc.id)) { et.jouees.push(sc.id); noter('Scène jouée', 'Scène ' + sc.num + ' · ' + sc.titre); } et.panneau = 'experience'; et.fiche = null; et.cote = null; }),
    jouee: () => faire((et) => { const sc = scene(); if (et.jouees.includes(sc.id)) { et.jouees = et.jouees.filter((x) => x !== sc.id); et.journal = et.journal.filter((l) => !(l.k === 'Scène jouée' && l.t.startsWith('Scène ' + sc.num + ' '))); } else { et.jouees.push(sc.id); noter('Scène jouée', 'Scène ' + sc.num + ' · ' + sc.titre); } }),
    debut: () => { faire((et) => { et.debut = Date.now(); et.debutScene = Date.now(); et.offset = 0; et.jouesAvantDebut = et.jouees.slice(); et.ecranAllume = true; noter('Début', 'Début de séance'); }); M.ecranAllume(true); },
    plus10: () => faire((et) => { et.offset += 10; }),
    annuler: () => { const h = G.hist.pop(); if (!h) return; const { playlists } = G.camp; [G.etat, G.camp] = JSON.parse(h); if (playlists) G.camp.playlists = playlists; sauver(); rendre(); },
    nuit: () => faire((et) => { et.nuit = !et.nuit; }, { hist: false }),
    veille: () => { faire((et) => { et.ecranAllume = !et.ecranAllume; }, { hist: false }); M.ecranAllume(G.etat.ecranAllume); },
    zoom: (el) => faire((et) => { et.zoom = Math.max(0, Math.min(3, (et.zoom || 0) + +el.dataset.d)); }, { hist: false }),
    saut: (el) => {
      const main = $('main.scene'); const cible = document.getElementById(el.dataset.id);
      if (!main || !cible) return;
      const barre = main.querySelector('[data-barre]');
      const top = el.dataset.id === 'haut' ? 0 : main.scrollTop + cible.getBoundingClientRect().top - main.getBoundingClientRect().top - (barre ? barre.offsetHeight : 60) - 6;
      main.scrollTo({ top: Math.max(0, top) });
    },
    secret: (el) => faire((et) => { et.secrets[el.dataset.k] = !et.secrets[el.dataset.k]; }, { hist: false }),
    branche: (el) => faire((et) => {
      const k = el.dataset.k;
      if (et.branches[k]) { delete et.branches[k]; et.journal = et.journal.filter((l) => l.cle !== k); G.camp.tenir = G.camp.tenir.filter((l) => l.cle !== G.ep.id + '|' + k); }
      else { et.branches[k] = hhmm(Date.now()); garderConsequences(k); noter('Choix', 'Scène ' + scene().num + ' · ' + el.dataset.l, k); }
    }),
    indice: (el) => faire((et) => basculerIndice(et, el.dataset.k)),
    'reprendre-dev': () => {
      const cles = Object.keys(localStorage).filter((k) => k.startsWith(Canal.neutre) && !/^(local|secours)\//.test(k.slice(Canal.neutre.length)) && !k.endsWith('#repetition'));
      try { cles.forEach((k) => localStorage.setItem(MEM + k.slice(Canal.neutre.length), localStorage.getItem(k))); } catch (e) {
        cles.forEach((k) => localStorage.removeItem(MEM + k.slice(Canal.neutre.length)));
        G.message = { type: 'alerte', texte: 'Mémoire de l\'appareil pleine. Rien n\'a été copié.' }; rendre(); return;
      }
      const finir = (plus) => { try { sessionStorage.setItem(MEM + 'message', 'Données du site de dev copiées ici.' + plus); } catch (e) {} location.replace(location.pathname); };
      Im.copier(Canal.neutre, MEM).then(() => finir(''), () => finir(' Les images n\'ont pas pu être copiées : importe à nouveau le dossier.'));
    },
    campagne: () => { G.message = null; G.suppr = null; Object.assign(G.ui.cal, { page: 'campagne', vue: '', sel: null, res: null, q: '', tout: false }); entrer(null, {}, () => { G.ecran = 'campagne'; rendre(); }); },
    'camp-indice': (el) => faire((et) => { basculerIndice(et, el.dataset.k); basculerRegle(el.dataset.k); }),
    'camp-regler': (el) => faireCampagne(() => {
      const l = G.camp.tenir.concat(G.camp.indices).find((x) => x.id === el.dataset.id); if (!l) return;
      const promesse = G.camp.tenir.includes(l);
      l.fait = l.fait ? null : Date.now(); basculerRegle(l.id);
      noterCampagne(promesse ? 'Réglé' : 'Indice', l.t, 'camp:' + l.id, l.fait);
    }),
    'camp-ajout': (el) => { G.ui.camp.ajout = G.ui.camp.ajout === el.dataset.k ? null : el.dataset.k; rendre(); const i = $('[data-a="camp-texte"]'); if (i) i.focus(); },
    'camp-tenir': () => { const v = $('[data-a="camp-texte"]').value.trim(); if (!v) return; G.ui.camp.ajout = null; faireCampagne(() => ajouterTenir(v)); },
    'note-tenir': () => { const v = $('#note-rapide').value.trim(); if (!v) { $('#note-rapide').focus(); return; } faire(() => { noter('Note', v + ' (à tenir)'); ajouterTenir(v); }); },
    'camp-taille': (el) => { document.querySelectorAll('[data-a="camp-taille"]').forEach((x) => x.setAttribute('aria-pressed', x === el)); },
    'camp-horloge': () => {
      const t = $('[data-a="camp-texte"]').value.trim(); if (!t) return;
      const fin = $('[data-a="camp-fin"]').value.trim(); const n = +$('[data-a="camp-taille"][aria-pressed="true"]').dataset.n;
      G.ui.camp.ajout = null; faireCampagne(() => G.camp.horloges.push({ id: idCampagne(), t, fin, n, k: 0 }));
    },
    'camp-case': (el) => faireCampagne(() => { const h = G.camp.horloges.find((x) => x.id === el.dataset.id); const n = +el.dataset.n; h.k = h.k === n ? n - 1 : n; noterCampagne('Horloge', h.t + (h.fin ? ' : ' + h.fin : ''), 'camp:' + h.id, h.k === h.n); }),
    'camp-suppr': (el) => { const id = el.dataset.id; if (G.ui.camp.supprH !== id) { G.ui.camp.supprH = id; rendre(); return; } G.ui.camp.supprH = null; faireCampagne(() => { G.camp.horloges = G.camp.horloges.filter((x) => x.id !== id); }); },
    schema: () => { G.ui.voirRoute = false; G.ui.tiroir = false; if (G.ui.schema) { G.ui.schema.sel = null; G.ui.schema.filtres = false; G.ui.schema.z = null; } faire((et) => { et.panneau = 'schema'; et.fiche = null; et.cote = null; }, { hist: false }); },
    'sch-voir': (el) => { const u = G.ui.schema; const n = el.dataset.n; u.sel = u.sel === n ? null : n; u.cadrer = !!u.sel; if (G.etat.fiche) faire((et) => { et.fiche = null; }, { hist: false }); else rendre(); },
    'sch-tout': () => { G.ui.schema.sel = null; rendre(); },
    'sch-genre': (el) => { const u = G.ui.schema; u.vus[el.dataset.g] = !u.vus[el.dataset.g]; u.sel = null; rendre(); },
    'sch-filtres': () => { G.ui.schema.filtres = !G.ui.schema.filtres; rendre(); },
    'sch-zoom': (el) => { const d = +el.dataset.d; zoomerSchema(d ? G.ui.schema.z * (d > 0 ? 1.3 : 1 / 1.3) : 0); },
    'bl-voir': (el) => { if (!trouverBlessure(el.dataset.id)) return; const id = el.dataset.id; if (G.ecran === 'seance') faire(() => { G.camp.saisie = null; allerBlessures(id); }, { hist: false }); else { G.camp.saisie = null; allerBlessures(id); rendre(); } },
    'bl-neuve': (el) => faireCampagne(() => { const retour = G.ecran === 'seance' && G.etat.panneau === 'combat' ? 'combat' : null; allerBlessures(); G.camp.saisie = { pj: el.dataset.n || null, type: el.dataset.t || null, retour }; }),
    'bl-saisie': (el) => faireCampagne(() => { const s = G.camp.saisie; const { k, v } = el.dataset; s[k] = /^[abdi]$/.test(k) ? +v : v; if (k !== 'd' && k !== 'pj' && k !== 'u') s.d = null; if (k === 'type') s.a = s.b = s.i = null; }),
    'bl-main-ouvrir': () => { faireCampagne(() => { const s = G.camp.saisie; s.main = s.main ? null : { nom: '', effet: '', fatale: 0, malus: 0, unite: null, guerison: 0 }; s.d = null; }); const i = $('#bl-nom'); if (i) i.focus(); },
    'bl-main': (el) => faireCampagne(() => { const s = G.camp.saisie; const { k, v } = el.dataset; s.main[k] = v === 'P' ? v : +v; if (k !== 'malus') s.d = null; }),
    'bl-annuler': () => faireCampagne(finirSaisie),
    'bl-garder': () => faireCampagne(() => {
      const s = G.camp.saisie; const x = ligneSaisie(s);
      const b = Object.assign(W.creer(Object.assign({}, x, { pj: s.pj, nom: sansMarques(x.nom), unite: x.unite || s.u || null }), s.d), { id: idCampagne(), o: G.ecran === 'seance' ? titreCourt(G.ep.titre) + ' · scène ' + scene().num : '' });
      // Sans suite, la blessure ne laisse qu'une ligne au journal.
      if (b.s === 'fin') noterBlessure(b, 'sans suite'); else { G.camp.blessures.push(b); direBlessure(b); G.ui.camp.sel.blessures = b.id; G.ui.camp.ouvert = true; }
      finirSaisie();
    }),
    'bl-soigneur': (el) => toucherBlessure(el, (b) => { b.soigneur = b.soigneur === el.dataset.n ? null : el.dataset.n; }),
    'bl-rate': (el) => toucherBlessure(el, (b) => { if (b.soigneur !== 'Un PNJ') b.essais.push(b.soigneur); b.soigneur = null; }),
    'bl-sauve': (el) => toucherBlessure(el, (b) => { W.sauver(b); direBlessure(b); }),
    'bl-mort': (el) => toucherBlessure(el, (b) => { b.s = 'mort'; direBlessure(b); }),
    'bl-guerison': (el) => toucherBlessure(el, (b) => { W.guerison(b, +el.dataset.v); direBlessure(b); }),
    'bl-demi': (el) => toucherBlessure(el, (b) => { W.demi(b); direBlessure(b); }),
    'bl-regler': (el) => toucherBlessure(el, (b) => { W.regler(b, +el.dataset.v); direBlessure(b); }),
    'bl-magie': (el) => toucherBlessure(el, (b) => { b.s = 'fin'; b.reste = 0; noterBlessure(b, 'guérie par magie'); }),
    'bl-suppr': (el) => {
      const b = trouverBlessure(el.dataset.id); if (!b) return;
      if (b.s !== 'fin' && G.ui.camp.supprB !== b.id) { G.ui.camp.supprB = b.id; rendre(); return; }
      G.ui.camp.supprB = null; G.ui.camp.ouvert = false; faireCampagne(() => { G.camp.blessures = G.camp.blessures.filter((x) => x !== b); if (b.s !== 'fin') noterBlessure(b, null); });
    },
    'bl-temps': (el) => faireCampagne(() => { if (+el.dataset.v === 24 && Cal.regle(G.camp.cal)) { passerJours(1); G.ui.cal.res = null; } else passerTemps(+el.dataset.v); }),
    'fil-onglet': (el) => { G.ui.camp.onglet = el.dataset.v; G.ui.camp.ouvert = false; if (el.dataset.v === 'fort') { allerFort(); if (G.ecran === 'seance') sauver(); } rendre(); },
    fo: (el) => toucherFort(el.dataset.k, el.dataset.v, el.dataset.n),
    'fort-voir': () => { if (G.ecran === 'seance') faire(() => allerFort(), { hist: false }); else { allerFort(); rendre(); } },
    'fil-choisir': (el) => { G.ui.camp.sel[el.dataset.s] = el.dataset.k; G.ui.camp.ouvert = true; rendre(); },
    'fil-liste': () => { G.ui.camp.ouvert = false; rendre(); },
    'fil-voir': (el) => { const { s, k } = el.dataset; const u = G.ui.camp; u.onglet = s; u.sel[s] = k; u.ouvert = true; faire((et) => { et.panneau = 'campagne'; et.fiche = null; et.cote = null; }, { hist: false }); },
    // Un toucher : tout le groupe l'a entendue. Les absents se retirent ensuite un par un.
    'fil-entendue': (el) => faireCampagne(() => {
      const x = entree(el); const oui = !entendue(x); G.ui.camp.sel.legendes = x.cle;
      suivre(x, { e: oui ? groupe().slice() : [], o: oui && G.ecran === 'seance' ? titreCourt(G.ep.titre) + ' · scène ' + scene().num : '' });
      noterFil('Légende', x, oui ? sousTitre(x).replace(/^E/, 'e') : '');
    }),
    'fil-pj': (el) => faireCampagne(() => {
      const x = entree(el); const n = el.dataset.n; const e = suivi(x).e || []; G.ui.camp.sel.legendes = x.cle;
      suivre(x, { e: e.includes(n) ? e.filter((y) => y !== n) : e.concat(n) });
      noterFil('Légende', x, entendue(x) ? sousTitre(x).replace(/^E/, 'e') : '');
    }),
    'fil-porteur': (el) => faireCampagne(() => {
      const x = entree(el); const n = el.dataset.n; suivre(x, { p: suivi(x).p === n ? null : n });
      noterFil('Objet', x, suivi(x).p ? sousTitre(x).replace(/^./, (c) => c.toLowerCase()) : '');
    }),
    'fil-sait': (el) => faireCampagne(() => {
      const x = entree(el); suivre(x, { sa: Object.assign({}, suivi(x).sa, { [el.dataset.n]: +el.dataset.v }) }); noterFil('Percé', x, perce(x));
    }),
    'fil-horloge': (el) => faireCampagne(() => { const x = entree(el); G.camp.horloges.push({ id: idCampagne(), t: sansMarques(x.horloge) || x.nom, fin: '', n: +el.dataset.n, k: 0, fil: x.cle }); }),
    'camp-finis': () => { G.ui.camp.finis = !G.ui.camp.finis; rendre(); },
    'camp-rappel': () => { G.ui.camp.rappel = !G.ui.camp.rappel; rendre(); },
    'camp-etat': (el) => { G.ui.camp.etatDe = G.ui.camp.etatDe === el.dataset.nom ? null : el.dataset.nom; rendre(); },
    etat: (el) => faireCampagne(() => { const { nom, e } = el.dataset; const k = A.norm(nom); if (G.camp.etats[k] && G.camp.etats[k].etat === e) delete G.camp.etats[k]; else G.camp.etats[k] = { nom, etat: e }; }),
    case: (el, ev) => { ev.stopPropagation(); faire((et) => { et.cases[el.dataset.k] = !et.cases[el.dataset.k]; }); },
    ligne: (el) => faire((et) => { et.lignes[el.dataset.k] = !et.lignes[el.dataset.k]; }),
    cue: (el) => {
      const x = trouverCue(el.dataset.k, +el.dataset.i);
      if (!x) return;
      if (x.action === 'silence') M.silence();
      else if (x.action === 'continuer') M.continuer(x.video ? { video: x.video, titre: x.titre, debut: x.debut } : scene().prevu);
      else jouerMorceau({ video: x.video, liste: x.liste, titre: x.titre, debut: x.debut });
    },
    silence: () => { M.silence(); S.toutArreter(); },
    tiroir: () => { G.ui.tiroir = !G.ui.tiroir; G.ui.voirRoute = false; rendre(); },
    'onglet-sons': (el) => { G.ui.onglet = el.dataset.o; rendre(); },
    // En combat, le bruit est déjà parti quand le doigt s'est posé (voir pointerdown) ; ici, il ne reste que le clavier.
    son: (el, ev) => { if (!el.closest('.coups') || ev.detail === 0) lancerSon(el); },
    volet: () => ouvrirVolet(G.ui.volet !== true),
    plus: () => ouvrirVolet(G.ui.volet ? false : 'plus'),
    ambiance: (el) => { ouvrirVolet(false); jouerAmbiance(el.dataset.cle); },
    youtube: () => { ouvrirVolet(false); M.ouvrir(); },
    'jouer-pioche': (el) => jouerPioche(el.dataset.cle),
    jouer: (el) => jouerMorceau({ video: el.dataset.v, titre: el.dataset.t, debut: +el.dataset.d || 0 }),
    outil: (el) => {
      const p = el.dataset.p; G.ui.volet = false;
      if (p === 'route') { G.ui.voirRoute = !G.ui.voirRoute; G.ui.tiroir = false; rendre(); return; }
      G.ui.voirRoute = false;
      if (window.innerWidth < 1000) G.ui.tiroir = false;
      faire((et) => {
        if (p === 'pnj') {
          const ouvert = et.cote === 'pnj' && !et.fiche;
          et.fiche = null; et.cote = ouvert ? null : 'pnj';
          if (!ouvert) ouvrirImpro(et, true);
          return;
        }
        if (p === 'persos' || p === 'chercher') { const ouvert = !et.fiche && (et.cote === p || (p === 'chercher' && et.cote === 'regles')); et.fiche = null; et.cote = ouvert ? null : p; return; }
        if (p === 'combat' && !et.combat) { const b = premierCombat(scene().blocs); if (b) { et.combat = nouveauCombat(b.groupes, b.consignes); donnerCartes(et); } }
        et.panneau = et.panneau === p || (p === 'journal' && ['campagne', 'calendrier'].includes(et.panneau)) ? 'scene' : p;
        if (p === 'rencontre') et.rencontre = et.rencontre.note ? { table: et.rencontre.table, choix: null } : Object.assign({}, et.rencontre, { voyage: false }); // la dernière est jouée : on repart de la table
        if (et.panneau === 'combat' || et.panneau === 'voyage') { et.fiche = null; et.cote = null; }
        if (et.panneau === 'voyage') G.ui.voy.ouvert = false;
        if (window.innerWidth < 1000) { et.fiche = null; et.cote = null; }
      }, { hist: false });
      G.ui.copie = false; G.ui.copieVerif = false;
    },
    etoffer: () => { G.ui.carnet.dite = false; G.ui.carnet.dit = ''; faire((et) => { if (et.cote === 'etoffer' && !et.fiche) et.cote = null; else ouvrirEtoffer(et); }, { hist: false }); },
    'etoffer-lieu': (el) => faire(() => choisirLieu(el.dataset.v), { hist: false }),
    'etoffer-autre': (el) => faire(() => avancerEtoffer(el.dataset.g), { hist: false }),
    'etoffer-creuser': (el) => faire((et) => { const c = et.etoffer.creuse; c[el.dataset.id] = !c[el.dataset.id]; }, { hist: false }),
    'etoffer-qui': () => faire((et) => { et.etoffer.qui = (et.etoffer.qui + 1) % et.pj.length; }, { hist: false }),
    'etoffer-garder': (el) => {
      const i = ideeDe(el.dataset.g, carteEtoffer(el.dataset.g)); const deja = G.camp.carnet.some((x) => x.cle === i.cle); const neuve = Object.assign({ id: idCampagne(), o: depuisOu(), d: Date.now() }, i);
      changerCarnet((c) => { c.carnet = c.carnet.filter((x) => x.cle !== i.cle); if (!deja) c.carnet.push(neuve); });
    },
    // ---------- Né en séance ----------
    idees: () => { G.message = null; G.suppr = null; entrer(null, {}, () => { Object.assign(G.ui.carnet, { tout: false, dit: '' }); G.ecran = 'idees'; rendre(true); }); },
    'idees-parties': () => { G.ui.carnet.tout = !G.ui.carnet.tout; rendre(); },
    'idee-garder': () => { const t = G.camp.idee.trim(); if (!t) return; const neuve = { id: idCampagne(), k: 'idee', t, o: depuisOu() }; G.ui.carnet.dite = true; changerCarnet((c) => { c.carnet.push(neuve); c.idee = ''; }); },
    'idee-suppr': (el) => changerCarnet((c) => { c.carnet = c.carnet.filter((x) => x.id !== el.dataset.id); }),
    'idee-remettre': (el) => { G.ui.carnet.dit = ''; changerCarnet((c) => { delete c.carnet.find((x) => x.id === el.dataset.id).e; }); },
    // Le partage d'Android propose Keep ou Claude. S'il est annulé, tout reste à envoyer.
    'idees-envoyer': async () => {
      const { i, p } = aEnvoyer(); const texte = Ca.texte(i, p); const ids = new Set(i.concat(p).map((x) => x.id)); let dit = 'Parti. Rien à recopier.';
      if (navigator.share) { try { await navigator.share({ title: 'Séance du ' + new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }), text: texte }); } catch (e) { if (e.name === 'AbortError') return; copier(texte); dit = 'Le partage n\'a pas marché : le texte est copié, colle-le dans Keep.'; } } else { copier(texte); dit = 'Texte copié : colle-le dans Keep.'; }
      G.ui.carnet.dit = dit; changerCarnet((c) => c.carnet.concat(c.tenir).forEach((x) => { if (ids.has(x.id)) x.e = Date.now(); }));
    },
    cale: () => faire((et) => { if (et.cote === 'cale' && !et.fiche) et.cote = null; else ouvrirRelance(et); }, { hist: false }),
    'cale-autre': (el) => faire((et) => { et.relance.tours[+el.dataset.j]++; }, { hist: false }),
    'cale-prendre': (el) => faire((et) => {
      const r = et.relance; const x = Rl.carte(placesRelance(), r, +el.dataset.j); const cle = 'relance:' + r.scene + ':' + x.id;
      if (r.faites[x.id]) { delete r.faites[x.id]; et.journal = et.journal.filter((l) => l.cle !== cle); return; }
      r.faites[x.id] = 1; noter('Relance', 'Scène ' + scene().num + ' · ' + x.amorce + (x.s === 'indice' || x.s === 'tenir' ? ' ' + maj(sansMarques(x.lignes[0][1])) : ''), cle);
    }),
    histoire: (el) => faire((et) => { const k = el.dataset.k; if (et.cote === 'histoire' && !et.fiche && et.histoire.k === k) { et.cote = null; return; } if (et.histoire.q[k] == null) et.histoire.q[k] = Math.floor(Math.random() * 6); et.histoire.k = k; et.fiche = null; et.cote = 'histoire'; }, { hist: false }),
    'histoire-question': () => faire((et) => { et.histoire.q[et.histoire.k] = ((et.histoire.q[et.histoire.k] || 0) + 1) % 6; }, { hist: false }),
    // « Joué » : au journal, d'où la Fin de séance coche l'Atout ou le secret de ce PJ.
    'histoire-joue': () => { const x = rappelOuvert(); if (!x) return; faire((et) => { const cle = Hi.cle(x, scene().id); if (et.journal.some((l) => l.cle === cle)) et.journal = et.journal.filter((l) => l.cle !== cle); else noter('Histoire', 'Scène ' + scene().num + ' · ' + x.pj + ' · ' + Hi.GENRES[x.k], cle); }); },
    'histoire-modele': () => { copier(Hi.MODELE); G.ui.modeleCopie = true; rendre(); },
    'pnj-autre': () => faire((et) => { tirerPnj(et.pnj); }, { hist: false }),
    'pnj-avant': () => faire((et) => { const p = et.pnj; [p.carte, p.avant] = [p.avant, p.carte]; }, { hist: false }),
    // Changer le nom, le ton ou le trait d'un PNJ déjà gardé met aussi à jour sa ligne.
    'pnj-change': (el) => faire((et) => { const k = el.dataset.k; const p = et.pnj; const c = p.carte; if (k === 'nom') { if (!c.id) p.avant = Object.assign({}, c); c.g = Math.random() < 0.5 ? 'f' : 'h'; c.nom = tirerNom(p, c.g); } else c[k] = P[k](p.recents); const x = et.improvises.find((y) => y.id === c.id); if (x) { x[k] = c[k]; noterPnj(x); } }, { hist: false }),
    'pnj-garder': () => faire((et) => {
      const c = et.pnj.carte;
      if (et.improvises.some((x) => x.id === c.id)) { et.improvises = et.improvises.filter((x) => x.id !== c.id); et.journal = et.journal.filter((l) => l.cle !== 'pnj:' + c.id); delete c.id; return; }
      c.id = 'i' + Date.now();
      const x = { id: c.id, g: c.g, nom: c.nom, ton: c.ton, trait: c.trait, qui: '', scene: scene().num };
      x.de = G.ep.id; et.improvises.push(x); noterPnj(x);
    }),
    'pnj-voir': (el) => faire((et) => { const x = et.improvises.find((y) => y.id === el.dataset.id); if (!x) return; const p = et.pnj = et.pnj || { peuple: 'humain', recents: [], carte: null }; if (!p.carte || p.carte.id !== x.id) { p.avant = p.carte; p.carte = { id: x.id, g: x.g, nom: x.nom, ton: x.ton, trait: x.trait }; } et.fiche = null; et.cote = 'pnj'; et.impro = 'pnj'; }, { hist: false }),
    impro: (el) => faire((et) => { et.impro = el.dataset.v; ouvrirImpro(et); }, { hist: false }),
    'lieu-type': (el) => faire(() => tirerLieu(el.dataset.v), { hist: false }),
    'lieu-autre': () => faire(() => tirerLieu(), { hist: false }),
    'lieu-avant': () => faire((et) => { const l = et.lieu; [l.carte, l.avant] = [l.avant, l.carte]; l.type = l.carte.type; }, { hist: false }),
    'lieu-change': (el) => faire((et) => {
      const k = el.dataset.k; const l = et.lieu; const x = lieuGarde(l.carte); if (!x) l.avant = Object.assign({}, l.carte);
      l.carte[k] = Li.champ(l.carte.type, k, l.recents, k === 'nom' ? nomsPris().concat(G.camp.lieux.map((y) => y.nom)) : [l.carte[k]]);
      if (x) { x[k] = l.carte[k]; noterLieu(x); }
    }, { hist: false }),
    'lieu-garder': () => faire((et) => {
      const c = et.lieu.carte;
      if (lieuGarde(c)) { G.camp.lieux = G.camp.lieux.filter((x) => x.id !== c.id); et.journal = et.journal.filter((l) => l.cle !== 'lieu:' + c.id); delete c.id; return; }
      c.id = 'l' + Date.now(); const x = Object.assign({}, c, { scene: scene().num, de: G.ep.id }); G.camp.lieux.push(x); noterLieu(x);
    }),
    'lieu-voir': (el) => faire((et) => {
      const x = G.camp.lieux.find((y) => y.id === el.dataset.id); if (!x) return; const l = et.lieu = et.lieu || { recents: [], carte: null, avant: null };
      if (!l.carte || l.carte.id !== x.id) { l.avant = l.carte; l.carte = { id: x.id, type: x.type, nom: x.nom, voit: x.voit, qui: x.qui, cloche: x.cloche }; } l.type = x.type; et.fiche = null; et.cote = 'pnj'; et.impro = 'lieu';
    }, { hist: false }),
    'tresor-rang': (el) => faire(() => tirerTresor({ rang: el.dataset.v }), { hist: false }),
    'tresor-ou': () => faire((et) => tirerTresor({ ou: et.tresor.ou === 'cache' ? 'poche' : 'cache' }), { hist: false }),
    'tresor-autre': () => faire(() => tirerTresor(), { hist: false }),
    'tresor-avant': () => faire((et) => { const t = et.tresor; [t.carte, t.avant] = [t.avant, t.carte]; t.rang = t.carte.rang; t.ou = t.carte.ou; }, { hist: false }),
    'tresor-etrange': () => faire((et) => { const t = et.tresor; const g = tresorGarde(t.carte); if (!g) t.avant = Object.assign({}, t.carte); Object.assign(t.carte, Li.etrange(G.tresors, t.recents)); if (g) noterTresor(t.carte); }, { hist: false }),
    'tresor-garder': () => faire((et) => {
      const c = et.tresor.carte;
      if (tresorGarde(c)) { et.journal = et.journal.filter((l) => l.cle !== 'tresor:' + c.id); delete c.id; return; }
      c.id = 't' + Date.now(); c.scene = scene().num; noterTresor(c);
    }),
    panneau: (el) => { G.ui.copie = false; G.ui.sauve = ''; G.ui.copieVerif = false; G.message = null; Object.assign(G.ui.cal, { vue: '', sel: null, res: null, q: '', tout: false }); faire((et) => { et.panneau = el.dataset.p; if (et.panneau === 'experience' || et.panneau === 'calendrier') { et.fiche = null; et.cote = null; } if (et.panneau === 'bilan') reponsesExp(et); }, { hist: false }); },
    image: (el) => {
      const cle = el.dataset.k;
      if (!G.images[cle]) return;
      if (!G.ui.image) G.ui.imageFiche = !!el.closest('.fiche-corps');
      G.ui.image = cle; G.ui.tiroir = false; G.ui.voirRoute = false;
      if (!G.ui.imageFiche) (G.ui.vuesDe = G.ui.vuesDe || {})[scene().id] = cle;
      rendre();
    },
    images: () => { const l = imagesScene(); const der = (G.ui.vuesDe || {})[scene().id]; ACT.image({ dataset: { k: l.some((x) => x.cle === der) ? der : l[0].cle }, closest: () => null }); },
    'image-fermer': () => { G.ui.image = null; rendre(); },
    'image-zoom': (el) => { const v = $('.gd .visu'); if (v) v.zoomer(+el.dataset.f); },
    'image-cote': (el) => { const cle = el.dataset.k || G.ui.image; G.ui.image = null; faire((et) => { et.fiche = null; et.cote = 'image'; et.image = cle; }, { hist: false }); },
    fiche: (el) => ouvrirFiche(el.dataset.id),
    // Sans section demandée, on retrouve la dernière. Depuis le combat, le même bouton referme.
    regles: (el) => {
      const u = G.ui.regles; const sec = el.dataset.v; const ouvert = G.etat.cote === 'regles' && !G.etat.fiche;
      if (ouvert && el.closest('.cb-tete')) { ACT['fermer-fiche'](); return; }
      if (sec) { if (sec !== u.sec || u.q) u.ouv = null; u.sec = sec; u.q = ''; }
      faire((et) => { et.fiche = null; et.cote = 'regles'; }, { hist: false });
    },
    'chercher-episode': () => faire((et) => { et.cote = 'chercher'; }, { hist: false }),
    regle: (el) => { const u = G.ui.regles; u.ouv = u.ouv === el.dataset.t ? null : el.dataset.t; rendre(); montrerRegle(); },
    'regle-voir': (el) => { const t = el.dataset.t; Object.assign(G.ui.regles, { sec: R.SECTIONS.find((s) => s.regles.some((r) => r.t === t)).id, ouv: t, q: '' }); faire((et) => { et.fiche = null; et.cote = 'regles'; }, { hist: false }); montrerRegle(); },
    'fermer-fiche': () => faire((et) => { et.fiche = null; et.cote = null; }, { hist: false }),
    'combat-bloc': (el) => faire((et) => {
      const b = trouverBloc(el.dataset.k);
      if (!et.combat) ouvrirCombat(et, nouveauCombat(b.groupes, b.consignes));
      else {
        b.groupes.forEach((g) => { if (!et.combat.lignes.some((l) => l.fiche === g.fiche)) ajouterAdversaires(et.combat.lignes, g.fiche, g.nombre); });
        if (b.consignes) et.combat.consignes = b.consignes;
        ouvrirCombat(et);
      }
      noter('Combat', 'Scène ' + scene().num + ' · ' + b.groupes.map((g) => g.nombre + ' × ' + ((fiche(g.fiche) || {}).nom || g.fiche)).join(', '));
    }),
    'combat-creer': () => { const v = lireAjout(); if (!v) return; faire((et) => { ouvrirCombat(et, nouveauCombat([v])); noter('Combat', v.nombre + ' × ' + fiche(v.fiche).nom); }); },
    'combat-ajouter': () => { const v = lireAjout(); if (!v) return; faire((et) => { ajouterAdversaires(et.combat.lignes, v.fiche, v.nombre, v.type); donnerCartes(et); }); },
    'combat-fin': () => { G.ui.bruits = false; G.ui.combat = null; faire((et) => { noter('Combat', 'Combat terminé, round ' + et.combat.round); et.combat = null; et.panneau = 'scene'; }); },
    'ajout-voir': () => { G.ui.combat = G.ui.combat && G.ui.combat.ajout ? null : { ajout: true }; montrerCote(); },
    'cb-fermer': () => { G.ui.combat = null; rendre(); },
    bruits: () => { G.ui.bruits = !G.ui.bruits; rendre(); },
    suivant: () => {
      G.ui.combat = null; G.ui.marqueLibre = null; faire((et) => avancer(et.combat));
      const l = $('.cbt.tour'); if (l) l.scrollIntoView({ block: 'nearest' });
    },
    choisir: (el) => { G.ui.combat = { fiche: true }; G.ui.marqueLibre = null; faire((et) => { if (et.combat.sel !== el.dataset.id) et.combat.d6 = et.combat.issue = null; et.combat.sel = el.dataset.id; direTombe(et, ligneCombat(el.dataset.id)); et.fiche = null; et.cote = null; }, { hist: false }); },
    'carte-voir': (el) => { G.ui.combat = { carte: el.dataset.id }; montrerCote(); },
    'carte-groupe': () => { G.ui.combat.groupe = !G.ui.combat.groupe; rendre(); },
    carte: (el) => faire((et) => {
      const l = ligneCombat(G.ui.combat.carte); if (!l) return;
      const n = el.dataset.n === '' ? '' : +el.dataset.n;
      if (G.ui.combat.groupe) et.combat.lignes.forEach((x) => { if (x.base === l.base && x.carte === '') x.carte = n; });
      l.carte = n;
      if (n === '') G.ui.combat = null; else donnerCartes(et);
    }),
    force: (el) => { faire((et) => { const l = ligneCombat(el.dataset.id); if (!l) return; if (l.force === 0 && +el.dataset.d > 0) { et.combat.sel = l.id; direTombe(et, l); } else blesser(et, l, +el.dataset.d); }); voirDit(); },
    'recit-autre': (el) => faire(() => { const l = ligneCombat(el.dataset.id); if (l && l.recit) raconter(l); }, { hist: false }),
    'recit-arme': (el) => { faire((et) => { const l = ligneCombat(el.dataset.id); if (!l || !l.recit) return; l.recit.arme = el.dataset.v; const n = pjDuTour(et); if (n) (et.armes = et.armes || {})[n] = el.dataset.v; raconter(l); }, { hist: false }); voirDit(); },
    // Un adversaire inconscient ou en fuite n'est pas compté parmi les morts dans le journal.
    'recit-fin': (el) => faire((et) => {
      const l = ligneCombat(el.dataset.id); if (!l || !l.recit) return;
      l.recit.fin = el.dataset.v; raconter(l);
      const j = et.journal.find((x) => x.cle === 'mort:' + l.id);
      if (j) { j.k = l.recit.fin === 'meurt' ? 'Mort' : 'Hors combat'; j.t = l.nom + ({ inconscient: ', inconscient', renonce: ', renonce' }[l.recit.fin] || '') + ' ' + /\(round \d+\)$/.exec(j.t)[0]; }
    }, { hist: false }),
    issue: (el) => { faire((et) => { const cb = et.combat; cb.sel = el.dataset.id; const att = attaqueLue(cb); const l = ligneCombat(cb.sel); const arme = cb.issue && cb.issue.arme || natureDe(l, att); cb.issue = { k: el.dataset.v, arme, t: Rc.attaque(el.dataset.v, estPeur(att), arme, recents()) }; }, { hist: false }); const x = $('.cb-fiche > .rc-dit'); if (x) x.scrollIntoView({ block: 'nearest' }); voirDit(); },
    'issue-autre': () => faire((et) => { const cb = et.combat; if (cb.issue) cb.issue.t = Rc.attaque(cb.issue.k, estPeur(attaqueLue(cb)), cb.issue.arme, recents()); }, { hist: false }),
    'issue-arme': (el) => { faire((et) => { const cb = et.combat; const l = ligneCombat(el.dataset.id); if (!cb.issue || !l) return; cb.issue.arme = el.dataset.v; if (!attaqueLue(cb)) l.arme = el.dataset.v; cb.issue.t = Rc.attaque(cb.issue.k, false, el.dataset.v, recents()); }, { hist: false }); voirDit(); },
    usure: (el) => faire(() => { const l = ligneCombat(el.dataset.id); if (l) l.prot = Math.max(0, l.prot - 1); }),
    marque: (el) => faire((et) => { const l = et.combat.lignes.find((x) => x.id === el.dataset.id); const m = el.dataset.m; l.marques = l.marques.includes(m) ? l.marques.filter((x) => x !== m) : l.marques.concat(m); }),
    'marque-ouvrir': (el) => { G.ui.marqueLibre = el.dataset.id; rendre(); const i = $('[data-a="marque-libre"]'); if (i) i.focus(); },
    'marque-ok': (el) => { const i = $('[data-a="marque-libre"]'); const v = i && i.value.trim(); G.ui.marqueLibre = null; if (!v) { rendre(); return; } faire((et) => { const l = et.combat.lignes.find((x) => x.id === el.dataset.id); if (!l.marques.includes(v)) l.marques.push(v); }); },
    retirer: (el) => { G.ui.combat = null; faire((et) => {
      const cb = et.combat; const id = el.dataset.id;
      if (cb.tour === id) { avancer(cb); if (cb.tour === id) cb.tour = null; }
      if (cb.sel === id) cb.sel = null;
      cb.lignes = cb.lignes.filter((x) => x.id !== id);
    }); },
    d6: (el) => { faire((et) => { const n = +el.dataset.n; et.combat.sel = el.dataset.id; et.combat.d6 = et.combat.d6 === n ? null : n; et.combat.issue = null; }, { hist: false }); const x = $('.cb-fiche .attaque'); if (x) x.scrollIntoView({ block: 'nearest' }); },
    // ----- Voyage -----
    'vo-pj': (el) => { G.ui.voy.qui = el.dataset.n; G.ui.voy.ouvert = true; if (G.etat.fiche || G.etat.cote) faire((et) => { et.fiche = null; et.cote = null; }, { hist: false }); else rendre(); },
    'vo-fermer': () => { G.ui.voy.ouvert = false; rendre(); },
    'vo-page': (el) => { G.ui.voy.reserves = el.dataset.v === '1'; if (el.dataset.n) { G.ui.voy.qui = el.dataset.n; G.ui.voy.ouvert = true; } rendre(); },
    'vo-activite': (el) => { faireVoyage((v, noms) => { V.choisir(v, noms, el.dataset.n, el.dataset.v); }); const c = $('.vo-cote'); if (c) c.scrollTop = 0; },
    'vo-tous': (el) => faireVoyage((v, noms) => { V.tous(v, noms, el.dataset.v); }),
    'vo-lance': (el) => faireVoyage((v, noms) => { const x = v.pj[V.campeur(v, noms)]; x.r = null; x.inc = null; v.campeur = el.dataset.n; }),
    'vo-jet': (el) => faireVoyage((v) => { const n = el.dataset.n; v.pj[n].r = el.dataset.v || null; v.pj[n].inc = null; oublierIncident(v, n); }),
    'vo-de': (el) => faireVoyage((v, noms) => {
      const n = el.dataset.n; const p = v.pj[n]; const j = V.jet(v, noms, n); const d = +el.dataset.v;
      p.inc = d ? (j.de === 66 && !(p.inc && p.inc < 10) ? d : j.de === 66 ? p.inc * 10 + d : d) : null;
      oublierIncident(v, n);
      if (p.inc && (j.de !== 66 || p.inc > 10)) { const l = V.ligne(G.ep.incidents[j.table], p.inc); noter('Incident', n + ' (' + V.TABLES[j.table][0].toLowerCase() + ', ' + p.inc + ')' + (l ? ' : ' + sansMarques(l.nom) : ''), cleIncident(v, n)); }
    }),
    'vo-cheval': () => faireVoyage((v) => { v.cheval = !v.cheval; }),
    'vo-quart': (el) => faireVoyage((v) => { v.q = +el.dataset.v; }),
    'vo-reserve': (el) => faireVoyage((v) => { V.regler(v.pj[el.dataset.n], el.dataset.k, +el.dataset.v); }),
    'vo-etat': (el) => faireVoyage((v) => { const p = v.pj[el.dataset.n]; V.etat(p, el.dataset.v, !p.e.includes(el.dataset.v)); }),
    'vo-eau': () => faireVoyage((v, noms) => { noms.forEach((n) => V.regler(v.pj[n], 'ea', 12)); }),
    // Le dernier Quart du jour ne compte qu'au matin suivant : d'ici là, on peut encore revenir au voyage.
    'vo-suivant': () => { faireVoyage((v, noms) => { if (v.q < 3) passerTemps(6); noter('Voyage', V.suivant(v, noms)); }); G.ui.voy.ouvert = false; G.ui.voy.reserves = false; rendre(); },
    'vo-baisse': (el) => faireVoyage((v) => {
      const { n, k } = el.dataset; const p = v.pj[n]; const c = n + '|' + k; const avant = v.fin[c];
      if (avant != null) { if (avant !== 'mange') p[k] = avant; delete v.fin[c]; } else if (p[k]) { v.fin[c] = p[k]; p[k] = V.baisse(p[k]); } else v.fin[c] = 'mange';
    }),
    'vo-dormi': (el) => faireVoyage((v) => { v.dormi[el.dataset.n] = !v.dormi[el.dataset.n]; }),
    'vo-regler': (el) => { G.ui.voy.qui = el.dataset.n; G.ui.voy.reserves = true; G.ui.voy.ouvert = true; faireVoyage((v) => { v.fin = null; }); },
    'vo-retour': () => faireVoyage((v) => { v.fin = null; }),
    'vo-jour-suivant': () => faireVoyage((v, noms) => { passerTemps(6); V.nouveauJour(v, noms); const e = noms.filter((n) => v.pj[n].e.length).map((n) => n + ' : ' + v.pj[n].e.join(', ').toLowerCase()); noter('Voyage', 'Jour ' + v.jour + (e.length ? ' · ' + e.join(' · ') : '')); noterJour(); }),
    'vo-rencontre': () => faire((et) => {
      const v = G.camp.voyage; if (!v.tirages.includes(v.q)) v.tirages.push(v.q);
      et.panneau = 'rencontre'; et.fiche = null; et.cote = null; et.rencontre = { table: null, choix: null, voyage: true };
    }),
    'r-choix': (el) => faire((et) => { et.rencontre = { table: tableRencontre().id, choix: +el.dataset.i, voyage: et.rencontre.voyage }; }, { hist: false }),
    'r-table-voir': () => faire((et) => { et.rencontre = { table: et.rencontre.table, choix: null, voyage: et.rencontre.voyage }; }, { hist: false }),
    'r-episode': () => faire((et) => { et.rencontre = { table: tablesRencontre().ep[0].id, choix: null, voyage: et.rencontre.voyage }; }, { hist: false }),
    'r-garde': (el) => faire((et) => { et.rencontre.garde = el.dataset.v || null; }, { hist: false }),
    'r-suite': (el) => faire((et) => { et.rencontre.suite = el.dataset.v; }, { hist: false }),
    'r-jouer': () => faire((et) => { jouerRencontre(et); }),
    'r-annuler': () => faire((et) => {
      const { k, cle, avant } = et.rencontre.note; et.rencontre.note = null; et.journal = et.journal.filter((l) => l.cle !== cle);
      if (avant) G.camp.rencontres[k] = avant; else delete G.camp.rencontres[k];
    }),
    'r-combat': () => faire((et) => {
      const l = jouerRencontre(et, true); if (!l) return;
      const groupes = l.groupes.map((g) => ({ fiche: G.ep.index[A.norm(g.fiche)], nombre: g.nombre })).filter((g) => g.fiche);
      ouvrirCombat(et, nouveauCombat(groupes));
    }),
    'ajouter-note': () => { const i = $('#note-rapide'); const v = i && i.value.trim(); if (!v) return; faire(() => noter('Note', v)); const j = $('#note-rapide'); if (j) j.focus(); },
    xp: (el) => faire((et) => { X.basculer(reponsesExp(et), journalExp(seanceExp()), el.dataset.q, el.dataset.n); }),
    'xp-tous': (el) => faire((et) => { X.tous(reponsesExp(et), journalExp(seanceExp()), el.dataset.q, et.pj); }),
    'copier-bilan': () => { copier(bilanMd()); G.ui.copie = true; rendre(); },
    'prec-ouvrir': () => { G.ui.recit = false; faire((et) => { et.prec = { seance: seancePassee(), retour: 'journal' }; et.panneau = 'precedemment'; }, { hist: false }); },
    'prec-preparer': () => { G.ui.recit = false; G.ui.copieRecit = false; faire((et) => { et.prec = { seance: idSeance(et.journal[et.journal.length - 1]), retour: 'bilan' }; et.panneau = 'precedemment'; }, { hist: false }); },
    'prec-fermer': () => { G.ui.recit = false; faire((et) => { et.panneau = et.prec.retour === 'combat' && !et.combat ? 'scene' : et.prec.retour === 'journal' ? 'scene' : et.prec.retour; if (et.panneau !== 'bilan') et.precVu = Date.now(); }, { hist: false }); },
    'prec-recit': () => { G.ui.recit = !G.ui.recit; G.ui.copieRecit = false; rendre(); },
    'prec-copier': () => { copier(consigneRecit(G.etat.prec.seance)); G.ui.copieRecit = true; rendre(); },
    'prec-generique': () => jouerMorceau(generique()),
    'prec-cadenas': (el) => faire((et) => { const prive = el.getAttribute('aria-pressed') !== 'true'; el.dataset.l.split(',').forEach((i) => { et.journal[+i].prive = prive; }); }),
    'copier-verif': () => { copier('## Épisode ' + G.ep.episode.replace(/^Épisode\s*/i, '') + '\n' + G.ep.avertissements.map((a) => '- [ ] ' + a.q + ' (' + a.o + ')').join('\n')); G.ui.copieVerif = true; rendre(); },
    'pj-retirer': (el) => faire((et) => { et.pj.splice(+el.dataset.i, 1); }),
    'pj-ajouter': () => { const i = $('[data-a="pj-nom"]'); const v = i && i.value.trim(); if (!v) return; faire((et) => { if (!et.pj.includes(v)) et.pj.push(v); }); },
  };
  function noterPnj(x) {
    const t = 'Scène ' + x.scene + ' · ' + x.nom + (x.qui ? ', ' + x.qui : '') + ' (' + x.ton + ' ; ' + x.trait + ')';
    const l = G.etat.journal.find((j) => j.cle === 'pnj:' + x.id);
    if (l) l.t = t; else if (!x.de || x.de === G.ep.id) noter('PNJ', t, 'pnj:' + x.id);
  }
  function premierCombat(blocs) { for (const b of blocs) { if (b.t === 'combat') return b; if (b.blocs) { const r = premierCombat(b.blocs); if (r) return r; } } return null; }
  // Cartes et ajout prennent la place de la fiche ouverte à droite.
  function montrerCote() { faire((et) => { et.fiche = null; et.cote = null; }, { hist: false }); }
  function lireAjout() {
    const s = $('[data-a="ajout-fiche"]'); const n = $('[data-a="ajout-n"]');
    if (!s) return null;
    const [id, type] = s.value.split('|');
    G.ui.ajout = { fiche: s.value, n: +n.value };
    return { fiche: id, nombre: +n.value || 1, type: type || undefined };
  }
  function copier(txt) {
    try { navigator.clipboard.writeText(txt); return; } catch (e) {}
    const t = document.createElement('textarea'); t.value = txt; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch (e) {} t.remove();
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden && G.ui.relire) garderRemarque(); });
  // Garde ce qui est en cours et referme le passage. Rend faux si la mémoire est pleine : le texte reste alors à l'écran.
  function fermerPassage() { if (!garderRemarque()) { rendre(); return false; } if (G.ui.relire) Object.assign(G.ui.relire, { cle: null, id: null, note: '', copie: false }); return true; }

  // Délégation des événements
  document.addEventListener('keydown', (ev) => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches && ev.target.matches('[data-rq]')) { ev.preventDefault(); ev.target.click(); } });
  document.addEventListener('click', (ev) => {
    const rq = G.ui.relire && ev.target.closest('main.scene [data-rq]');
    if (rq) { ev.preventDefault(); if (rq.dataset.rq !== G.ui.relire.cle) { if (fermerPassage()) choisirPassage(rq.dataset.rq); else return; } return; } // en relecture, toucher un passage le choisit : ni fiche, ni musique, ni combat
    if (G.ui.volet && !ev.target.closest('.volet, [data-a="volet"], [data-a="plus"]')) { // le bandeau n'est pas redessiné : le geste en cours doit garder son bouton
      G.ui.volet = false; const v = $('.volet'); if (v) v.remove(); document.querySelectorAll('.bandeau [aria-expanded]').forEach((b) => { b.setAttribute('aria-expanded', 'false'); if (b.dataset.a === 'plus') b.setAttribute('aria-pressed', String(plusActif())); });
    }
    if (G.ui.relire && !ev.target.closest('aside.fiche')) garderRemarque();
    const el = ev.target.closest('[data-a]');
    if (!el || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && el.type !== 'file')) return;
    if (el.tagName === 'INPUT' && el.type === 'file') { // l'accueil peut être redessiné pendant que le choix de fichier est ouvert
      el.onchange = () => { if (!el.isConnected && el.files.length) { importer(el.files, el.dataset.cible); el.value = ''; } }; return;
    }
    const f = ACT[el.dataset.a];
    // Sous une image agrandie, un outil du bandeau referme d'abord l'image ; la musique et les ambiances la laissent.
    if (G.ui.image && /^(outil|tiroir)$/.test(el.dataset.a)) { G.ui.image = null; if (el.getAttribute('aria-pressed') === 'true') { rendre(); return; } }
    if (f) { if (el.tagName === 'LABEL') return; f(el, ev); }
  });
  document.addEventListener('pointerdown', (ev) => {
    const el = ev.target.closest('.coups [data-son]');
    if (el && ev.button === 0) lancerSon(el);
  });
  document.addEventListener('change', (ev) => {
    const el = ev.target;
    if (!el.dataset) return;
    if (/^importer/.test(el.dataset.a || '') && el.files && el.files.length) { importer(el.files, el.dataset.cible); el.value = ''; }
    if (el.dataset.a === 'vo-saison') faireVoyage((v) => { v.saison = +el.value; });
    if (el.dataset.a === 'r-table' && el.value) faire((et) => { et.rencontre = { table: el.value, choix: null, voyage: et.rencontre.voyage }; }, { hist: false });
    if (el.dataset.a === 'cal-nom') { const i = +el.dataset.i; const t = el.value.trim(); faireCampagne(() => { if (t && t !== Cal.FETES[i][0]) G.camp.cal.noms[i] = t; else delete G.camp.cal.noms[i]; }); }
    if (el.dataset.a === 'vo-terrain') faireVoyage((v) => { v.terrain = el.value; });
    if (el.dataset.a === 'vo-jour') faireVoyage((v) => { v.jour = Math.max(1, Math.min(9999, parseInt(el.value, 10) || v.jour)); });
    if (el.dataset.a === 'pnj-peuple') faire((et) => { et.pnj.peuple = el.value; tirerPnj(et.pnj); }, { hist: false });
    if (el.dataset.a === 'pnj-qui') { const x = G.etat.improvises.find((y) => y.id === G.etat.pnj.carte.id); if (x) { x.qui = el.value.trim(); noterPnj(x); sauver(); } }
    if (el.dataset.a === 'joueur') { G.etat.joueurs[el.dataset.n] = el.value; sauver(); }
  });
  document.addEventListener('input', (ev) => {
    const el = ev.target;
    if (el.dataset && el.dataset.a === 'volume') {
      S.volume(el.dataset.groupe, el.value / 100);
      el.style.setProperty('--v', el.value + '%');
      el.parentElement.querySelector('output').textContent = el.value;
      ecrireJ(K.volumes, { bruit: S.volume('bruit'), ambiance: S.volume('ambiance') });
    }
    if (el.dataset && el.dataset.a === 'bl-texte') { // le bouton d'enregistrement suit sans redessiner, le clavier reste ouvert
      const vide = !G.camp.saisie.main.nom; G.camp.saisie.main[el.dataset.k] = el.value;
      if (G.ecran === 'seance') sauver(); else ecrireJ(K.campagne, G.camp);
      if (vide !== !G.camp.saisie.main.nom) { const p = el.selectionStart; rendre(); const n = document.getElementById(el.id); n.focus(); n.setSelectionRange(p, p); }
    }
    if (el.dataset && el.dataset.a === 'relire-note') G.ui.relire.note = el.value;
    if (el.dataset && el.dataset.a === 'cal-ech') G.ui.cal.t = el.value;
    if (el.id === 'cal-num') G.ui.cal.num = el.value;
    if (el.dataset && el.dataset.a === 'cal-q') { G.ui.cal.q = el.value; $('[data-chronique]').innerHTML = listeChronique(); }
    if (el.dataset && el.dataset.a === 'fo-question') { G.camp.fort.q = el.value; if (G.ecran === 'seance') sauver(); else ecrireJ(K.campagne, G.camp); }
    if (el.dataset && el.dataset.a === 'fo-texte') { const x = G.ui.fort[el.dataset.k]; x[el.dataset.c] = el.value; const b = $('[data-fo-ok]'); if (b) b.disabled = !x.nom.trim(); }
    if (el.dataset && el.dataset.a === 'idee-texte') { G.camp.idee = el.value; G.ui.carnet.dite = false; $('[data-a="idee-garder"]').disabled = !el.value.trim(); sauver(); }
    if (el.dataset && el.dataset.a === 'playlist') garderPlaylist(el.dataset.cle, el.value);
    if (el.dataset && el.dataset.a === 'cle-coffre') G.ui.coffre.cle = el.value;
    if (el.dataset && el.dataset.a === 'recit') { G.etat.recits[G.etat.prec.seance] = el.value; sauver(); }
    if (el.dataset && el.dataset.a === 'requete-regle') { G.ui.regles.q = el.value; $('[data-regles]').innerHTML = listeRegles(); document.querySelectorAll('.ru-sections .btn').forEach((b) => b.setAttribute('aria-pressed', !el.value && b.dataset.v === G.ui.regles.sec)); }
    if (el.dataset && el.dataset.a === 'requete') {
      G.etat.requete = el.value; sauver();
      const box = $('[data-resultats]');
      if (box) box.innerHTML = chercher(el.value);
    }
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && G.ui.volet) ouvrirVolet(false); else if (ev.key === 'Escape' && G.ui.image) ACT['image-fermer']();
    if (ev.key !== 'Enter' || !ev.target.dataset) return;
    const a = ev.target.dataset.a;
    if (a === 'pnj-qui') ev.target.blur();
    if (a === 'note') ACT['ajouter-note']();
    if (a === 'cal-ech') ACT['cal-ajouter']();
    if (a === 'cal-nom' || a === 'cal-q') ev.target.blur();
    if (a === 'camp-texte' || a === 'camp-fin') ACT['camp-' + G.ui.camp.ajout]();
    if (a === 'marque-libre') ACT['marque-ok'](ev.target);
    if (a === 'pj-nom') ACT['pj-ajouter']();
    if (a === 'playlist') ev.target.blur();
  });
  // Défilement : on garde la position de lecture de chaque scène
  let minuterieDefil = null;
  document.addEventListener('scroll', (ev) => {
    const el = ev.target;
    if (!el.matches || !el.matches('main.scene')) return;
    surlignerSommaire();
    clearTimeout(minuterieDefil);
    minuterieDefil = setTimeout(() => { if (G.ep && G.etat) { G.etat.defil[scene().id] = Math.round(el.scrollTop); sauver(); } }, 400);
  }, true);
  window.addEventListener('resize', brancherVues);
  window.addEventListener('resize', () => { const o = $('.outils'); if (o && o.classList.contains('court') !== bandeauCourt()) ouvrirVolet(false); }); // téléphone tourné
  window.addEventListener('pagehide', sauver);
  document.addEventListener('visibilitychange', () => { if (document.hidden) sauver(); });
  window.addEventListener('resize', () => { if ($('[data-schema]')) { G.ui.schema.z = null; rendre(); } });
  window.addEventListener('online', () => rendreCalme());
  window.addEventListener('offline', () => rendreCalme());
  setInterval(() => { if (G.ecran === 'seance' && G.etat && G.etat.debut) { const r = $('nav.route'); if (r) { const p = r.querySelector('[data-garde]'); const y = p ? p.scrollTop : 0; r.innerHTML = rendreRoute(); const q = r.querySelector('[data-garde]'); if (q) q.scrollTop = y; } } }, 30000);

  // ---------- Démarrage ----------
  B.ambiance.concat(B.bruit).forEach(([groupe, l]) => l.forEach(([id, , n]) => S.declarer(id, { boucle: !!estAmbiance[id], sources: B.fichiers(id, n) })));
  Object.entries(lireJ(K.volumes, {})).forEach(([g, v]) => S.volume(g, v));
  S.surChangement(majSons);
  garderSons();
  G.musique = M.etat();
  try { const t = sessionStorage.getItem(MEM + 'message'); if (t) { G.message = { type: 'ok', texte: t }; sessionStorage.removeItem(MEM + 'message'); } } catch (e) {}
  const params = new URLSearchParams(location.search);
  const coffre = Co.demarrer();
  if (!coffre) {
    if (params.has('local')) Co.sansCoffre(true);
    relireTout(); if (!Co.sansCoffre()) G.ecran = 'coffre';
    const dernier = Co.getItem(K.dernier);
    if (params.has('reprendre') && dernier) ouvrirEpisode(dernier); else rendre();
  } else {
    // Une séance interrompue il y a peu reprend tout de suite, même sans Internet ; une vieille copie part au coffre et s'efface.
    const c = coffre.copie; const et = c && c.ep && !c.rep && !coffre.finie && lireJ(K.etat(c.ep), null);
    if (et && Date.now() - et.maj < PAUSE) { relireTout(); ouvrirEpisode(c.ep); G.envoyees = et.journal.length; Co.accorder().catch(() => {}); } else ouvrirCoffre(!!c);
  }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) navigator.serviceWorker.register('sw.js').catch(() => {});
  document.fonts.addEventListener('loadingdone', () => { const c = $('[data-schema]') && G.ui.schema.carte; if (c && c.cle.endsWith('false') && policesSchema()) rendre(); }); // les cases se mesurent avec les vraies polices
  window.__ecran = G; // pour les tests
})();
