"""For Sale end-to-end on emulated phones through the real UI (driver: shared/test/kit_e2e.py).

    python3 forsale/test/e2e.py <base_url> <players> [max_minutes]
"""
from pathlib import Path

HOOK, MAX = "__fs", 6
# What a player would do now, from what their own screen knows: in an auction, raise once in a while or pass; in a sale, pick a house and sell it.
PLAN = """() => {
  const c = window.__fs, v = c.V(); if (!v || !c.S.me || !v.waiting.includes(c.S.me)) return null;
  if (v.phase === 'buy') {
    const me = v.players[v.me], max = v.myCash + me.stake;
    if (max > v.high && Math.random() < 0.35) return { a: { type: 'bid', total: v.high + 1 }, taps: ['[data-act="bid"]'] };
    return { a: { type: 'pass' }, taps: ['[data-act="pass"]'] };
  }
  if (v.phase !== 'sell' || v.myPick != null) return null;
  const n = v.myOwned[Math.floor(Math.random() * v.myOwned.length)];
  return { a: { type: 'sell', card: n }, taps: [`.hand [data-n="${n}"]`, '[data-act="sell"]'] };
}"""

exec(open(Path(__file__).resolve().parents[2] / "shared/test/kit_e2e.py").read())
