"""Shardfront end-to-end on emulated phones through the real UI (driver: shared/test/kit_e2e.py).

    python3 shardfront/test/e2e.py <base_url> <players> [max_minutes]
"""
from pathlib import Path

HOOK, MAX = "__shard", 6
# Each phone asks the engine's bot what to do from what its own screen shows, then taps it: provinces on the map, dock buttons.
PLAN = """() => {
  const c = window.__shard, v = c.V(); if (!v || !c.S.me || v.phase === 'gameOver' || !v.waiting.includes(c.S.me)) return null;
  const E = c.E, me = c.S.me;
  const G = { v: 2, owner: v.owner, armies: v.armies, cur: v.cur, phase: v.phase, pending: v.pending, pool: v.pool, battle: v.battle,
    placementStarted: v.placementStarted, bonusUsed: v.bonusUsed, setupLeft: v.setupLeft,
    players: v.players.map(p => ({ id: p.id })), status: Object.fromEntries(v.players.map(p => [p.id, p.status])),
    hands: Object.fromEntries(v.players.map(p => [p.id, p.id === me ? v.hand.map(h => h.id) : []])) };
  const a = E.botAction(G, me); if (!a) return null;
  const pv = t => `#pv${t} circle`;
  if (a.type === 'claim') return { a, taps: [pv(a.t)] };
  if (a.type === 'place' && ['setup', 'neutral'].includes(v.phase)) return { a, taps: [pv(a.t)] };
  if (a.type === 'place') return { a: { ...a, n: v.pool }, taps: ['[data-act="amt"][data-v="all"]', pv(a.t)] };
  if (a.type === 'defend') return { a, taps: [`[data-act="defend"][data-dice="${a.dice}"]`] };
  if (a.type === 'trade') return { a, taps: ['.riskhand:not([open]) summary', ...a.cards.map(id => `[data-act="card"][data-card="${id}"]`), '[data-act="trade"]'].slice(document.querySelector('.riskhand[open]') ? 1 : 0) };
  if (a.type === 'attack') return { a, taps: [pv(a.from), pv(a.to), `[data-act="roll"][data-dice="${a.dice}"]`] };
  if (a.type === 'move') return { a: { type: 'move', n: v.pending.max }, taps: ['[data-act="move"]'] };
  if (a.type === 'endAttack') return { a, taps: ['[data-act="endAttack"]'] };
  if (a.type === 'fortify') return { a, taps: [pv(a.from), pv(a.to), '[data-act="fortify"]'] };
  return { a, taps: ['[data-act="end"]'] };
}"""

exec(open(Path(__file__).resolve().parents[2] / "shared/test/kit_e2e.py").read())
