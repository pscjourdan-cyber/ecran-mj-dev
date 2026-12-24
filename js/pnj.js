// Écran du MJ · PNJ improvisés : un nom, un ton, un trait. Tout est ici, donc tout marche hors ligne.
// Noms et textes inventés pour l'appli : rien ne vient des livres ni de la campagne.
(function (racine) {
  'use strict';
  const mots = (s) => s.trim().split(/\s+/);
  const lignes = (s) => s.trim().split('\n').map((l) => l.trim()).filter(Boolean);
  // Chaque peuple : [identifiant, nom affiché, noms de femmes, noms d'hommes].
  const PEUPLES = [
    ['humain', 'Humains',
      mots(`Odrane Maëlis Brenna Ysolde Tamsine Hervine Aldith Corvane Mirelle Gwenda Sabeline Orsanne Lisbet Radegonde Nolwyn Jorane Bertille Edwige Solvane Perrine Marsaude Ilda Kerane Ombeline Vianne Thessaly Garance Runa Elfride Sidonie Catelle Brunehild Anselma Dorsane Wilma Yvaine`),
      mots(`Aubric Tobren Gaultier Hodric Maldon Perrin Osmond Ketil Bastien Corvin Wilfrid Sigvard Ambroise Dorgan Landry Tancred Evrard Joss Malo Renaud Brannoc Odilon Guethen Alaric Thibald Rurik Colvin Fulbert Harald Ivo Lambert Anselme Edern Gontran Merrick Vauquelin`)],
    ['elfe', 'Elfes',
      mots(`Aelis Sylvaë Ithiane Naelle Lirienne Oriane Saelis Vaelya Elowenn Mirathe Isilane Thaeline Aurelwe Néris Caelwyn Ylléane Fiorelle Eluane Sorane Lysandrel Anwelle Ophiane Rilaë Taliësse`),
      mots(`Aelir Thalion Ilvar Saëlor Corentel Nerian Faelan Orivel Lysandre Elrian Taerion Maelor Ysandor Caladil Finrel Aurean Sylvain Irelion Vaelis Naromir Eolas Rivael Anoren Thelian`)],
    ['nain', 'Nains',
      mots(`Bruna Dagna Helka Torvane Gudrid Margrun Hilda Brokka Durane Ragna Osgerd Tilda Grimhild Sunnra Keldra Borga Ingrun Vigda Haldra Embla Skadda Runhild Thorda Jorunn`),
      mots(`Bordin Gromm Haldur Torgrim Dvarek Olgrim Brokk Stenn Kelgar Hrodin Baldrek Orik Gundar Fargrim Thrain Mogrin Darrak Ulfgar Skarn Veig Hammar Rundek Bolvar Eitri`)],
    ['halfelin', 'Halfelins',
      mots(`Pipa Rosalie Noisette Bettina Prunelle Mirabelle Capucine Lottie Tansy Églantine Dorine Suzon Filipa Pâquerette Joliette Myrtille Annick Colette Babette Marjolaine Clémentine Fanchon Violine Nénette`),
      mots(`Tobin Pépin Corbo Merlot Basile Fenouil Gaspard Timeon Oscar Philibert Bouton Hamelin Persil Anatole Théo Ruffin Milo Barnabé Colin Mirliton Fergus Robin Pommelin Godefroy`)],
    ['orque', 'Orques',
      mots(`Gharza Urka Mogda Shagra Rasha Orguna Brakka Yazga Durza Nashka Grukha Ozra Karga Ushna Morgha Zugra Hrakka Bolgha Skarra Vorga`),
      mots(`Gharok Urzag Mogrul Krash Dorgush Brughar Skorg Orzhul Grommak Razgul Vorgash Durgan Nakhor Zharg Ulgor Throk Borgul Karzug Hrug Azgar`)],
    ['gobelin', 'Gobelins',
      mots(`Snikka Pizka Grinette Zibba Fikette Moucha Ratisse Kizzi Nagga Crissa Tikka Zoulette Vrille Piksa Gnissa Louchka Siffla Brinzi Skitta Mizga`),
      mots(`Snik Grizouf Fizgig Ratko Zibb Krinche Mouk Tocnar Skrit Gnafl Pustule Vrik Zoglin Nibbs Kratz Fouinard Grelot Tignass Brizz Crochu`)],
    ['loup', 'Hommes-loups',
      mots(`Lunaya Hurlane Ouranka Vélua Ylfa Fenra Sauvane Brume Askara Nivéa Rauka Ombrane Tala Griselle Lykke Ulva Aïka Morsane Tarka Sève`),
      mots(`Fenrik Croc-Gris Ulfan Vardan Hurlant Askell Brumal Raok Loukan Morsan Ysgar Tarn Sombrepas Volk Oural Givre Ralf Garoul Lupan Ravin`)],
  ];
  // Le ton se joue tout de suite : une façon de parler, pas un caractère.
  const TONS = lignes(`
    tout bas, sans te regarder
    trop fort, comme face à la tempête
    lentement, en pesant chaque mot
    à toute vitesse, sans finir ses phrases
    d'une voix éraillée, presque cassée
    en riant de ses propres mots
    sec, par phrases de trois mots
    mielleux, avec des « mon ami » partout
    las, avec un soupir avant chaque réponse
    en chuchotant, comme si on écoutait
    d'une voix chantante, presque une berceuse
    en grommelant dans sa barbe ou son col
    très poli, trop poli
    en répétant la fin de tes phrases
    d'un ton d'excuse, même sans raison
    en ordonnant, comme à des recrues
    la voix qui tremble, puis se reprend
    en répondant par des questions
    d'une voix grave, qui traîne sur les fins
    avec un enthousiasme épuisant
    froid, sans aucune émotion
    en confidence, tout près du visage
    en marmonnant des chiffres entre deux phrases
    comme un conteur devant un feu
    moqueur, un sourire dans la voix
    solennel, comme à un enterrement
    en s'interrompant pour tousser
    d'une petite voix aiguë et pressée
    la bouche pleine
    en parlant de soi par son propre nom
    en cherchant ses mots, un doigt en l'air
    fâché contre tout, surtout la météo
    très calme, ce qui met mal à l'aise
    en laissant de longs silences
    comme à un enfant
    en jurant toutes les deux phrases
    avec des proverbes pour tout
    rêveur, les yeux ailleurs
    en négociant, même pour l'heure qu'il est
    en claquant la langue avant de répondre`);
  // Le trait se voit ou se mime en une seconde.
  const TRAITS = lignes(`
    se frotte les mains sans arrêt
    il lui manque deux doigts à la main gauche
    regarde toujours la porte
    ne lâche jamais son vieux bâton
    sent très fort la fumée
    compte des pièces du bout des doigts
    porte une clé autour du cou et la touche souvent
    une cicatrice lui barre le sourcil
    mâche une racine, puis la crache
    se balance d'un pied sur l'autre
    boite, et refuse d'en parler
    cache ses mains dans ses manches
    un œil bleu, un œil brun
    tripote un petit os poli
    a de la farine jusqu'aux coudes
    parle à un oiseau posé sur son épaule
    sursaute au moindre bruit
    ne s'assoit jamais dos à une fenêtre
    porte des bottes dépareillées
    sourit sans montrer ses dents
    se gratte l'oreille en cas de mensonge
    taille un bout de bois en parlant
    a les doigts tachés d'encre
    porte un manteau bien trop grand
    renifle avant chaque phrase
    fixe la plus belle arme du groupe
    fait un signe contre le mauvais sort
    a une tresse où pendent des perles
    touche tout ce qui passe à sa portée
    a perdu sa voix autrefois : elle déraille
    remet sans cesse son chapeau droit
    garde un chien endormi à ses pieds
    essuie toujours le même gobelet
    penche la tête : une oreille n'entend plus
    porte le deuil, un ruban noir au bras
    offre à manger avant toute discussion
    ne cligne presque jamais des yeux
    a les genoux couverts de boue
    porte une vieille blessure mal bandée
    fait craquer ses doigts un par un`);

  const nu = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const parmi = (l) => l[Math.floor(Math.random() * l.length)];
  const peuple = (id) => PEUPLES.find((p) => p[0] === id) || PEUPLES[0];
  // Tire dans une liste en évitant ce qui est écarté et ce qui est sorti récemment.
  function tirer(liste, recents, ecartes) {
    const ecart = new Set((ecartes || []).map(nu));
    const libres = liste.filter((x) => !ecart.has(nu(x)));
    const base = libres.length ? libres : liste;
    const frais = base.filter((x) => !recents.includes(x));
    const x = parmi(frais.length ? frais : base);
    recents.push(x);
    // On garde en mémoire au plus la moitié de la liste : le hasard reste ouvert.
    const max = Math.floor(liste.length / 2);
    const siens = recents.filter((r) => liste.includes(r));
    if (siens.length > max) recents.splice(recents.indexOf(siens[0]), 1);
    return x;
  }
  racine.Pnj = {
    peuples: PEUPLES.map(([id, nom]) => [id, nom]),
    nom: (p, genre, recents, ecartes) => tirer(peuple(p)[genre === 'f' ? 2 : 3], recents, ecartes),
    ton: (recents) => tirer(TONS, recents),
    trait: (recents) => tirer(TRAITS, recents),
    tout: { PEUPLES, TONS, TRAITS }, // pour les tests
  };
})(typeof window === 'undefined' ? globalThis : window);
