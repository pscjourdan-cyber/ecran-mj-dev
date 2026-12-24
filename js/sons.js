// Écran du MJ · module sons (bruits courts et ambiances en boucle), isolé du reste de l'appli.
// Tout passe par Web Audio, et non par des balises <audio> : le but est que les sons
// se mélangent au lecteur YouTube de la page sans le mettre en pause.
(function (racine) {
  'use strict';
  const FONDU_S = 0.8;
  const Contexte = racine.AudioContext || racine.webkitAudioContext;
  let ctx = null;
  // Deux tables de mixage séparées : les bruits et les ambiances ont chacun leur volume.
  const niveaux = { bruit: 1, ambiance: 0.6 };
  const sorties = {};
  let creux = null;     // baisse brève des ambiances pendant un bruit, pour qu'il ressorte
  const sons = {};      // id → { boucle, sources, tampons, dernier }
  const boucles = {};   // id → { source, gain } pour les ambiances en cours
  const bruits = new Set(); // bruits en train de sonner, pour que Silence les coupe aussi
  const ecouteurs = [];

  function signaler() { ecouteurs.forEach((f) => { try { f(); } catch (e) {} }); }
  function contexte() {
    if (!ctx) {
      ctx = new Contexte({ latencyHint: 'interactive' });
      const limite = ctx.createDynamicsCompressor(); // évite la saturation quand tout joue ensemble
      limite.threshold.value = -3; limite.knee.value = 0; limite.ratio.value = 20; limite.attack.value = 0.002; limite.release.value = 0.15;
      limite.connect(ctx.destination);
      creux = ctx.createGain(); creux.connect(limite);
      for (const g of Object.keys(niveaux)) {
        sorties[g] = ctx.createGain();
        sorties[g].gain.value = niveaux[g];
        sorties[g].connect(g === 'ambiance' ? creux : limite);
      }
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
    // Prépare des bruits d'avance (tous, ou ceux de la liste), pour qu'ils partent dès qu'on touche le bouton.
    // Les ambiances, bien plus longues, se chargent au premier toucher.
    preparer(ids) { return Promise.all((ids || Object.keys(sons)).map((id) => sons[id]).filter((s) => !s.boucle).flatMap((s) => s.sources.map((_, i) => tampon(s, i)))); },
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
        source.connect(gain).connect(sorties[son.boucle ? 'ambiance' : 'bruit']);
        if (son.boucle) {
          source.loop = true;
          gain.gain.setValueAtTime(0, c.currentTime);
          gain.gain.linearRampToValueAtTime(1, c.currentTime + FONDU_S);
          jeton.source = source; jeton.gain = gain;
        } else {
          const t = c.currentTime;
          creux.gain.cancelScheduledValues(t);
          creux.gain.setTargetAtTime(0.45, t, 0.02);
          creux.gain.setTargetAtTime(1, t + Math.min(audio.duration, 1.5) * 0.7, 0.25);
        }
        if (!son.boucle) { const b = { source, gain }; bruits.add(b); source.onended = () => bruits.delete(b); }
        source.start();
        return i + 1;
      } catch (e) {
        if (boucles[id] === jeton) { delete boucles[id]; signaler(); }
        throw e;
      }
    },
    arreter,
    toutArreter() {
      Object.keys(boucles).forEach(arreter);
      bruits.forEach((b) => { const t = ctx.currentTime; b.gain.gain.setTargetAtTime(0, t, FONDU_S / 4); b.source.stop(t + FONDU_S); });
    },
    enCours: (id) => !!boucles[id],
    // groupe : 'bruit' ou 'ambiance' ; v entre 0 et 1. Sans v, renvoie le réglage actuel.
    volume(groupe, v) {
      if (v != null) {
        niveaux[groupe] = Math.max(0, Math.min(1, v));
        if (sorties[groupe]) sorties[groupe].gain.setTargetAtTime(niveaux[groupe], ctx.currentTime, 0.03);
      }
      return niveaux[groupe];
    },
    surChangement(f) { ecouteurs.push(f); },
  };
})(window);
