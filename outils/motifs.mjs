// Dessine les entrelacs de l'habillage (css/app.css, variables --entrelacs-*) : node outils/motifs.mjs
// Deux brins croisés, calculés : rien n'est copié d'une image existante. Coller la sortie dans :root si une couleur change.
const points = (f, a, b, n) => Array.from({ length: n + 1 }, (_, i) => f(a + (b - a) * i / n).map((v) => v.toFixed(1)).join(' '));
export function entrelacs(brin, fond, pas, epais, vertical) {
  const milieu = epais / 2; const ampleur = milieu - 3.2;
  const onde = (sens) => (t) => { const v = milieu + sens * ampleur * Math.sin(2 * Math.PI * t / pas); return vertical ? [v, t] : [t, v]; };
  const trait = (l) => { const d = 'M' + l.join('L'); return `<path d="${d}" stroke="${fond}" stroke-width="6.4"/><path d="${d}" stroke="${brin}" stroke-width="3"/>`; };
  // Le premier brin est repassé au milieu : il passe dessus une fois sur deux.
  const brins = trait(points(onde(-1), -4, pas + 4, 28)) + trait(points(onde(1), -4, pas + 4, 28)) + trait(points(onde(-1), pas * 0.33, pas * 0.67, 10));
  const [w, h] = vertical ? [epais, pas] : [pas, epais];
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" fill="none">${brins}</svg>`)}")`;
}
for (const [nom, ...x] of [['bande', '#b48b3c', '#130d08', 44, 16], ['cote', '#b48b3c', '#130d08', 44, 16, true], ['titre', '#8d7038', '#1b130c', 33, 12], ['carte', '#dcb04e', '#33250f', 44, 16]]) console.log(`  --entrelacs-${nom}: ${entrelacs(...x)};`);
