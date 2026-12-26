// Écran du MJ · « Étoffer » : un détail de décor, une chose à toucher, une question pour un PJ. Sans affichage.
// Textes inventés pour l'appli, par type de lieu. « a | b » : a se dit tout de suite, b répond si les joueurs creusent.
(function (racine) {
  'use strict';
  const E = {};
  E.GENRES = [['decor', 'Décor'], ['toucher', 'À toucher'], ['reagir', 'Pour faire réagir']];
  E.LIEUX = [
    ['route', 'Route', /\b(route|chemin|sentier|piste|gue|pont|col|carrefour|borne)s?\b/],
    ['foret', 'Forêt', /\b(foret|bois|clairiere|bosquet|arbre|sous-bois|taillis)s?\b/],
    ['eau', 'Eau et marais', /\b(marais|marecage|riviere|fleuve|lac|etang|rive|berge|ile|port|quai|greve|bac)s?\b/],
    ['montagne', 'Montagne', /\b(montagne|falaise|pic|crete|sommet|eboulis|glacier|ravin|colline)s?\b/],
    ['village', 'Village', /\b(village|hameau|bourg|ville|cite|place|marche|ruelle|rue|ferme|moulin|cabane|maison)s?\b/],
    ['auberge', 'Auberge', /\b(auberge|taverne|gargote|cuisine|brasserie)s?\b/],
    ['ruine', 'Ruine', /\b(ruine|decombre|vestige|abandonnee?|tour|temple|chapelle|sanctuaire|autel)s?\b/],
    ['souterrain', 'Souterrain', /\b(souterrain|grotte|caverne|cave|crypte|tombeau|tombe|mine|galerie|puits|cachot|tunnel)s?\b/],
    ['chateau', 'Château', /\b(chateau|forteresse|donjon|palais|cour|salle du trone|manoir|rempart|caserne|citadelle)s?\b/],
    ['camp', 'Campement', /\b(camp|campement|bivouac|feu de camp|tente|halte)s?\b/],
  ];

  const B = {
    route: {
      decor: `Une chaussure d'enfant est posée bien droite sur une souche. Une seule. | Elle est cirée de ce matin.
Le chemin fait un détour autour d'un champ parfaitement plat. | Les gens du coin ne disent pas « le cimetière ». Ils disent « le raccourci ».
Des ornières profondes s'arrêtent net au milieu de la route. | Il n'y a ni chariot, ni demi-tour. Seulement deux planches de rechange, soigneusement empilées.
La borne indique trois villages. Deux noms ont été grattés. | Le troisième est tout neuf, et la peinture tache les doigts.
Des corbeaux sont alignés sur une clôture et regardent tous dans la même direction. | C'est celle d'où vous venez.
Le vent sent le pain chaud. Il n'y a pas une maison à l'horizon. | Derrière la butte, un four de pierre fume encore. Il y a une fournée dedans, et personne autour.`,
      toucher: `Un âne sans maître vous suit à vingt pas. Il s'arrête quand vous vous arrêtez. | Sa sacoche contient trois lettres jamais ouvertes. L'une est adressée au village que vous venez de quitter.
Un puits, un seau, et une pancarte : « Une pièce, ou une vérité. » | Si on ment, le seau remonte vide. Si on paie, il remonte à moitié.
Une charrette barre la route, roue cassée. Son propriétaire dort dessous. | Il ne répare rien : il attend quelqu'un d'assez bête pour l'aider à pousser. Il partage volontiers son fromage en attendant.
Un gibet, une corde neuve, et un tabouret bancal. | Quelqu'un a gravé sous l'assise : « pas celui-là, il casse ». Ça a dû servir au moins une fois.
Un petit autel de cailloux où chaque passant en a ajouté un. | En retirer un dégage un trou, et dans le trou, une clé. En ajouter un ne fait rien, mais on se sent mieux.
Un marchand vend des bâtons de marche. La forêt d'à côté en est pleine. | Les siens ont une encoche par jour de voyage. Le plus usé en a deux cents, et il refuse de le vendre.`,
    },
    foret: {
      decor: `Tous les troncs penchent du même côté, sauf un. | Des cordes l'ont tenu droit pendant des années. Les marques sont encore dans l'écorce.
La mousse a poussé sur tout, y compris sur une hache plantée dans une souche. | Le manche porte une marque de famille. Le village le plus proche la reconnaîtrait.
On n'entend plus un oiseau depuis un moment. Il a fallu ce silence pour s'en rendre compte. | Ils sont bien là, dans les branches. Ils se taisent.
Des rubans délavés pendent aux branches basses, à hauteur d'enfant. | Ils forment un chemin. Les derniers sont accrochés plus haut, par quelqu'un qui a grandi.
Un arbre a poussé autour d'une porte. La porte, elle, est restée fermée. | De l'autre côté, il y a la même forêt. Mais la poignée est tiède.
La terre est retournée sur dix pas, comme labourée. | Des sangliers, sans doute. De gros sangliers, qui auraient pris soin de reboucher.`,
      toucher: `Un collet a pris un lièvre. Il est vivant, et vous regarde avec un calme déplacé. | Le nœud est un nœud de marin. La mer est à des semaines d'ici.
Une cabane de bûcheron, la table mise pour deux, la soupe froide. | Un des deux bols a un trou au fond. Quelqu'un mangeait seul et faisait semblant.
Des champignons poussent en cercle autour d'une paire de bottes. | Elles sont à la taille de l'un de vous. Le cuir est excellent.
Une ruche dans un tronc creux, le miel coule jusqu'au sol. | Il endort la douleur, et un peu le reste. Les abeilles ne le défendent même pas.
Un cerf mort, une flèche dans le flanc, les bois sciés proprement. | La viande n'a pas été touchée. Quelqu'un est pressé, et n'a pas faim.
Une échelle est appuyée contre un chêne. Elle monte au-dessus du feuillage. | En haut, une planche, une couverture, et la meilleure vue du pays. On y surveille le chemin que vous avez pris.`,
    },
    eau: {
      decor: `L'eau est si calme qu'elle reflète le ciel avec un nuage de retard. | On peut y voir ce qui se passait ici un instant plus tôt. Un très court instant.
Des poteaux dépassent de la surface, à intervalles réguliers. | C'étaient des porte-torches. Il y a une rue, là-dessous.
La vase garde les empreintes. Il y en a qui entrent dans l'eau, aucune qui en sort. | Elles sont pieds nus, et elles ne pressent pas le pas.
Une barque est attachée à un arbre, à trois hommes au-dessus de vos têtes. | La crue l'a laissée là. Personne n'a osé la décrocher, c'est devenu un repère.
Des filets sèchent, reprisés avec des cheveux. | Longs, gris, patiemment tressés. La pêcheuse tient à ses filets.
La brume avance contre le vent. | Elle s'arrête à la rive, bien sagement, et attend.`,
      toucher: `Un tonneau flotte et cogne contre la berge, trois coups, une pause, trois coups. | Dedans, un homme très en colère, qui a payé son voyage d'avance.
Une ligne est tendue, la canne coincée entre deux pierres. Ça mord. | C'est lourd, et ça ne se débat pas. Au bout, une cloche.
Un passeur attend dans son bac. Il demande combien vous serez au retour. | Il fait un prix pour les groupes qui reviennent moins nombreux. Il appelle ça « de l'honnêteté ».
Des bougies éteintes flottent dans des coques de noix, par dizaines. | Chacune porte un prénom. En rallumer une fait se retourner quelqu'un, très loin.
Une vanne rouillée, sa manivelle posée à côté, bien graissée. | Elle tourne sans effort. En aval, quelqu'un se met à crier.
Un héron se laisse approcher, jusqu'à ce qu'on voie l'anneau à sa patte. | Un message : « Ne traversez pas avant jeudi. » Il ne dit pas de quelle année.`,
    },
    montagne: {
      decor: `Le vent siffle deux notes dans la roche, toujours les mêmes. | Les anciens bergers en ont fait une berceuse. On finit par la fredonner sans y penser.
Une rangée de petits tas de pierres mène au bord du vide. | Le dernier est de l'autre côté du ravin.
La neige est tombée partout, sauf sur un rectangle grand comme un lit. | La pierre y est chaude. Des chèvres viennent y dormir, et ce sont des bêtes prudentes.
On voit d'ici tout le chemin parcouru en trois jours. Il a l'air ridicule. | Quelqu'un d'autre le suit. Un point, minuscule, qui avance bien.
Des marches sont taillées dans la falaise, bien trop hautes pour vous. | Elles sont usées au milieu.
Votre voix revient, mais elle met un peu trop longtemps. | Et la dernière fois, elle a oublié un mot.`,
      toucher: `Un piton, une corde gelée qui descend dans le brouillard. | Elle est tendue. Elle vibre par moments, comme quand quelqu'un y grimpe.
Une chèvre porte une cloche d'argent et refuse de quitter le passage. | Elle connaît l'autre chemin. Elle accepte de le montrer contre à peu près n'importe quoi de comestible.
Un refuge de pierres sèches, du bois coupé, un mot : « Remplacez ce que vous prenez. » | Derrière le bois, une liste de noms. À côté de certains, une croix.
Un bloc en équilibre au-dessus du sentier, calé par une épée. | Belle lame, à peine rouillée. L'arrêter à temps serait un exploit.
Un aigle a fait son nid dans une armure assise. | L'occupant est toujours là. Il tient quelque chose dans son gant, et l'aigle aussi y tient.
La glace garde un visage, à une main de profondeur. | Il a les yeux ouverts, et l'air plutôt agacé.`,
    },
    village: {
      decor: `Tous les volets sont peints en bleu, sauf ceux d'une maison. | Le bleu éloigne quelque chose. L'habitant d'en face dit qu'il n'a jamais été superstitieux. Il est très pâle.
Il y a un banc au soleil, et trois vieux qui commentent votre arrivée sans baisser la voix. | Ils ont parié. L'un d'eux vient de gagner, et il ne veut pas dire quoi.
Les poules se promènent partout, avec chacune un ruban de couleur. | C'est comme ça qu'on règle les héritages, ici. Marcher sur une poule est une affaire de famille.
La cloche sonne, et personne ne lève la tête. | Elle sonne quand elle veut depuis l'hiver. On a retiré le battant, ça n'a rien changé.
Du linge sèche : six chemises d'homme, toutes trouées au même endroit. | À gauche, sous les côtes. La lavandière dit que ça se recoud très bien.
Une maison neuve a été construite tout contre une autre, brûlée. | Même porte, mêmes rideaux. On y habite avec beaucoup d'application.`,
      toucher: `Un enfant vous vend des cailloux. Il jure que l'un d'eux est différent. | Il dit vrai. Il ne sait plus lequel, et ça l'empêche de dormir.
Un chien pose un gant à vos pieds et recule de trois pas. | Il en a d'autres. Il a une cachette, et envie de la montrer.
Le puits est couvert d'une planche, et la planche d'une très grosse pierre. | On vous proposera de la bière. L'eau, « c'est en cours ».
Une vieille femme réclame de l'aide pour descendre un coffre. Il est vide. | Elle voulait savoir si vous aideriez. Elle a une petite-fille à marier, ou une guerre à finir, ça dépend de vos bras.
Un avis de recherche est cloué sur une porte, le visage découpé avec soin. | Le portrait est chez la couturière, encadré. Elle le trouve beau garçon.
Le forgeron cherche à rendre une épée que personne n'est venu reprendre. | Payée d'avance, il y a douze ans. Il commence à se demander si c'était un cadeau.`,
    },
    auberge: {
      decor: `Une table est dressée pour quelqu'un que tout le monde évite de regarder. Il n'y a personne. | Le patron change l'assiette tous les soirs. Le vin, lui, est bu.
Le feu chauffe bien, mais la fumée descend. | La cheminée est bouchée par un sac. Le sac a un propriétaire, qui devient nerveux quand on lève les yeux.
Une tête de sanglier empaillée porte un bandeau sur l'œil. | C'est l'œil du patron qui manquait en premier. Il a trouvé ça juste.
Les tabourets sont tous différents, et chacun a l'air d'avoir un avis sur le sien. | Vous êtes à la place de quelqu'un. Il ne dira rien. Il restera debout, juste derrière.
Ça gueule dans tous les coins, sauf autour du musicien. | Il ne joue pas. Il accorde, depuis hier soir.
Il y a des marques de couteau sur le comptoir, par paquets de cinq. | Le patron compte les jours sans bagarre. Il n'est jamais allé très loin dans la deuxième rangée.`,
      toucher: `Le jeu de fléchettes vise un portrait. Celui d'un homme assis au comptoir. | Il paie une tournée à chaque œil touché. Ça lui rappelle qu'on ne l'a pas oublié.
Une fillette fait payer l'accès à l'escalier : un secret par marche. | Elle les revend à son père. Il y en a déjà un sur vous, et il est presque exact.
Le ragoût est excellent. Personne d'autre n'en a pris. | Rien de grave : c'est le chien du voisin qui l'a goûté en premier, et il va très bien. Il a juste changé de voisin.
Un livre d'or est ouvert sur le comptoir. La dernière page est arrachée. | L'écriture a marqué la page d'en dessous. En frottant un peu de suie, on lit une heure et un numéro de chambre.
Un joueur de dés vous invite. Il perd avec beaucoup de talent. | Il se débarrasse de quelque chose. La dernière mise est un anneau qu'il n'arrive pas à garder, ni à jeter.
Une trappe bat doucement derrière le comptoir. | Le patron pose le pied dessus sans s'arrêter de parler. Il parle un peu plus fort.`,
    },
    ruine: {
      decor: `Toutes les portes ont été murées de l'intérieur, sauf une. | Celle-là n'a pas de poignée de ce côté.
La poussière est épaisse d'un doigt, partout, sauf sur une chaise. | Le siège est encore tiède. Enfin, moins froid que le reste.
Un arbre a crevé le toit et porte des fruits. | Ils sont mûrs hors saison. Il y a des noyaux par terre, alignés le long du mur.
Une fresque montre une foule qui regarde le spectateur. | Il y a une place vide au premier rang. Le contour est déjà tracé.
Le sol est jonché de tuiles, mais un passage a été balayé. | Le balai est là, contre le mur. Quelqu'un fait le ménage dans une ruine.
Des statues sans tête bordent l'allée. Les têtes sont rangées plus loin, par taille. | Il en manque une. Le socle est propre, et le cou aussi.`,
      toucher: `Une cloche fendue, à portée de main, un gant posé à côté. | Elle ne sonne pas. Mais plus loin, une autre répond.
Des noms sont gravés dans le mur, avec de la place pour quelques-uns de plus. | Le burin est propre, et posé à hauteur de main.
Un coffre ouvert, vide, avec un mot : « Trop tard. Signé : Berthe. » | Berthe a laissé une flèche à la craie vers la pièce suivante. Elle a de l'humour, ou besoin d'aide.
Une dalle sonne creux sous le pied. Une autre, juste à côté, sonne plein, et c'est nouveau. | Quelque chose vient de se poser dessous.
Une niche contient une lampe à huile encore pleine. | L'allumer éclaire très bien. Ça éclaire aussi, au loin, une deuxième fenêtre.
Un squelette assis tient une partie d'échecs en cours. C'est aux noirs. | Il y a un coup gagnant. Le jouer fait tomber la main, et la main tenait un levier.`,
    },
    souterrain: {
      decor: `Une goutte tombe quelque part, avec la régularité d'un homme qui compte. | Elle s'arrête quand vous vous arrêtez.
Les murs portent des traces de mains, toutes à la même hauteur, toutes tournées vers la sortie. | La dernière est la plus nette. Elle est aussi la plus petite.
L'air devient tiède en descendant, ce qui n'est pas l'usage. | Il va et vient, très lentement. Il y a comme un rythme.
Vos ombres sont un peu trop longues pour vos torches. | Celle de la dernière personne du groupe a pris de l'avance.
Des racines traversent la voûte et cherchent le sol. L'une d'elles porte des feuilles. | Elles se tournent vers la lumière, donc vers vous.
On a peint un ciel au plafond, avec un soin infini et très peu de bleu. | Les étoiles sont à leur place d'il y a mille ans. Une seule a été ajoutée depuis.`,
      toucher: `Un wagonnet sur des rails rouillés, chargé de chaussures. | Elles sont triées par paires. Il y a une étiquette par paire, et l'une porte la date de demain.
Une grille, fermée à clé. La clé est dans la serrure, de l'autre côté. | On peut l'attraper avec une lame et de la patience. Quelqu'un regarde faire, et retient ses commentaires.
Une corde de cloche pend du plafond, bien trop basse. | En haut, au village, on sait ce que ça veut dire. On condamne l'entrée.
Une flaque parfaitement noire. Rien ne s'y reflète. | Le bâton qu'on y plonge ressort sec, et plus court.
Un casque de mineur, une bougie collée dessus, à moitié fondue. | À l'intérieur, un plan gratté à l'ongle. Il est juste, jusqu'à un certain point.
Un éboulement ancien laisse passer un bras, pas plus. | Au bout du bras, une main serre la vôtre. Elle est plutôt polie.`,
    },
    chateau: {
      decor: `Un portrait a été retourné contre le mur. Personne ne semble l'avoir remarqué. | Le cadre est plus riche que les autres. On l'époussette, mais on ne le retourne pas.
Les gardes sont nombreux, bien nourris, et regardent tous vers l'intérieur. | Ils n'empêchent personne d'entrer.
Une table de quarante couverts, et des traces d'usure devant un seul. | Le seigneur dîne tous les soirs à quarante. Les autres ont cessé de venir, un par un.
Les tapisseries racontent une victoire. Le même homme y meurt deux fois. | La seconde fois, il porte la couronne. On a recousu le visage.
Il fait un froid de tombe, mais toutes les cheminées sont allumées. | Le bois ne se consume pas. L'intendant trouve ça économique.
Un couloir entier sent la lavande, très fort. | Dessous, il y a autre chose. La lavande est renouvelée deux fois par jour.`,
      toucher: `Un page vous tend une coupe et souffle : « Faites semblant. » | Il a déjà vidé la sienne dans une plante. La plante n'est pas en grande forme.
Une armure d'apparat tient une vraie hallebarde, fraîchement affûtée. | La visière est embuée.
Une petite porte derrière la tenture, à taille d'enfant. | Elle mène à une fente qui donne sur la salle du conseil. Il y a un coussin, et des miettes.
Le trône a un accoudoir usé et l'autre intact. | Le bois usé cache un bouton. Il ouvre une grille, quelque part sous les invités.
Un registre des visiteurs. On vous demande de signer l'entrée. | La colonne des sorties est beaucoup moins remplie.
Un chien de chasse, énorme, vient poser la tête sur les genoux d'un de vous. | Toute la salle se tait. Il n'avait plus approché personne depuis la mort de sa maîtresse.`,
    },
    camp: {
      decor: `Le bois est humide et siffle dans le feu, comme s'il avait quelque chose à dire. | En se penchant, on entend presque un air connu.
Il y a déjà eu un feu ici, au même endroit exactement. | Les cendres sont froides, mais les pierres ont été rangées par quelqu'un de votre taille, avec vos habitudes.
Le ciel est si clair qu'on s'entend respirer. | Et si on compte bien, il y a une respiration de trop.
Un cercle de pierres plates, à la bonne distance du feu. Il y en a exactement autant que vous. | Une de plus, un peu en retrait.
Au loin, un autre feu. Quelqu'un y bouge. | Il s'éteint dès que vous pointez du doigt, et se rallume quand vous parlez d'autre chose.
L'herbe est couchée tout autour, en rond, comme après le passage d'une grosse bête qui aurait tourné avant de dormir. | L'endroit est confortable. Elle a bon goût.`,
      toucher: `Un renard s'assoit à la limite de la lumière et attend. | Il ne veut pas manger. Il veut qu'on le suive, et il a l'air de trouver ça long.
Une marmite abandonnée, propre, avec une cuillère en trop. | La cuillère est en argent. Quelqu'un va venir la chercher, et il sera soit gêné, soit armé.
Un sac de voyage est resté accroché à une branche. | Il contient une corde, du sel, et une carte où votre campement est marqué d'une croix.
Un des chevaux refuse de se coucher. Il fixe la même ombre depuis une heure. | Aller voir ne donne rien. Mais au retour, il fixe celui qui y est allé.
Une vieille voyageuse demande une place près du feu, et propose une histoire en échange. | Elle connaît la vôtre. Elle s'est trompée sur un détail, et ce détail est important.
Des runes maladroites sont gravées sous une pierre du foyer. | Un sort de protection, avec une faute. Il protège quelque chose, mais pas vous.`,
    },
  };

  // Questions posées au joueur, qui répond pour son personnage. Sans accord : le PJ peut être une femme ou un homme.
  const REAGIR = `Cet endroit te rappelle quelqu'un. Qui, et pourquoi n'en parles-tu jamais ?
Une odeur te ramène d'un coup à tes dix ans. Laquelle ?
De qui, dans le groupe, te méfies-tu encore un peu ?
Si tu ne devais sauver qu'une seule chose de ton sac, ce serait quoi ?
Quelle promesse as-tu faite avant de partir, et qu'en reste-t-il ?
Tu fredonnes sans t'en rendre compte. D'où vient cet air ?
Quelqu'un ici ressemble à une personne que tu as laissée derrière toi. Vas-tu lui parler ?
Quel mensonge as-tu raconté aux autres, même un tout petit ?
Tes mains tremblent un peu. Que réponds-tu si on le remarque ?
Quelle est la dernière chose qui t'a fait rire pour de bon ?
Qu'espères-tu trouver ici, sans oser le dire ?
Tu pourrais partir maintenant, et personne ne t'en voudrait. Qu'est-ce qui te retient ?
Tu touches un objet que tu portes toujours sur toi. Lequel, et depuis quand ?
Qui prierait pour toi, si on apprenait ta mort demain ?
Un des autres a fait un geste qui t'a plu, récemment. Lequel ? Le lui diras-tu ?
De quoi as-tu peur, que les autres trouveraient ridicule ?
Que fais-tu toujours avant un combat, même quand le temps manque ?
Quelle règle ne briseras-tu jamais ? Et la dernière fois que tu l'as presque fait ?
On te regarde comme si on savait qui tu es. Est-ce que ça t'arrange ?
Qu'as-tu appris de la personne que tu détestes le plus ?
Si la route s'arrêtait ici, où planterais-tu ta maison ?
Quelle cicatrice montres-tu volontiers, et laquelle caches-tu ?
À quel moment du voyage as-tu failli faire demi-tour ?
Un inconnu te demande ton métier. Que réponds-tu, cette fois ?
Que manges-tu quand tout va mal ? Et qui te l'a appris ?
Quel nom donnerais-tu à ce groupe, si on te laissait choisir ?
Tu as rêvé de quelqu'un du groupe. Le racontes-tu ?
Quelle dette te réveille encore la nuit ?
Qu'est-ce que tu ferais ici si les autres n'étaient pas là ?
Quel est le premier mensonge que tu te racontes à toi-même le matin ?`.split('\n');

  const paire = (l) => { const [t, c] = l.split(' | '); return { t: t.trim(), c: (c || '').trim() }; };
  E.BANQUE = {};
  Object.entries(B).forEach(([k, v]) => { E.BANQUE[k] = { decor: v.decor.split('\n').map(paire), toucher: v.toucher.split('\n').map(paire), reagir: REAGIR.map((t) => ({ t, c: '' })) }; });

  // Le type de lieu d'après la ligne « Où », sinon le titre. Le premier mot reconnu gagne. Rien de reconnu : chaîne vide.
  E.deviner = function (textes) {
    for (const brut of textes) {
      const t = String(brut || '').replace(/[[\]*_]/g, ' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      let mieux = null;
      E.LIEUX.forEach(([k, , re]) => { const m = re.exec(t); if (m && (!mieux || m.index < mieux.i)) mieux = { k, i: m.index }; });
      if (mieux) return mieux.k;
    }
    return '';
  };

  // La carte d'un genre : celle de l'épisode si « ici », sinon la réserve. Le rang tourne, et ne revient qu'une fois la liste finie.
  E.liste = (propres, lieu, genre) => (lieu === 'ici' ? propres[genre] || [] : E.BANQUE[lieu][genre]);
  // Toutes les réserves partagent les mêmes questions : un seul rang pour elles.
  E.cle = (lieu, genre, scene) => (lieu === 'ici' ? 'ici:' + scene + ':' + genre : genre === 'reagir' ? 'reagir' : lieu + ':' + genre);

  if (typeof module !== 'undefined' && module.exports) module.exports = E; else racine.Etoffer = E;
})(typeof self !== 'undefined' ? self : this);
