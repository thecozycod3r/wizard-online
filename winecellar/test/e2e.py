"""Wine Cellar end-to-end on emulated phones through the real UI (driver: shared/test/kit_e2e.py).

    python3 winecellar/test/e2e.py <base_url> <players> [max_minutes]
"""
from pathlib import Path

HOOK, MAX = "__wc", 8
# What a player would do now, from what their own screen knows: keep a client, bid a random bottle, take a random prize top or bottom.
PLAN = """() => {
  const c = window.__wc, v = c.V(); if (!v || !c.S.me || !v.waiting.includes(c.S.me)) return null;
  if (v.phase === 'client') { const id = v.offers[0]; return { a: { type: 'client', id }, taps: [`.offers [data-id="${id}"]`, '[data-act="keep"]'] }; }
  if (v.phase === 'bid') { if (v.myBid != null) return null; const n = v.hand[Math.floor(Math.random() * v.hand.length)]; return { a: { type: 'bid', card: n }, taps: [`.hand [data-n="${n}"]`, '[data-act="bid"]'] }; }
  if (v.phase === 'take') {
    const n = v.prizes[Math.floor(Math.random() * v.prizes.length)], first = !v.players[v.me].cellar.length, end = first || Math.random() < .5 ? 'top' : 'bottom';
    return { a: { type: 'take', card: n, end }, taps: [`.prizes [data-n="${n}"]`, `[data-act="take"][data-end="${end}"]`] };
  }
  return null;
}"""

exec(open(Path(__file__).resolve().parents[2] / "shared/test/kit_e2e.py").read())
