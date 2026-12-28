// Écran du MJ · improviser un lieu (nom, ce qu'on voit, qui décide, ce qui cloche) et ce qu'on y trouve. Sans affichage.
// Textes inventés pour l'appli : rien ne vient des livres ni de la campagne. Une note du MJ (« type: trésors ») remplace les trésors d'ici.
// Chaque ligne va avec toutes les autres du même type de lieu : ne pas y nommer quelqu'un ou un détail d'une autre ligne.
(function (racine) {
  'use strict';
  const A = typeof module !== 'undefined' && module.exports ? require('./analyse.js') : racine.Analyse;
  const L = {};
  L.TYPES = [['village', 'Village'], ['auberge', 'Auberge'], ['chateau', 'Château'], ['ruine', 'Ruine']];
  const l = (s) => s.trim().split('\n').map((x) => x.trim()).filter(Boolean);
  L.RESERVE = {
    village: {
      nom: l(`Croix-Basse
        Les Trois-Fumées
        Vieil-Orme
        Boue-Dormante
        Sept-Marmites
        Le Gué-aux-Oies
        Hautes-Haies
        Malvent
        Pré-Perdu
        La Butte-au-Loup
        Fontaine-Grise
        Bout-du-Champ`),
      voit: l(`Douze toits serrés derrière une palissade. Toutes les cheminées fument, sauf une.
        Des maisons basses, un puits, un chien qui n'aboie pas. Quelqu'un ferme ses volets.
        Une seule rue, très propre. Au bout, une table est dressée dehors.
        Des champs bien tenus, un moulin, et pas un seul enfant dehors.
        La palissade est neuve. Les maisons, elles, tiennent surtout par habitude.
        Un marché minuscule : trois étals, dont deux vendent les mêmes navets.
        Des guirlandes de fleurs partout. Elles sont fraîches, et personne ne sourit.
        Le chemin traverse le village sans ralentir. On vous conseille d'en faire autant.
        Une cloche sonne à votre arrivée. Les gens rentrent, sans se presser.
        Des pilotis, des passerelles, de la boue en dessous. Un cochon nage très bien.`),
      qui: l(`Maud, la doyenne. Presque sourde, sauf quand ça l'arrange.
        Personne. Trois frères le prétendent, chacun de son côté.
        Le forgeron Tarn. Il a les clés, donc il a raison.
        Un conseil de cinq vieux. Ils sont d'accord sur un point : c'était mieux avant.
        La sage-femme Orsane. Elle a mis tout le monde au monde, et elle le rappelle.
        Gaspard, le meunier. Très aimable. Tout le monde lui doit de l'argent.
        Un ancien soldat, Rurik. Il règle tout à voix basse, et vite.
        Une fille de seize ans, élue le mois dernier. Le précédent n'a pas voulu rester.
        Le prêtre Aubin. Il bénit tout, même ce qu'on ne lui demande pas.
        Le plus riche. Il a deux vaches.`),
      cloche: l(`Un enfant a disparu hier. On n'en parle qu'à voix basse.
        Le puits est fermé. On propose de la bière, avec insistance.
        On attendait quelqu'un d'autre. On vous prend pour eux.
        Un mariage a lieu ce soir. La mariée cherche des gens armés.
        Les morts de l'hiver ne sont pas enterrés. Ils sont « en attente ».
        Chaque porte a une marque de craie, sauf une. On vous loge dans celle-là.
        Les bêtes refusent de sortir depuis trois jours. Les bêtes ont souvent raison.
        Le collecteur d'impôts est passé deux fois ce mois-ci. Ce n'était pas le même.
        Tout le monde a très bien dormi. Trop bien. Personne ne se souvient d'hier.
        Un étranger est enfermé dans la grange. Il connaît le nom d'un des joueurs.`),
    },
    auberge: {
      nom: l(`Au Héron borgne
        La Dernière Bûche
        Le Bon Remède
        Au Cochon pensif
        La Marmite fêlée
        Les Deux Menteurs
        Au Repos du Mulet
        La Chope honnête
        Le Matelas d'or
        Chez la Veuve
        Au Navet couronné
        La Porte d'à côté`),
      voit: l(`Il fait chaud, ça sent l'oignon. Les conversations s'arrêtent, puis reprennent un ton plus bas.
        Une salle longue, un grand feu, six tables. Une seule est libre, et personne ne la regarde.
        L'enseigne grince. À l'intérieur, on chante faux et avec beaucoup de cœur.
        Le plafond est bas, les poutres sont noires. Chacune porte la marque d'un front.
        Tout est propre. C'est même un peu inquiétant, pour une auberge.
        Des tonneaux en guise de sièges, des portes en guise de tables. Il manque donc des portes.
        Une odeur de soupe et de chien mouillé. Le chien est sous la table. La soupe aussi.
        Trois clients, trois tables, trois murs. Chacun surveille les deux autres.
        La salle est pleine à craquer. On vous fait une place, et on garde une main sur sa bourse.
        Le feu est éteint, les bancs sont retournés. Une voix crie que c'est ouvert.`),
      qui: l(`Berthe, la patronne. Elle rit fort et compte vite.
        Le vieux Colas. Il ne sert que ceux qui disent bonjour.
        Une fille de douze ans. Son père « dort », depuis mardi.
        Deux sœurs jumelles, fâchées. L'une fait les prix, l'autre les refait.
        Un ancien brigand, Morgat. Il a arrêté. Presque.
        Le cuisinier. Le patron est en cuisine, et il apprend.
        Odilon, un tout petit homme très poli. Son gourdin s'appelle Madame.
        La veuve Garance. Elle a enterré trois maris, tous amateurs de ragoût.
        Un géant timide. Il rougit quand on commande.
        Personne ne sait. On se sert, on paie dans le pot, et le pot est toujours plein.`),
      cloche: l(`Un client n'est pas redescendu. Sa chambre est fermée de l'intérieur.
        Quelqu'un ici suit le groupe depuis deux jours.
        La cave est interdite. On y entend tousser.
        On a déjà réservé pour vous. Payé d'avance, sans laisser de nom.
        Deux bandes se partagent la salle. Elles attendent que la bière manque.
        Un joueur a perdu son cheval aux dés. C'est le vôtre qu'il a misé.
        Personne n'a vu de voyageur repartir cette semaine. Les chambres sont libres, pourtant.
        Le musicien connaît une chanson sur le groupe. Le dernier couplet est nouveau.
        Une dame très riche mange seule, déguisée en pauvre. Assez mal.
        On cherche un témoin pour un testament. Le mourant va étonnamment bien.`),
    },
    chateau: {
      nom: l(`Haute-Garde
        Fort-Corbeau
        La Tour Morne
        Roc-Sourd
        Les Neuf Créneaux
        Château-Verglas
        La Main de Fer
        Garde-Brume
        Le Donjon penché
        Mur-Rouge
        Vieille-Fidèle
        La Couronne basse`),
      voit: l(`Une tour carrée sur un piton. Le pont est baissé, et l'herbe pousse entre les planches.
        Des murs épais, réparés dix fois. Une bannière neuve flotte sur des pierres noires.
        La cour est vide. Aux fenêtres du haut, une lumière passe d'une pièce à l'autre.
        Une forteresse immense, faite pour mille hommes. On en compte quatre sur les remparts.
        Un joli château, avec des rosiers. Les rosiers poussent autour de pieux.
        La herse est coincée à mi-hauteur. Il faut se baisser pour entrer, et ça amuse les gardes.
        Des échafaudages partout. On construit, ou on démonte, ce n'est pas très clair.
        Un donjon de bois sur une butte. Il penche. Les archers penchent dans l'autre sens.
        Des corbeaux sur chaque créneau. On les nourrit mieux que les chevaux.
        Les portes sont grandes ouvertes, et des torches brûlent en plein jour.`),
      qui: l(`Dame Isaure. Ruinée, polie, et très bien gardée.
        Un capitaine sans seigneur. Il attend des ordres depuis neuf ans.
        Un intendant nerveux. Il jure que son maître va descendre.
        Le baron Hugon. Il a gagné ce château aux cartes et cherche encore les cuisines.
        Deux héritiers, une seule chaise. Ils s'y assoient chacun leur tour.
        Un seigneur de huit ans. Sa nourrice traduit, et elle traduit librement.
        Une cheffe de brigands. Elle a trouvé la place vide, et elle a pris goût aux rideaux.
        Le vieux seigneur Ansel. Il croit que la guerre continue. Personne n'ose.
        Une ancienne cuisinière. Tous les autres sont partis, alors elle a mis la couronne.
        Sire Gontran. Très brave, très bavard, et toujours en armure, même à table.`),
      cloche: l(`Les gardes surveillent l'intérieur, pas la route.
        Il y a moins d'hommes qu'on ne le dit. Ils font du bruit pour les autres.
        Une aile est murée. Quelqu'un y porte à manger chaque soir.
        Un banquet se prépare. Les invités sont enfermés depuis hier.
        On embauche des goûteurs. C'est très bien payé, et le poste est libre.
        Le puits de la cour répond quand on y jette une pierre.
        Tous les portraits ont été retournés contre le mur, cette nuit.
        Un siège est annoncé pour demain. Personne ici ne sait qui vient.
        Un prisonnier refuse de sortir. On lui a pourtant ouvert deux fois.
        On vous demande vos noms à la porte. Ils sont déjà sur la liste.`),
    },
    ruine: {
      nom: l(`Le Vieux Chœur
        Pierre-Fendue
        Les Marches noires
        La Dent creuse
        L'Autel aux ronces
        Les Huit Statues
        Le Puits du Roi
        Cendre-Haute
        La Nef engloutie
        Les Arches mortes
        Tombe-Vieille
        Le Seuil`),
      voit: l(`Un temple sans toit. Un arbre a poussé au milieu, et il porte des fruits.
        Des colonnes couchées dans les ronces. Un passage a été balayé, tout récemment.
        Un escalier descend dans l'eau noire. Les premières marches sont sèches et usées.
        Quatre murs, une cheminée, et la moitié d'un étage. La table est encore mise.
        Une tour cassée en deux. Le haut est posé à côté, presque entier.
        Des arches qui ne mènent plus nulle part. Le vent y passe quand même, par politesse.
        Des dalles gravées de noms. Certaines ont bougé, et pas vers le bas.
        Une porte de bronze dans une colline. L'herbe est couchée devant.
        Les restes d'un village brûlé. Une seule maison est intacte, et elle est fermée à clé.
        Un cercle de statues sans visage. Elles étaient sans doute tournées vers l'extérieur, avant.`),
      qui: l(`Un ermite, Osric. Il parle aux pierres, et attend la réponse.
        Trois pillards, perdus. Ils étaient cinq.
        Personne de vivant. Mais un feu de camp est encore chaud.
        Une famille de renards. Ils n'ont pas peur, ce qui devrait vous inquiéter.
        Une vieille femme qui vend l'entrée. Une pièce par personne, deux pour ressortir.
        Un érudit, Philibert. Il mesure tout, et il ne lève jamais les yeux.
        Des morts, assez calmes. Ils tiennent surtout à leurs habitudes.
        Des gobelins en vacances. Ils insistent sur le mot.
        Un chevalier qui garde le passage. Il a oublié lequel.
        Une voix, très courtoise. On ne trouve jamais d'où elle vient.`),
      cloche: l(`Tout est ouvert, sauf une porte, barrée de l'extérieur.
        Quelqu'un remet les pierres en place la nuit.
        Plus on avance, moins on entend ses propres pas.
        Il y a des traces de bottes neuves. Elles entrent. C'est tout.
        Un coffre est posé bien en vue, sur un sol très propre.
        Aucune bête n'approche. Même les mouches font le tour.
        Une prière est gravée au mur. La fin a été ajoutée hier.
        Il fait plus chaud à l'intérieur. Et ça respire.
        Un des noms gravés dans la pierre est celui d'un joueur.
        Le plan qu'on vous a vendu est exact. Il montre une pièce de plus.`),
    },
  };

  L.RANGS = [['simple', 'Simple'], ['valeur', 'De valeur'], ['rare', 'Rare']];
  L.OU = { poche: 'Sur quelqu\'un', cache: 'Caché ici' };
  // Objet | valeur | poids | « cache » si personne ne se promène avec.
  const objets = (s) => l(s).map((x) => { const [nom, valeur, poids, ou] = x.split('|').map((y) => y.trim()); return { nom, valeur, poids, ou: ou || '' }; });
  L.TRESORS = {
    simple: objets(`Une cuillère en étain | 2D6 cuivre | Léger
      Un bon couteau | 3D6 cuivre | Léger
      Une bourse trouée | 3D6 cuivre | Minuscule
      Une écharpe rouge, presque neuve | 3D6 cuivre | Léger
      Un jeu d'osselets | 2D6 cuivre | Minuscule
      Une fiole d'encre | 3D6 cuivre | Minuscule
      Une ceinture de cuir | 3D6 cuivre | Léger
      Un petit miroir terni | 4D6 cuivre | Léger
      Une pipe en bruyère | 3D6 cuivre | Léger
      Un marteau de charpentier | 4D6 cuivre | Normal | cache
      Une couverture de laine | 4D6 cuivre | Normal | cache
      Une marmite bien culottée | 4D6 cuivre | Lourd | cache
      Un sac de clous | 3D6 cuivre | Normal | cache`),
    valeur: objets(`Un sifflet d'argent | 2D6 argent | Minuscule
      Une broche en forme de lièvre | 3D6 argent | Minuscule
      Des gants brodés | 3D6 argent | Léger
      Une dague à manche d'ivoire | 4D6 argent | Léger
      Une carte marine, bien pliée | 4D6 argent | Léger
      Une boucle d'oreille en argent, seule | 2D6 argent | Minuscule
      Un flacon de parfum | 3D6 argent | Léger
      Un sceau de cire et son anneau | 4D6 argent | Minuscule
      Un gobelet à pied d'argent | 4D6 argent | Léger | cache
      Une horloge à eau | 5D6 argent | Lourd | cache
      Une tenture de chasse | 5D6 argent | Lourd | cache
      Un coffret de bois noir | 4D6 argent | Normal | cache
      Un échiquier d'os, complet | 5D6 argent | Normal | cache`),
    rare: objets(`Une bague d'or fin | 1D6 or | Minuscule
      Un pendentif d'ambre serti d'or | 1D6 or | Minuscule
      Un poignard de cérémonie | 2D6 or | Léger
      Un petit livre aux pages dorées | 2D6 or | Léger
      Une pierre bleue, de la taille d'un œil | 2D6 or | Minuscule
      Un col de fourrure blanche | 1D6 or | Léger
      Un masque d'or | 3D6 or | Léger | cache
      Une coupe d'or cabossée | 2D6 or | Léger | cache
      Une couronne d'enfant | 3D6 or | Léger | cache
      Une statuette d'or, très laide | 3D6 or | Normal | cache
      Un coffret de pièces anciennes | 2D6 or | Normal | cache`),
  };
  L.ETRANGES = l(`Un nom est gravé dessus, puis rayé.
    Quelqu'un tient à cet objet, et il a de bons chiens.
    C'est encore tiède.
    Il y a du sang séché dans un creux.
    Un des joueurs est sûr d'avoir déjà vu cet objet.
    Ça sent la rose. Très fort. Tout le temps.
    C'est une copie. Une très bonne copie.
    Ça vibre un peu quand on ment à côté.
    Un minuscule papier est coincé dedans : « Pas ici. »
    On y voit la marque d'un seigneur local, qui ne vend jamais rien.
    Les animaux refusent de s'en approcher.
    La moitié manque. L'autre moitié vaut le double.
    Volé la semaine dernière, à quelqu'un de très poli.
    On jurerait que ça a changé de poche.`).map((nom) => ({ nom, effet: '' }));

  // « 1D6 or + 2D6 argent » : ce que le MJ lance, pièce par pièce. L'appli ne lance rien.
  L.valeur = (t) => [...String(t || '').matchAll(/(\d*)\s*d\s*6\s*(?:pi[eè]ces?\s+)?(?:de\s+|d['’]\s*)?(cuivre|argent|or)\b/gi)].map((m) => ({ n: +m[1] || 1, piece: m[2].toLowerCase() }));
  L.pieces = (p) => (p === 'cuivre' ? 'pièces de cuivre' : 'pièces d\'' + p);

  // Une note du MJ : une table au D66 par titre (« Simples, sur quelqu'un », « Précieux, dans une cachette », « Étrangetés »).
  L.estTable = (n) => /^(tables? (de |des )?)?tresors$/.test(A.typeNote(n));
  L.lireTable = function (texte) {
    const res = { simple: [], valeur: [], rare: [], etranges: [] }; let cle = null; let ou = ''; let cols = null;
    A.entete(texte).corps.split('\n').forEach((brut) => {
      const x = brut.trim(); const t = x.match(/^#+\s+(.+)$/);
      if (t) {
        const n = A.norm(t[1]);
        cle = /etrange/.test(n) ? 'etranges' : /simple/.test(n) ? 'simple' : /valeur/.test(n) ? 'valeur' : /precieu|rare/.test(n) ? 'rare' : null;
        ou = /cachette|cache|repaire|coffre/.test(n) ? 'cache' : /sur quelqu|poche|porte/.test(n) ? 'poche' : ''; cols = null; return;
      }
      if (!x.startsWith('|')) { cols = null; return; }
      if (!cle) return;
      const c = x.replace(/^\||\|$/g, '').split('|').map((y) => y.replace(/\*+/g, '').trim());
      if (c.every((y) => /^:?-{2,}:?$/.test(y))) return;
      if (!cols) { const n = c.map(A.norm); const trouver = (re) => n.findIndex((y) => re.test(y)); cols = { de: trouver(/d66|^de$/), nom: trouver(/tresor|objet|etrange/), valeur: trouver(/valeur/), poids: trouver(/poids/), effet: trouver(/effet/) }; return; }
      const v = {}; Object.entries(cols).forEach(([k, i]) => { v[k] = (i >= 0 && c[i]) || ''; });
      if (v.nom) res[cle].push(cle === 'etranges' ? { de: v.de, nom: v.nom, effet: v.effet } : { de: v.de, nom: v.nom, valeur: v.valeur, poids: v.poids, ou });
    });
    return res;
  };
  // Le nombre de faces du D66 que couvre une ligne : « 11-31 » en couvre 13. Sans numéro, une seule.
  L.poidsD66 = function (de) {
    const n = (String(de || '').match(/\d+/g) || []).map(Number); if (!n.length) return 1;
    const rang = (x) => (Math.floor(x / 10) - 1) * 6 + (x % 10); return Math.max(1, rang(n[n.length - 1]) - rang(n[0]) + 1);
  };

  // Tire en évitant ce qui est écarté et ce qui est sorti récemment. « recents » garde au plus la moitié de la liste.
  function tirer(liste, cle, recents, ecartes) {
    const pris = new Set((ecartes || []).map(A.norm)); const libres = liste.filter((x) => !pris.has(A.norm(cle(x)))); const base = libres.length ? libres : liste;
    const frais = base.filter((x) => !recents.includes(cle(x))); const l2 = frais.length ? frais : base;
    let r = Math.random() * l2.reduce((s, x) => s + L.poidsD66(x.de), 0); const x = l2.find((y) => (r -= L.poidsD66(y.de)) < 0) || l2[l2.length - 1];
    recents.push(cle(x)); const siens = recents.filter((y) => liste.some((z) => cle(z) === y));
    if (siens.length > liste.length / 2) recents.splice(recents.indexOf(siens[0]), 1);
    return x;
  }
  L.CHAMPS = ['nom', 'voit', 'qui', 'cloche'];
  L.champ = (type, k, recents, ecartes) => tirer(L.RESERVE[type][k], (x) => x, recents, ecartes);
  L.lieu = (type, recents, ecartes) => Object.fromEntries(L.CHAMPS.map((k) => [k, L.champ(type, k, recents, k === 'nom' ? ecartes : null)]));

  // La table du MJ si elle a des lignes pour ce rang et cet endroit, sinon la réserve.
  L.liste = function (table, rang, ou) {
    const va = (x) => !x.ou || x.ou === ou; const siens = ((table && table[rang]) || []).filter(va);
    return siens.length ? siens : L.TRESORS[rang].filter((x) => !x.ou || x.ou === ou);
  };
  L.tresor = function (table, rang, ou, recents) {
    const x = tirer(L.liste(table, rang, ou), (y) => y.nom, recents);
    // Une trouvaille sur trois a une étrangeté, comme un 5 ou 6 au D6.
    return Object.assign({ rang, ou, nom: x.nom, valeur: x.valeur, poids: x.poids }, Math.random() < 1 / 3 ? L.etrange(table, recents) : { etrange: '', effet: '' });
  };
  L.etrange = function (table, recents) { const s = (table && table.etranges.length && table.etranges) || L.ETRANGES; const x = tirer(s, (y) => y.nom, recents); return { etrange: x.nom, effet: x.effet }; };

  if (typeof module !== 'undefined' && module.exports) module.exports = L; else racine.Lieux = L;
})(typeof self !== 'undefined' ? self : this);
