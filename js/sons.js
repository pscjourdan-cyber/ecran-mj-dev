// Écran du MJ · module sons (bruits courts et ambiances en boucle), isolé du reste de l'appli.
// Tout passe par Web Audio, et non par des balises <audio> : le but est que les sons
// se mélangent au lecteur YouTube de la page sans le mettre en pause.
(function (racine) {
  'use strict';
  const FONDU_S = 0.8;
  const Contexte = racine.AudioContext || racine.webkitAudioContext;
  let ctx = null;
  let sortie = null;
  let niveau = 0.8;
  const sons = {};      // id → { boucle, sources, tampons, dernier }
  const boucles = {};   // id → { source, gain } pour les ambiances en cours
  const ecouteurs = [];

  function signaler() { ecouteurs.forEach((f) => { try { f(); } catch (e) {} }); }
  function contexte() {
    if (!ctx) {
      ctx = new Contexte({ latencyHint: 'interactive' });
      sortie = ctx.createGain();
      sortie.gain.value = niveau;
      sortie.connect(ctx.destination);
      ctx.addEventListener('statechange', signaler);
    }
    return ctx;
  }

  // Une source est une adresse de fichier, ou directement les octets du son.
  function tampon(son, i) {
    if (!son.tampons[i]) {
      const s = son.sources[i];
      const octets = typeof s === 'string'
        ? fetch(s).then((r) => { if (!r.ok) throw new Error('son introuvable : ' + s); return r.arrayBuffer(); })
        : Promise.resolve(s.slice(0));
      son.tampons[i] = octets.then((o) => contexte().decodeAudioData(o));
      son.tampons[i].catch(() => { delete son.tampons[i]; }); // on pourra réessayer
    }
    return son.tampons[i];
  }

  // Tire une variante au hasard, jamais la même que la précédente.
  function tirer(son) {
    const n = son.sources.length;
    let i;
    if (n < 2) i = 0;
    else if (son.dernier < 0) i = Math.floor(Math.random() * n);
    else { i = Math.floor(Math.random() * (n - 1)); if (i >= son.dernier) i++; }
    son.dernier = i;
    return i;
  }

  function arreter(id) {
    const b = boucles[id];
    if (!b) return;
    delete boucles[id];
    if (b.source) {
      const t = ctx.currentTime;
      b.gain.gain.cancelScheduledValues(t);
      b.gain.gain.setTargetAtTime(0, t, FONDU_S / 4);
      b.source.stop(t + FONDU_S);
    }
    signaler();
  }

  racine.Sons = {
    declarer(id, o) { sons[id] = { boucle: !!o.boucle, sources: o.sources, tampons: [], dernier: -1 }; },
    connait: (id) => !!sons[id],
    // Prépare tout d'avance, pour qu'un bruit parte dès qu'on touche le bouton.
    preparer() { return Promise.all(Object.values(sons).flatMap((s) => s.sources.map((_, i) => tampon(s, i)))); },
    // À appeler sur un toucher. Un bruit court se joue une fois ; une ambiance s'allume ou s'éteint.
    // Renvoie le numéro de la variante jouée (à partir de 1), ou 0 si une ambiance vient d'être éteinte.
    async jouer(id) {
      const son = sons[id];
      if (!son) throw new Error('son inconnu : ' + id);
      if (boucles[id]) { arreter(id); return 0; }
      const c = contexte();
      const reveil = c.state === 'running' ? null : c.resume();
      const i = tirer(son);
      const jeton = { source: null, gain: null };
      if (son.boucle) { boucles[id] = jeton; signaler(); }
      try {
        const [audio] = await Promise.all([tampon(son, i), reveil]);
        if (son.boucle && boucles[id] !== jeton) return 0; // éteinte pendant le chargement
        const source = c.createBufferSource();
        const gain = c.createGain();
        source.buffer = audio;
        source.connect(gain).connect(sortie);
        if (son.boucle) {
          source.loop = true;
          gain.gain.setValueAtTime(0, c.currentTime);
          gain.gain.linearRampToValueAtTime(1, c.currentTime + FONDU_S);
          jeton.source = source; jeton.gain = gain;
        }
        source.start();
        return i + 1;
      } catch (e) {
        if (boucles[id] === jeton) { delete boucles[id]; signaler(); }
        throw e;
      }
    },
    arreter,
    toutArreter() { Object.keys(boucles).forEach(arreter); },
    enCours: (id) => !!boucles[id],
    volume(v) {
      if (v != null) { niveau = Math.max(0, Math.min(1, v)); if (sortie) sortie.gain.setTargetAtTime(niveau, ctx.currentTime, 0.03); }
      return niveau;
    },
    surChangement(f) { ecouteurs.push(f); },
  };
})(window);
