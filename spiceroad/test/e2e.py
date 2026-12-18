"""Spice Road end-to-end on emulated phones through the real UI (driver: shared/test/kit_e2e.py).

    python3 spiceroad/test/e2e.py <base_url> <players> [max_minutes]
"""
from pathlib import Path

HOOK, MAX = "__sr", 5
# What a player would do now, from what their own screen knows: fill an order if one is affordable, else play a useful card,
# else rest, else take the free merchant card; put back extra spices when over 10.
PLAN = """() => {
  const c = window.__sr, v = c.V(); if (!v || !c.S.me || !v.waiting.includes(c.S.me)) return null;
  const me = v.players[v.me], car = me.caravan, B = c.E;
  if (v.phase === 'discard') {
    const over = Object.values(car).reduce((s, x) => s + x, 0) - 10, taps = [], drop = { Y: 0, R: 0, G: 0, B: 0 }; let k = over;
    for (const col of ['Y', 'R', 'G', 'B']) while (k > 0 && car[col] - drop[col] > 0) { drop[col]++; taps.push(`[data-act="drop"][data-c="${col}"]`); k--; }
    return { a: { type: 'discard', drop }, taps: [...taps, '[data-act="dropgo"]'] };
  }
  if (v.phase !== 'turn') return null;
  const ok = v.prow.findIndex(id => B.canAfford(car, window.__srCards[id].need));
  if (ok >= 0) return { a: { type: 'claim', idx: ok }, taps: [`[data-act="selp"][data-i="${ok}"]`, '[data-act="go"]'] };
  // aim at the order that's closest, and play the card that gets you nearest to it
  const W = { Y: 1, R: 2, G: 3, B: 4 }, NX = { Y: 'R', R: 'G', G: 'B' }, cols = ['Y', 'R', 'G', 'B'];
  const def = (t, need) => cols.reduce((s, x) => s + Math.max(0, need[x] - t[x]) * W[x], 0), tot = t => cols.reduce((s, x) => s + t[x], 0);
  const need = v.prow.map(id => window.__srCards[id].need).sort((a, b) => def(car, a) - def(car, b))[0];
  let best = null;
  for (const id of v.hand) {
    const cd = window.__srCards[id], t = { ...car }; let a, taps = [`.hand [data-id="${id}"]`];
    if (cd.kind === 'spice') { for (const x of cols) t[x] += cd.get[x]; a = { type: 'play', card: id }; }
    else if (cd.kind === 'up') { const ups = []; for (let k = 0; k < cd.n; k++) { const x = ['G', 'R', 'Y'].find(c => t[c] > need[c] && t[NX[c]] < need[NX[c]]) || ['R', 'Y'].find(c => t[c] > need[c] && need[NX[NX[c]]] > t[NX[NX[c]]]); if (!x) break; t[x]--; t[NX[x]]++; ups.push(x); taps.push(`[data-act="up"][data-c="${x}"]`); } if (!ups.length) continue; a = { type: 'play', card: id, ups }; }
    else { if (!B.timesMax(car, cd.give)) continue; for (const x of cols) t[x] += cd.get[x] - cd.give[x]; a = { type: 'play', card: id, times: 1 }; }
    const g = def(car, need) - def(t, need) - Math.max(0, tot(t) - 10) * 1.5;
    if (g > 0 && (!best || g > best.g)) best = { g, a, taps: [...taps, '[data-act="go"]'] };
  }
  if (best) return { a: best.a, taps: best.taps };
  if (v.played.length) return { a: { type: 'rest' }, taps: ['[data-act="rest"]'] };
  if (v.market.length) return { a: { type: 'acquire', idx: 0 }, taps: ['[data-act="selm"][data-i="0"]', '[data-act="go"]'] };
  const sp = v.hand.find(id => window.__srCards[id].kind === 'spice'); return { a: { type: 'play', card: sp }, taps: [`.hand [data-id="${sp}"]`, '[data-act="go"]'] };
}"""

exec(open(Path(__file__).resolve().parents[2] / "shared/test/kit_e2e.py").read())
