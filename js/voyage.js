// Écran du MJ · Voyage : les règles d'un voyage en hexagones, sans affichage. Tout est ici, donc tout marche hors ligne.
// Des nombres et des rappels reformulés, rien de recopié : les tables d'incidents se lisent dans les notes du meneur.
(function (racine) {
  'use strict';
  const QUARTS = ['Matin', 'Journée', 'Soirée', 'Nuit'];
  // Saison : nom, lumière à chaque Quart, modificateur pour chercher des provisions.
  const SAISONS = [['Printemps', [1, 1, 0, 0], -1], ['Été', [1, 1, 1, 0], 0], ['Automne', [1, 1, 0, 0], 1], ['Hiver', [0, 1, 0, 0], -2]];
  // Terrain : nom, passage, provisions, chasse. null : le livre ne donne pas de valeur.
  const TERRAINS = {
    plaine: ['Plaine', 'degage', -1, 1], foret: ['Forêt', 'degage', 1, 1], dense: ['Forêt dense', 'accidente', -1, 0], collines: ['Collines', 'degage', 0, 0],
    montagne: ['Montagne', 'accidente', -2, -1], haute: ['Haute montagne', 'ferme', null, null], lac: ['Lac, rivière', 'eau', null, 0], marecages: ['Marécages', 'eau', 1, -1],
    tourbiere: ['Tourbière', 'accidente', -1, 0], ruines: ['Ruines', 'accidente', -2, -1],
  };
  const ACTIVITES = { marcher: 'Marcher', guider: 'Guider', garder: 'Monter la garde', provisions: 'Provisions', chasser: 'Chasser', pecher: 'Pêcher', camp: 'Préparer le camp', reposer: 'Se reposer', dormir: 'Dormir', explorer: 'Explorer' };
  const TOUS = { marcher: 'Tout le groupe marche', camp: 'Tout le groupe aide au camp', reposer: 'Tout le groupe se repose', dormir: 'Tout le groupe dort', explorer: 'Tout le groupe explore' };
  // Où lire la table quand elle n'est pas encore dans les notes.
  const TABLES = { guide: ['Guide', 'p. 148', 66], provisions: ['Provisions', 'p. 150', 6], chasse: ['Chasse', 'p. 152', 6], peche: ['Pêche', 'p. 153', 6], camp: ['Camp', 'p. 155', 66], mer: ['Mer', 'p. 156', 6] };
  const DES = [0, 6, 8, 10, 12];
  const ETATS = {
    'Affamé': 'Ne récupère plus de Force. 1 dégât de Force par semaine, jusqu\'au prochain repas.',
    'Assoiffé': 'Ne récupère plus rien. 1 dégât de Force et 1 d\'Agilité par jour, jusqu\'à ce qu\'il boive.',
    'Épuisé': 'Ne récupère plus d\'Esprit. 1 dégât d\'Esprit par jour, jusqu\'à un Quart de sommeil.',
    'Glacé': 'Ne récupère plus de Force ni d\'Esprit. Endurance à intervalle régulier : raté, 1 dégât de Force et 1 d\'Esprit.',
    'Malade': 'Ne récupère plus de Force ni d\'Agilité. Un jet chaque jour contre la maladie.',
  };
  const PAR_JOUR = { 'Assoiffé': '1 dégât de Force et 1 d\'Agilité', 'Épuisé': '1 dégât d\'Esprit', 'Malade': 'son jet contre la maladie' };

  const neuf = () => ({ jour: 1, q: 0, saison: 0, terrain: 'plaine', cheval: false, marches: 0, camp: false, campeur: null, fin: null, tirages: [], dormi: {}, marche: {}, pj: {} });
  // Chaque PJ du groupe a sa ligne ; la première fois, le premier guide et le deuxième garde.
  function completer(v, noms) {
    const nouveau = !Object.keys(v.pj).length;
    noms.forEach((n, i) => { if (!v.pj[n]) v.pj[n] = { a: nouveau && i < 2 ? ['guider', 'garder'][i] : 'marcher', r: null, inc: null, no: null, ea: null, e: [] }; });
    return v;
  }
  const passage = (v) => TERRAINS[v.terrain][1];
  const surEau = (v) => passage(v) === 'eau';
  const clair = (v) => !!SAISONS[v.saison][1][v.q];
  const enMarche = (v, a) => a === 'marcher' || a === 'guider' || a === 'garder' || (a === 'pecher' && surEau(v));
  const qui = (v, noms, a) => noms.filter((n) => v.pj[n].a === a);
  const campeur = (v, noms) => { const l = qui(v, noms, 'camp'); return l.includes(v.campeur) ? v.campeur : l[0]; };
  const nomActivite = (v, a) => (a === 'guider' && surEau(v) ? 'Tenir la barre' : ACTIVITES[a]);
  const signe = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '');

  function avance(v, noms) { return noms.length > 0 && passage(v) !== 'ferme' && noms.every((n) => enMarche(v, v.pj[n].a)) && qui(v, noms, 'guider').length > 0; }
  // Hexagones par Quart ; null sur l'eau, le livre ne donne pas de vitesse.
  const hexagones = (v) => ({ degage: v.cheval ? 3 : 2, accidente: 1, ferme: 0 }[passage(v)] || null);

  // Le jet à annoncer pour un PJ : compétence, modificateurs, rappel, table si c'est raté. null : pas de jet.
  function jet(v, noms, nom) {
    const a = v.pj[nom].a; const [t, , prov, chasse] = TERRAINS[v.terrain]; const [s, , sais] = SAISONS[v.saison];
    const j = (c, mods, note, table, de) => ({ c, mods: mods.filter((m) => m[1]), total: mods.reduce((x, m) => x + m[1], 0), note, table, de: table ? TABLES[table][2] : null });
    if (a === 'guider') return passage(v) === 'ferme' ? null : j('Survie', clair(v) ? [] : [['obscurité', -2]], 'à chaque hexagone encore inconnu', surEau(v) ? 'mer' : 'guide');
    if (a === 'garder') return j('Perception', [], 'seulement si une rencontre dangereuse arrive', null);
    if (a === 'provisions') return prov == null ? null : j('Survie', [[t.toLowerCase(), prov], [s.toLowerCase(), sais]], 'il annonce d\'abord : eau ou nourriture', 'provisions');
    if (a === 'chasser') return chasse == null ? null : j('Survie', [[t.toLowerCase(), chasse]], 'pour trouver une proie, puis Tir, ou Survie avec un piège', 'chasse');
    if (a === 'pecher') return j('Survie', [], 'il faut de l\'eau et du matériel de pêche', 'peche');
    if (a === 'camp') return campeur(v, noms) === nom ? j('Survie', [], 'un seul jet pour le groupe, les autres peuvent aider', 'camp') : null;
    if (a === 'dormir') return v.camp || qui(v, noms, 'camp').length ? null : j('Survie', [], 'il dort sans camp : raté, il ne dort pas', null);
    return null;
  }
  function pourquoiPasDeJet(v, noms, nom) {
    const a = v.pj[nom].a; const [t] = TERRAINS[v.terrain];
    if (a === 'guider') return t + ' : infranchissable.';
    if (a === 'provisions' || a === 'chasser') return t + ' : le livre ne donne pas de valeur, à toi de trancher.';
    if (a === 'camp') return 'Il aide ' + campeur(v, noms) + ', qui lance pour tout le groupe.';
    return { marcher: 'Il suit le guide. Pas de jet.', reposer: 'Il récupère, si rien ne l\'interrompt. Pas de jet.', dormir: 'Le camp est prêt : il dort sans jet.', explorer: 'Il ne peut ni se reposer ni dormir ce Quart.' }[a] || '';
  }
  const REUSSI = {
    guider: 'Le chemin est bon.', garder: 'Il voit le danger à temps : le groupe choisit de se montrer, de tendre un piège ou de passer sans bruit.',
    provisions: 'Eau : tout le monde revient à d12. Nourriture : un lot de légumes par succès, à cuisiner. Un lot cru mangé aujourd\'hui remplace le dé de nourriture.',
    chasser: 'Une proie est trouvée. S\'il la tue, il rapporte de la viande et parfois des peaux.', pecher: 'Un lot de poissons par succès, à cuisiner. Un lot cru mangé aujourd\'hui remplace le dé de nourriture.',
    camp: 'Un bon abri pour la nuit.', dormir: 'Il dort, mais sans feu : pense aux effets du froid.',
  };
  const RATE = { garder: 'Le danger est déjà sur eux.', dormir: 'Nuit blanche : il sera Épuisé. Sans feu, pense aussi aux effets du froid.' };

  // Ce qui se passe ce Quart pour le groupe : { avance, lignes, alerte }
  function bilan(v, noms) {
    if (!noms.length) return { avance: false, alerte: true, lignes: ['Aucun PJ dans le groupe.'] };
    if (!avance(v, noms)) {
      const arretes = noms.filter((n) => !enMarche(v, v.pj[n].a));
      if (passage(v) === 'ferme') return { avance: false, alerte: true, lignes: ['Haute montagne : personne ne passe.'] };
      return { avance: false, alerte: arretes.length < noms.length, lignes: [arretes.length === noms.length ? 'Le groupe reste sur place.' : arretes.length ? 'Le groupe reste sur place : ' + arretes.join(', ') + (arretes.length > 1 ? ' ne marchent pas.' : ' ne marche pas.') : 'Le groupe n\'avance pas : il manque un guide.'] };
    }
    const h = hexagones(v); const l = [h ? 'Le groupe avance : ' + h + (h > 1 ? ' hexagones' : ' hexagone') + ' ce Quart.' : 'Le groupe avance sur l\'eau, à la vitesse que tu fixes.'];
    if (qui(v, noms, 'guider').some((n) => v.pj[n].r === 'non')) l.push('Incident en route. Ils passent quand même, sauf si l\'incident dit autre chose.');
    if (v.marches === 2) l.push('Troisième Quart de marche : Endurance pour tous. Raté : 1 dégât d\'Agilité, et il doit dormir ou se reposer.');
    if (v.marches >= 3) l.push('Quatrième Quart de marche : Endurance −2 pour tous, et tous seront Épuisés.');
    if (!clair(v)) l.push('Dans le noir : Perception pour ceux qui n\'y voient pas. Raté : 1 dégât de Force.');
    return { avance: true, alerte: v.marches >= 2 || l.some((x) => x.startsWith('Incident')), lignes: l };
  }

  // Choisir une activité. Un seul guide et une seule garde : l'ancien reprend sa place dans le groupe.
  function choisir(v, noms, nom, a) {
    const p = v.pj[nom]; if (p.a === a) return;
    if (a === 'guider' || a === 'garder') qui(v, noms, a).forEach((n) => { const seul = noms.some((x) => x !== n && x !== nom && !enMarche(v, v.pj[x].a)); Object.assign(v.pj[n], { a: seul ? 'reposer' : 'marcher', r: null, inc: null }); });
    Object.assign(p, { a, r: null, inc: null });
  }
  // Le guide et la garde restent à leur poste quand tout le groupe marche ; la garde aussi quand il campe.
  function tous(v, noms, a) {
    noms.forEach((n) => { const x = v.pj[n].a; if ((a === 'marcher' && enMarche(v, x)) || (a !== 'marcher' && a !== 'explorer' && x === 'garder')) return; choisir(v, noms, n, a); });
    if (a === 'marcher' && !qui(v, noms, 'guider').length && noms.length) choisir(v, noms, noms.find((n) => v.pj[n].a !== 'garder') || noms[0], 'guider');
  }
  const etat = (p, e, oui) => { p.e = p.e.filter((x) => x !== e).concat(oui ? [e] : []); };

  // Fin du Quart : applique ce qui est sûr et rend la ligne du journal.
  function suivant(v, noms) {
    const va = avance(v, noms); const h = va ? hexagones(v) : 0; const guide = qui(v, noms, 'guider')[0];
    const autres = noms.filter((n) => !enMarche(v, v.pj[n].a) || v.pj[n].a === 'pecher');
    const texte = 'Jour ' + v.jour + ', ' + QUARTS[v.q].toLowerCase() + ' · ' + TERRAINS[v.terrain][0] + ' · ' + (va ? (h ? h + (h > 1 ? ' hexagones' : ' hexagone') : 'sur l\'eau') + ', guide : ' + guide : 'sur place')
      + (autres.length ? ' · ' + autres.map((n) => n + ' : ' + ACTIVITES[v.pj[n].a].toLowerCase() + (v.pj[n].r ? (v.pj[n].r === 'ok' ? ' (réussi)' : ' (raté)') : '')).join(', ') : '');
    const abri = v.camp || qui(v, noms, 'camp').length > 0;
    if (va) { v.marches++; v.camp = false; v.marche = {}; noms.forEach((n) => { v.marche[n] = v.pj[n].a; if (v.marches >= 4) etat(v.pj[n], 'Épuisé', true); }); } else if (abri) v.camp = true;
    noms.forEach((n) => {
      const p = v.pj[n];
      if (p.a === 'dormir') { const bien = abri || p.r !== 'non'; if (bien) v.dormi[n] = true; etat(p, 'Épuisé', !bien); }
      if (p.a === 'camp') p.a = 'dormir';
      p.r = null; p.inc = null;
    });
    if (v.q < 3) v.q++; else v.fin = {};
    return texte;
  }
  // Fin de journée : v.fin garde le dé d'avant (« Annuler ») ou 'mange' quand la réserve est vide mais que le PJ a trouvé de quoi.
  const baisse = (d) => ({ 12: 10, 10: 8, 8: 6, 6: 0 })[d] || 0;
  function nouveauJour(v, noms) {
    const f = v.fin || {};
    noms.forEach((n) => {
      const p = v.pj[n];
      [['no', 'Affamé'], ['ea', 'Assoiffé']].forEach(([k, e]) => { if (p[k] === 0 && f[n + '|' + k] == null) etat(p, e, true); else if (p[k] != null) etat(p, e, false); });
      if (!v.dormi[n]) etat(p, 'Épuisé', true);
      p.a = v.marche[n] || (p.a === 'guider' || p.a === 'garder' ? p.a : 'marcher');
      p.r = null; p.inc = null;
    });
    const g = qui(v, noms, 'guider'); g.slice(1).forEach((n) => { v.pj[n].a = 'marcher'; });
    if (!g.length && noms.length) (v.pj[noms.find((n) => v.pj[n].a === 'marcher')] || v.pj[noms[0]]).a = 'guider';
    Object.assign(v, { jour: v.jour + 1, q: 0, marches: 0, fin: null, dormi: {}, tirages: [] });
  }
  function regler(p, k, d) { p[k] = d; if (d) etat(p, k === 'no' ? 'Affamé' : 'Assoiffé', false); }

  // Le terrain nommé dans un texte (« Rencontres en forêt dense » : dense) ; le nom le plus long gagne. null : aucun.
  const simple = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function terrainDe(texte) {
    const noms = Object.keys(TERRAINS).flatMap((k) => simple(TERRAINS[k][0]).split(', ').map((n) => [k, n.replace(/s$/, '')])).sort((a, b) => b[1].length - a[1].length);
    const t = noms.find(([, n]) => simple(texte).includes(n)); return t ? t[0] : null;
  }

  // Une ligne de table pour un résultat : « 11-13 », « 11 à 13 » ou « 4 ».
  function ligne(table, d) {
    return table.lignes.find((l) => { const n = (String(l.de).match(/\d+/g) || []).map(Number); return n.length && d >= n[0] && d <= (n[1] || n[0]); }) || null;
  }

  racine.Voyage = { QUARTS, SAISONS, TERRAINS, ACTIVITES, TOUS, TABLES, DES, ETATS, PAR_JOUR, REUSSI, RATE, neuf, completer, clair, surEau, avance, hexagones, jet, pourquoiPasDeJet, bilan, nomActivite, campeur, qui, enMarche, signe, choisir, tous, etat, suivant, baisse, nouveauJour, regler, terrainDe, ligne };
})(typeof window === 'undefined' ? globalThis : window);
