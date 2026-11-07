"""Shared lesson helpers for the Kings Cup and Ride the Bus video tutorials (kit games).

kingscup/test/tutorial.py and ridebus/test/tutorial.py exec() this file before shared/test/tutorial.py (the recorder).
Captions sit at the bottom, and jump to the top while the dock (bottom of the screen) is spotlit.
A copy of the caption helpers in uno/test/tutorial_common.py.
"""

CAP_CSS = """(() => { if (document.getElementById('tut-cap-css')) return; const s = document.createElement('style'); s.id = 'tut-cap-css';
  s.textContent = `#tut-cap{transition:opacity .35s,top .45s,bottom .45s}
  #tut-cap.top{top:14px;bottom:auto} #tut-chap{left:12px;top:14px;max-width:126px;white-space:normal;border-radius:12px;line-height:1.4;letter-spacing:.16em}`;
  document.documentElement.append(s); })()"""


def cap(t, where="top"):
    """Move the caption bar to the top or bottom of the screen."""
    t.ev(CAP_CSS); t.ev(f"() => document.getElementById('tut-cap')?.classList.toggle('top', {'true' if where == 'top' else 'false'})")


def autocap(t, default="top", flip=(".opps", ".bar")):
    """Captions sit at `default` (top for UNO: the hand is at the bottom), and move to the other edge while a control
    whose selector starts with one of `flip` is spotlit, so the caption never covers what it is talking about."""
    if getattr(t, "_autocap", False): return
    t._autocap = True; spot0, unspot0, say0 = t.spot, t.unspot, t.say; state = {"sel": None}
    other = "bottom" if default == "top" else "top"
    def spot(sel, pad=8, ms=0): state["sel"] = sel; return spot0(sel, pad, ms)
    def unspot(): state["sel"] = None; return unspot0()
    def say(title, body="", ms=None):
        sel = state["sel"] or ""
        cap(t, other if any(sel.startswith(x) for x in flip) else default); return say0(title, body, ms)
    t.spot, t.unspot, t.say = spot, unspot, say


def friend_leave(p):
    """A friend leaves right after the start. Their welcome splash would block the Leave button for ~5 s, so close it."""
    p.wait_for_selector('[data-act="leave-ask"]', timeout=20000)
    p.evaluate("() => document.querySelectorAll('.fx-welcome').forEach(e => e.remove())")
    p.click('[data-act="leave-ask"]'); p.click('[data-act="leave"]')


AUTOCAP_DEFAULT, AUTOCAP_FLIP = "bottom", (".dock", ".sheet")


def welcome(t):
    import time
    end = time.time() + 3
    while time.time() < end and not t.ev("() => !!document.querySelector('.fx-welcome')"): t.pause(200)
    if t.ev("() => !!document.querySelector('.fx-welcome')"):
        t.pause(3300); t.tap(".fx-welcome", required=False); t.pause(900)
    t.ev(CAP_CSS); autocap(t, AUTOCAP_DEFAULT, AUTOCAP_FLIP)


