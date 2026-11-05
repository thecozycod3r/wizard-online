"""Show end-to-end on emulated phones through the real UI (driver: shared/test/kit_e2e.py).

    python3 show/test/e2e.py <base_url> <players> [max_minutes]
"""
from pathlib import Path

HOOK, MAX = "__show", 8
# What a player would do from their own screen: Show on a low hand (two taps), shed a matching or high set, deal between rounds.
PLAN = """() => {
  const c = window.__show, v = c.V(); if (!v || !c.S.me) return null;
  if (v.phase === 'roundEnd') return c.room.isHost ? { a: { type: 'deal' }, taps: ['[data-act="deal"]'] } : null;
  if (v.phase !== 'play' || !v.waiting.includes(c.S.me)) return null;
  const E = c.E, jr = v.jokerRank, h = v.hand, key = E.rankKey, val = x => E.cardValue(x, jr);
  if (v.total <= 4) return { a: { type: 'show' }, taps: ['[data-act="show"]', '[data-act="show"]'] };
  const sel = cs => cs.map(x => `[data-act="card"][data-card="${x}"]`);
  const m = v.top ? h.filter(x => key(x) === key(v.top)) : [];
  if (m.length && m.length < h.length) return { a: { type: 'turn', cards: m, draw: 'stock' }, taps: [...sel(m), '[data-act="drop"]'] };
  const g = {}; for (const x of h) (g[key(x)] ||= []).push(x);
  const best = Object.values(g).sort((a, b) => val(b[0]) * b.length - val(a[0]) * a.length)[0];
  const pile = v.top && val(v.top) <= 2 && Math.random() < .7;
  return { a: { type: 'turn', cards: best, draw: pile ? 'pile' : 'stock' }, taps: [...sel(best), `[data-act="drop"][data-draw="${pile ? 'pile' : 'stock'}"]`] };
}"""

exec(open(Path(__file__).resolve().parents[2] / "shared/test/kit_e2e.py").read())
