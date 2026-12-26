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
      Le coup effleure, mais il coupe {membre}
      La lame rase {membre} et emporte un lambeau
      Le fil de la lame trace une ligne rouge sur {corps}
      Un revers rapide ouvre {membre}
      La lame accroche {membre} au passage
      Le tranchant dérape sur {corps} et finit en entaille
      Un coup de taille trop court ne prend que {membre}
      La lame ouvre {membre} avant même la douleur
      Le plat de la lame claque, puis le fil coupe {membre}
      L'acier trouve un bout de peau nue et l'entaille
      Une coupure fine et droite apparaît sur {corps}
      La garde retient presque tout, mais le fil touche {membre}
      La lame remonte en biais et égratigne {corps}`), grave: lignes(`
      La lame ouvre {corps}
      Le tranchant mord jusqu'à l'os
      Le coup de taille s'abat en plein sur {corps}
      L'acier entre profond et ressort d'un coup sec
      Un revers brutal entaille {corps} sur toute la largeur
      La lame s'enfonce dans {membre} et il faut tirer pour la dégager
      Deux coups croisés déchirent {corps}
      Le tranchant descend de l'épaule jusqu'au ventre
      La lame ouvre {membre} presque jusqu'à l'os
      L'acier frappe là où rien ne protège et taille {corps}
      Un coup de taille bas fauche {membre}
      Le fil de la lame passe sous la garde et fend {corps}
      La lame tourne, revient et coupe une seconde fois au même endroit
      Le coup arrache la protection et entame {corps}
      L'acier racle l'os dans un crissement
      Tout le poids du bras passe dans la lame, qui fend {membre}`), mortel: lignes(`
      Le tranchant s'enfonce à la base du cou
      La lame fend {corps} de haut en bas
      Un dernier coup de taille, net, d'une épaule à l'autre
      L'acier décrit un arc et ne rencontre presque aucune résistance
      La lame passe sous le menton, d'un geste presque doux
      Un coup à deux mains descend et ne s'arrête qu'à mi-corps
      Le tranchant traverse {corps} et ressort de l'autre côté
      La lame tourne une dernière fois et ouvre {corps}
      Un revers, et la tête bascule en arrière
      L'acier s'abat sur la nuque offerte
      Le fil de la lame trouve la gorge avant le cri
      La lame s'enfonce si loin qu'il faut le pied pour la reprendre
      Deux coups de taille, et le second est de trop
      Le coup part de loin, passe la garde et finit dans {corps}
      La lame remonte du ventre à la poitrine
      Un éclair d'acier, un silence, puis tout s'ouvre`) },
    pointe: { leger: lignes(`
      La pointe pique {membre} et ressort aussitôt
      La pointe trouve un défaut et s'enfonce d'un doigt
      L'estoc dévie, mais déchire {membre}
      La pointe perce {membre}
      La pointe égratigne {membre} et glisse plus loin
      Un coup d'estoc trop court pique {corps}
      La pointe accroche {membre} et tire un fil rouge
      La pointe touche l'os et dévie
      L'estoc passe entre deux plis et mord {membre}
      Une piqûre sèche dans {membre}
      La pointe s'arrête à un doigt du pire
      La pointe fouille la garde et ressort après avoir touché {membre}
      Un trou net, petit et profond, marque {membre}
      Le coup glisse sur {corps} et n'accroche que la peau
      La pointe perce la protection, mais s'y essouffle
      Un coup rapide, presque un avertissement, pique {membre}`), grave: lignes(`
      La pointe traverse {corps}
      L'estoc entre droit et s'enfonce jusqu'à la garde
      La pointe perce {corps} et reste coincée un instant
      Le coup passe la défense et transperce {corps}
      La pointe plonge dans {membre} et ressort derrière
      L'estoc soulève presque {corps}
      La pointe trouve le défaut et s'y enfonce de toute sa longueur
      La pointe entre dans {corps}, et une torsion l'en arrache
      Le coup part droit comme un trait et perce {corps}
      La pointe racle une côte et poursuit sa route
      Tout l'élan passe dans la pointe, qui crève {corps}
      La pointe se plante dans {membre} et le cloue sur place
      Deux estocs coup sur coup trouent {corps}
      La pointe s'enfonce sous le bras, là où rien ne protège
      L'arme reste plantée dans {corps} le temps d'un souffle
      La pointe glisse sur la garde, remonte et perce {corps}`), mortel: lignes(`
      La pointe entre sous les côtes et ressort dans le dos
      L'estoc trouve le cœur, droit et sans bruit
      La pointe traverse la gorge de part en part
      Le coup cloue {corps}, et l'arme ressort lentement
      La pointe entre par le ventre et cherche le cœur
      L'estoc cloue le corps debout, un instant, avant de le lâcher
      La pointe passe sous la mâchoire et monte
      Un coup droit, sans colère, en plein cœur
      La pointe traverse {corps}, et la main pousse encore
      L'arme entre jusqu'à la garde et n'en ressort pas
      La pointe trouve l'œil, et tout s'arrête
      Un estoc bas, un autre haut, et le second suffit
      La pointe crève {corps} et ressort de l'autre côté
      Le coup perce là où bat la vie
      L'élan fait tout, et la pointe s'enfonce comme dans l'eau
      La pointe entre à la base du cou et ne rencontre plus rien`) },
    choc: { leger: lignes(`
      Le coup sonne sur {membre}
      Le choc fait plier {membre}
      Le coup rebondit sur {corps} avec un bruit sourd
      L'impact engourdit {membre}
      Le coup claque sur {membre} et laisse une marque sombre
      L'impact fait vibrer {membre} jusqu'à l'os
      Le coup dévie et cogne {corps}
      Un choc bref secoue {corps}
      Le coup écrase {membre} contre la garde
      L'impact tombe de biais sur {corps}
      Un bruit mat, et le coup engourdit {membre}
      Le coup repousse d'un pas entier
      Le choc fait claquer les dents
      L'arme rebondit sur {membre} avec un son creux
      Le coup manque la tête et tombe sur {membre}
      La protection encaisse, mais le reste passe dans {corps}`), grave: lignes(`
      Quelque chose craque sous le choc
      Le coup écrase {corps}
      L'impact fauche les jambes
      Le choc frappe en pleine tête
      Le coup envoie rouler le corps deux pas plus loin
      Le choc plie {membre} dans le mauvais sens
      L'impact enfonce {corps} et chasse tout l'air
      Un craquement net, et plus rien ne tient droit
      Le coup tombe de haut et brise ce qu'il touche
      Le choc retourne tout, tête en bas
      L'arme s'écrase sur {membre}, et quelque chose cède
      Le coup prend {corps} par en dessous et soulève tout
      Deux chocs coup sur coup martèlent {corps}
      L'impact résonne comme une porte qu'on enfonce
      Le coup fracasse la protection et ce qu'il y a dessous
      Un coup circulaire cueille {corps} en plein élan`), mortel: lignes(`
      Le crâne cède dans un craquement sec
      Le coup enfonce {corps} comme du bois mort
      La nuque se brise sous l'impact
      Un choc sourd, et les os ne tiennent plus rien
      Le coup tombe droit, et la tête ne se relève pas
      L'impact brise l'échine d'un seul craquement
      Le choc plaque le corps au sol et l'y laisse
      Un dernier coup, lourd, sans appel, écrase {corps}
      Le coup prend la tempe, et la lumière s'en va
      L'arme descend deux fois, et la seconde ne sert à rien
      Le choc brise tout sous la peau
      L'impact jette le corps contre ce qui l'arrête, trop fort
      Un bruit de bois sec qu'on casse, puis le silence
      Le coup enfonce la poitrine et n'y laisse plus d'air
      Le poids de l'arme fait tout, et il fait trop
      La tête part de côté, plus loin qu'elle ne devrait`) },
    tir: { leger: lignes(`
      Le trait érafle {membre} et file se perdre derrière
      Le projectile se plante dans {membre}
      Le tir frôle la gorge et déchire {membre}
      Le trait touche {membre}, sans s'enfoncer
      Le trait siffle et coupe {membre} au passage
      Le projectile ricoche sur {corps}
      Le trait traverse le cuir et pique {membre}
      Un tir trop haut rase {membre}
      Le trait se plante de biais dans {membre}
      Le projectile frappe à bout de course, mais il mord encore {corps}
      Le trait laisse un sillon sur {membre}
      La protection freine le trait, qui s'arrête dans la peau
      Le trait passe entre le bras et le flanc et les brûle tous les deux
      Le tir touche {membre} et retombe au sol
      Le trait vibre un instant dans {membre}, puis se décroche
      Un sifflement, une piqûre dans {membre}`), grave: lignes(`
      Le trait se fiche en plein dans {corps}
      Le projectile siffle et disparaît dans {corps}
      Le tir traverse {corps} de part en part
      Le trait frappe juste sous la gorge
      Le trait s'enfonce dans {membre} jusqu'à la moitié du bois
      Le projectile frappe {corps} avec un bruit mat
      Le tir cloue {membre} au corps
      Le trait perce la protection comme du papier et entre dans {corps}
      Le projectile stoppe net l'élan et s'enfonce dans {corps}
      Le trait entre sous la clavicule et ne ressort pas
      Un second trait se plante à côté du premier
      Le tir part au bon moment et trouve {corps} à découvert
      Le bois du trait casse, la pointe reste dans {corps}
      Le trait traverse {membre} et continue sa course
      Le projectile frappe si fort que le corps pivote sur place
      Le trait se loge entre deux côtes`), mortel: lignes(`
      Le trait se plante entre les deux yeux
      Le projectile traverse la gorge et vibre encore
      Un sifflement, et le trait s'enfonce jusqu'à l'empennage
      Le tir frappe en plein cœur, avant même le bruit
      Le trait entre par l'œil, et la tête part en arrière
      Le projectile trouve le cou, juste au-dessus de la protection
      Le trait cloue le corps à ce qui se trouve derrière
      Un tir parfait, en plein front
      Le trait perce le cœur, et le bois bat encore deux fois
      Le projectile traverse {corps} et se perd au loin
      Le trait arrive avant que la tête ne se tourne
      Un claquement de corde, et tout est déjà fini
      Le trait disparaît tout entier dans {corps}
      Le tir cueille le corps en pleine course
      Un trait dans la gorge, et plus aucun son n'en sort
      Le projectile frappe à la tempe, sans un avertissement`) },
    feu: { leger: lignes(`
      Les flammes lèchent {membre}
      Une gerbe d'étincelles brûle {membre}
      La chaleur fait cloquer {membre}
      Le feu court un instant sur {corps}
      Une flammèche s'accroche à {membre}, vite étouffée
      Le feu roussit {membre}
      Des braises pleuvent sur {corps}
      Une langue de feu passe trop près et cuit {membre}
      La fumée pique les yeux, la flamme pique {membre}
      Le souffle brûlant fait reculer d'un pas
      Une cloque se lève déjà sur {membre}
      La flamme effleure {corps} et repart
      Une odeur de roussi monte aussitôt
      Le feu mord {membre} puis s'éteint
      Des étincelles s'accrochent partout et crépitent
      La chaleur dessèche la bouche et cuit {membre}`), grave: lignes(`
      Les flammes enveloppent {corps}
      Le feu prend d'un coup et monte jusqu'au visage
      La brûlure dévore {corps}
      Une langue de feu frappe en pleine poitrine
      Le feu grimpe le long du corps et trouve {membre}
      Une boule de flammes éclate contre {corps}
      La peau craque et noircit sur {corps}
      Les flammes entrent sous la protection et y restent
      Le feu s'accroche à {membre} et refuse de s'éteindre
      Un rideau de flammes se referme, puis se rouvre
      La chaleur fait fondre tout ce qui tenait sur {corps}
      Le feu souffle en plein visage
      Les flammes mangent {membre} avec un bruit de papier
      Un brasier s'allume d'un coup sur {corps}
      L'air brûle, et le respirer brûle encore plus
      La flamme trouve {membre} et court jusqu'au visage`), mortel: lignes(`
      Les flammes se referment et ne lâchent plus rien
      Le feu monte d'un coup, et la silhouette disparaît dedans
      Il ne reste bientôt que braise et fumée
      Une torche vivante fait encore trois pas
      Le feu entre avec le dernier souffle
      Les flammes dansent encore quand plus rien ne bouge dessous
      Un brasier avale la silhouette tout entière
      Le cri se perd dans le ronflement des flammes
      Le feu ne laisse qu'une forme noire, encore debout
      La chaleur blanchit tout, un battement de cœur, puis tout noircit
      Les flammes retombent, et il n'y a plus grand-chose à voir
      Le feu monte plus haut que la tête et y reste
      Des bras de flammes se referment sur {corps}
      Un souffle ardent, et l'ombre reste imprimée sur le sol
      Le corps s'embrase comme une torche de résine
      Une dernière gerbe d'étincelles monte vers le ciel`) },
    poings: { leger: lignes(`
      Le poing s'écrase sur {membre}
      Un coup de genou cogne {corps}
      Le coude frappe {membre}, sec et bref
      Une bourrade rejette le corps en arrière
      Une gifle du revers de la main claque sur la joue
      Le poing effleure le menton et touche {membre}
      Un coup de pied atteint {membre}
      Deux coups rapides cherchent {corps}
      Un coup d'épaule bouscule tout l'équilibre
      Le poing glisse sur la garde et finit dans {corps}
      Un talon écrase le pied
      Une clé de bras, vite prise et vite perdue, tire sur {membre}
      Le genou monte et ne trouve que {membre}
      Le front cogne le nez, sans élan
      Des doigts durs s'enfoncent dans {membre}
      Une poussée des deux mains, en plein dans {corps}`), grave: lignes(`
      Le poing cueille le menton de plein fouet
      Un coup de tête fait tout tanguer
      Les coups pleuvent sur {corps}, sans répit
      Une prise tord {membre} jusqu'au craquement
      Le poing s'enfonce dans {corps} et coupe tout élan
      Un coup de genou cueille {corps} de bas en haut
      Trois coups d'affilée, tous au même endroit
      Le coude s'abat sur la nuque
      Une prise soulève le corps et le jette au sol
      Le poing trouve la tempe et tout vacille
      Un coup de pied fauche les jambes par derrière
      Les doigts se referment sur la gorge et serrent
      Le crochet part de la hanche et finit dans la mâchoire
      Le coup de tête brise le nez dans un bruit humide
      Une main plaque la tête contre le sol
      Le talon tombe de tout son poids sur {membre}`), mortel: lignes(`
      Deux mains se referment sur le cou et ne lâchent plus
      Un dernier coup de poing, et la nuque part en arrière
      La prise se resserre, puis un craquement
      La tête cogne la pierre, une fois de trop
      Les mains serrent encore, longtemps après le dernier geste
      Un coup à la gorge, bref, et l'air ne passe plus
      Le bras se glisse sous le menton et tire d'un coup sec
      Le poing frappe la tempe, une seule fois
      Les coups continuent jusqu'à ce que plus rien ne réponde
      Un coup de pied retourne la tête, un peu trop loin
      La prise plie l'échine jusqu'au point où elle cède
      Le corps percute le sol, tête la première
      Le genou pèse sur la gorge et n'en bouge plus
      Un crochet, puis le bruit de la tête contre la pierre
      Les deux poings s'abattent ensemble sur la nuque
      Une torsion rapide, comme on casse une branche`) },
    magie: { leger: lignes(`
      Une force invisible bouscule {corps}
      Un froid qui n'est pas de ce monde saisit {membre}
      L'air crépite et mord {membre}
      Une lueur court sur {corps} et laisse une marque noire
      Un frisson violet parcourt {membre}
      Le sort griffe {corps} sans laisser de trace visible
      Un poids étrange tombe sur {membre}
      L'ombre mord {membre} pendant un clin d'œil
      Un bourdonnement remplit la tête et fait plier {membre}
      Le sort dévie, mais son écho frappe {corps}
      Une odeur d'orage, puis une secousse dans {membre}
      Des étincelles froides s'accrochent à {membre}
      Un murmure inconnu paralyse {membre}
      Le monde se brouille autour, une seconde de trop
      Une main de brume pince {corps}
      Le sort se dissipe en route, mais il pique encore {membre}`), grave: lignes(`
      Le sort frappe {corps} et y reste, comme une main qui serre
      L'air se déchire et projette le corps au loin
      Une lumière malade s'enfonce dans {corps}
      Les veines noircissent d'un coup sur {membre}
      Le sort traverse la protection comme si elle n'existait pas
      Une ombre plonge dans {corps} et en ressort plus épaisse
      La lumière éclate à l'intérieur même de la poitrine
      Le sort soulève le corps, puis le laisse retomber
      Un givre noir se répand sur {corps}
      La voix du sort résonne dans le crâne et tout chavire
      Des griffes invisibles lacèrent {corps}
      Le sol se dérobe, le ciel aussi, et la douleur arrive des deux
      Un éclair sans bruit frappe {corps}
      Le sort tord {membre} sans que rien ne le touche
      Une brûlure glacée creuse {corps}
      Toute chaleur quitte {corps} d'un seul coup`), mortel: lignes(`
      Le sort se referme, et quelque chose s'éteint au fond des yeux
      La lueur traverse {corps} et emporte la vie avec elle
      Un mot, un silence, et le corps se vide de toute force
      L'air se plie autour du corps, puis se referme
      Le sort prononce un nom, et ce nom s'efface
      L'ombre s'allonge, se retourne et emporte ce qui la portait
      Une lumière noire sort par la bouche et les yeux
      Le cœur s'arrête, comme une main qu'on referme
      Le corps se fige, gris comme la pierre
      Quelque chose arrache le souffle et l'emmène ailleurs
      Le sort creuse {corps}, et il n'y a plus que du vide
      Un craquement dans l'air, et la vie passe par la fente
      Le froid monte jusqu'au cœur et s'y installe
      La lueur grandit, avale la silhouette, puis s'éteint avec elle
      Le temps semble hésiter, puis il reprend sans sa victime
      Un dernier mot dans une langue morte, et c'est fini`) },
    crocs: { leger: lignes(`
      Les crocs se plantent dans {membre} et lâchent aussitôt
      Les griffes laissent trois sillons sur {corps}
      La mâchoire claque et n'attrape que la peau
      Un coup de griffe ouvre {membre}
      Une griffe accroche {membre} et glisse
      Les dents claquent et pincent {membre}
      Un coup de patte déchire la peau sur {corps}
      Les crocs percent la protection et effleurent {membre}
      Une morsure rapide, lâchée aussitôt, marque {membre}
      Les griffes cherchent {corps} et ne trouvent qu'un bout de peau
      La mâchoire attrape {membre} de travers
      Un coup de dents au passage touche {membre}
      Quatre marques rouges apparaissent sur {corps}
      Les crocs glissent sur l'os et repartent
      La gueule happe {membre}, puis recule en grondant
      Une griffe reste un instant plantée dans {membre}`), grave: lignes(`
      Les crocs se referment sur {membre} et secouent
      Les griffes labourent {corps}
      La mâchoire arrache un morceau et recule
      Le poids de l'attaquant renverse tout, crocs en avant
      Les crocs s'enfoncent dans {corps} et tirent en arrière
      La mâchoire se verrouille sur {membre}
      Un bond, tout le poids en avant, et les griffes ouvrent {corps}
      Les crocs déchirent {membre} d'un coup de tête
      Les griffes passent sous la garde et fouillent {corps}
      La gueule se referme et broie {membre}
      Une morsure profonde, puis une seconde, plus profonde encore
      Les griffes s'ancrent dans {corps} et descendent
      La mâchoire traîne sa proie sur trois pas
      Les crocs traversent la protection et trouvent {corps}
      Un coup de patte fait tourner le corps sur lui-même
      Les dents raclent l'os et ne lâchent pas`), mortel: lignes(`
      Les crocs trouvent la gorge et ne la lâchent plus
      Les griffes ouvrent {corps} de part en part
      La mâchoire se referme sur la nuque, puis un craquement
      Les crocs arrachent, encore et encore
      La gueule se referme sur la tête, et le bruit suffit
      Les crocs secouent une dernière fois ce qui ne se défend plus
      Les griffes s'abattent ensemble et ouvrent {corps}
      La mâchoire trouve le cou et serre jusqu'au silence
      Un bond, un poids, et la gorge n'est déjà plus là
      Les crocs cherchent le cœur et le trouvent
      La mâchoire se ferme, tire, et emporte trop
      Les griffes clouent le corps au sol, les crocs font le reste
      Un coup de patte brise la nuque en passant
      Les dents se rejoignent à travers {corps}
      La curée commence avant la fin du dernier cri
      Une seule morsure, au bon endroit`) },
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
        un filet de sang, rien de plus
      un souffle entre les dents
      la main cherche la douleur, puis reprend l'arme
      un rire nerveux, sans joie
      un pas de côté, la garde remonte
      un regard vers le bas, puis droit devant
      la mâchoire se crispe, rien de plus
      un sifflement de douleur, et la colère qui suit
      les doigts se resserrent sur l'arme
      « C'est tout ? »
      une insulte, crachée plus que dite
      un pas chancelant, vite rattrapé
      les yeux se plissent, la garde se ferme
      la douleur attendra
      un grognement, et l'attaque reprend`),
      grave: lignes(`
        la garde s'effondre un instant
        un cri, et un genou à terre
        le sang coule entre les doigts
        le souffle se coupe net
        les jambes tremblent, mais tiennent encore
      le visage devient gris
      l'arme manque de tomber
      un mot commence et ne finit pas
      la garde descend, trop lourde à tenir
      un genou plie, puis se redresse par orgueil
      le regard cherche de l'aide
      une main se plaque sur la blessure et n'y suffit pas
      la bouche s'ouvre sans un son
      trois pas en arrière, dos contre le vide
      le prochain coup sera de trop
      la respiration devient un sifflement
      tout le corps tremble, l'arme reste levée
      un filet de sang au coin des lèvres
      les yeux s'écarquillent, enfin conscients du danger`),
      meurt: lignes(`
        le corps s'écroule d'un bloc
        le regard se vide avant même la chute
        un dernier souffle, et plus rien
        les genoux cèdent, puis le visage touche la terre
        une main cherche la blessure, puis retombe
      les doigts s'ouvrent un à un, l'arme glisse
      un nom murmuré, que personne n'entend
      le corps reste debout une seconde de trop, puis s'effondre
      les yeux restent ouverts, mais ne voient plus
      un pas, un autre, puis la chute
      la bouche forme un mot qui ne viendra pas
      la surprise reste figée sur le visage
      le silence se fait tout autour
      un genou, puis l'autre, puis plus rien
      la tête s'incline, comme pour dormir
      un soupir presque soulagé, et c'est fini
      les mains grattent la terre, puis se calment
      le corps bascule en arrière, bras ouverts
      l'arme touche le sol avant le corps`),
      inconscient: lignes(`
        les yeux se révulsent, le corps glisse au sol, mais il respire encore
        les jambes lâchent et tout devient noir
        la tête heurte le sol, plus un geste, juste un râle
        le corps s'affaisse contre ce qui l'arrête, sans connaissance
      les paupières battent, puis se ferment
      le corps tombe comme un sac, mais la poitrine se soulève encore
      l'arme tombe, et son porteur la suit, à peine vivant
      un dernier pas de travers, puis le noir
      les mots deviennent bouillie, puis silence, le souffle reste
      la chute est longue, le pouls est faible, mais il est là
      le corps se replie sur lui-même et ne répond plus
      la tête dodeline, les genoux lâchent, le souffle tient
      plus un geste, sauf une main qui tressaille
      le regard se perd, puis se retourne sous les paupières
      un gémissement, la joue contre le sol, puis rien
      tout s'éteint d'un coup, sauf la respiration`),
      renonce: lignes(`
        l'arme tombe, les deux mains se lèvent
        c'est assez : la fuite, en laissant l'arme derrière
        un genou à terre, et un seul mot : « Pitié. »
        le regard cherche la sortie, puis le corps recule en titubant
      « Assez ! », et l'arme glisse au sol
      les épaules tombent, le combat est fini
      un regard aux autres, puis la course vers le couvert
      les mains tremblent trop pour tenir encore l'arme
      « Je parlerai, je dirai tout ! »
      le dos tourné, sans même ramasser ses affaires
      à quatre pattes, puis debout, puis loin d'ici
      la garde s'ouvre, volontairement, et le regard se baisse
      « Pas pour ce prix-là », et le combat s'arrête
      le corps se roule en boule, les bras sur la tête
      un pas en arrière, un autre, puis la fuite
      l'arme est posée au sol, lentement, bien en vue`),
    },
    bete: {
      membre: ['l\'épaule', 'l\'échine', 'le cou'], corps: ['le flanc', 'le torse', 'le ventre', 'le dos'],
      leger: lignes(`
        un grondement, et le regard s'allume
        un bond de côté, sans fuir
        un cri bref, puis un pas en avant
        la créature secoue la tête, plus furieuse encore
      un feulement, et le corps se ramasse
      la créature lèche la plaie sans quitter la cible des yeux
      un recul, puis un cercle lent autour de sa proie
      le poil se hérisse sur tout le dos
      un claquement de mâchoires en réponse
      la créature piétine le sol, prête à charger
      un cri rauque, plus de rage que de douleur
      la queue fouette l'air
      un frisson court sur le dos, et rien d'autre
      la tête se tourne, lentement, vers le coupable
      un souffle bruyant, les pattes s'écartent
      la créature hésite, puis avance quand même`),
      grave: lignes(`
        un hurlement, et la créature recule en boitant
        tout le corps se dérobe un instant
        le sang goutte à chaque pas
        les mâchoires claquent dans le vide
      une patte traîne maintenant derrière
      un cri qui fait taire tout le reste
      la créature tourne sur elle-même, affolée
      le souffle devient court et rauque
      la créature tombe, se relève, retombe presque
      les yeux roulent, blancs de douleur
      une traînée de sang marque chaque pas
      la créature frappe au hasard, aveuglée
      un long gémissement, presque humain
      le corps se plaque au sol, toujours menaçant
      la créature recule jusqu'à ne plus avoir de place
      la rage tient encore debout ce que la force ne tient plus`),
      meurt: lignes(`
        la créature roule au sol et ne se relève pas
        les membres battent encore l'air, puis s'arrêtent
        un dernier grondement s'éteint dans la gorge
        la masse s'effondre et soulève la poussière
      la créature fait encore trois pas, puis s'arrête pour toujours
      un spasme, un autre, puis l'immobilité
      la tête retombe avec un bruit sourd
      le grand corps se couche, presque doucement
      les griffes creusent la terre une dernière fois
      l'œil se voile, le souffle s'arrête
      un râle, une secousse, puis le silence
      la créature s'écroule sur place, comme coupée de ses fils
      les flancs se soulèvent, retombent, et ne se soulèvent plus
      le cri s'arrête au milieu
      la créature glisse au sol et n'essaie plus de se lever
      tout ce poids tombe d'un coup, et le sol tremble`),
      inconscient: lignes(`
        la créature s'écroule sur le côté, les flancs à peine soulevés
        les membres lâchent, un râle, plus un geste
        la tête retombe, les yeux restent mi-clos
      la créature chancelle, se couche et ne bouge plus, le souffle court
      les yeux se ferment, mais les flancs battent encore
      le corps s'affaisse, une patte tressaille toujours
      un grognement qui s'étire, puis le sommeil des assommés
      la créature tombe de côté et reste là, vivante
      les mâchoires se relâchent, le souffle soulève la poussière
      plus de force, plus de rage, juste une respiration
      la créature s'étale de tout son long, sonnée`),
      renonce: lignes(`
        la créature gémit et détale sans se retourner
        la créature baisse la tête, recule, puis disparaît
        un dernier grondement, et la créature abandonne sa proie
      la créature lâche prise et file ventre à terre
      un dernier regard, puis les fourrés se referment
      la créature recule sans tourner le dos, puis s'évanouit au loin
      un cri plaintif, et la fuite
      la faim ne vaut pas ce prix, la créature s'en va
      la créature se couche, ventre exposé, et ne menace plus
      elle boite vers l'ombre la plus proche
      la créature fuit en renversant tout sur son passage`),
    },
    mort: {
      membre: ['un bras sec', 'l\'épaule', 'une main décharnée'], corps: ['la cage thoracique', 'le torse', 'le flanc'],
      leger: lignes(`
        aucun cri, pas même un regard
        un éclat tombe, la marche continue
        rien ne saigne, rien ne ralentit
      la tête pivote, sans hâte, vers l'origine du coup
      un peu de poussière tombe, et c'est tout
      le trou reste là, sec et vide
      la créature ne semble même pas l'avoir senti
      un os claque, puis se remet en place
      le pas ne change pas de rythme
      un grincement, comme une vieille porte
      la bouche s'ouvre sur un rire sans souffle
      un lambeau se détache et tombe derrière
      les orbites restent fixées droit devant`),
      grave: lignes(`
        le corps se tord, puis se redresse de travers
        un morceau se détache et tombe, sans un bruit
        la créature vacille, comme si elle oubliait comment tenir debout
      un membre pend, retenu par presque rien
      la créature perd l'équilibre et repart à quatre pattes
      les os se dispersent, puis hésitent à se rassembler
      le crâne penche, trop loin, et la marche continue
      la créature regarde le trou béant, sans comprendre
      quelque chose de noir et de sec s'écoule
      la mâchoire tombe, le reste avance encore
      un craquement court de haut en bas
      la créature s'arrête, comme si l'ordre d'avancer avait faibli
      une odeur de tombe ouverte se répand`),
      meurt: lignes(`
        ce qui tenait ce corps le lâche, et tout retombe
        la créature se fige, puis s'éparpille au sol
        un long soupir, et la lueur s'éteint
      les os tombent un à un, comme un collier rompu
      la poussière retourne à la poussière
      le corps se souvient enfin qu'il était mort
      la créature s'écroule en un tas sans forme
      les orbites se vident de leur lueur
      un murmure, peut-être un merci, puis plus rien
      le crâne roule plus loin et s'arrête
      ce qui marchait se couche, cette fois pour de bon
      la créature se défait, morceau par morceau
      le silence revient, avec une odeur de vieille terre`),
      inconscient: lignes(`
        la créature s'immobilise, vidée, mais quelque chose y remue encore
        le corps tombe et ne bouge plus, pour l'instant
      la créature s'effondre, mais un doigt gratte encore le sol
      tout retombe, sauf une lueur au fond des orbites
      le corps se disloque, sans vraiment finir
      la créature reste à genoux, éteinte, en attente
      plus un geste, mais rien ne dit que c'est terminé
      les os s'éparpillent, et tremblent encore un peu`),
      renonce: lignes(`
        la créature recule dans l'ombre et s'y efface
        elle s'arrête, tourne la tête vers un appel lointain, puis s'en va
      la créature se détourne, comme si on l'appelait
      elle s'enfonce dans la terre, sans un regard
      la lueur faiblit, et la créature repart d'où elle vient
      elle se fige, puis marche lentement vers l'obscurité
      la créature oublie sa proie et s'éloigne
      elle se couche là où elle est et redevient un simple corps`),
    },
  };

  // L'adversaire attaque : ce qui arrive à sa cible.
  const ATTAQUES = {
    touche: lignes(`
      Le coup passe la garde : la cible recule, le souffle coupé.
      Le coup porte en plein : le goût du sang monte aux lèvres.
      L'attaque trouve la faille : la douleur arrive une seconde plus tard.
      Trop tard pour bouger : le choc fait tourner la tête.
      Le coup touche, et le sol se rapproche dangereusement.
      Le coup passe là où personne ne l'attendait.
      Une douleur vive, puis les jambes qui hésitent.
      L'attaque porte : un cri échappe, impossible à retenir.
      La garde arrive trop tard, et le corps paie.
      Le monde se réduit à un point de douleur.
      Un pas en arrière, un autre : tenir debout devient un effort.
      Le coup touche, et le silence se fait un instant.
      L'impact arrache un gémissement et un peu d'assurance.
      Ça touche, et ça fait mal bien plus loin que la peau.
      Le choc fait lâcher un mot qu'on ne répète pas.`),
    esquive: lignes(`
      Un pas de côté au dernier instant : le coup fend l'air.
      Une roulade dans la poussière : l'attaque passe juste au-dessus.
      Le coup siffle à un cheveu du visage, sans rien toucher.
      Le corps plonge avant la tête : l'attaque frappe le vide.
      Le coup passe si près que l'air fouette la peau.
      Un saut en arrière, les talons au bord du vide.
      Le corps se tord, et l'attaque ne trouve que l'ombre.
      Trop lent : l'attaque arrive là où il n'y a plus personne.
      Une glissade, un genou au sol, et le danger est passé.
      Un réflexe, rien de plus, et c'est bien assez.
      L'attaque emporte un bout d'étoffe, et rien d'autre.
      Le coup frappe le sol, là où se tenait la cible.
      Un demi-tour sur place, et l'attaque se perd.
      La chance, ou l'habitude : le coup manque de peu.`),
    pare: lignes(`
      Le coup s'écrase sur la garde : les bras tremblent, mais tiennent.
      Un choc, une gerbe d'éclats : l'attaque est déviée.
      La parade arrive juste à temps, dans un fracas.
      Le coup glisse sur la défense et finit dans le sol.
      Le choc remonte jusqu'à l'épaule, mais la garde ne cède pas.
      Les deux forces se bloquent, face contre face.
      L'attaque bute, dérape et s'éteint.
      Un coup sec sur la garde, et un pas gagné.
      La défense gémit, mais elle tient.
      Le coup est rabattu vers le sol, d'un geste sûr.
      Un fracas, puis le silence : personne n'est touché.
      La parade renvoie l'attaque d'où elle vient.
      Le coup se brise sur la défense comme une vague.
      Les pieds glissent en arrière, la garde reste en place.`),
    peur: lignes(`
      Le froid monte dans le dos : les mains ne répondent plus tout à fait.
      Un instant, plus rien n'existe que cette chose, et l'envie de fuir.
      La gorge se serre : aucun cri ne sort.
      Les jambes pèsent soudain le poids de la pierre.
      Le cœur cogne si fort qu'il couvre tout le reste.
      Un souvenir d'enfance remonte, le pire de tous.
      Les doigts s'ouvrent malgré eux.
      La vue se rétrécit, et la chose en occupe le centre.
      Un pas en arrière, sans l'avoir décidé.
      La bouche devient sèche, les pensées se bousculent.
      Le courage s'éteint, comme une bougie qu'on pince.
      Tout le corps supplie de partir.
      Un tremblement monte des genoux et ne s'arrête plus.`),
    calme: lignes(`
      La peur monte, puis passe : le regard tient bon.
      Un frisson, une respiration, et la peur retombe.
      Le cœur s'emballe, mais les pieds ne bougent pas.
      La peur est là, elle attendra son tour.
      Les dents se serrent, la main se raffermit.
      Un regard à ses compagnons, et le courage revient.
      La peur frappe à la porte : personne n'ouvre.
      Un pas en avant, justement parce que tout dit de reculer.
      La chose impressionne, mais elle ne gagne pas.
      Une prière, un juron, et l'esprit reste clair.`),
  };

  // L'attaque d'un adversaire selon sa nature ; sans phrase propre, celles d'ATTAQUES servent.
  const NATURES = {
    lame: { touche: lignes(`
      La lame passe la garde et ouvre une longue entaille.
      Le tranchant mord la chair, et le sang coule aussitôt.
      Un éclair d'acier, puis la brûlure de la coupure.
      Le fil de la lame passe, et la manche s'ouvre avec la peau.
      Une ligne rouge apparaît, d'abord fine, puis plus large.
      La lame descend, et la garde n'est plus au bon endroit.
      L'acier froid, puis la chaleur du sang.
      Un revers inattendu entaille la cuisse.
      La lame ressort et laisse le bras engourdi.
      Le tranchant racle la protection et trouve un passage.
      Un coup de taille ouvre le flanc et coupe le souffle.`), esquive: lignes(`
      La lame fend l'air à hauteur de gorge, un pas trop loin.
      Un pas en arrière, et l'acier ne coupe que le vent.
      La lame emporte une mèche de cheveux.
      Le tranchant se plante dans le sol, une main trop à gauche.
      Le corps plonge sous la lame et se redresse derrière.`), pare: lignes(`
      L'acier crisse contre la garde et glisse de côté.
      Une gerbe d'étincelles, et la lame repart.
      La lame s'arrête à une main du visage.
      Le tranchant mord le bouclier et y reste un instant coincé.
      Deux coups secs, deux parades.`) },
    pointe: { touche: lignes(`
      La pointe s'enfonce et ressort, rouge.
      L'estoc trouve la faille : un trou net, une douleur profonde.
      La pointe perce, et le souffle se bloque.
      La pointe entre d'un doigt, et c'est déjà trop.
      Un coup droit, trop rapide pour l'œil, perce l'épaule.
      La pointe glisse entre deux protections.
      Une piqûre brûlante au flanc, et l'air manque.
      La pointe ressort avec un bruit que personne n'aime.
      L'estoc cloue l'élan et perce la cuisse.
      La pointe fouille la garde et trouve la chair.
      Un trou net, et le sang qui suit une seconde après.`), esquive: lignes(`
      La pointe passe entre le bras et le corps, sans rien toucher.
      Un quart de tour, et l'estoc file dans le vide.
      La pointe s'arrête à un doigt du ventre, à bout de course.
      Le corps se plie, et la pointe passe au-dessus.
      L'estoc perce la cape, et seulement la cape.`), pare: lignes(`
      La pointe dérape sur le bouclier et part de côté.
      Un revers écarte la pointe au dernier moment.
      La pointe se plante dans la défense et n'ira pas plus loin.
      La main rabat l'estoc vers le sol.
      La pointe crisse sur le métal, sans trouver de passage.`) },
    choc: { touche: lignes(`
      Le choc résonne jusque dans les dents.
      Un craquement sourd, et le bras ne répond plus tout à fait.
      L'impact vide les poumons et fait plier les genoux.
      Le coup soulève presque du sol.
      Les côtes chantent, et ce n'est pas une belle chanson.
      L'impact jette à terre, la bouche pleine de poussière.
      Le coup s'écrase sur l'épaule, et le bras retombe.
      Un choc à la hanche, et la jambe refuse de suivre.
      Le coup résonne dans le crâne comme une cloche.
      Tout devient blanc, puis tout revient, avec la douleur.
      La protection se tord, et ce qu'il y a dessous aussi.`), esquive: lignes(`
      Le coup s'abat et creuse le sol, une main plus loin.
      L'air vibre au passage, et c'est tout.
      Un bond de côté, et l'impact fait voler la terre.
      Le coup passe au-dessus de la tête avec un bruit de vent.
      Trop lourd, trop lent : la cible est déjà ailleurs.`), pare: lignes(`
      Le bouclier gémit, les genoux aussi, mais tout tient.
      Le choc fait reculer de deux pas, garde levée.
      L'impact engourdit le bras, sans passer.
      Le coup dévie et finit sa course dans le sol.
      Un fracas énorme, et la défense est toujours là.`) },
    poings: { touche: lignes(`
      Le coup cueille la mâchoire, et le décor bascule.
      Un coup au ventre, et l'air s'en va.
      La prise se resserre : chaque mouvement fait plus mal.
      Le poing trouve le nez, et les yeux se remplissent de larmes.
      Une main se referme sur la gorge et serre.
      Un coup de genou plie le corps en deux.
      Un coup de tête, et des étoiles en plein jour.
      Le coup à l'oreille fait siffler le monde entier.
      Une prise, une chute, et le sol qui frappe à son tour.
      Des coups courts et vicieux, tous dans les côtes.
      Le bras se tord dans le dos, un peu plus à chaque souffle.`), esquive: lignes(`
      Le poing passe devant le nez, dans un courant d'air.
      Les mains se referment sur le vide.
      Un pas de côté, et l'élan emporte l'attaquant.
      La tête s'incline, le poing passe.
      La prise glisse, et la cible s'échappe.`), pare: lignes(`
      L'avant-bras bloque le coup, avec un bruit mat.
      Les mains sont repoussées avant de trouver prise.
      Le poing s'écrase sur la garde, et ça fait plus mal au poing.
      Un coup d'épaule brise la prise.
      Le coup est attrapé au vol et rejeté.`) },
    tir: { touche: lignes(`
      Un sifflement, puis le trait vibre, planté dans la chair.
      Le projectile frappe avant même le bruit.
      Le trait déchire l'épaule et y reste.
      Le trait se plante dans la cuisse, et la jambe se dérobe.
      Une brûlure à l'épaule, puis la vue du bois qui dépasse.
      Le trait entre par le côté, là où personne ne regardait.
      L'impact fait tourner sur place.
      Le trait perce la main qui se levait.
      Un choc mat dans le dos, et le souffle qui s'arrête.
      Le trait traverse la protection et s'arrête juste après.
      Le projectile entaille la tempe, et le sang coule dans l'œil.`), esquive: lignes(`
      Un sifflement tout près de l'oreille, et le trait se perd derrière.
      Un pas de côté : le trait se plante là où battait le cœur.
      Le trait se plante dans le sol, entre les deux pieds.
      Un plongeon derrière l'abri, et le trait frappe la pierre.
      Le trait emporte un bout de capuche.
      La tête se baisse, et le trait passe.
      Le trait vibre dans le bois, à une main du visage.`), pare: lignes(`
      Le trait claque contre le bouclier et y reste planté.
      Le projectile ricoche sur la défense.
      Le bouclier se lève à temps, et la pointe ressort de l'autre côté.
      Le trait se brise contre la garde.
      Le trait se perd dans l'épaisseur du cuir.
      Un geste du bras, et le trait dévie.
      Le projectile sonne sur le métal et retombe.`) },
    feu: { touche: lignes(`
      Les flammes accrochent les vêtements : ça sent le cuir brûlé.
      Une vague de chaleur, puis la peau qui cloque.
      Le feu lèche le visage et coupe le souffle.
      Les flammes s'enroulent autour du bras et mordent.
      Une odeur de cheveux brûlés, puis la douleur.
      Le feu colle, et le frapper ne suffit pas.
      La chaleur ferme les yeux de force.
      Une vague ardente jette au sol.
      Les braises passent sous le col et descendent.
      Le souffle brûlant remplit la gorge.
      La peau tire, rougit, puis hurle.`), esquive: lignes(`
      Une roulade, et les flammes passent au-dessus.
      La chaleur roussit les cheveux, mais le feu manque sa proie.
      Le feu lèche le sol, là où se tenait la cible.
      Un saut à travers la fumée, et de l'air frais derrière.
      Les flammes se referment sur du vide.
      Un mur de chaleur, puis la fraîcheur du sol.
      La cape fume, celui qui la porte n'a rien.`), pare: lignes(`
      Les flammes s'écrasent sur le bouclier et retombent en étincelles.
      Un manteau rabattu à temps étouffe le feu.
      Le bouclier rougit, mais il protège.
      Les flammes se partagent en deux autour de la garde.
      Le cuir noircit, la peau reste intacte.
      La gerbe de feu éclate contre la défense.
      Un pan de tissu mouillé avale les flammes.`) },
    magie: { touche: lignes(`
      Le sort frappe sans bruit : un froid descend jusqu'aux os.
      Une main invisible serre la poitrine.
      Les oreilles sifflent, la vue se brouille, et la douleur vient de l'intérieur.
      Le sort entre par les yeux et brûle derrière.
      Un mot résonne dans la tête, et les genoux plient.
      L'ombre s'accroche aux chevilles et remonte.
      Le sang semble geler dans les veines.
      La douleur arrive sans blessure, et c'est pire.
      Un battement de cœur manque, puis un autre.
      Des voix murmurent toutes ensemble, trop près.
      La force s'écoule par les doigts, comme de l'eau.`), esquive: lignes(`
      Le sort passe tout près : les poils se dressent, rien de plus.
      L'air se tord là où se tenait la cible, une seconde trop tard.
      Le sort frappe l'ombre et manque le corps.
      La lueur passe et va mourir contre la pierre.
      Un pas hors du cercle, juste avant qu'il se ferme.
      Le sort cherche sa cible et ne la trouve pas.
      L'air crépite dans le dos, trop tard.`), pare: lignes(`
      Le sort se brise sur la défense dans un éclat de lumière.
      La volonté tient bon : le sort s'effiloche.
      Le sort heurte une volonté plus dure que lui.
      La lueur s'écrase et coule comme de la pluie.
      Un mot murmuré, et le sort se défait.
      Le sort glisse sur la peau sans y entrer.
      La tête bourdonne, mais l'esprit reste entier.`) },
    crocs: { touche: lignes(`
      Les crocs se referment et secouent avant de lâcher.
      Les griffes laissent trois sillons brûlants.
      La mâchoire broie, et une haleine tiède monte au visage.
      La mâchoire attrape l'avant-bras et tire.
      Les crocs percent le cuir et trouvent la peau.
      Un poids s'abat, et les griffes cherchent le visage.
      La morsure est brève, la brûlure ne l'est pas.
      Les griffes accrochent le dos et descendent.
      La gueule se referme sur le mollet et ne veut plus l'ouvrir.
      Un coup de patte envoie au sol, l'épaule en feu.
      Les dents claquent, et cette fois elles tiennent quelque chose.`), esquive: lignes(`
      La mâchoire claque dans le vide, à un doigt de la peau.
      Un bond en arrière : les griffes ne prennent que l'air.
      La gueule se referme sur un pan de manteau.
      Une roulade, et la créature atterrit à côté.
      Les griffes rayent la pierre, là où était la jambe.
      L'haleine chaude passe sur la nuque, et rien d'autre.
      Le bond est trop long, la proie est déjà debout.`), pare: lignes(`
      Les crocs raclent la défense et glissent.
      Les griffes s'accrochent au bouclier, puis lâchent prise.
      La mâchoire se referme sur le bouclier et le secoue.
      Les griffes crissent sur le métal.
      Un coup de garde sur le museau, et la gueule recule.
      Les crocs mordent le bois et y laissent leur marque.
      Le bras tendu tient la gueule à distance.`) },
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
    // Quand tout a servi, on reprend parmi les plus anciennes : jamais la même phrase deux fois de suite.
    let l = liste.filter((x) => !vus.includes(x));
    if (!l.length) l = liste.slice().sort((a, b) => vus.lastIndexOf(a) - vus.lastIndexOf(b)).slice(0, Math.ceil(liste.length / 2));
    const x = l[Math.floor(Math.random() * l.length)];
    vus.push(x); if (vus.length > 600) vus.shift();
    return x;
  }
  // Un choc, un sort ou une flamme ne font pas couler le sang.
  const reaction = (s, quoi, arme) => (['choc', 'poings', 'feu', 'magie'].includes(arme) ? SORTES[s][quoi].filter((t) => !/sang|blessure/.test(t)) : SORTES[s][quoi]);
  // Au contact, une esquive ou une parade générale convient aussi ; pas pour un tir, un feu ou un sort.
  const possibles = (issue, arme) => { const n = NATURES[arme]; return !n ? ATTAQUES[issue] : issue === 'touche' || ['tir', 'feu', 'magie'].includes(arme) ? n[issue] : n[issue].concat(ATTAQUES[issue]); };
  const maj = (t) => t.replace(/^./, (c) => c.toUpperCase());
  const poser = (t, s) => t.replace(/\{(membre|corps)\}/g, (_, k) => SORTES[s][k][Math.floor(Math.random() * SORTES[s][k].length)]);

  racine.Recits = {
    ARMES, FINS, ISSUES, sorte, nature,
    coup: (s, arme, grave, vus) => { const g = grave ? 'grave' : 'leger'; return poser(tirer(CAUSES[arme][g], vus), s) + ' : ' + tirer(reaction(s, g, arme), vus).replace(/([^.»])$/, '$1.'); },
    horsCombat: (s, arme, fin, vus) => maj(poser(tirer(CAUSES[arme][{ meurt: 'mortel', inconscient: 'grave', renonce: 'leger' }[fin]], vus), s)) + '. ' + maj(tirer(reaction(s, fin, arme), vus)).replace(/([^.»])$/, '$1.'),
    attaque: (issue, peur, arme, vus) => tirer(peur ? ATTAQUES[issue === 'touche' ? 'peur' : 'calme'] : possibles(issue, arme), vus),
    tout: { CAUSES, SORTES, ATTAQUES, NATURES }, // pour les tests
  };
})(typeof window === 'undefined' ? globalThis : window);
