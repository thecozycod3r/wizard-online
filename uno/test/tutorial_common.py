"""Shared lesson helpers for the UNO Flip and UNO No Mercy video tutorials.

unoflip/test/tutorial.py and nomercy/test/tutorial.py exec() this file, then shared/test/tutorial.py (the recorder).
The page has no e2e PLAN, so PLAN below picks a sensible move from the host's own view and lists the taps that make it.
"""

HOOK = "__uno"
MY_TURN = ("() => { const U = window.__uno, v = U.S.view; return !!v && v.phase !== 'gameOver' && v.phase !== 'roundOver' && v.waiting.includes(U.S.me)"
           " && !document.querySelector('.fx-welcome') && !document.querySelector('.fx-banner'); }")

# (pref) => {a, taps, kind, face}: pref is a list of card kinds to play first when they fit (e.g. ["flip"]).
PLAN = r"""(pref) => { const U = window.__uno, v = U.S.view, E = U.E; pref = pref || [];
  if (!v || !v.waiting.includes(U.S.me) || document.querySelector('.fx-welcome') || document.querySelector('.overlay')) return null;
  const best = () => { const n = {}; for (const c of v.hand) if (c.face.c !== 'w') n[c.face.c] = (n[c.face.c] || 0) + 1;
    return E.colorsNow({ variant: v.variant, side: v.side }).slice().sort((a, b) => (n[b] || 0) - (n[a] || 0))[0]; };
  if (v.phase === 'color' || v.phase === 'roulette') { const c = best(); return { kind: 'pickphase', a: { type: 'color', color: c }, taps: [`[data-act="pickphase"][data-c="${c}"]`] }; }
  if (v.phase !== 'play') return null;
  const ok = v.hand.filter(c => c.ok);
  if (ok.length) {
    const rank = c => { const i = pref.indexOf(c.face.k); return i >= 0 ? i : pref.length + (c.face.c === 'w' ? 2 : /^\d$/.test(c.face.k) ? 0 : 1); };
    const c = ok.slice().sort((x, y) => rank(x) - rank(y))[0], a = { type: 'play', card: c.id }, taps = [];
    if (v.hand.length === 2) { taps.push('[data-act="unoarm"]'); a.uno = true; }
    taps.push(`.hand .card[data-id="${c.id}"]`);
    if (E.isWild(c.face.k) && c.face.k !== 'roul') { const k = best(); a.color = k; taps.push(`[data-act="pickcolor"][data-c="${k}"]`); }
    else if (v.variant === 'mercy' && c.face.k === '7') {
      const t = v.players.filter(p => p.id !== U.S.me && !p.out).sort((x, y) => x.count - y.count)[0];
      if (t) { a.target = t.id; taps.push(`[data-act="picktarget"][data-pid="${t.id}"]`); }
    }
    return { kind: v.pend ? 'stack' : 'play', face: c.face, card: c.id, a, taps };
  }
  if (v.drawn != null) return { kind: 'pass', a: { type: 'pass' }, taps: ['[data-act="pass"]'] };
  return { kind: v.pend ? 'take' : 'draw', a: { type: 'draw' }, taps: ['.dockhead [data-act="draw"]'] };
}"""

V = "() => window.__uno.S.view"
NAME = "f => { const E = window.__uno.E; return (/^\\d$/.test(f.k) ? E.COLOR_NAME[f.c] + ' ' + f.k : (f.c === 'w' ? '' : E.COLOR_NAME[f.c] + ' ') + E.KIND_NAME[f.k]); }"


def seq(t): return t.ev("() => window.__uno.S.view?.seq")


def settle(t, before, timeout=6):
    """Wait for the move to land and its banner to clear."""
    t.until(f"() => window.__uno.S.view?.seq !== {before}", timeout)
    t.pause(500); t.until("() => !document.querySelector('.fx-banner')", 6); t.pause(300)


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


AUTOCAP_DEFAULT, AUTOCAP_FLIP = "top", (".opps", ".bar")


def welcome(t):
    import time
    end = time.time() + 3
    while time.time() < end and not t.ev("() => !!document.querySelector('.fx-welcome')"): t.pause(200)
    if t.ev("() => !!document.querySelector('.fx-welcome')"):
        t.pause(3300); t.tap(".fx-welcome", required=False); t.pause(900)
    t.ev(CAP_CSS); autocap(t, AUTOCAP_DEFAULT, AUTOCAP_FLIP)


def scores_peek(t, body):
    t.tap('[data-act="scores"]', ms=900)
    t.spot(".sheet", 4); t.say("The scoreboard", body); t.unspot()
    if not t.tap('.sheethead [data-act="close"]', ms=600, required=False): t.page.keyboard.press("Escape"); t.pause(500)


def is_over(t): return t.ev("() => window.__uno.S.view?.phase") == "gameOver"


def hide_over(t):
    """If the game already ended, put the results sheet away while the lesson keeps explaining."""
    if is_over(t) and not getattr(t, "_over_hidden", False):
        t._over_hidden = True
        t.until("() => window.__uno.ui.overlay === 'over'", 8); t.pause(1500)
        t.page.keyboard.press("Escape"); t.pause(500)


def ending(t, win_body, score_body):
    """Close the lesson on the results sheet if someone has gone out, otherwise on the scoreboard."""
    if is_over(t):
        if not t.ev("() => window.__uno.ui.overlay === 'over'"): t.tap('[data-act="over"]', ms=900, required=False)
        t.spot(".sheet", 4); t.say("Out of cards — game over", win_body); t.unspot()
    else:
        scores_peek(t, score_body)


def turn(t, pref=None, talk=True, explain=None):
    """Play one host turn through the screen. Narrates what kind of move it is when talk=True. Returns the plan used."""
    t.wait_turn()
    t.until("() => !document.querySelector('.fx-banner')", 6); t.pause(400)
    plan = t.ev(PLAN, pref or [])
    if not plan: return None
    before = seq(t); k = plan["kind"]
    if talk:
        if k in ("play", "stack"):
            nm = t.ev(NAME, plan["face"])
            t.spot(f'.hand .card[data-id="{plan["card"]}"]', 6)
            if explain: t.say(*explain(plan, nm))
            elif k == "stack": t.say(f"Stack it: {nm}", "Passing the penalty on with a matching Draw card. The total grows and moves to the next player.")
            else: t.say(f"Play the {nm}", "Glowing cards fit the pile: same colour, same number, or same symbol. Wilds fit anything.")
            t.unspot()
        elif k == "draw":
            t.spot(".dockhead", 6); t.say("Nothing fits? Draw", "Tap Draw (or the draw pile). If the new card fits you may play it straight away, or pass."); t.unspot()
        elif k == "take":
            t.spot(".dockhead", 6); t.say("Can't stack it? Take it", "No matching Draw card, so you take the whole penalty and lose your turn."); t.unspot()
        elif k == "pass":
            t.spot(".dockhead", 6); t.say("Keep it or play it", "The card you drew doesn't help this time — pass and the turn moves on."); t.unspot()
    for i, sel in enumerate(plan["taps"]):
        if not t.tap(sel, ms=700, required=False): break
        if talk and i < len(plan["taps"]) - 1 and "pickcolor" in plan["taps"][i + 1]:
            t.spot(".sheet", 4); t.say("Wild! Pick the colour", "Choose the colour the next player has to follow — usually the one you hold most of."); t.unspot()
        if talk and i < len(plan["taps"]) - 1 and "picktarget" in plan["taps"][i + 1]:
            t.spot(".sheet", 4); t.say("A 7 swaps hands", "Pick who you trade your whole hand with — the player with the fewest cards is the usual victim."); t.unspot()
        if talk and "unoarm" in sel:
            t.say("Two cards left: call UNO!", "Tap UNO! before you play your second-to-last card. Forget, and anyone can catch you for +2.")
    t.pause(300)
    if seq(t) == before and plan["kind"] != "pickphase":
        t.bugs.append(f"tap path did nothing: {plan['taps']} → used room.act"); t.ev("a => window.__uno.room.act(a)", plan["a"])
    settle(t, before)
    # a drawn card that fits: play it (or pass) in the same turn
    v = t.ev(V)
    if v and v["phase"] == "play" and v.get("drawn") is not None and t.ev(MY_TURN):
        nxt = t.ev(PLAN, pref or [])
        if nxt and talk:
            t.spot(".dock", 6)
            t.say("The new card fits", "You can play it right away, or tap Pass to keep it." if nxt["kind"] == "play" else "It doesn't fit, so pass.")
            t.unspot()
        if nxt:
            b2 = seq(t)
            for sel in nxt["taps"]: t.tap(sel, ms=700, required=False)
            t.pause(300)
            if seq(t) == b2: t.ev("a => window.__uno.room.act(a)", nxt["a"])
            settle(t, b2)
    return plan


def play_until(t, cond_js, turns=10, pref=None, timeout=150):
    """Fast play (pointer visible, no captions) until cond_js is true or the turn budget runs out. Returns True if cond met."""
    import time
    end = time.time() + timeout
    for _ in range(turns):
        if time.time() > end: break
        if cond_js and t.ev(cond_js): return True
        if t.ev("() => window.__uno.S.view?.phase") == "gameOver": return False
        if not t.until(f"() => ({MY_TURN})() || window.__uno.S.view?.phase === 'gameOver' || ({cond_js or '() => false'})()", 60): break
        if cond_js and t.ev(cond_js): return True
        if t.ev("() => window.__uno.S.view?.phase") == "gameOver": return False
        turn(t, pref=pref, talk=False)
    return bool(cond_js and t.ev(cond_js))
