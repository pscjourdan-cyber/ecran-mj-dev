// Écran du MJ · Phrases à raconter en combat : un coup reçu, un PNJ hors combat, l'attaque d'un adversaire. Tout marche hors ligne.
// Textes inventés pour l'appli : rien ne vient des livres ni de la campagne. Aucun nom, aucun accord : chaque phrase va à tout le monde.
(function (racine) {
  'use strict';
  const lignes = (s) => s.trim().split('\n').map((l) => l.trim()).filter(Boolean);
  const plat = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const ARMES = { lame: 'Lame', pointe: 'Pointe', choc: 'Choc', poings: 'Poings', tir: 'Tir', feu: 'Feu', magie: 'Magie', crocs: 'Crocs' };
  const FINS = { meurt: 'Meurt', inconscient: 'Inconscient', renonce: 'Renonce' };
  const ISSUES = { touche: 'Touché', esquive: 'Esquivé', pare: 'Paré' };

  // Le ton : des phrases entières, à dire à table. C'est le joueur qui frappe (« ta lame ») ou qui reçoit (« tu »), la réaction est courte,
  // une touche d'humour sec sur un coup léger, jamais sur une mort. Le « tu » ne porte aucun accord.
  // Ce que fait chaque nature d'attaque : léger, grave, ou mortel. {membre} et {corps} dépendent de qui reçoit.
  const CAUSES = {
    lame: { leger: lignes(`
      Ta lame ouvre {membre}, à peine plus loin que le tissu
      Ta lame cherchait mieux, mais elle trouve {membre}
      Le tranchant glisse sur la garde et finit sa course dans {membre}
      Tu tailles large, et la lame n'attrape que {membre} au passage
      Ta lame entaille {corps} sur une largeur de main
      La protection arrête presque tout, sauf un doigt de lame dans {membre}
      Le plat de ta lame claque d'abord, puis le tranchant entaille {membre}
      Ta lame emporte un morceau de sangle et un peu de ce qu'il y avait dessous
      Tu frappes de biais, et ta lame rase {corps} jusqu'à trouver la peau
      Ta lame rebondit sur une boucle de métal et retombe sur {membre}
      Le coup part trop court, mais ta lame est assez longue pour {membre}
      Ta lame accroche {membre} en revenant, alors que le coup semblait manqué
      Le tranchant passe sous la garde et laisse un trait bien droit sur {corps}
      Ta lame fend le cuir, hésite, puis fend un peu {membre}
      Tu retiens ton pas, pas ta lame, qui coupe {membre}
      Une couture lâche, puis une deuxième, et ta lame touche enfin {membre}`), grave: lignes(`
      Ta lame entre dans {membre} et il faut tirer deux fois pour la reprendre
      Tu frappes de haut en bas, et la lame ne s'arrête que sur l'os
      Ta lame passe sous la garde et ouvre {corps} d'un bord à l'autre
      Le premier coup fait sauter la protection, le second fait le reste
      Ta lame revient par où elle est passée, un peu plus profond
      Le tranchant racle l'os avec le bruit d'un couteau sur une assiette
      Tu mets tout ton poids dans le coup, et ta lame ouvre {corps}
      La garde se lève trop haut, et ta lame passe dessous pour prendre {corps}
      Ta lame descend de l'épaule jusqu'à la hanche sans rencontrer de boucle
      Tu fais semblant de viser la tête, et ta lame ouvre {membre}
      La lame entre de trois doigts dans {membre}, tourne un peu, puis ressort
      Le cuir s'ouvre, la doublure s'ouvre, et {corps} avec
      Tu coupes la sangle, la protection tombe, et ta lame suit le même chemin
      Ta lame se plante dans {membre} et y reste le temps d'une respiration
      Deux coups croisés, et le second trouve {corps} sans rien devant
      Le tranchant prend {membre} par derrière, là où personne ne met de cuir`), mortel: lignes(`
      Ta lame entre à la base du cou et descend jusqu'à la poitrine
      Tu frappes une fois, à deux mains, et la lame traverse {corps}
      Ta lame trouve la gorge pendant que la garde se lève encore
      La garde pare le premier coup, mais pas le second, qui ouvre {corps}
      Ta lame entre sous le bras et n'en ressort que de l'autre côté
      Le tranchant passe d'une oreille à l'autre, sans un bruit
      Ta lame s'enfonce si loin dans {corps} qu'il faut y mettre le pied pour la reprendre
      La nuque se découvre un instant, et ta lame descend à ce moment-là
      Tu fais un pas en avant, et la lame entre toute seule dans {corps}
      Ta lame remonte du ventre jusqu'aux côtes, lentement, parce que ça résiste
      Ta lame coupe la sangle du casque et ce qu'il y a juste en dessous
      Un pas de travers suffit, et ta lame ouvre {corps} de haut en bas
      Le tranchant se plante entre le cou et l'épaule et n'en bouge plus
      La lame ressort de {corps} plus sombre qu'elle n'y est entrée
      Ta lame dévie sur la garde, remonte, et finit sous le menton
      Tu frappes au même endroit pour la troisième fois, et cette fois la lame traverse`) },
    pointe: { leger: lignes(`
      Ta pointe pique {membre} et ressort aussitôt
      La pointe entre d'un doigt dans {membre}, ce qui n'est pas grand-chose, sauf pour le doigt en question
      La pointe glisse sur la protection et finit dans {membre}
      Tu piques bas, la garde descend, et la pointe touche quand même {membre}
      Ta pointe reste coincée dans le cuir, juste après avoir trouvé {membre}
      La pointe fait un petit trou bien rond dans {membre}
      Tu allonges le bras, encore un peu, et la pointe touche {corps}
      La pointe manque {corps} et se rattrape sur {membre}
      Ta pointe passe entre deux anneaux et s'arrête juste derrière
      La pointe déchire {membre} en ressortant, plus qu'en entrant
      Tu piques deux fois, et une des deux trouve {membre}
      La pointe tape l'os, dévie, et laisse une rayure sur {corps}
      Ta pointe perce une poche, puis {corps}, mais surtout la poche
      L'élan manque, et la pointe entre à peine dans {membre}
      La pointe cloue un pan de tissu contre {membre}
      Ta pointe accroche {membre} au moment où tu la retires`), grave: lignes(`
      Ta pointe entre dans {membre} et ressort derrière
      La pointe trouve le trou de la boucle et s'enfonce dans {corps}
      Tu pousses des deux mains, et la pointe entre dans {corps} jusqu'à ce que ça bloque
      La pointe passe sous le bras, là où le cuir s'arrête
      Ta pointe se plante dans {membre}, et tu dois tourner pour la reprendre
      La pointe glisse sur une côte et continue à l'intérieur
      Tu piques au moment du pas en avant, et l'adversaire fait la moitié du travail
      La pointe perce la protection, la doublure, puis {corps}, dans cet ordre
      Ta pointe cloue {membre} contre le flanc
      La pointe entre dans {corps} avec un bruit mouillé
      Tu retires la pointe, et le trou dans {corps} semble plus grand que l'arme
      La pointe s'enfonce de la longueur d'une main dans {corps}
      Ta pointe ouvre {membre} jusqu'à l'os et reste coincée contre lui
      La garde couvre la tête, et la pointe entre donc dans {corps}
      Tu vises juste au-dessus de la ceinture, et la pointe y va tout droit
      La pointe entre une première fois dans {membre}, puis une deuxième un peu plus haut`), mortel: lignes(`
      Ta pointe entre sous les côtes et remonte
      La pointe traverse la gorge et ressort sur la nuque
      Tu pousses jusqu'à la garde, et la pointe ressort dans le dos
      La pointe entre dans la poitrine, et tu sens deux battements remonter dans le manche
      Ta pointe passe entre deux côtes, à gauche
      La garde s'ouvre pour frapper, et la pointe entre à ce moment-là dans {corps}
      La pointe entre par l'œil et s'arrête contre l'os, au fond
      Tu piques bas, puis haut, et la seconde fois la pointe traverse {corps}
      La pointe cloue le corps contre ce qui se trouve derrière
      Tu retires la pointe, et il ne reste plus rien pour tenir le corps debout
      La pointe entre sous le menton et va jusqu'où elle peut
      Ta pointe s'enfonce dans {corps}, et tout le poids de l'adversaire vient dessus
      La pointe glisse sur la protection, trouve le cou, et n'en cherche pas davantage
      L'arme entre dans {corps} et reste plantée quand tu lâches le manche
      La pointe perce {corps} de part en part, sans presque ralentir
      Tu piques une seule fois, au bon endroit, et la pointe ressort toute noire`) },
    choc: { leger: lignes(`
      Ton coup tombe sur {membre} avec un bruit de viande qu'on attendrit
      Le coup rebondit sur la garde et finit sur {membre}
      Ton arme cogne {corps}, et les dents claquent
      Le coup laisse une bosse dans la protection et une autre dans {membre}
      Ton coup manque la tête, mais {membre} se trouvait sur le chemin
      Le choc repousse l'adversaire de deux pas, talons plantés dans la terre
      Ton arme touche {membre} de travers, avec le manche plus qu'avec le bout
      Le choc engourdit {membre} jusqu'au bout
      Tu frappes la garde, et c'est la garde qui frappe {corps}
      Le coup tombe sur {membre}, et la marque sera belle demain
      Ton arme tape {corps}, sans élan, mais avec son poids
      Une boucle saute, roule par terre, et le coup finit dans {corps}
      Le choc fait tourner l'adversaire d'un quart de tour
      Ton coup écrase le bord de la protection contre {membre}
      Le coup sonne creux sur {corps}
      Le bout de ton arme touche {membre}, juste le bout`), grave: lignes(`
      Ton coup tombe sur {membre}, et quelque chose craque dessous
      Le choc enfonce la protection dans {corps}, et elle garde la forme
      Ton arme prend {corps} de côté, et les pieds quittent le sol
      Le coup plie {membre} dans un sens qui n'est pas prévu
      Tu frappes la tête, et le casque fait presque un tour complet
      Ton arme écrase {membre} contre {corps}
      Le choc vide les poumons d'un seul coup
      Tu frappes deux fois au même endroit, et la deuxième fois le bruit a changé
      Le coup fauche les deux jambes en même temps
      Ton arme tombe de haut sur {membre}, qui ne remonte pas
      Le choc fait sauter deux dents, dont une roule jusqu'à tes pieds
      Ton coup passe à travers la garde et continue jusque dans {corps}
      Le choc envoie l'adversaire trois pas plus loin, sur le dos
      Un craquement sec répond à ton coup, et il ne vient pas de ton arme
      Le coup défonce {corps}, et la protection reste coincée dedans
      Ton arme remonte sous le menton et fait claquer la mâchoire`), mortel: lignes(`
      Ton arme tombe sur le crâne, et le crâne cède
      Le coup casse la nuque avec un bruit de branche
      Le choc enfonce la poitrine, qui ne se regonfle pas
      Ton coup prend la tempe, et la tête part bien plus loin que le reste
      Le coup enfonce {corps} de la profondeur d'un poing
      Tu frappes à deux mains, de haut en bas, et le casque ne sert à rien
      Ton arme brise la garde, puis l'épaule, puis la tête
      Le choc jette le corps contre ce qui se trouve derrière, et il y reste un moment
      Tu relèves ton arme, mais le second coup n'est plus nécessaire
      Ton coup atteint la nuque pendant que l'adversaire se penche
      Le choc brise le dos, et les jambes s'arrêtent avant le reste
      Ton arme s'enfonce dans {corps} et tu la reprends avec difficulté
      Le casque se plie sous le coup, avec ce qu'il y a dedans
      Le premier coup met à genoux, le second tombe sur la tête
      Ton coup écrase la gorge, et l'air ne passe plus
      Le choc retourne la tête presque entièrement`) },
    poings: { leger: lignes(`
      Ton poing trouve {membre}, faute de mieux
      Tu frappes la garde, tu te fais mal, et {membre} aussi
      Une gifle part, franche, et laisse la marque des cinq doigts
      Ton coude touche {membre} au passage
      Ton genou monte et n'attrape que {corps}, sans élan
      Tu pousses des deux mains, et l'adversaire recule en battant des bras
      Ton front rencontre le nez d'en face, un peu trop doucement
      Ton talon écrase un pied, avec application
      Ton poing glisse sur la joue et finit sur l'oreille
      Tu attrapes {membre}, tu tords, et ça t'échappe
      Ton coup d'épaule cogne {corps} et déplace tout le monde d'un pas
      Ton poing s'écrase sur {corps}, et tes phalanges s'en souviendront aussi
      Tu tires par le col et tu frappes ce qui vient
      Ton pied touche {membre}, ce qui n'était pas la cible
      Deux coups rapides, un dans le vide, un dans {corps}
      Tes doigts s'enfoncent dans {membre} et serrent`), grave: lignes(`
      Ton poing entre dans {corps} et en chasse tout l'air
      Ton front casse le nez d'en face, et le bruit est très net
      Tu tords {membre} jusqu'à ce que ça craque
      Ton genou monte dans {corps} pendant que tu tiens la tête
      Ton poing prend la mâchoire, qui se décale
      Tu soulèves l'adversaire, et le sol fait le reste
      Trois coups tombent au même endroit, sans se presser
      Tes mains trouvent la gorge et serrent
      Ton coude descend sur la nuque offerte
      Ton talon tombe de tout ton poids sur {membre}
      Tu attrapes la tête et tu la présentes au sol
      Ton crochet prend la tempe, et les yeux ne regardent plus au même endroit
      Ton coup de pied arrive derrière le genou, puis un autre dans {corps}
      Tu tiens d'une main, tu frappes de l'autre, et tu ne lâches pas
      Ton poing frappe sous l'oreille, et tout le corps penche
      Ton épaule enfonce {corps} contre ce qui se trouve derrière`), mortel: lignes(`
      Tes mains serrent la gorge, et tu comptes jusqu'à ce que ça ne bouge plus
      Ton bras passe sous le menton, tu tires, et ça craque
      Ton poing écrase la gorge, et l'air ne passe plus
      Tu frappes la tempe une fois, et une fois suffit
      Tu frappes encore, et plus rien ne se lève pour te bloquer
      La tête cogne la pierre, une première fois, puis une seconde
      Ton genou reste sur la gorge aussi longtemps qu'il le faut
      Tu tournes la tête d'un coup sec, au-delà de ce qu'elle permet
      Ton pied prend la mâchoire, et la nuque ne suit pas
      Tu soulèves le corps et tu le laisses retomber sur la nuque
      Tes deux poings descendent ensemble sur la nuque
      Ton coude casse quelque chose dans le cou
      Tu serres, ça se débat, tu serres, ça se débat moins
      Le coup fait tomber l'adversaire en arrière, et la tête arrive la première
      Ton poing enfonce la poitrine, juste au-dessus du cœur
      Tu plies le dos sur ton genou, jusqu'au bruit`) },
    tir: { leger: lignes(`
      Ton trait traverse {membre} sans s'arrêter et va se perdre derrière
      Le trait se plante dans {membre}, pas bien profond, mais bien droit
      Ton trait rebondit sur la protection et raye {corps}
      Le trait arrache un bout d'oreille et continue
      Ton tir part trop à gauche, mais {membre} aussi
      Le trait perce le cuir et s'arrête au premier doigt de peau
      Ton trait passe entre le bras et le flanc, et prend un peu des deux
      Le trait touche {membre}, pend un instant, puis tombe
      Ton trait frappe une boucle, perd son élan, et pique {corps}
      Le trait ouvre {membre} sur la longueur d'un doigt
      Ton trait reste accroché dans le vêtement, la pointe dans {membre}
      Le tir est un peu court, et le trait arrive fatigué dans {corps}
      Le trait cloue une manche, avec un peu de bras dedans
      Ton trait ricoche sur la pierre et finit dans {membre}
      Le trait effleure la gorge et se plante dans {membre}
      Ton projectile claque sur {membre} et tombe par terre`), grave: lignes(`
      Ton trait se plante dans {corps} jusqu'à la moitié du bois
      Le trait entre dans {membre} et la pointe ressort de l'autre côté
      Le trait arrête l'adversaire en plein pas et s'enfonce dans {corps}
      Ton trait passe par la fente de la protection et n'en ressort pas
      Le trait se plante sous la clavicule, et le bras retombe
      Ton trait cloue {membre} contre {corps}
      Le bois casse, la pointe reste dans {corps}
      Le trait entre dans {corps} avec un bruit mat, presque discret
      Ton trait se plante dans {membre}, et chaque mouvement le fait bouger
      Le trait perce la protection et la garde accrochée à {corps}
      Ton tir trouve {corps} pendant que la garde regarde ailleurs
      Le trait entre par le côté et s'arrête contre une côte
      Ton trait se plante si fort que l'adversaire fait un demi-tour
      Le trait se plante à deux doigts du cou
      Ton trait traverse {membre} et entre dans {corps}, pour ne rien gâcher
      La corde claque, et le trait est déjà dans {corps}`), mortel: lignes(`
      Ton trait entre dans l'œil, et la tête part en arrière
      Le trait traverse la gorge, et le bois vibre encore
      Ton trait se plante en plein cœur, deux battements avant la chute
      Le trait entre au-dessus de la protection, dans le cou
      Ton trait arrive pendant que la tête se tourne vers toi
      Le trait disparaît dans {corps} jusqu'à l'empennage
      Ton trait cloue le corps à ce qui se trouve derrière
      Le trait frappe le front, bien au milieu
      Ton trait entre dans la bouche ouverte, et le cri s'arrête là
      Le trait traverse {corps} et se plante dix pas plus loin
      Ton trait frappe la tempe, et l'autre côté s'ouvre aussi
      Le trait entre dans le dos et la pointe sort devant
      Tu lâches la corde, tu respires, et le trait est déjà dans la gorge
      Le trait passe sous le bras levé et entre jusqu'au cœur
      Ton trait perce {corps}, et la main se referme sur le bois
      Le trait entre sous le casque, dans le seul endroit libre`) },
    feu: { leger: lignes(`
      Les flammes lèchent {membre}, le temps de roussir le poil
      Une braise se glisse sous le col et y reste un moment
      Le feu prend sur {membre}, et une main l'éteint aussitôt
      La chaleur fait lever une cloque sur {membre}
      Les flammes passent sur {corps} et laissent une trace noire
      Une étincelle trouve {membre}, puis une dizaine d'autres
      Le feu manque sa cible, mais pas les sourcils
      La flamme accroche un bout de tissu et chauffe {membre}
      Le métal de la protection devient brûlant contre {membre}
      Le feu entoure {membre}, juste assez longtemps
      La fumée entre dans la gorge, et la flamme touche {membre}
      Le feu cuit {membre} à l'endroit où le cuir s'arrête
      Un paquet de braises éclate contre {corps}
      Les flammes montent d'un coup, et l'adversaire recule en se tapant dessus
      Ça sent le cochon grillé, et le feu touche encore {membre}
      Le feu court sur {corps}, puis s'éteint faute de quoi que ce soit à manger`), grave: lignes(`
      Les flammes montent le long du corps et arrivent au visage
      Le feu passe sous la protection et n'en sort plus
      La peau noircit sur {corps} et craque
      Le feu prend sur {membre}, et taper dessus ne sert plus à rien
      Les flammes enveloppent {corps}, et l'air se met à trembler autour
      Le cuir se rétrécit en brûlant et serre {corps}
      Le feu entre dans la gorge en même temps que l'air
      Les flammes prennent le dos pendant que les mains éteignent devant
      Une boucle de métal fond et coule sur {membre}
      Le feu mange la manche, puis ce qu'elle cachait
      Les flammes montent plus haut que la tête, puis retombent sur {corps}
      Le feu souffle en plein visage, et les paupières restent collées
      La graisse prend feu sur {corps} et brûle toute seule
      Les flammes tiennent {membre} et ne lâchent plus
      Le feu gagne partout à la fois, de plus en plus haut, de plus en plus vite
      La chaleur fait éclater la peau sur {corps}`), mortel: lignes(`
      Les flammes se referment, et on ne voit plus que des bras
      Le feu entre dans la bouche ouverte et descend
      Les flammes couvrent tout, et le cri s'arrête avant elles
      Le feu prend les cheveux, le dos, puis tout le reste
      Les flammes brûlent encore debout, sur deux pas
      Le feu ronfle, et l'odeur arrive jusqu'à toi
      Les flammes montent d'un coup, puis elles n'ont plus besoin de monter
      Le feu mange la protection, les sangles, puis {corps}
      Tu vois une forme noire au milieu du feu, qui se plie lentement
      La chaleur oblige tout le monde à reculer, sauf l'adversaire
      Les flammes entrent sous la protection et y restent jusqu'au bout
      Le feu crépite, et ce n'est pas du bois
      Le corps brûle si fort que la terre fume autour
      Les flammes prennent {corps} et ne laissent rien à éteindre
      Le feu tourne deux fois autour du corps et se referme
      L'air brûle à l'intérieur de la poitrine`) },
    magie: { leger: lignes(`
      Ton sort touche {membre}, qui se met à trembler sans raison
      Une ombre passe sur {membre} et y laisse une trace froide
      Ton sort dévie, mais il emporte un peu de chaleur au passage
      Un ongle noircit, puis deux, puis ça s'arrête
      Quelque chose d'invisible pince {membre}, et assez fort
      Ton sort claque contre {corps} et fait lever tous les poils
      Une odeur d'orage arrive, puis une secousse dans {membre}
      Ton sort entre dans {membre} et semble y chercher quelque chose
      Le givre couvre {membre}, en plein jour
      Un mot résonne dans la tête d'en face, qui ne le connaît pas
      Ton sort fait saigner le nez, à peine
      L'ombre de l'adversaire bouge avant l'adversaire, et {membre} se tord
      Ton sort traverse {corps} comme un courant d'air dans une maison mal fermée
      Une main que personne ne voit repousse {corps}
      Ton sort glisse sur la protection et trouve {membre}
      Tes doigts se ferment dans le vide, et {membre} se ferme aussi`), grave: lignes(`
      Ton sort traverse la protection sans la toucher et entre dans {corps}
      Les veines deviennent noires sur {membre}, puis plus haut
      Ton sort soulève l'adversaire, puis cesse de s'en occuper
      Quelque chose bouge sous la peau, dans {corps}, et remonte
      Le froid entre dans {corps}, et la buée sort de la bouche
      Ton sort tord {membre}, alors que rien n'y touche
      La lumière sort par la bouche avant de s'éteindre
      Ton sort serre {corps}, et les empreintes de doigts apparaissent
      L'ombre se décolle du sol et entre dans {corps}
      Le sort fait vieillir {membre} de quarante ans
      Ton sort frappe sans bruit, et les oreilles se mettent à saigner
      Une croûte grise et dure recouvre {membre}
      Ton dernier mot reste dans la tête d'en face et continue tout seul
      Des griffures apparaissent sur {corps}, une par une
      Ton sort arrache la chaleur, d'abord les mains, puis le reste
      Les yeux deviennent blancs, puis noirs, puis blancs`), mortel: lignes(`
      Ton sort serre le cœur, et tu refermes la main
      Une lumière noire sort par la bouche et par les yeux
      Ton sort éteint les yeux, l'un après l'autre
      L'ombre de l'adversaire s'en va, et le corps ne peut pas la suivre
      Le sort dessèche {corps} jusqu'à ce qu'il ne reste que la forme
      Ton sort prend le souffle et ne le rend pas
      Le froid arrive au cœur, qui bat encore une fois, par habitude
      La chair devient grise, puis elle devient de la pierre, ou presque
      Ton sort entre dans {corps} et quelque chose d'autre en sort
      Tu dis le dernier mot, et le cœur d'en face l'écoute
      Les années passent toutes d'un coup sur le visage
      Ton sort traverse {corps}, et la lumière qu'il laisse s'éteint lentement
      Le sort arrache un nom, et personne ne s'en souvient plus
      Quelque chose tire de l'intérieur et creuse {corps}
      Ton sort ferme la gorge sans que personne n'y touche
      La buée sort de la bouche une dernière fois, bien trop longtemps`) },
    crocs: { leger: lignes(`
      Les crocs attrapent {membre} et lâchent aussitôt
      Les griffes laissent quatre traits sur {corps}
      Les crocs se referment sur le cuir et goûtent un peu {membre}
      Une griffe se prend dans une boucle et dérape sur {membre}
      Les dents claquent dans le vide, puis sur {membre}
      Un coup de patte emporte la manche et égratigne {membre}
      Les crocs pincent {membre}, sans parvenir à fermer
      La gueule prend un morceau de vêtement et un tout petit peu plus
      Les griffes cherchent {corps} et trouvent surtout du cuir
      Les crocs laissent une rangée de trous bien alignés dans {membre}
      La gueule bouscule {corps} plus qu'elle ne mord
      Une dent reste plantée dans la protection, une autre touche {membre}
      Les griffes passent sur le visage et s'arrêtent au bord de l'œil
      La mâchoire attrape {membre} de travers et ne trouve pas sa prise
      Les griffes tirent sur {membre}, comme pour voir si ça vient
      Les crocs touchent {membre}, et la bave fait le reste`), grave: lignes(`
      Les crocs se ferment sur {membre} et secouent
      La gueule ouvre {membre} et garde un morceau
      Les griffes entrent dans {corps} et descendent
      Les crocs traversent le cuir et se rejoignent presque
      La mâchoire se bloque sur {membre}, et on entend l'os
      Les griffes passent sous la protection et creusent {corps}
      La gueule prend {membre}, recule, et tout le corps doit suivre
      Les crocs entrent dans {corps} une première fois, puis cherchent mieux
      Un coup de patte jette l'adversaire au sol, et les crocs suivent
      Les griffes ouvrent {corps} en quatre endroits à la fois
      La gueule lâche {membre} et mord plus haut
      Les crocs raclent l'os, et le bruit est difficile à oublier
      Les griffes s'accrochent au dos et montent vers le cou
      La mâchoire écrase {membre} sans se presser
      Les crocs tirent d'un côté, les griffes de l'autre
      La gueule se ferme sur l'épaule, tout près du cou`), mortel: lignes(`
      Les crocs trouvent la gorge et ferment
      La gueule prend la nuque et secoue, une fois, deux fois
      Les griffes ouvrent {corps}, et la gueule entre dedans
      Les crocs se rejoignent à travers le cou
      La mâchoire se ferme sur la tête, et ça craque
      Les griffes tiennent le corps au sol pendant que les crocs travaillent
      La gueule arrache la gorge et recule avec
      Les crocs serrent, attendent, puis serrent encore
      Un coup de patte prend la tête et l'emmène trop loin
      Les crocs entrent dans {corps} et n'en sortent qu'avec quelque chose
      La mâchoire traîne le corps sur trois pas, puis s'arrête de tirer
      Les griffes entrent sous les côtes et remontent
      La gueule lâche enfin prise, parce que ça ne bouge plus
      Les crocs se plantent dans la nuque, et les jambes s'arrêtent
      La bête mord là où ça bat, et ça bat de moins en moins
      Les griffes ouvrent la gorge d'un geste, presque sans y penser`) },
  };

  // Qui reçoit : ce qu'on touche, sa réaction, et sa façon de quitter le combat.
  const SORTES = {
    humain: {
      membre: ['le bras', 'l\'épaule', 'la cuisse', 'la main', 'le mollet'], corps: ['le ventre', 'la poitrine', 'le flanc', 'les côtes'],
      leger: lignes(`
      « Raté. Enfin, presque. »
      Un juron part, dans une langue que personne ici ne parle
      L'adversaire regarde la marque, puis te regarde
      « C'est ma bonne chemise. »
      La garde remonte aussitôt
      Il en faudra plus
      Un crachat par terre, et la garde remonte
      L'adversaire souffle par le nez et reprend sa place
      « Ma sœur tape plus fort. »
      Un pas en arrière, puis un autre en avant
      La main vérifie que tout est encore là, et tout est encore là
      L'adversaire serre les dents, ou ce qu'il en reste
      Le sourire d'en face a disparu
      « Tu vas le regretter. » La voix tremble un peu
      L'adversaire change d'appui et ne dit rien
      Un grognement, et le combat reprend
      Les doigts se resserrent un par un
      « Aïe. » C'est dit sans méchanceté`),
      grave: lignes(`
      Un genou touche terre, puis se relève
      La garde descend, et ne remonte qu'à moitié
      La main appuie sur la plaie, mais le sang passe entre les doigts
      « Attends… » Mais personne n'attend
      L'adversaire ouvre la bouche, et aucun son ne sort
      Trois pas en arrière, puis un quatrième pour ne pas tomber
      Le visage devient gris
      Les jambes tremblent, et l'adversaire les regarde trembler
      « C'est rien. » Ce n'est pas rien
      Le souffle siffle à chaque fois qu'il entre
      L'adversaire tient encore debout, sans savoir comment
      L'adversaire cherche quelqu'un du regard, derrière toi
      La tête dodeline, puis se redresse d'un coup
      Il reste de la colère, mais plus beaucoup de force
      L'adversaire avale quelque chose de chaud et ne le recrache pas
      Les yeux cherchent la sortie, puis reviennent sur toi
      Le prochain coup sera de trop, et ça se voit
      La voix casse au milieu d'un ordre`),
      meurt: lignes(`
      Les genoux plient, puis le reste suit
      Une main cherche un appui, n'en trouve pas, et retombe
      L'adversaire fait encore un pas, puis tombe en avant
      Le corps reste debout un instant, sans raison, puis tombe
      Les doigts s'ouvrent, et ce qu'ils tenaient tombe avant eux
      Les yeux restent ouverts
      Les lèvres bougent encore, mais il n'y a plus de voix derrière
      Une botte racle la terre, deux fois, puis s'arrête
      Le corps tombe assis, puis se couche sur le côté
      La chute fait très peu de bruit
      L'adversaire regarde ses mains, puis ne regarde plus rien
      Le corps s'affaisse lentement, jusqu'à la terre
      La poitrine se vide et ne se remplit plus
      Le visage garde l'air surpris
      Une main se referme sur une poignée de terre et la garde
      Le corps tombe, et personne ne vient le relever
      Le dernier souffle sort, long, et rien ne revient
      La tête touche le sol en dernier`),
      inconscient: lignes(`
      Le corps tombe d'un bloc, mais la poitrine se soulève encore
      Les yeux se retournent, et l'adversaire se couche dans la poussière
      L'adversaire tombe à genoux, puis le nez dans la terre, et respire
      Une dernière insulte commence, mais la fin attendra le réveil
      La tête touche le sol, et un ronflement mouillé en sort
      Les jambes lâchent d'abord, la tête ensuite. Le cœur bat toujours
      L'adversaire s'assoit, l'air de réfléchir, puis bascule
      Le corps ne répond plus, mais une main tressaille encore
      Les paupières tombent, et le reste avec. Ça respire
      L'adversaire s'écroule contre le premier appui venu et n'en bouge plus
      Plus un geste, sauf une bulle au coin de la bouche
      Le corps s'étale de tout son long. Vivant, mais pas très utile
      L'adversaire vacille, demande l'heure, et tombe
      Le regard se vide, mais le souffle continue tout seul
      Tout s'éteint d'un coup, sauf la respiration`),
      renonce: lignes(`
      « C'est bon, c'est bon ! » Les deux mains sont en l'air
      L'arme tombe, et l'adversaire la repousse du pied vers toi
      L'adversaire tourne les talons et court, sans demander son reste
      « On m'a pas payé pour ça. »
      Un genou à terre, puis l'autre, et les mains bien en vue
      L'adversaire recule, recule encore, puis se met à courir
      « Je sais des choses ! » Reste à savoir lesquelles
      L'adversaire s'enfuit en boitant, plus vite qu'on ne l'aurait cru
      Les épaules tombent, et l'arme avec
      « Pas le visage. » Les mains se lèvent
      L'adversaire se couche par terre et met ses bras sur sa tête
      Un regard vers les autres, un regard vers la sortie, et le choix est vite fait
      « J'ai trois enfants. » Puis, après un temps : « Deux. »
      L'arme se pose par terre, tout doucement
      L'adversaire s'assoit et refuse de continuer`),
    },
    bete: {
      membre: ['l\'épaule', 'l\'échine', 'le cou'], corps: ['le flanc', 'le torse', 'le ventre', 'le dos'],
      leger: lignes(`
      La créature grogne et ne recule pas
      La créature lèche la marque sans te quitter des yeux
      Un cercle commence, lent, autour de toi
      Tous les poils du dos se dressent
      La créature secoue la tête, et la bave vole
      Un bond de côté, et elle est déjà revenue
      La créature gratte la terre, trois fois
      Un souffle chaud sort des narines
      Elle a mal, et elle sait maintenant qui en est la cause
      La créature montre les dents, toutes les dents
      Le grondement descend, de plus en plus bas
      Elle renifle la marque et semble vexée
      La queue bat l'air, de plus en plus vite
      La créature hésite, mais pas longtemps
      Les muscles roulent sous la peau, et la créature avance`),
      grave: lignes(`
      Une patte ne touche plus le sol
      La créature recule, trébuche, et recule encore
      Le cri fait taire tout le reste
      Le sang goutte derrière elle à chaque pas
      La créature mord l'air, à côté de toi
      Les flancs battent trop vite
      Elle tourne sur elle-même et cherche d'où vient le mal
      La créature se plaque au sol et gronde encore
      Un œil se ferme, l'autre te suit
      Elle tombe, se relève, et s'appuie contre ce qu'elle trouve
      Un râle se mêle au grondement
      La créature cherche une issue, et il n'y en a pas de son côté
      La tête descend, mais les dents restent dehors
      Elle avance encore, et ce n'est plus la force qui la pousse
      Le souffle sort en petits coups secs`),
      meurt: lignes(`
      La créature se couche sur le côté, presque doucement
      Les pattes courent encore un peu, dans le vide
      Les flancs se soulèvent, retombent, et c'est la dernière fois
      La créature fait trois pas de plus, puis tombe
      Le grondement continue un moment, puis s'arrête
      La masse tombe, et tu le sens dans tes pieds
      Une griffe gratte la terre, puis ne gratte plus
      L'œil reste ouvert et ne suit plus personne
      Le cri s'arrête au milieu
      La créature s'assoit, l'air étonné, puis s'écroule
      La gueule s'ouvre, et rien n'en sort
      Un frisson part de la tête et va jusqu'à la queue. Ensuite, rien
      Le corps fume un peu dans l'air froid
      La créature pose la tête au sol et ne la relève pas
      Les mouches arrivent déjà`),
      inconscient: lignes(`
      La créature s'écroule, mais les flancs bougent encore
      La tête tombe, la langue aussi, et le souffle continue
      La créature se couche et ne se relève pas, pour l'instant
      Les pattes lâchent toutes les quatre en même temps. Ça respire
      Le grondement devient un ronflement
      Les yeux se ferment, mais une oreille bouge toujours
      La créature tombe assise, puis couchée, puis plus rien, sauf le souffle
      La masse s'étale et ne bouge plus, mais elle est chaude et elle respire
      Un dernier coup de dents, dans le vide, puis la tête tombe
      La créature dort, si l'on veut`),
      renonce: lignes(`
      La créature file ventre à terre, sans se retourner
      Elle recule, tu avances, et elle s'en va
      Il y a des proies plus faciles, et elle vient de s'en souvenir
      La créature baisse la tête et disparaît par où elle est venue
      Elle pousse un petit cri, indigne de sa taille, et s'enfuit
      Un dernier grondement, pour la forme, puis elle détale
      La créature boite vers l'ombre, et l'ombre se referme
      Elle te regarde longtemps, puis se détourne
      La créature s'enfuit en renversant tout sur son passage
      Elle se couche et montre son ventre`),
    },
    mort: {
      membre: ['un bras sec', 'l\'épaule', 'une main décharnée'], corps: ['la cage thoracique', 'le torse', 'le flanc'],
      leger: lignes(`
      La chose ne semble pas avoir remarqué
      Un peu de poussière tombe, et c'est tout
      La tête se tourne vers toi, lentement, avec un grincement
      Rien ne saigne, rien ne ralentit
      Un os tombe, et la chose marche dessus
      La bouche s'ouvre pour crier, mais il n'y a plus de quoi
      Le pas reste le même, exactement le même
      Le trou est là, bien visible, et ça n'a pas l'air de compter
      La chose penche la tête et continue d'avancer
      Un ver tombe, et c'est lui qui semble le plus dérangé
      Les orbites te fixent, vides, et pourtant elles te fixent
      La chose fait un bruit de vieille porte`),
      grave: lignes(`
      Un bras pend, retenu par un fil
      La chose tombe, puis se relève dans le mauvais sens
      La mâchoire tombe par terre, et le reste avance encore
      Quelque chose de noir coule, épais, presque sec
      La tête penche trop loin, et la marche continue
      La chose s'arrête, semble oublier pourquoi, puis se souvient
      Une odeur de cave sort du trou
      La chose continue à quatre pattes
      Les os se déboîtent et mettent du temps à revenir
      La chose regarde le trou, y passe la main, et avance
      Une jambe part d'un côté, le corps de l'autre
      Les doigts tombés par terre bougent encore`),
      meurt: lignes(`
      Les os tombent un par un, et le dernier roule jusqu'à toi
      La chose s'arrête et se vide de ce qui la tenait debout
      Il ne reste qu'un tas, qui ne bouge plus. Tu regardes quand même deux fois
      La lueur des orbites baisse, baisse encore, puis s'éteint
      Le corps retombe et redevient ce qu'il était, un mort
      La chose tombe en poussière, et la poussière met du temps à retomber
      Un soupir sort, alors qu'il n'y a plus de poumons
      Le crâne roule, s'arrête, et regarde ailleurs
      La chose se couche, et cette fois c'est pour de bon
      Tout ce qui tenait se détache
      Les mains lâchent en dernier
      La chose tombe à genoux et se défait par le haut`),
      inconscient: lignes(`
      La chose tombe, mais un doigt gratte encore la terre
      Les os s'éparpillent. Certains bougent encore un peu
      La lueur baisse au fond des orbites, sans s'éteindre
      La chose reste à genoux et ne bouge plus, pour l'instant
      Le corps s'arrête au milieu d'un pas et reste ainsi
      Tout tombe, sauf la main, qui met plus de temps
      La chose ne bouge plus. Rien ne dit que ça va durer
      La mâchoire claque encore, toute seule, de moins en moins vite`),
      renonce: lignes(`
      La chose se détourne, comme si quelqu'un l'appelait
      Elle s'arrête, écoute, et repart d'où elle vient
      La chose se couche dans la terre et tire la terre sur elle
      Elle t'oublie, tout simplement, et s'éloigne
      La lueur tremble, et la chose recule dans l'ombre
      La chose range ses os et s'en va
      Elle passe à côté de toi, sans te voir, et continue
      La chose regarde ses mains, longtemps, puis s'éloigne`),
    },
  };

  // L'adversaire attaque : ce qui arrive à sa cible.
  const ATTAQUES = {
    touche: lignes(`
      Le coup passe ta garde, et tu recules de deux pas sans l'avoir demandé.
      Tu vois le coup arriver. Le voir ne suffit pas.
      Le coup te touche, et le goût du sang te monte dans la bouche.
      Ta garde arrive juste après le coup, ce qui est un peu tard.
      Tu tiens encore debout, mais le sol s'est rapproché.
      Le coup te coupe le souffle, et l'air met du temps à revenir.
      Ton pied glisse, et le coup te trouve à ce moment-là.
      Tu entends le coup avant de le sentir. Ensuite, tu le sens.
      Le coup te prend de côté, là où tu ne regardais pas.
      La sangle de ta protection lâche, et ce n'est pas la seule chose.
      Tes oreilles sifflent, et la voix de tes compagnons vient de très loin.
      Le coup te touche, et une chaleur descend le long de ton flanc.
      Tu pares le premier coup. Il y en avait deux.
      Le choc te fait tourner sur place, et tu te retrouves dos à la menace.`),
    esquive: lignes(`
      Tu fais un pas de côté, et le coup passe exactement où tu étais.
      Tu te baisses, et le coup te décoiffe.
      Ton pied glisse, tu tombes, et le coup passe au-dessus. On dira que c'était voulu.
      Tu recules d'un pas. Le bon.
      Le coup frappe la terre, à une main de ta botte.
      Tu te jettes au sol, tu roules, et tu te relèves avec de la boue partout.
      Le coup t'enlève un bouton, et seulement un bouton.
      Tu bouges avant même d'avoir vu le coup, et tu as raison.
      Le coup passe si près que tu en sens le vent sur ta joue.
      Tu tournes sur toi-même, et l'adversaire frappe ton ombre.
      Tu n'es plus là. L'adversaire met un instant à s'en rendre compte.
      Le coup emporte un bout de ta cape, et tu gardes le reste.
      Tu passes sous le coup et tu ressors de l'autre côté.`),
    pare: lignes(`
      Ta garde encaisse, et tes bras tremblent jusqu'aux épaules.
      Tu bloques le coup à une main de ton visage.
      Le coup s'arrête contre ta garde, et vous poussez tous les deux.
      Tu rabats le coup vers le sol, d'un geste sec.
      Ta garde craque, mais elle tient. Pour cette fois.
      Tu recules de deux pas sous le choc, garde levée.
      Le coup glisse sur ta garde et part se perdre à côté.
      Tu pares, et le bruit fait tourner toutes les têtes.
      Ta garde arrive à temps, et tu ne sais pas très bien comment.
      Tu renvoies le coup d'où il vient, avec un peu d'élan en prime.
      Le coup tombe en plein sur ta garde, et tes dents claquent.
      Tu bloques, tu glisses, tu bloques encore, et tu tiens.
      Le coup laisse une marque de plus sur ta garde, qui n'en est plus à ça près.`),
    peur: lignes(`
      Tes mains se mettent à trembler, et tu les regardes trembler.
      Tu ouvres la bouche pour crier, et ta gorge reste fermée.
      Tes jambes font un pas en arrière. Toutes seules.
      Le froid descend le long de ton dos, un os après l'autre.
      Ta langue colle à ton palais, et aucun mot ne s'en détache.
      Ton cœur cogne si fort que tu n'entends plus rien d'autre.
      Les bruits s'éloignent, les couleurs aussi, et il ne reste que cette chose devant toi.
      Tes doigts s'ouvrent, l'un après l'autre.
      Tu respires, mais l'air ne semble pas arriver jusqu'en bas.
      Une sueur glacée te coule dans les yeux, et tu ne les essuies pas.
      Tes genoux cognent l'un contre l'autre, et le bruit s'entend.
      Tu cherches tes compagnons du regard, et tu ne trouves que cette chose.
      Ta voix sort toute petite, une voix d'enfant.`),
    calme: lignes(`
      Ton cœur s'emballe, mais tes pieds restent où ils sont.
      Un frisson te parcourt, puis il s'en va voir ailleurs.
      Tes mains tremblent, tu serres plus fort, et elles arrêtent.
      Tu fais un pas en avant.
      Tes dents claquent une fois, et tu les serres.
      Tu craches par terre, et ta gorge se dénoue.
      Le froid te descend dans le dos et s'arrête à la ceinture.
      Tu regardes la chose bien en face. C'est elle qui cligne des yeux, si elle en a.
      Ton souffle tremble, puis il reprend son rythme.
      Un compagnon tousse derrière toi, et le charme se casse.`),
  };

  // L'attaque d'un adversaire selon sa nature ; sans phrase propre, celles d'ATTAQUES servent.
  const NATURES = {
    lame: { touche: lignes(`
      La lame ouvre ta manche, puis ton bras. Dans cet ordre.
      La lame passe sous ta garde et t'entaille la cuisse.
      Tu sens d'abord le froid du métal, puis la chaleur de ce qui coule.
      La lame racle ta protection, trouve une couture, et s'y installe.
      Le tranchant te laisse un trait rouge en travers de la poitrine.
      La lame ressort de ton épaule, et ton bras pèse soudain très lourd.
      La lame te rase la joue, un peu trop près, et emporte de la peau.
      Ta garde arrête la lame, mais pas la pointe du bout, qui t'ouvre le front.
      Le tranchant te prend au flanc et y laisse une bouche ouverte.
      Tu lèves la main pour te protéger, et la lame trouve la main.
      Une ligne rouge apparaît sur ton ventre, très fine, puis moins fine.
      La lame te touche au mollet, et ta botte se remplit.`), esquive: lignes(`
      La lame passe devant ta gorge et ne prend que de l'air.
      Tu te baisses, et la lame coupe une mèche de tes cheveux.
      La lame se plante dans la terre, là où était ton pied.
      Tu passes sous la lame et tu te relèves derrière.
      La lame fend ta cape sur toute la longueur. Tu n'étais plus dedans.
      Tu recules, et la pointe de la lame te chatouille le ventre.`), pare: lignes(`
      Les étincelles te sautent au visage, mais la lame s'arrête.
      La lame mord ta garde et y reste coincée, le temps que tu pousses.
      La lame crisse le long de ta garde et s'en va sur le côté.
      Tu arrêtes la lame à une main de ton nez.
      Deux coups de lame, deux parades, et tu respires.
      Tu rabats la lame dans la boue.`) },
    pointe: { touche: lignes(`
      La pointe entre dans ton épaule et en ressort aussitôt.
      Tu baisses les yeux, et il y a un trou dans ta cuisse.
      La pointe passe entre deux sangles et te trouve juste derrière.
      La pointe te pique au flanc, et tu n'arrives plus à respirer à fond.
      Le coup part tout droit, et la pointe s'arrête contre une de tes côtes.
      La pointe traverse ta main levée.
      La pointe entre dans ton bras, et tes doigts s'ouvrent tout seuls.
      Tu recules, mais la pointe a le bras plus long que toi.
      La pointe te cloue le pied au sol, le temps d'un cri.
      La pointe déchire ton ventre en surface, et c'est déjà beaucoup.
      Un petit trou rond apparaît dans ta protection. Tu as le même dessous.
      La pointe te touche au creux de l'aisselle, là où rien ne protège.`), esquive: lignes(`
      Tu rentres le ventre, et la pointe passe devant.
      La pointe passe entre ton bras et tes côtes. Il y avait juste la place.
      Tu te tournes d'un quart, et la pointe file dans le vide.
      La pointe perce ta cape et reste accrochée dedans.
      Tu recules, et la pointe s'arrête à un doigt de toi.
      La pointe pique la terre entre tes deux bottes.`), pare: lignes(`
      Tu écartes la pointe du plat de la main, et ta main s'en souviendra.
      La pointe se plante dans ta garde et ne va pas plus loin.
      La pointe glisse sur ta garde et part par-dessus ton épaule.
      Tu rabats la pointe vers le sol et tu mets le pied dessus.
      La pointe tape sur du métal, et c'est le tien.
      Un petit coup sec, et la pointe regarde ailleurs.`) },
    choc: { touche: lignes(`
      Le coup te soulève et te repose un peu plus loin.
      Le coup tombe sur ton épaule, et ton bras ne répond plus.
      Quelque chose craque dans tes côtes, et tu le sens en respirant.
      Ta tête sonne, et tu vois deux adversaires. Ils frappent pareil.
      Le choc te met à genoux, les deux mains dans la boue.
      Le coup enfonce ta protection, et elle appuie maintenant sur toi.
      Le coup te prend à la hanche, et ta jambe part toute seule.
      Tu te retrouves sur le dos, à regarder le ciel.
      Le coup te vide les poumons, et tu cherches l'air un moment.
      Tu craches une dent. Ce n'était pas la plus belle.
      Ta mâchoire claque, et le goût du sang arrive ensuite.
      Le coup te plie en deux et te laisse dans cette position.`), esquive: lignes(`
      Le coup tombe à côté de toi et laisse un trou dans la terre.
      Tu te baisses, et le coup passe au-dessus avec un bruit de vent.
      Tu sautes en arrière, et la terre te retombe dessus.
      Le coup est lourd, donc lent, et tu es déjà ailleurs.
      Le coup écrase un caillou qui n'avait rien fait.
      Tu roules sur le côté, et le sol tremble là où tu étais.`), pare: lignes(`
      Tu bloques, et tes pieds s'enfoncent dans la terre.
      Le coup tombe sur ta garde, et tes bras vibrent jusqu'aux dents.
      Tu glisses de deux pas en arrière, mais ta garde n'a pas bougé.
      Le coup dévie sur ta garde et finit dans le sol.
      Ta garde plie un peu, toi aussi, et ça tient.
      Tu ne sens plus ton bras, mais il a fait son travail.`) },
    poings: { touche: lignes(`
      Le poing arrive sur ton nez, et tes yeux se remplissent de larmes.
      Une main se ferme sur ta gorge, et l'air n'entre plus.
      Le genou te prend au ventre et te plie en deux.
      Un front rencontre le tien, et il est plus dur.
      Le coup te touche à l'oreille, et tout se met à siffler.
      Tu te retrouves par terre, avec quelqu'un dessus.
      Ton bras se tord dans ton dos, un peu plus à chaque souffle.
      Le poing te cueille au menton, et tu regardes le plafond, ou le ciel.
      Des coups courts te tombent dans les côtes, toujours les mêmes côtes.
      Un pouce cherche ton œil et trouve le coin.
      Ta lèvre éclate contre tes dents.
      Un pied t'arrive dans le genou, qui plie du mauvais côté.`), esquive: lignes(`
      Le poing passe devant ton nez, et tu sens l'odeur de la main.
      Les mains se ferment sur ta cape, et tu en sors.
      Tu fais un pas de côté, et l'adversaire continue tout droit.
      Tu penches la tête, et le poing rencontre ce qu'il y avait derrière.
      Tu glisses entre les bras avant qu'ils se referment.
      Le coup de pied part, mais ton genou est déjà ailleurs.`), pare: lignes(`
      Le poing tombe sur ton avant-bras, et ça fait mal à tout le monde.
      Tu attrapes le poing dans ta main et tu le rends.
      Tu repousses les mains avant qu'elles trouvent ta gorge.
      Le poing s'écrase sur ta garde, et tu entends les phalanges.
      Ton épaule casse la prise.
      Tu bloques le genou avec le tien, et vous boitez tous les deux.`) },
    tir: { touche: lignes(`
      Le trait se plante dans ta cuisse, et ta jambe se dérobe.
      Tu sens un choc à l'épaule, puis tu vois le bois qui dépasse.
      Le trait t'arrive dans le dos, et tes poumons se vident.
      Le trait traverse ta protection et s'arrête juste après, dans toi.
      Le trait t'ouvre la tempe, et le sang te coule dans l'œil.
      Le trait cloue ta main contre ta garde.
      Tu entends siffler, et quelque chose te pousse très fort au flanc.
      Le trait entre dans ton bras, et tu fais tomber ce que tu tenais.
      Le trait t'arrache un bout d'oreille et continue son chemin.
      Tu fais encore deux pas avant de remarquer le trait dans ton mollet.
      Le trait se plante dans ton épaule, et chaque geste le fait bouger.
      Le trait te touche en pleine poitrine et reste pris dans une côte.`), esquive: lignes(`
      Le trait se plante entre tes deux pieds et vibre un moment.
      Tu te jettes derrière le premier abri, et le trait frappe dessus.
      Le trait te rase l'oreille, et tu l'entends très bien.
      Tu te baisses pour une autre raison, et le trait passe.
      Le trait traverse ta capuche. Ta tête n'était plus au fond.
      Le trait se plante derrière toi, à la hauteur de ton cœur.
      Le trait te frôle les côtes et emporte un bout de chemise.
      Tu tombes à plat ventre, et le trait passe là où était ta tête.
      Tu entends la corde, tu bouges, et le trait trouve un arbre, ou un mur.
      Un deuxième pas de côté, et le trait ne sait plus où te chercher.`), pare: lignes(`
      Tu lèves ta garde, et la pointe du trait ressort de ton côté.
      Le trait casse contre ta garde et tombe en deux morceaux.
      Le trait se prend dans l'épaisseur du cuir et y reste.
      Tu écartes le trait d'un revers, et tu ne le referas pas deux fois.
      Le trait tape ta garde et repart vers le ciel.
      Le trait frappe une boucle de ta protection. La boucle est morte, pas toi.
      Le trait se plante dans ta garde, à la hauteur de tes yeux.
      Tu remontes ta garde d'une main, et c'est la bonne hauteur.
      Le trait glisse sur le métal et te passe par-dessus l'épaule.
      Ta garde fait un bruit sec. Tu regardes. Le trait n'a pas traversé.`) },
    feu: { touche: lignes(`
      Le feu prend ta manche, et tu tapes dessus avec l'autre.
      Ça sent les cheveux brûlés, et ce sont les tiens.
      Les flammes te passent sur le visage, et tes sourcils n'y sont plus.
      Une braise descend sous ton col et prend son temps.
      Tu respires au mauvais moment, et l'air te brûle la gorge.
      Le feu colle à ton bras, et le secouer ne suffit pas.
      La peau de ta main se lève et devient blanche.
      Le métal de ta protection te brûle partout où il te touche.
      Les flammes te jettent au sol, et tu roules dans la terre.
      Le feu monte le long de ta jambe, de plus en plus haut.
      Ta cape brûle, et tu mets un moment à la détacher.
      La chaleur te ferme les yeux, et les flammes te trouvent quand même.`), esquive: lignes(`
      Tu sautes à travers la fumée et tu ressors de l'autre côté, un peu gris.
      Le feu tombe à l'endroit que tu viens de quitter.
      Tu te couches, et les flammes passent au-dessus de ton dos.
      La chaleur te roussit la nuque, et rien de plus.
      Ta cape fume, mais toi non.
      Les flammes te cherchent à gauche. Tu étais à droite.
      Tu plonges dans la boue, et la boue ne brûle pas.
      Tu recules plus vite que les flammes, de peu.
      Le feu se referme sur du vide, et tu tousses un peu plus loin.
      Les flammes lèchent la semelle de ta botte au moment où tu sautes.`), pare: lignes(`
      Tu te caches derrière ta garde, et les flammes passent de chaque côté.
      Ta garde noircit et chauffe, mais tu la tiens.
      Le feu éclate contre ta garde et retombe en étincelles.
      Tu rabats ta cape par-dessus les flammes et tu étouffes le tout.
      Le cuir fume, craque, et protège encore.
      Tes mains brûlent derrière la garde, mais seulement tes mains.
      Tu gardes la tête basse, et le feu passe par-dessus.
      Les flammes poussent sur ta garde, et tu pousses aussi.
      Ta garde fume encore quand les flammes sont parties.
      Tu tapes sur les dernières flammes avec ton gant, et le gant y reste.`) },
    magie: { touche: lignes(`
      Ton nez se met à saigner, alors que rien ne t'a touché.
      Le froid entre dans ta poitrine, et ton souffle fait de la buée.
      Un mot se répète dans ta tête, et ce n'est pas ta voix.
      Ton ombre te tire en arrière, et tu tombes.
      Ton cœur manque un battement, puis un autre.
      Tes veines deviennent noires, du poignet jusqu'au coude.
      Des doigts serrent ton cou. Il n'y a personne au bout.
      Tes jambes ne répondent plus, et tu les vois plier.
      Des traces de griffes apparaissent sur ton bras, une par une.
      Ta bouche se remplit d'un goût de terre.
      Tout devient noir, puis tout revient, et tu es à genoux.
      Quelque chose bouge sous ta peau, puis s'arrête.`), esquive: lignes(`
      Le sort passe à côté de toi, et l'herbe devient grise.
      Tu fais un pas de côté, et ton ombre met du temps à te suivre.
      Le sort te manque et trouve une pierre, qui se fend.
      Tous tes poils se dressent, et c'est tout.
      Tu sors du cercle juste avant qu'il se ferme.
      L'air claque dans ton dos, là où tu étais.
      Le sort frôle ta main, et tes ongles restent froids un moment.
      Tu te baisses, et derrière toi quelque chose devient tout noir.
      Le sort tourne, te cherche, et choisit quelqu'un d'autre, ou personne.
      Tu roules hors de la lumière, et la lumière s'éteint.`), pare: lignes(`
      Le sort te heurte et s'écoule autour de toi, sans entrer.
      Le mot résonne dans ta tête, puis se perd en route.
      Ta garde se couvre de givre, et le givre tombe.
      Tes oreilles sifflent un moment, puis plus rien.
      Le froid touche ta peau et n'entre pas.
      Tu serres les dents, et le sort casse avant elles.
      Tu dis ton propre nom à voix haute, et l'autre voix se tait.
      Les doigts invisibles glissent sur ta peau sans trouver de prise.
      Le sort s'écrase contre ta garde et laisse une odeur d'orage.
      Tes yeux pleurent, ta tête tourne, et tu es toujours là.`) },
    crocs: { touche: lignes(`
      La gueule prend ton avant-bras et tire.
      Les griffes te passent dans le dos et emportent la chemise, entre autres.
      Les crocs traversent ta botte et trouvent ton mollet.
      Tu tombes sous le poids, et l'haleine t'arrive en plein visage.
      Les griffes te laissent quatre traits en travers du ventre.
      Les crocs se ferment sur ton épaule et secouent.
      Tu tires ton bras. La gueule tire aussi.
      Un coup de patte te couche par terre, et ton épaule brûle.
      Les crocs entrent dans ta cuisse et ne veulent plus en sortir.
      Une griffe s'accroche à ta joue et descend.
      La gueule te lâche, et il manque un morceau.
      Les dents se ferment sur ta main, et tu comptes tes doigts ensuite.`), esquive: lignes(`
      La gueule se ferme sur ta cape et la garde.
      Tu roules, et la créature atterrit là où tu étais.
      Les griffes rayent la pierre, à côté de ta jambe.
      Les dents claquent à un doigt de ta main.
      Tu sautes en arrière, et la créature mord l'air.
      Tu sens l'haleine sur ta nuque, mais pas les dents.`), pare: lignes(`
      La gueule mord ta garde et la secoue, avec toi au bout.
      Les griffes crissent sur ta garde, et le bruit te vrille les dents.
      Tu cognes le museau du bout de ta garde, et la gueule recule.
      Les crocs laissent leur marque dans ta garde, et nulle part ailleurs.
      Tu tiens la gueule à bout de bras. Elle bave beaucoup.
      Une griffe reste plantée dans ta garde, sans la patte.`) },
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
  // Une bête n'a ni garde, ni casque, ni manche ; un mort qui marche ne saigne pas et ne respire plus.
  const HORS_SUJET = {
    bete: /garde(?!nt)|manche|\bcol\b|chemise|casque|poche|vêtement|sangle|doublure|boucle|sourcil|\bcuir\b|couture|anneaux|clavicule|ceinture|tissu|protection|menton|\bbras\b|mains?\b(?! dans)|ongle|\bnez\b|genou|oreille(?!s)|cochon|talons?\b|trois pas plus loin/i,
    mort: /\bsang\b|saign|gorge|cœur|souffle|respir|\bnez\b|œil|\byeux|sourcil|poumon|bouche|oreille|visage|chair|batte|\bbat\b|\bpeau\b|\bcri\b|joue|paupière|veine|viande|cochon|graisse|chaleur|buée|marque|\bair\b|vieillir|années|menton|cloque|mouillé/i,
  };
  const causes = (s, quoi, arme) => (HORS_SUJET[s] ? CAUSES[arme][quoi].filter((t) => !HORS_SUJET[s].test(t)) : CAUSES[arme][quoi]);
  // Un choc, un sort ou une flamme ne font pas couler le sang.
  const reaction = (s, quoi, arme) => (['choc', 'poings', 'feu', 'magie'].includes(arme) ? SORTES[s][quoi].filter((t) => !/\bsang\b|blessure|plaie/.test(t)) : SORTES[s][quoi]);
  // Au contact, une esquive ou une parade générale convient aussi ; pas pour un tir, un feu ou un sort.
  const possibles = (issue, arme) => { const n = NATURES[arme]; return !n ? ATTAQUES[issue] : issue === 'touche' || ['tir', 'feu', 'magie'].includes(arme) ? n[issue] : n[issue].concat(ATTAQUES[issue]); };
  const point = (t) => t.replace(/([^.!?»…])$/, '$1.');
  const maj = (t) => t.replace(/^./, (c) => c.toUpperCase());
  const poser = (t, s) => t.replace(/\{(membre|corps)\}/g, (_, k) => SORTES[s][k][Math.floor(Math.random() * SORTES[s][k].length)]);

  racine.Recits = {
    ARMES, FINS, ISSUES, sorte, nature,
    coup: (s, arme, grave, vus) => { const g = grave ? 'grave' : 'leger'; return poser(tirer(causes(s, g, arme), vus), s) + '. ' + point(tirer(reaction(s, g, arme), vus)); },
    horsCombat: (s, arme, fin, vus) => maj(poser(tirer(causes(s, { meurt: 'mortel', inconscient: 'grave', renonce: 'leger' }[fin], arme), vus), s)) + '. ' + point(tirer(reaction(s, fin, arme), vus)),
    attaque: (issue, peur, arme, vus) => tirer(peur ? ATTAQUES[issue === 'touche' ? 'peur' : 'calme'] : possibles(issue, arme), vus),
    tout: { CAUSES, SORTES, ATTAQUES, NATURES, causes }, // pour les tests
  };
})(typeof window === 'undefined' ? globalThis : window);
