"""Shardfront end-to-end on emulated phones through the real UI (driver: shared/test/kit_e2e.py).

    python3 shardfront/test/e2e.py <base_url> <players> [max_minutes]
"""
from pathlib import Path

HOOK, MAX = "__shard", 6
# Each phone asks the engine's bot what to do from what its own screen shows, then taps it: provinces on the map, dock buttons.
PLAN = """() => {
  const c = window.__shard, v = c.V(); if (!v || !c.S.me || v.phase === 'gameOver' || !v.waiting.includes(c.S.me)) return null;
  const E = c.E, G = { seed: v.seed, owner: v.owner, armies: v.armies, cur: v.cur, phase: v.phase, pending: v.pending, pool: v.pool,
    players: v.players.map(p => ({ id: p.id })), crates: Object.fromEntries(v.players.map(p => [p.id, p.crates])) };
  const a = E.botAction(G, c.S.me); if (!a) return null;
  const pv = t => `#pv${t} circle`;
  if (a.type === 'trade') return { a, taps: ['[data-act="trade"]'] };
  if (a.type === 'place') return { a: { ...a, n: v.pool }, taps: ['[data-act="amt"][data-v="all"]', pv(a.t)] };
  if (a.type === 'attack') return { a, taps: [pv(a.from), pv(a.to), '[data-act="blitz"]'] };
  if (a.type === 'move') return { a: { type: 'move', n: v.pending.max }, taps: ['[data-act="move"]'] };
  if (a.type === 'endAttack') return { a, taps: ['[data-act="endAttack"]'] };
  if (a.type === 'fortify') return { a, taps: [pv(a.from), pv(a.to), '[data-act="fortify"]'] };
  return { a, taps: ['[data-act="end"]'] };
}"""

exec(open(Path(__file__).resolve().parents[2] / "shared/test/kit_e2e.py").read())
