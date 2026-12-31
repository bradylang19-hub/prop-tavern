// Plays a game many times and keeps a box score. Works in Node and in the page.
// The score comes first (from the sportsbook's price and total, or team averages when there is no line), then it is
// handed out to the players by what they usually do, so every box score adds up to its final.
(function (root) {
  const R = Math.random, N = () => { let u = 0; while (!u) u = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * R()); };
  const P = m => { if (!(m > 0)) return 0; if (m > 30) return Math.max(0, Math.round(m + N() * Math.sqrt(m))); const l = Math.exp(-m); let k = 0, p = 1; do { k++; p *= R(); } while (p > l); return k - 1; };
  const form = s => Math.exp(N() * s - s * s / 2), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
  const pick = (w, t) => { let r = R() * t; for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0) return i; return w.length - 1; };
  const cdf = x => { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989423 * Math.exp(-x * x / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - d : d; };
  const inv = p => { let a = -5, b = 5; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; cdf(m) < p ? a = m : b = m; } return a; };
  const SD = { nfl: [13.4, 13.4], cfb: [15.5, 16], nba: [13, 18.5], cbb: [11, 17], wnba: [12, 16.5] }, HOME = { nfl: 1.5, cfb: 2.3, nba: 2.2, cbb: 3, wnba: 2, nhl: 0.2, soc: 0.3 };
  const pois = (l, k) => { let p = Math.exp(-l); for (let i = 1; i <= k; i++) p *= l / i; return p; };
  const goals = (a, h) => { let A = 0, H = 0, D = 0; for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { const p = pois(a, i) * pois(h, j); i > j ? A += p : i < j ? H += p : D += p; } return [A, H, D]; };
  // What each side is expected to score
  function expect(g) {
    const low = g.lg === 'nhl' || g.lg === 'soc', st = (s, r) => { const k = Object.keys(g[s].st || {}).find(k => r.test(k)); return k ? parseFloat(g[s].st[k]) : NaN; }, FOR = /^(points|goals) per game$/i, AG = /^(points|goals) allowed$/i;
    if (g.ml && g.to) {
      if (low) {
        let a = 0.5, b = 12; const o = l => { let s = 0; for (let k = 0; k <= Math.floor(g.to.line); k++) s += pois(l, k); if (Number.isInteger(g.to.line)) { const push = pois(l, g.to.line); return (1 - s) / (1 - push); } return 1 - s; };
        for (let i = 0; i < 40; i++) { const m = (a + b) / 2; o(m) < g.to.p ? a = m : b = m; }
        const T = a, want = g.ml.d ? g.ml.p / (g.ml.p + g.ml.h) : g.ml.p; let x = 0.03, y = 0.97; for (let i = 0; i < 40; i++) { const m = (x + y) / 2, [A, H, D] = goals(T * m, T * (1 - m)); (g.ml.d ? A / (A + H) : A + D / 2) < want ? x = m : y = m; }
        return { e: [T * x, T * (1 - x)], from: 'line' };
      }
      const [sm, st2] = SD[g.lg], T = g.to.line + st2 * inv(g.to.p) , M = sm * inv(clamp(1 - g.ml.p, 0.01, 0.99)); return { e: [Math.max(3, (T - M) / 2), Math.max(3, (T + M) / 2)], from: 'line' };
    }
    const v = ['away', 'home'].map(s => [st(s, FOR), st(s, AG)]); if (g.lg === 'soc' || !v.flat().every(x => x > 0)) return null;
    const h = g.neutral ? 0 : HOME[g.lg] / 2; return { e: [(v[0][0] + v[1][1]) / 2 - h, (v[1][0] + v[0][1]) / 2 + h], from: 'stats' };
  }
  const B = lg => /nba|cbb/.test(lg) ? 'hoop' : /nfl|cfb/.test(lg) ? 'foot' : lg;
  // One team's box score in basketball: hand out the points a basket at a time
  function hoop(pl, S, k, ot) {
    const f = pl.map(p => form(p.v || 0.27)), tot = pl.map((p, i) => (p.pts + 0.2) * f[i]), W = sum(tot, x => x), box = pl.map((p, i) => ({ pts: 0, reb: P(p.reb * k * ot * form(0.22)), ast: P(p.ast * k * ot * Math.sqrt(f[i]) * form(0.15)), th: 0, stl: P(p.stl * k), blk: P(p.blk * k), to: P(p.to * k) }));
    for (let left = S; left > 0;) { const i = pick(tot, W), p = pl[i], r = R(); let n = r < p.s3 ? 3 : r < p.s3 + p.s1 ? 1 : 2; if (n > left) n = left; box[i].pts += n; if (n === 3) box[i].th++; left -= n; }
    return box;
  }
  function foot(T, E, lg) {
    const pl = T.pl, box = pl.map(() => ({ cmp: 0, att: 0, py: 0, ptd: 0, int: 0, car: 0, ry: 0, rtd: 0, rec: 0, rcy: 0, rctd: 0 })), nd = lg === 'nfl' ? 11 : 12.2, n = Math.round(nd + N() * 0.9), rho = 0.62, a = clamp(E / nd / (6.95 + 3 * rho), 0.02, 0.8), b = Math.min(rho * a, 0.95 - a);
    let td = 0, fg = 0, xp = 0; for (let i = 0; i < n; i++) { const r = R(); if (r < a) { td++; if (R() < 0.95) xp++; } else if (r < a + b) fg++; }
    const q = T.qb, x = Math.pow(E / (T.ppg || E), 0.6), xt = nd * a, share = T.pshare; let pt = 0, rt = 0; for (let i = 0; i < td; i++) { if (R() < 0.05) continue; R() < share ? pt++ : rt++; }
    if (q >= 0) {
      const p = pl[q], u = box[q], f = form(0.2); u.att = Math.max(8, Math.round(p.att * form(0.17))); u.cmp = clamp(Math.round(u.att * clamp(p.cmp / p.att + N() * 0.065, 0.3, 0.9)), 1, u.att); u.py = Math.max(0, Math.round(p.py / p.cmp * u.cmp * f * x * (1 + 0.05 * (pt - xt * share)))); u.int = P(p.int); u.ptd = Math.min(pt, u.cmp);
      const w = pl.map(p => p.rec > 0 ? p.rec * form(0.42) : 0), W = sum(w, v => v); if (W) {
        for (let i = 0; i < u.cmp; i++) box[pick(w, W)].rec++;
        const y = box.map((o, i) => o.rec ? pl[i].rcy / pl[i].rec * Array.from({ length: o.rec }, () => form(0.75)).reduce((s, v) => s + v, 0) : 0), Y = sum(y, v => v) || 1; box.forEach((o, i) => { o.rcy = Math.round(y[i] / Y * u.py); }); u.py = sum(box, o => o.rcy);
        const tw = box.map((o, i) => o.rec ? pl[i].rctd + 0.02 * pl[i].rec + 0.01 : 0), TW = sum(tw, v => v); for (let i = 0; i < u.ptd; i++) box[pick(tw, TW)].rctd++;
      }
    }
    pl.forEach((p, i) => { if (p.car > 0.2) { const c = P(p.car * form(0.22)); box[i].car = c; box[i].ry = c ? Math.round(c * (p.ry / p.car) * Math.sqrt(x) + N() * Math.sqrt(c) * 5) : 0; } });
    const rw = pl.map((p, i) => box[i].car ? p.rtd + 0.012 * p.car : 0), RW = sum(rw, v => v); if (RW) for (let i = 0; i < rt; i++) { const o = box[pick(rw, RW)]; o.rtd++; o.ry = Math.max(o.ry, 1); }
    return [6 * td + xp + 3 * fg, box];
  }
  function ice(T, g, lg) { // goals, then assists and shots
    const pl = T.pl, soc = lg === 'soc', on = pl.map(p => p.gk ? 0 : !soc || R() < p.st ? 1 : 0), box = pl.map((p, i) => ({ g: 0, a: 0, sh: on[i] ? P(p.sh * form(0.25)) : 0, sot: 0, sv: 0, ga: 0 })), w = pl.map((p, i) => on[i] * (p.g + 0.05 * p.sh + 0.002)), W = sum(w, v => v), a = pl.map((p, i) => on[i] * (p.a + 0.01));
    for (let k = 0; k < g && W; k++) { const s = pick(w, W); box[s].g++; const m = a.map((v, i) => i === s ? 0 : v), M = sum(m, v => v); let n = soc ? (R() < 0.74 ? 1 : 0) : R() < 0.06 ? 0 : R() < 0.21 ? 1 : 2, first = -1; while (n-- && M) { const i = pick(m, M); if (i !== first) box[i].a++; first = i; } }
    box.forEach((o, i) => { o.sh = Math.max(o.sh, o.g); if (soc) { o.sot = o.g; for (let k = o.g; k < o.sh; k++) if (R() < clamp((pl[i].sot - pl[i].g) / Math.max(0.05, pl[i].sh - pl[i].g), 0.05, 0.7)) o.sot++; } }); return box;
  }
  const PPR = { ppr: 1, half: 0.5, std: 0 };
  const fpts = (lg, o, mode = 'ppr') => ({ hoop: () => o.pts + 1.2 * o.reb + 1.5 * o.ast + 3 * o.stl + 3 * o.blk - o.to, foot: () => o.py / 25 + 4 * o.ptd - o.int + (o.ry + o.rcy) / 10 + 6 * (o.rtd + o.rctd) + PPR[mode] * o.rec, nhl: () => o.sv || o.ga ? 0.6 * o.sv - 3 * o.ga + (o.w ? 6 : 0) : 8 * o.g + 5 * o.a + 1.5 * o.sh, soc: () => o.gk ? 2 * o.sv - 2 * o.ga : 10 * o.g + 6 * o.a + 1 * o.sh + 1 * o.sot }[B(lg)]());
  // Season averages add up to more than one game's work when regulars have missed time: take the extra from the fringe, not the stars
  function trim(pl, get, set, target) { const v = pl.map(get), tot = sum(v, x => x), mx = Math.max(...v); if (!(tot > target) || !mx) return; const w = v.map((x, i) => pl[i].ln ? 0 : x * (1 - x / mx)), W = sum(w, x => x); if (!W) return; const l = Math.min(1, (tot - target) / W); pl.forEach((p, i) => set(p, v[i] - l * w[i])); }
  // A posted line says who is starting and how big a role to expect, so it counts for half (more for a player with a new role)
  const LINE = { 'passing yards': ['py', 1], completions: ['cmp', 1], 'pass attempts': ['att', 1], carries: ['car', 1.03], 'rushing yards': ['ry', 1.08], 'receiving yards': ['rcy', 1.1], receptions: ['rec', 1.04], points: ['pts', 1.02], rebounds: ['reb', 1.03], assists: ['ast', 1.03], 'threes made': ['th', 1.05], 'shots on goal': ['sh', 1.05] };
  const lined = (lg, raw, props) => { const k = B(lg); if (k === 'soc') return raw; const m = {}; for (const p of props) if (!p.pj && LINE[p.stat] && !(k === 'nhl' && p.stat !== 'shots on goal')) (m[p.id] ??= []).push(p); return raw.map(p => { const l = m[p.id]; if (!l) return p; const q = { ...p, ln: 1 }; for (const x of l) { const [key, f] = LINE[x.stat], v = x.line * f, o = q[key] || 0; q[key] = o ? (Math.abs(v / o - 1) > 0.4 ? 0.2 * o + 0.8 * v : 0.5 * o + 0.5 * v) : v; if (key === 'py' || key === 'att') q.go = 1; } if (q.go) { if (!(q.att > 15)) q.att = 31; if (!(q.cmp > 8)) q.cmp = q.att * 0.62; q.cmp = Math.min(q.cmp, q.att * 0.8); if (p.att && p.att < q.att) q.ptd = Math.max(q.ptd, Math.min(1.3, p.ptd * q.att / p.att)); } return q; }); };
  // Ready a team once: who plays, their share of the work, and scale to the expected score
  function ready(lg, raw, E) {
    const k = B(lg), pl = raw.map(p => ({ ...p })); if (k === 'hoop') {
      const full = lg === 'nba' ? 240 : 200; pl.sort((a, b) => b.min - a.min); const t = pl.slice(0, lg === 'nba' ? 11 : 10); trim(t, p => p.min, (p, v) => { const f = v / p.min; p.min = v; for (const q of ['reb', 'ast', 'stl', 'blk', 'to', 'pts']) p[q] *= f; }, full); const m = sum(t, p => p.min), up = clamp(full / m, 0.75, 1.22), pts = sum(t, p => p.pts) || 1; t.forEach(p => { const n = p.min; p.min = Math.min(lg === 'nba' ? 38 : 37, p.min * up); const f = n ? p.min / n : 1; for (const q of ['reb', 'ast', 'stl', 'blk', 'to', 'pts']) p[q] *= f; const s = 3 * p.th + p.ft + 2 * p.f2 || 1, ev = p.th + p.ft + p.f2 || 1; p.s3 = p.th / ev; p.s1 = p.ft / ev; });
      t.forEach(p => { p.pts /= Math.max(1, p.s3 * 3 + p.s1 + (1 - p.s3 - p.s1) * 2) / 2; }); return { pl: t, k: clamp(Math.pow(E / (pts * up), 0.5), 0.8, 1.25) };
    }
    if (k === 'foot') { let qb = -1; pl.forEach((p, i) => { if (p.att > 5 && (qb < 0 || (p.go || 0) > (pl[qb].go || 0) || (p.go || 0) === (pl[qb].go || 0) && p.att * p.gp > pl[qb].att * pl[qb].gp)) qb = i; }); pl.forEach((p, i) => { if (i !== qb && p.att > 5) p.car = 0; }); if (qb >= 0) trim(pl, p => p.rec, (p, v) => { const f = p.rec ? v / p.rec : 0; p.rec = v; p.rcy *= f; p.rctd *= f; }, pl[qb].cmp); trim(pl, p => p.car, (p, v) => { const f = p.car ? v / p.car : 0; p.car = v; p.ry *= f; p.rtd *= f; }, lg === 'nfl' ? 27 : 36); const a = sum(pl, p => p.ptd * p.gp), b = sum(pl, p => p.rtd * p.gp); return { pl, qb, pshare: a + b > 4 ? clamp(a / (a + b), 0.35, 0.8) : 0.6 }; }
    return { pl };
  }
  // typical: true sets the scores to what each team usually puts up, to compare this matchup with a normal night
  function setup(g, away, home, props = [], typical) { const x = expect(g); if (!x || !away?.length || !home?.length) return null; if (typical) x.e = ['away', 'home'].map((s, i) => { const v = Object.entries(g[s].st || {}).find(([k]) => /^(points|goals) per game$/i.test(k)); return v && parseFloat(v[1]) > 0 ? parseFloat(v[1]) : g.lg === 'soc' ? 1.35 : x.e[i]; }); const T = [away, home].map((t, i) => lined(g.lg, t, props.filter(p => !p.side || p.side === (i ? 'home' : 'away')))).map((t, i) => ready(g.lg, t, x.e[i])); ['away', 'home'].forEach((s, i) => { const v = Object.entries(g[s].st || {}).find(([k]) => /^points per game$/i.test(k)); T[i].ppg = v ? parseFloat(v[1]) : null; }); return { g, T, e: x.e, from: x.from, k: B(g.lg) }; }
  function once(s) {
    const { g, T, e, k } = s, lg = g.lg; let S, X, ot = 0;
    if (k === 'hoop') { const t = e[0] + e[1] + N() * SD[lg][1], m = e[1] - e[0] + N() * SD[lg][0]; S = [Math.max(30, Math.round((t - m) / 2)), Math.max(30, Math.round((t + m) / 2))]; while (S[0] === S[1]) { ot++; const b = lg === 'nba' ? 11 : 10; S = [S[0] + P(b), S[1] + P(b)]; } X = T.map((t, i) => hoop(t.pl, S[i], t.k, 1 + ot * 0.1)); }
    else if (k === 'foot') { const r = T.map((t, i) => foot(t, e[i], lg)); S = r.map(x => x[0]); X = r.map(x => x[1]); if (S[0] === S[1] && !(lg === 'nfl' && R() < 0.05)) { ot = 1; S[R() < 0.5 ? 0 : 1] += R() < 0.6 ? 3 : 6; } }
    else {
      S = e.map(P); const reg = [...S]; if (lg === 'nhl' && S[0] === S[1]) { ot = 1; S[R() < e[0] / (e[0] + e[1]) ? 0 : 1]++; }
      const so = ot && R() < 0.35; X = T.map((t, i) => ice(t, so ? reg[i] : S[i], lg)); T.forEach((t, i) => t.pl.forEach((p, j) => { if (!p.gk) return; const o = X[i][j], opp = X[1 - i]; o.ga = so ? reg[1 - i] : S[1 - i]; o.sv = Math.max(0, (lg === 'soc' ? sum(opp, x => x.sot) : sum(opp, x => x.sh)) - o.ga); o.w = S[i] > S[1 - i]; o.gk = 1; }));
    }
    return { S, X, ot };
  }
  const STAT = { 'passing yards': o => o.py, completions: o => o.cmp, 'pass attempts': o => o.att, 'passing TDs': o => o.ptd, carries: o => o.car, 'rushing yards': o => o.ry, 'receiving yards': o => o.rcy, receptions: o => o.rec, 'rush + rec yards': o => o.ry + o.rcy, rebounds: o => o.reb, assists: o => o.ast ?? o.a, 'threes made': o => o.th, 'pts + reb + ast': o => o.pts + o.reb + o.ast, 'pts + reb': o => o.pts + o.reb, 'pts + ast': o => o.pts + o.ast, 'reb + ast': o => o.reb + o.ast, points: o => o.pts ?? o.g + o.a, 'shots on goal': o => o.sh, saves: o => o.sv, goals: o => o.g, shots: o => o.sh, 'shots on target': o => o.sot };
  // Keeps running totals so any number of games can be added in slices
  function start(s, props = [], mode = 'ppr') {
    const A = s.T.map(t => t.pl.map(() => ({ sum: {}, f: [], hi: 0 }))), at = props.map(p => { for (let i = 0; i < 2; i++) { if (p.side && p.side !== (i ? 'home' : 'away')) continue; const j = s.T[i].pl.findIndex(x => x.id === p.id); if (j >= 0 && STAT[p.stat]) return [i, j, STAT[p.stat], p.line]; } return null; }), hits = props.map(() => [0, 0]), r = { n: 0, w: [0, 0, 0], pts: [0, 0], cover: [0, 0], over: [0, 0], ot: 0, games: [], finals: {} };
    const add = n => { for (let q = 0; q < n; q++) {
      const o = once(s), [a, h] = o.S; r.n++; r.w[a > h ? 0 : h > a ? 1 : 2]++; r.pts[0] += a; r.pts[1] += h; if (o.ot) r.ot++; const f = a + '-' + h; r.finals[f] = (r.finals[f] || 0) + 1;
      if (s.g.sp) { const d = h + s.g.sp.line - a; if (d) r.cover[d > 0 ? 1 : 0]++; } if (s.g.to) { const d = a + h - s.g.to.line; if (d) r.over[d > 0 ? 0 : 1]++; }
      o.X.forEach((X, i) => X.forEach((b, j) => { const z = A[i][j], v = fpts(s.g.lg, b, mode); z.f.push(v); for (const k in b) z.sum[k] = (z.sum[k] || 0) + +b[k]; }));
      at.forEach((x, i) => { if (!x) return; const v = x[2](o.X[x[0]][x[1]]); if (v > x[3]) hits[i][0]++; else if (v < x[3]) hits[i][1]++; });
      if (r.games.length < 400) r.games.push(o); } };
    const done = () => { const n = r.n, e = r.pts.map(x => x / n), fav = r.w[0] >= r.w[1] ? 0 : 1, near = r.games.map(o => [o, Math.abs(o.S[0] - e[0]) + Math.abs(o.S[1] - e[1]) + (o.S[fav] > o.S[1 - fav] ? 0 : 50)]).sort((x, y) => x[1] - y[1])[0][0];
      const box = s.T.map((t, i) => t.pl.map((p, j) => { const z = A[i][j], f = Float64Array.from(z.f).sort(), m = {}; for (const k in z.sum) m[k] = z.sum[k] / n; return { id: p.id, n: p.n, pos: p.pos, gk: p.gk, i, j, m, f: z.f.reduce((a, b) => a + b, 0) / n, lo: f[Math.floor(n * 0.1)], hi: f[Math.min(n - 1, Math.floor(n * 0.9))] }; }));
      return { n, from: s.from, w: r.w.map(x => x / n), e, cover: r.cover.map(x => x / (r.cover[0] + r.cover[1] || 1)), over: r.over.map(x => x / (r.over[0] + r.over[1] || 1)), ot: r.ot / n, box, near, last: r.games[r.games.length - 1], props: hits.map((h, i) => at[i] && h[0] + h[1] ? h[0] / (h[0] + h[1]) : null), top: Object.entries(r.finals).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => [x[0], x[1] / n]) }; };
    return { add, done, get n() { return r.n; } };
  }
  const run = (g, away, home, n = 1000, props = [], mode) => { const s = setup(g, away, home, props); if (!s) return null; const r = start(s, props, mode); r.add(n); return r.done(); };
  root.Sim = { setup, start, run, expect, fpts, kind: B };
  if (typeof module !== 'undefined') module.exports = root.Sim;
})(typeof window !== 'undefined' ? window : {});
