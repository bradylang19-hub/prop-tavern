// Chance that a player goes over ANY line, worked out from the sportsbook's main line and price.
// Works in Node and in the page. SHAPE is measured from finished games (see build notes in refresh.js).
(function (root) {
  const C = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.001208650973866179, -0.000005395239384953];
  const lgam = x => { let y = x, t = x + 5.5; t -= (x + 0.5) * Math.log(t); let s = 1.000000000190015; for (const v of C) s += v / ++y; return -t + Math.log(2.5066282746310005 * s / x); };
  // Counting stats: negative binomial with mean mu and spread r. P(X >= n)
  function atLeast(mu, r, n) { let s = 0; for (let k = 0; k < n; k++) s += Math.exp(lgam(k + r) - lgam(r) - lgam(k + 1) + r * Math.log(r / (r + mu)) + k * Math.log(mu / (r + mu))); return Math.min(1, Math.max(0, 1 - s)); }
  const count = (p, line, r) => { const n = Math.floor(line) + 1; let a = 0.01, b = Math.max(10, line * 4); for (let i = 0; i < 45; i++) { const m = (a + b) / 2; atLeast(m, r, n) > p ? b = m : a = m; } return a; };
  // Yardage: past results divided by their line, as evenly spaced percentiles, for small / medium / large lines
  function above(q, x) { const n = q.length; if (x <= q[0]) return 1 - 0.5 / n; for (let i = 1; i < n; i++) if (x < q[i]) { const f = (x - q[i - 1]) / (q[i] - q[i - 1] || 1); return 1 - (i - 0.5 + f) / n; } return 0.5 / n; }
  const lo = p => Math.log(p / (1 - p)), ex = x => 1 / (1 + Math.exp(-x));
  function over(shape, p, line, at) {
    if (at === line) return p;
    if (shape.r) return atLeast(count(p, line, shape.r), shape.r, Math.floor(at) + 1);
    const q = shape.q[line < shape.cut[0] ? 0 : line < shape.cut[1] ? 1 : 2];
    return ex(lo(above(q, at / line)) - lo(above(q, 1)) + lo(p));
  }
  root.Chance = { over, atLeast };
  if (typeof module !== 'undefined') module.exports = root.Chance;
})(typeof window !== 'undefined' ? window : {});
