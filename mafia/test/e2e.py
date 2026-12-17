"""Mafia end-to-end on emulated phones through the real UI (driver: shared/test/kit_e2e.py).

    python3 mafia/test/e2e.py <base_url> <players 5-20> [max_minutes]
"""
from pathlib import Path

HOOK, MAX = "__maf", 20
# What a player would do now, from what their own screen knows.
PLAN = """() => {
  const c = window.__maf, v = c.V(); if (!v || !c.S.me || !v.you) return null;
  const me = c.S.me, R = Math.random(), any = a => a[Math.floor(Math.random() * a.length)];
  const win = t => `.win[data-t="${t}"]:not(.sel)`;
  if (v.phase === 'deal') return v.waiting.includes(me) ? { a: { type: 'ready' }, taps: [document.querySelector('.rcard.open') ? '.lead' : '.rcard', '[data-act="ready"]'] } : null;
  if (!v.you.alive) return null;
  if (v.phase === 'night') {
    const n = v.night;
    if (n.pick === undefined || (n.duty === 'kill' && !n.done)) {
      const lead = n.duty === 'kill' && Object.entries(n.team).filter(([m, t]) => t && m !== me).sort()[0]?.[1];
      if (lead && lead === n.pick) return v.you.role === 'silencer' && !n.silence ? { a: { type: 'silence', target: null }, taps: ['[data-act="nohush"]'] } : null;
      if (n.pick && (!lead || me < Object.keys(n.team).sort()[1])) return v.you.role === 'silencer' && !n.silence ? { a: { type: 'silence', target: null }, taps: ['[data-act="nohush"]'] } : null;
      if (v.you.role === 'silencer' && n.pick && !n.silence) return { a: { type: 'silence', target: null }, taps: ['[data-act="nohush"]'] };
      if (n.duty === 'shoot' && R < .6) return { a: { type: 'pick', target: null }, taps: ['[data-act="nopick"]'] };
      const t = lead || any(n.can); return { a: { type: 'pick', target: t }, taps: [win(t), '[data-act="pick"]'] };
    }
    if (v.you.role === 'silencer' && !n.silence) { const t = any(n.can); return { a: { type: 'silence', target: t }, taps: [win(t), '[data-act="hush"]'] }; }
    return null;
  }
  if (v.silenced === me) return null;
  if (v.phase === 'day' && !v.called) return { a: { type: 'callvote' }, taps: ['[data-act="callvote"]'] };
  if (v.phase === 'vote' && !v.votes[me]) {
    if (R < .15) return { a: { type: 'vote', target: 'skip' }, taps: ['[data-act="skip"]'] };
    const cast = Object.values(v.votes).filter(t => t !== 'skip' && t !== me), t = cast.length && R < .75 ? any(cast) : any(v.players.filter(p => p.alive && p.id !== me)).id;
    return { a: { type: 'vote', target: t }, taps: [win(t), '[data-act="vote"]'] };
  }
  return null;
}"""

exec(open(Path(__file__).resolve().parents[2] / "shared/test/kit_e2e.py").read())
