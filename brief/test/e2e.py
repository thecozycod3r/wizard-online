"""Pictionary end-to-end on emulated phones through the real UI (driver: shared/test/kit_e2e.py).

    python3 brief/test/e2e.py <base_url> <players> [max_minutes]
"""
from pathlib import Path

HOOK, MAX = "__br", 20
# What a player would do now, from what their own screen knows. Guessers type made-up words; the drawer decides the turn.
PLAN = """() => {
  const c = window.__br, v = c.V(); if (!v || !c.S.me) return null;
  const me = c.S.me, R = Math.random(), cur = v.cur, drawer = cur && cur.drawer === me;
  if (v.phase === 'setup') return v.ready && v.me === 0 ? { a: { type: 'begin' }, taps: ['[data-act="begin"]'] } : null;
  if (v.phase === 'pick' && drawer) { const d = ['clients', 'jargon', 'life', 'random'][Math.floor(R * 4)]; return { a: { type: 'deck', deck: d }, taps: [`[data-act="deck"][data-d="${d}"]`] }; }
  if (v.phase === 'draw' && drawer) {
    if (R < .3) return { a: { type: 'clear' }, taps: ['[data-act="clear"]'] };
    if (R < .65) { if (cur.all) { const t = v.order[0]; return { a: { type: 'said', team: t }, taps: [`[data-act="said"][data-t="${t}"]`] }; } return { a: { type: 'said' }, taps: ['[data-act="said"]'] }; }
    return { a: { type: 'skip' }, taps: ['[data-act="skip"]'] };
  }
  if (v.phase === 'steal' && drawer && R < .4) { const t = v.order.find(x => x !== cur.team); return { a: { type: 'said', team: t }, taps: [`[data-act="said"][data-t="${t}"]`] }; }
  if ((v.phase === 'draw' || v.phase === 'steal') && v.canGuess && R < .5) {
    const text = 'guess' + Math.random().toString(36).slice(2, 5), box = document.getElementById('guess');
    if (box) box.value = text;
    return { a: { type: 'guess', text }, taps: ['#gform button'] };
  }
  if (v.phase === 'reveal' && drawer) return { a: { type: 'next' }, taps: ['[data-act="next"]'] };
  return null;
}"""

exec(open(Path(__file__).resolve().parents[2] / "shared/test/kit_e2e.py").read())
