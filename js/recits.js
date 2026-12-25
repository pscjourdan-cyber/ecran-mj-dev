// Écran du MJ · Phrases à raconter en combat : un coup reçu, un PNJ hors combat, l'attaque d'un adversaire. Tout marche hors ligne.
// Textes inventés pour l'appli : rien ne vient des livres ni de la campagne. Aucun nom, aucun accord : chaque phrase va à tout le monde.
(function (racine) {
  'use strict';
  const lignes = (s) => s.trim().split('\n').map((l) => l.trim()).filter(Boolean);
  const plat = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const ARMES = { lame: 'Lame', pointe: 'Pointe', choc: 'Choc', poings: 'Poings', tir: 'Tir', feu: 'Feu', magie: 'Magie', crocs: 'Crocs' };
  const FINS = { meurt: 'Meurt', inconscient: 'Inconscient', renonce: 'Renonce' };
  const ISSUES = { touche: 'Touché', esquive: 'Esquivé', pare: 'Paré' };

  // Ce que fait chaque nature d'attaque : léger, grave, ou mortel. {membre} et {corps} dépendent de qui reçoit.
  const CAUSES = {
    lame: { leger: lignes(`
      La lame entaille {membre}
      Le tranchant glisse et ouvre {membre}
      L'acier laisse une longue estafilade sur {corps}
      Le coup effleure, mais il coupe {membre}`), grave: lignes(`
      La lame ouvre {corps}
      Le tranchant mord jusqu'à l'os
      Le coup de taille s'abat en plein sur {corps}
      L'acier entre profond et ressort d'un coup sec`), mortel: lignes(`
      Le tranchant s'enfonce à la base du cou
      La lame fend {corps} de haut en bas
      Un dernier coup de taille, net, d'une épaule à l'autre
      L'acier décrit un arc et ne rencontre presque aucune résistance`) },
    pointe: { leger: lignes(`
      La pointe pique {membre} et ressort aussitôt
      La pointe trouve un défaut et s'enfonce d'un doigt
      L'estoc dévie, mais déchire {membre}
      La pointe perce {membre}`), grave: lignes(`
      La pointe traverse {corps}
      L'estoc entre droit et s'enfonce jusqu'à la garde
      La pointe perce {corps} et reste coincée un instant
      Le coup passe la défense et transperce {corps}`), mortel: lignes(`
      La pointe entre sous les côtes et ressort dans le dos
      L'estoc trouve le cœur, droit et sans bruit
      La pointe traverse la gorge de part en part
      Le coup cloue {corps}, et l'arme ressort lentement`) },
    choc: { leger: lignes(`
      Le coup sonne sur {membre}
      Le choc fait plier {membre}
      Le coup rebondit sur {corps} avec un bruit sourd
      L'impact engourdit {membre}`), grave: lignes(`
      Quelque chose craque sous le choc
      Le coup écrase {corps}
      L'impact fauche les jambes
      Le choc frappe en pleine tête`), mortel: lignes(`
      Le crâne cède dans un craquement sec
      Le coup enfonce {corps} comme du bois mort
      La nuque se brise sous l'impact
      Un choc sourd, et les os ne tiennent plus rien`) },
    tir: { leger: lignes(`
      Le trait érafle {membre} et file se perdre derrière
      Le projectile se plante dans {membre}
      Le tir frôle la gorge et déchire {membre}
      Le trait touche {membre}, sans s'enfoncer`), grave: lignes(`
      Le trait se fiche en plein dans {corps}
      Le projectile siffle et disparaît dans {corps}
      Le tir traverse {corps} de part en part
      Le trait frappe juste sous la gorge`), mortel: lignes(`
      Le trait se plante entre les deux yeux
      Le projectile traverse la gorge et vibre encore
      Un sifflement, et le trait s'enfonce jusqu'à l'empennage
      Le tir frappe en plein cœur, avant même le bruit`) },
    feu: { leger: lignes(`
      Les flammes lèchent {membre}
      Une gerbe d'étincelles brûle {membre}
      La chaleur fait cloquer {membre}
      Le feu court un instant sur {corps}`), grave: lignes(`
      Les flammes enveloppent {corps}
      Le feu prend d'un coup et monte jusqu'au visage
      La brûlure dévore {corps}
      Une langue de feu frappe en pleine poitrine`), mortel: lignes(`
      Les flammes se referment et ne lâchent plus rien
      Le feu monte d'un coup, et la silhouette disparaît dedans
      Il ne reste bientôt que braise et fumée
      Une torche vivante fait encore trois pas`) },
    poings: { leger: lignes(`
      Le poing s'écrase sur {membre}
      Un coup de genou cogne {corps}
      Le coude frappe {membre}, sec et bref
      Une bourrade rejette le corps en arrière`), grave: lignes(`
      Le poing cueille le menton de plein fouet
      Un coup de tête fait tout tanguer
      Les coups pleuvent sur {corps}, sans répit
      Une prise tord {membre} jusqu'au craquement`), mortel: lignes(`
      Deux mains se referment sur le cou et ne lâchent plus
      Un dernier coup de poing, et la nuque part en arrière
      La prise se resserre, puis un craquement
      La tête cogne la pierre, une fois de trop`) },
    magie: { leger: lignes(`
      Une force invisible bouscule {corps}
      Un froid qui n'est pas de ce monde saisit {membre}
      L'air crépite et mord {membre}
      Une lueur court sur {corps} et laisse une marque noire`), grave: lignes(`
      Le sort frappe {corps} et y reste, comme une main qui serre
      L'air se déchire et projette le corps au loin
      Une lumière malade s'enfonce dans {corps}
      Les veines noircissent d'un coup sur {membre}`), mortel: lignes(`
      Le sort se referme, et quelque chose s'éteint au fond des yeux
      La lueur traverse {corps} et emporte la vie avec elle
      Un mot, un silence, et le corps se vide de toute force
      L'air se plie autour du corps, puis se referme`) },
    crocs: { leger: lignes(`
      Les crocs se plantent dans {membre} et lâchent aussitôt
      Les griffes laissent trois sillons sur {corps}
      La mâchoire claque et n'attrape que la peau
      Un coup de griffe ouvre {membre}`), grave: lignes(`
      Les crocs se referment sur {membre} et secouent
      Les griffes labourent {corps}
      La mâchoire arrache un morceau et recule
      Le poids de l'attaquant renverse tout, crocs en avant`), mortel: lignes(`
      Les crocs trouvent la gorge et ne la lâchent plus
      Les griffes ouvrent {corps} de part en part
      La mâchoire se referme sur la nuque, puis un craquement
      Les crocs arrachent, encore et encore`) },
  };

  // Qui reçoit : ce qu'on touche, sa réaction, et sa façon de quitter le combat.
  const SORTES = {
    humain: {
      membre: ['le bras', 'l\'épaule', 'la cuisse', 'la main', 'le mollet'], corps: ['le ventre', 'la poitrine', 'le flanc', 'les côtes'],
      leger: lignes(`
        un juron, un pas en arrière
        les dents se serrent, la garde tient
        le regard se durcit
        une grimace, vite cachée
        un filet de sang, rien de plus`),
      grave: lignes(`
        la garde s'effondre un instant
        un cri, et un genou à terre
        le sang coule entre les doigts
        le souffle se coupe net
        les jambes tremblent, mais tiennent encore`),
      meurt: lignes(`
        le corps s'écroule d'un bloc
        le regard se vide avant même la chute
        un dernier souffle, et plus rien
        les genoux cèdent, puis le visage touche la terre
        une main cherche la blessure, puis retombe`),
      inconscient: lignes(`
        les yeux se révulsent, le corps glisse au sol, mais il respire encore
        les jambes lâchent et tout devient noir
        la tête heurte le sol, plus un geste, juste un râle
        le corps s'affaisse contre ce qui l'arrête, sans connaissance`),
      renonce: lignes(`
        l'arme tombe, les deux mains se lèvent
        c'est assez : la fuite, en laissant l'arme derrière
        un genou à terre, et un seul mot : « Pitié. »
        le regard cherche la sortie, puis le corps recule en titubant`),
    },
    bete: {
      membre: ['l\'épaule', 'l\'échine', 'le cou'], corps: ['le flanc', 'le torse', 'le ventre', 'le dos'],
      leger: lignes(`
        un grondement, et le regard s'allume
        un bond de côté, sans fuir
        un cri bref, puis un pas en avant
        la créature secoue la tête, plus furieuse encore`),
      grave: lignes(`
        un hurlement, et la créature recule en boitant
        tout le corps se dérobe un instant
        le sang goutte à chaque pas
        les mâchoires claquent dans le vide`),
      meurt: lignes(`
        la créature roule au sol et ne se relève pas
        les membres battent encore l'air, puis s'arrêtent
        un dernier grondement s'éteint dans la gorge
        la masse s'effondre et soulève la poussière`),
      inconscient: lignes(`
        la créature s'écroule sur le côté, les flancs à peine soulevés
        les membres lâchent, un râle, plus un geste
        la tête retombe, les yeux restent mi-clos`),
      renonce: lignes(`
        la créature gémit et détale sans se retourner
        la créature baisse la tête, recule, puis disparaît
        un dernier grondement, et la créature abandonne sa proie`),
    },
    mort: {
      membre: ['un bras sec', 'l\'épaule', 'une main décharnée'], corps: ['la cage thoracique', 'le torse', 'le flanc'],
      leger: lignes(`
        aucun cri, pas même un regard
        un éclat tombe, la marche continue
        rien ne saigne, rien ne ralentit`),
      grave: lignes(`
        le corps se tord, puis se redresse de travers
        un morceau se détache et tombe, sans un bruit
        la créature vacille, comme si elle oubliait comment tenir debout`),
      meurt: lignes(`
        ce qui tenait ce corps le lâche, et tout retombe
        la créature se fige, puis s'éparpille au sol
        un long soupir, et la lueur s'éteint`),
      inconscient: lignes(`
        la créature s'immobilise, vidée, mais quelque chose y remue encore
        le corps tombe et ne bouge plus, pour l'instant`),
      renonce: lignes(`
        la créature recule dans l'ombre et s'y efface
        elle s'arrête, tourne la tête vers un appel lointain, puis s'en va`),
    },
  };

  // L'adversaire attaque : ce qui arrive à sa cible.
  const ATTAQUES = {
    touche: lignes(`
      Le coup passe la garde : la cible recule, le souffle coupé.
      Le coup porte en plein : le goût du sang monte aux lèvres.
      L'attaque trouve la faille : la douleur arrive une seconde plus tard.
      Trop tard pour bouger : le choc fait tourner la tête.
      Le coup touche, et le sol se rapproche dangereusement.`),
    esquive: lignes(`
      Un pas de côté au dernier instant : le coup fend l'air.
      Une roulade dans la poussière : l'attaque passe juste au-dessus.
      Le coup siffle à un cheveu du visage, sans rien toucher.
      Le corps plonge avant la tête : l'attaque frappe le vide.`),
    pare: lignes(`
      Le coup s'écrase sur la garde : les bras tremblent, mais tiennent.
      Un choc, une gerbe d'éclats : l'attaque est déviée.
      La parade arrive juste à temps, dans un fracas.
      Le coup glisse sur la défense et finit dans le sol.`),
    peur: lignes(`
      Le froid monte dans le dos : les mains ne répondent plus tout à fait.
      Un instant, plus rien n'existe que cette chose, et l'envie de fuir.
      La gorge se serre : aucun cri ne sort.`),
    calme: lignes(`
      La peur monte, puis passe : le regard tient bon.
      Un frisson, une respiration, et la peur retombe.`),
  };

  // L'attaque d'un adversaire selon sa nature ; sans phrase propre, celles d'ATTAQUES servent.
  const NATURES = {
    lame: { touche: lignes(`
      La lame passe la garde et ouvre une longue entaille.
      Le tranchant mord la chair, et le sang coule aussitôt.
      Un éclair d'acier, puis la brûlure de la coupure.`) },
    pointe: { touche: lignes(`
      La pointe s'enfonce et ressort, rouge.
      L'estoc trouve la faille : un trou net, une douleur profonde.
      La pointe perce, et le souffle se bloque.`) },
    choc: { touche: lignes(`
      Le choc résonne jusque dans les dents.
      Un craquement sourd, et le bras ne répond plus tout à fait.
      L'impact vide les poumons et fait plier les genoux.`) },
    poings: { touche: lignes(`
      Le coup cueille la mâchoire, et le décor bascule.
      Un coup au ventre, et l'air s'en va.
      La prise se resserre : chaque mouvement fait plus mal.`) },
    tir: { touche: lignes(`
      Un sifflement, puis le trait vibre, planté dans la chair.
      Le projectile frappe avant même le bruit.
      Le trait déchire l'épaule et y reste.`), esquive: lignes(`
      Un sifflement tout près de l'oreille, et le trait se perd derrière.
      Un pas de côté : le trait se plante là où battait le cœur.`), pare: lignes(`
      Le trait claque contre le bouclier et y reste planté.
      Le projectile ricoche sur la défense.`) },
    feu: { touche: lignes(`
      Les flammes accrochent les vêtements : ça sent le cuir brûlé.
      Une vague de chaleur, puis la peau qui cloque.
      Le feu lèche le visage et coupe le souffle.`), esquive: lignes(`
      Une roulade, et les flammes passent au-dessus.
      La chaleur roussit les cheveux, mais le feu manque sa proie.`), pare: lignes(`
      Les flammes s'écrasent sur le bouclier et retombent en étincelles.
      Un manteau rabattu à temps étouffe le feu.`) },
    magie: { touche: lignes(`
      Le sort frappe sans bruit : un froid descend jusqu'aux os.
      Une main invisible serre la poitrine.
      Les oreilles sifflent, la vue se brouille, et la douleur vient de l'intérieur.`), esquive: lignes(`
      Le sort passe tout près : les poils se dressent, rien de plus.
      L'air se tord là où se tenait la cible, une seconde trop tard.`), pare: lignes(`
      Le sort se brise sur la défense dans un éclat de lumière.
      La volonté tient bon : le sort s'effiloche.`) },
    crocs: { touche: lignes(`
      Les crocs se referment et secouent avant de lâcher.
      Les griffes laissent trois sillons brûlants.
      La mâchoire broie, et une haleine tiède monte au visage.`), esquive: lignes(`
      La mâchoire claque dans le vide, à un doigt de la peau.
      Un bond en arrière : les griffes ne prennent que l'air.`), pare: lignes(`
      Les crocs raclent la défense et glissent.
      Les griffes s'accrochent au bouclier, puis lâchent prise.`) },
  };
  // La nature d'une attaque d'après ses mots : son nom d'abord, puis son effet, puis sa narration. null si rien ne le dit.
  const INDICES = [
    ['crocs', /mors(?:ure|ures)|\bmord|griff|\bcrocs?\b|machoire|mandibule|devor/], ['tir', /fleche|\barc\b|arbalete|carreau|projectile|\btir\b|fronde/],
    ['feu', /\bfeux?\b|flamme|brul|brasier|incendi/], ['magie', /\bsorts?\b|sortilege|magi(?:e|que)|malefice|maledicti|foudre|incantation/],
    ['pointe', /estoc|\blances?\b|trident|(?:^|[^n] )pique\b|pointu|\bdague|poignard|empal|\bcornes?\b|\bdard/], ['lame', /\bepees?\b|\bhaches?\b|\blames?\b|tranch|\btaille\b|sabre|cimeterre|\bfaux\b/],
    ['choc', /marteau|\bmasse\b|gourdin|massue|pietin|\becras|\bbaton|\bqueue\b|contondant|tentacule|\bcharge\b/], ['poings', /\bpoings?\b|coup de (?:tete|pied|genou)|gifle|etrangl|etreinte|desarm/],
  ];
  function nature(...textes) {
    for (const x of textes) { const t = plat(x); const i = INDICES.find(([, re]) => re.test(t)); if (i) return i[0]; }
    return null;
  }

  // D'après le type, le nom et les attaques de la fiche. « mort » : un corps qui ne saigne pas. « bete » : une créature ou un animal. Sinon, un être qui parle.
  function sorte(texte) {
    const t = plat(texte);
    if (/squelette|mort-vivant|morts-vivants|spectre|fantome|goule|zombi|revenant/.test(t)) return 'mort';
    return /creature|animal|bete|monstre|\bloup|\bours\b|araignee|serpent|insecte|morsure|griffe|mandibule|croc/.test(t) ? 'bete' : 'humain';
  }
  // Au hasard, mais pas une des dernières phrases dites.
  function tirer(liste, vus) {
    const libres = liste.filter((x) => !vus.includes(x)); const l = libres.length ? libres : liste;
    const x = l[Math.floor(Math.random() * l.length)];
    vus.push(x); if (vus.length > 24) vus.shift();
    return x;
  }
  // Un choc, un sort ou une flamme ne font pas couler le sang.
  const reaction = (s, quoi, arme) => (['choc', 'poings', 'feu', 'magie'].includes(arme) ? SORTES[s][quoi].filter((t) => !/sang|blessure/.test(t)) : SORTES[s][quoi]);
  const maj = (t) => t.replace(/^./, (c) => c.toUpperCase());
  const poser = (t, s) => t.replace(/\{(membre|corps)\}/g, (_, k) => SORTES[s][k][Math.floor(Math.random() * SORTES[s][k].length)]);

  racine.Recits = {
    ARMES, FINS, ISSUES, sorte, nature,
    coup: (s, arme, grave, vus) => { const g = grave ? 'grave' : 'leger'; return poser(tirer(CAUSES[arme][g], vus), s) + ' : ' + tirer(reaction(s, g, arme), vus) + '.'; },
    horsCombat: (s, arme, fin, vus) => maj(poser(tirer(CAUSES[arme][{ meurt: 'mortel', inconscient: 'grave', renonce: 'leger' }[fin]], vus), s)) + '. ' + maj(tirer(reaction(s, fin, arme), vus)).replace(/([^.»])$/, '$1.'),
    attaque: (issue, peur, arme, vus) => tirer(peur ? ATTAQUES[issue === 'touche' ? 'peur' : 'calme'] : (NATURES[arme] && NATURES[arme][issue]) || ATTAQUES[issue], vus),
    tout: { CAUSES, SORTES, ATTAQUES, NATURES }, // pour les tests
  };
})(typeof window === 'undefined' ? globalThis : window);
