// Écran du MJ · Phrases à raconter en combat : un coup reçu, un PNJ hors combat, l'attaque d'un adversaire. Tout marche hors ligne.
// Textes inventés pour l'appli : rien ne vient des livres ni de la campagne. Aucun nom, aucun accord : chaque phrase va à tout le monde.
(function (racine) {
  'use strict';
  const lignes = (s) => s.trim().split('\n').map((l) => l.trim()).filter(Boolean);
  const ARMES = { lame: 'Lame', pointe: 'Pointe', choc: 'Choc', tir: 'Tir', feu: 'Feu' };
  const FINS = { meurt: 'Meurt', inconscient: 'Inconscient', renonce: 'Renonce' };
  const ISSUES = { touche: 'Touché', esquive: 'Esquivé', pare: 'Paré' };

  // Ce que fait l'arme, léger ou grave. {membre} et {corps} dépendent de qui reçoit.
  const CAUSES = {
    lame: { leger: lignes(`
      La lame entaille {membre}
      Le tranchant glisse et ouvre {membre}
      L'acier laisse une longue estafilade sur {corps}
      Le coup effleure, mais il coupe {membre}`), grave: lignes(`
      La lame ouvre {corps}
      Le tranchant mord jusqu'à l'os
      Le coup de taille s'abat en plein sur {corps}
      L'acier entre profond et ressort d'un coup sec`) },
    pointe: { leger: lignes(`
      La pointe pique {membre} et ressort aussitôt
      La pointe trouve un défaut et s'enfonce d'un doigt
      L'estoc dévie, mais déchire {membre}
      La pointe perce {membre}`), grave: lignes(`
      La pointe traverse {corps}
      L'estoc entre droit et s'enfonce jusqu'à la garde
      La pointe perce {corps} et reste coincée un instant
      Le coup passe la défense et transperce {corps}`) },
    choc: { leger: lignes(`
      Le coup sonne sur {membre}
      Le choc fait plier {membre}
      Le coup rebondit sur {corps} avec un bruit sourd
      L'impact engourdit {membre}`), grave: lignes(`
      Quelque chose craque sous le choc
      Le coup écrase {corps}
      L'impact fauche les jambes
      Le choc frappe en pleine tête`) },
    tir: { leger: lignes(`
      Le trait érafle {membre} et file se perdre derrière
      Le projectile se plante dans {membre}
      Le tir frôle la gorge et déchire {membre}
      Le trait touche {membre}, sans s'enfoncer`), grave: lignes(`
      Le trait se fiche en plein dans {corps}
      Le projectile siffle et disparaît dans {corps}
      Le tir traverse {corps} de part en part
      Le trait frappe juste sous la gorge`) },
    feu: { leger: lignes(`
      Les flammes lèchent {membre}
      Une gerbe d'étincelles brûle {membre}
      La chaleur fait cloquer {membre}
      Le feu court un instant sur {corps}`), grave: lignes(`
      Les flammes enveloppent {corps}
      Le feu prend d'un coup et monte jusqu'au visage
      La brûlure dévore {corps}
      Une langue de feu frappe en pleine poitrine`) },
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

  // D'après le type, le nom et les attaques de la fiche. « mort » : un corps qui ne saigne pas. « bete » : une créature ou un animal. Sinon, un être qui parle.
  function sorte(texte) {
    const t = String(texte || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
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
  const poser = (t, s) => t.replace(/\{(membre|corps)\}/g, (_, k) => SORTES[s][k][Math.floor(Math.random() * SORTES[s][k].length)]);

  racine.Recits = {
    ARMES, FINS, ISSUES, sorte,
    coup: (s, arme, grave, vus) => { const g = grave ? 'grave' : 'leger'; return poser(tirer(CAUSES[arme][g], vus), s) + ' : ' + tirer(SORTES[s][g], vus) + '.'; },
    horsCombat: (s, arme, fin, vus) => poser(tirer(CAUSES[arme][fin === 'renonce' ? 'leger' : 'grave'], vus), s) + '. ' + tirer(SORTES[s][fin], vus).replace(/^./, (c) => c.toUpperCase()).replace(/([^.»])$/, '$1.'),
    attaque: (issue, peur, vus) => tirer(ATTAQUES[peur ? (issue === 'touche' ? 'peur' : 'calme') : issue], vus),
    tout: { CAUSES, SORTES, ATTAQUES }, // pour les tests
  };
})(typeof window === 'undefined' ? globalThis : window);
