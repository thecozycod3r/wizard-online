// Shardfront map: a hex-tile continent generated from a seed. Same seed → same map on every device, so the table only
// shares the seed. 30 provinces grouped into 6 regions; each region pays a bonus to whoever holds all of it.
export const NTERR = 30, NREG = 6, COLS = 20, ROWS = 14, SZ = 20;
const SQ3 = Math.sqrt(3);
const DIRS = [[[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]], [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]]];
const EDGE = [[0, 1], [5, 0], [4, 5], [3, 4], [2, 3], [1, 2]];
const REGION_NAMES = ["Ashmark", "Coralreach", "Ironspine", "Mirefen", "Sunhollow", "Frostvale", "Embervale", "Saltmere", "Greywatch", "Thornmoor"];
const SYL = ["ar", "vel", "dra", "mor", "kel", "tha", "zen", "or", "bal", "cyr", "du", "fen", "gal", "hol", "is", "jor", "kas", "lun", "mir", "nor", "pel", "quor", "ras", "sil", "tor", "ul", "var", "wen", "yr", "zor", "ka", "en", "te", "lo"];
const SUF = ["ia", "os", "ar", "en", "ith", "und", "mark", "hold", "reach", "moor", "fell", "gate", "ra", "on"];

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const key = (c, r) => r * COLS + c, col = k => k % COLS, row = k => (k / COLS) | 0;
const inb = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS;
export const center = k => [SZ * SQ3 * (col(k) + 0.5 * (row(k) & 1)), SZ * 1.5 * row(k)];
export const corner = (x, y, i) => { const a = Math.PI / 180 * (60 * i - 30); return [x + SZ * Math.cos(a), y + SZ * Math.sin(a)]; };
function nb(k) { const c = col(k), r = row(k); return DIRS[r & 1].map(([dc, dr]) => (inb(c + dc, r + dr) ? key(c + dc, r + dr) : -1)); }

const cache = new Map();
// → { seed, terr:[{id,name,region,adj,hexes,lx,ly}], regions:[{name,terrs,bonus}] }
export function genMap(seed) {
  seed = seed >>> 0;
  if (cache.has(seed)) return cache.get(seed);
  let m = null;
  for (let i = 0; !m; i++) m = tryMap((seed + i * 7919) >>> 0);
  m.seed = seed; cache.set(seed, m);
  return m;
}
function tryMap(seed) {
  const R = mulberry(seed);
  const waves = [...Array(5)].map(() => ({ a: R() * 6.283, f: 0.35 + R() * 0.5, p: R() * 6.283, amp: 0.05 + R() * 0.09 }));
  let land = new Set();
  for (let r = 1; r < ROWS - 1; r++) for (let c = 1; c < COLS - 1; c++) {
    const nx = (c - (COLS - 1) / 2) / (COLS / 2), ny = (r - (ROWS - 1) / 2) / (ROWS / 2);
    let n = 0; for (const w of waves) n += w.amp * Math.sin((c * Math.cos(w.a) + r * Math.sin(w.a)) * w.f + w.p);
    if (Math.hypot(nx, ny) + n < 0.93) land.add(key(c, r));
  }
  let best = []; const seen = new Set();
  for (const k of land) {
    if (seen.has(k)) continue; const q = [k], cells = [k]; seen.add(k);
    while (q.length) { const x = q.pop(); for (const y of nb(x)) if (y >= 0 && land.has(y) && !seen.has(y)) { seen.add(y); q.push(y); cells.push(y); } }
    if (cells.length > best.length) best = cells;
  }
  if (best.length < NTERR * 5) return null;
  land = new Set(best); const cells = best;
  const seeds = [cells[(R() * cells.length) | 0]];
  while (seeds.length < NTERR) {
    let bk = -1, bd = -1;
    for (let i = 0; i < 30; i++) {
      const k = cells[(R() * cells.length) | 0]; if (seeds.includes(k)) continue; const [x, y] = center(k);
      let md = 1e12; for (const s of seeds) { const [sx, sy] = center(s); md = Math.min(md, (x - sx) ** 2 + (y - sy) ** 2); }
      if (md > bd) { bd = md; bk = k; }
    }
    if (bk >= 0) seeds.push(bk);
  }
  const tOf = new Map(), hexes = seeds.map((s, i) => { tOf.set(s, i); return [s]; });
  let grew = true;
  while (grew) {
    grew = false;
    const order = hexes.map((h, i) => [h.length + R(), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    for (const i of order) {
      const fr = [];
      for (const k of hexes[i]) for (const y of nb(k)) if (y >= 0 && land.has(y) && !tOf.has(y)) fr.push(y);
      if (fr.length) { const k = fr[(R() * fr.length) | 0]; tOf.set(k, i); hexes[i].push(k); grew = true; }
    }
  }
  if (hexes.some(h => h.length < 3)) return null;
  const adj = hexes.map(() => new Set());
  for (const [k, i] of tOf) for (const y of nb(k)) if (y >= 0 && tOf.has(y) && tOf.get(y) !== i) adj[i].add(tOf.get(y));
  const A = adj.map(s => [...s].sort((a, b) => a - b));
  const hop = s => { const d = Array(NTERR).fill(1e9); d[s] = 0; const q = [s]; while (q.length) { const x = q.shift(); for (const y of A[x]) if (d[y] > d[x] + 1) { d[y] = d[x] + 1; q.push(y); } } return d; };
  const rs = [(R() * NTERR) | 0];
  while (rs.length < NREG) {
    const ds = rs.map(hop); let bi = -1, bd = -1;
    for (let i = 0; i < NTERR; i++) { if (rs.includes(i)) continue; const md = Math.min(...ds.map(d => d[i])) + R() * 0.6; if (md > bd) { bd = md; bi = i; } }
    rs.push(bi);
  }
  const rOf = Array(NTERR).fill(-1), regs = rs.map((t, g) => { rOf[t] = g; return [t]; });
  grew = true;
  while (grew) {
    grew = false;
    const order = regs.map((m, g) => [m.length + R(), g]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    for (const g of order) {
      let bt = -1, bs = -1;
      for (const t of regs[g]) for (const y of A[t]) if (rOf[y] < 0) { const s = A[y].filter(z => rOf[z] === g).length + R() * 0.5; if (s > bs) { bs = s; bt = y; } }
      if (bt >= 0) { rOf[bt] = g; regs[g].push(bt); grew = true; }
    }
  }
  if (regs.some(m => m.length < 2)) return null;
  const used = new Set(), pick = a => a[(R() * a.length) | 0], cap = s => s[0].toUpperCase() + s.slice(1);
  const mkName = () => { for (;;) { const n = cap(pick(SYL) + pick(SYL) + (R() < 0.55 ? pick(SUF) : "")); if (n.length > 3 && n.length < 11 && !used.has(n)) { used.add(n); return n; } } };
  const rnames = REGION_NAMES.map(n => [R(), n]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const terr = hexes.map((h, i) => {
    const mx = h.reduce((s, k) => s + center(k)[0], 0) / h.length, my = h.reduce((s, k) => s + center(k)[1], 0) / h.length;
    let bk = h[0], bd = 1e12; for (const k of h) { const [x, y] = center(k); const d = (x - mx) ** 2 + (y - my) ** 2; if (d < bd) { bd = d; bk = k; } }
    const [lx, ly] = center(bk);
    return { id: i, name: mkName(), region: rOf[i], adj: A[i], hexes: h.slice().sort((a, b) => a - b), lx, ly };
  });
  const regions = regs.map((m, g) => {
    const border = m.filter(t => A[t].some(y => rOf[y] !== g)).length;
    return { name: rnames[g], terrs: m.slice().sort((a, b) => a - b), bonus: Math.max(1, Math.round(border * 0.5 + m.length * 0.2)) };
  });
  return { terr, regions };
}

// SVG geometry for a map (client only): one path per province, border layers, label points and the viewBox.
const f1 = n => n.toFixed(1);
export function geometry(m) {
  const tOf = new Map(); m.terr.forEach(t => t.hexes.forEach(k => tOf.set(k, t.id)));
  const rOf = m.terr.map(t => t.region);
  const tpath = m.terr.map(() => ""), outline = m.terr.map(() => "");
  let base = "", thin = "", thick = "", coast = "", minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
  for (const [k, i] of tOf) {
    const [x, y] = center(k), cs = [0, 1, 2, 3, 4, 5].map(j => corner(x, y, j));
    for (const [a, b] of cs) { minx = Math.min(minx, a); maxx = Math.max(maxx, a); miny = Math.min(miny, b); maxy = Math.max(maxy, b); }
    const poly = "M" + cs.map(p => f1(p[0]) + " " + f1(p[1])).join("L") + "Z"; tpath[i] += poly; base += poly;
    nb(k).forEach((y2, d) => {
      const [p, q] = EDGE[d], seg = `M${f1(cs[p][0])} ${f1(cs[p][1])}L${f1(cs[q][0])} ${f1(cs[q][1])}`;
      if (y2 < 0 || !tOf.has(y2)) { coast += seg; outline[i] += seg; return; }
      const j = tOf.get(y2); if (j === i) return; outline[i] += seg;
      if (i < j) { if (rOf[i] !== rOf[j]) thick += seg; else thin += seg; }
    });
  }
  const pad = 16;
  return { tpath, outline, base, thin, thick, coast, x0: minx - pad, y0: miny - pad, w: maxx - minx + 2 * pad, h: maxy - miny + 2 * pad, vb: `${f1(minx - pad)} ${f1(miny - pad)} ${f1(maxx - minx + 2 * pad)} ${f1(maxy - miny + 2 * pad)}` };
}
