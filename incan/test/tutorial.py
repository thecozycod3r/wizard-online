"""Incan Gold video tutorial (driver: shared/test/tutorial.py).  python3 incan/test/tutorial.py [base_url]

Incan Gold has its own landing/lobby (not shared/kit.js) but the same #nm / #link / start / leave controls, so the
recorder's default table flow works; the lobby's timer uses data-act="timer", so it is clicked in lobby() below.
Teaches the site's house rules: treasure goes into one shared pot that campers split; tents are open on the table.
"""
import re
from pathlib import Path

HOOK, PLAYERS, TITLE, SUBTITLE = "__inc", 4, "Incan Gold", "Push your luck through five temples"
SETTINGS = {}
MY_TURN = "() => { const { S } = window.__inc, v = S.view; return !!v && v.phase === 'decide' && v.waiting.includes(S.me) && !document.querySelector('.fx-welcome') && !document.querySelector('.fx-banner'); }"
_E2E = re.search(r'PLAN = """(.*?)"""', (Path(__file__).parent / "e2e.py").read_text(), re.S).group(1)
# the e2e PLAN returns the action; the recorder wants {a, taps}
PLAN = f"""() => {{ const a = ({_E2E})(); return a && {{ a, taps: [`[data-act="choose"][data-go="${{a.go ? 1 : 0}}"]`] }}; }}"""
V = "() => window.__inc.S.view"
STATE = """() => { const { S, E } = window.__inc, v = S.view, me = v.players[v.me];
  const pot = v.path.reduce((s, x) => s + x.left, 0), here = v.players.filter(p => p.inside).length;
  const warn = Object.values(v.seen).filter(Boolean).length, top = v.path.at(-1), cards = top ? [{ ...E.cardOf(top.id), disaster: v.phase !== 'decide' }] : [];
  return { pot, here, warn, share: Math.floor(pot / Math.max(1, here)), inside: me.inside, tent: me.tent, round: v.round, phase: v.phase, cards, path: v.path.length,
    arts: v.path.filter(s => E.cardOf(s.id).kind === 'artifact').length, myArts: me.artifacts.length }; }"""
TORCH, CAMP = '[data-act="choose"][data-go="1"]', '[data-act="choose"][data-go="0"]'


KEY = "() => { const v = window.__inc.S.view; return v.round + ':' + v.path.length + ':' + v.phase; }"
# the caption bar sits over the Torch / Camp buttons at 1280x720: lift it into the gap above the dock while we use them
def cap_top(t): t.ev("() => { const c = document.getElementById('tut-cap'); if (c) { c.style.top = '386px'; c.style.bottom = 'auto'; } }")
def cap_low(t): t.ev("() => { const c = document.getElementById('tut-cap'); if (c) { c.style.top = ''; c.style.bottom = ''; } }")
# the chapter pill moves to the top centre, clear of the temple counter in the top-left corner
def chap_mid(t): t.ev("() => { const c = document.getElementById('tut-chap'); if (c) { c.style.left = '50%'; c.style.top = '14px'; c.style.transform = 'translateX(-50%)'; } }")


def lobby(t):
    t.tap('[data-act="timer"][data-v="60"]', ms=500)
    t.spot(".page .panel:nth-of-type(3)", 6)
    t.say("The expedition", "Five temples. 15 treasure cards, 15 hazards — three each of five kinds — and one more artifact each temple. The host also sets the turn timer.", ms=6200)
    t.unspot()


def reveal(t, before, first=False):
    """after a choice: caption the reveal banner (if any) and the card that was turned"""
    # the bots have usually chosen already, so the next card can land before we look: wait for the table to move on
    t.until(f"() => ({KEY})() !== {before!r}", 60, step=150)
    if t.until("() => !!document.querySelector('.fx-banner')", 2.5, step=150):
        if t.ev("() => !!document.querySelector('.fx-banner .deadly')"):
            t.spot(".fx-banner", 6); t.say("A second hazard of one kind!", "Everyone still inside flees — and the pot is lost. That hazard card leaves the game for good."); t.unspot()
        elif first:
            t.spot(".fx-banner", 6); t.say("Choices are shown together", "Nobody sees your choice until everyone has picked."); t.unspot()
    t.until("() => !document.querySelector('.fx-banner')", 10)
    t.pause(1400)


def explain_card(t, s, seen):
    for c in s["cards"]:
        k = c["kind"]
        if c.get("disaster") or k in seen: continue
        if k == "treasure":
            t.spot("#pot", 6); t.say(f"Treasure: +{c['value']} to the pot", "Our house rule: every treasure goes into one shared pot. Nobody owns it yet — only the players who camp take it home."); t.unspot()
        elif k == "hazard":
            t.spot(".hz", 6); t.say("A hazard — just a warning", "The first one of a kind does nothing. Its icon now says \"1 out!\". Turn a second of the same kind and everyone inside flees."); t.unspot()
        elif k == "artifact":
            t.spot(f'.pc.a', 6); t.say("An artifact!", "It stays on the path. Only a player who heads back to camp alone takes it: the first three out are worth 5, the last two 10."); t.unspot()
        seen.add(k)


def script(t):
    t.until("() => !document.querySelector('.fx-welcome')", 8); t.pause(800)
    chap_mid(t)
    t.chapter("The temple")
    # the first choice is already on the clock (60 s at most), so the tour is short
    t.spot("#path", 6); t.say("The path and the pot", "Cards are turned one at a time from the temple gate. Every gem found goes into the pot above.", ms=4800)
    t.spot(".hz", 6); t.say("The five hazards", "Spiders, snakes, mummies, fire and rockfall. Each lights up once one is on the path.", ms=4600)
    t.spot(".exp", 6); t.say("The explorers", "Who is still inside, and the gems (⛺) safe in everyone's tent. Tents are open for all to see here.", ms=5000)
    t.unspot(); t.hide()

    t.chapter("Torch or Camp")
    seen = set(); explained = False; turns = 0; camped = False
    while turns < 8 and t.ev(V)["round"] == 1:
        if not t.until(f"() => ({MY_TURN})() || window.__inc.S.view.round > 1 || window.__inc.S.view.phase !== 'decide'", 90): break
        s = t.ev(STATE)
        if s["round"] > 1 or s["phase"] != "decide" or not s["inside"]: break
        turns += 1
        if not explained:
            cap_top(t); t.spot(".dock .actions", 6)
            t.say("Every turn, one choice", "Torch: go deeper and turn another card. Camp: head back with your share of the pot. Everyone still inside chooses in secret.")
            t.unspot(); t.hide(); cap_low(t); explained = True
        go_camp = (s["share"] >= 7 and s["warn"] >= 2) or s["share"] >= 12 or s["warn"] >= 3 or turns >= 5
        if go_camp:
            t.chapter("Head back to camp"); cap_top(t)
            here = f"{s['here']} explorer{'s' if s['here'] != 1 else ''} inside"
            body = f"{s['pot']} gems in the pot, {here}, {s['warn']} hazard{'s' if s['warn'] != 1 else ''} showing. Time to bank it."
            t.spot(".dock", 6); t.say("Take your share home", body); t.unspot()
            t.say("Campers split the pot", "Evenly, between everyone who camps this turn. What can't be split stays in the pot. Camp alone and you also take every artifact on the path.")
            tent0, arts0, r0 = s["tent"], s["myArts"], s["round"]
            t.hide(); t.tap(CAMP, ms=600); camped = True; cap_low(t)
            t.until("() => !!document.querySelector('.fx-banner')", 8, step=150)
            t.until("() => !document.querySelector('.fx-banner')", 15); t.pause(700)
            s2 = t.ev(STATE); got = s2["tent"] - tent0; art = s2["myArts"] - arts0
            took = (f"{got} gems into our tent" if got else "nothing this time — the pot was empty or too small to split") + (f", plus {'an artifact' if art == 1 else f'{art} artifacts'}" if art else "")
            if s2["round"] > r0 or s2["phase"] != "decide" or s2["here"] == 0:
                t.say("Last one out", f"We took {took}. With nobody left inside, the temple is over and the next one opens.")
            else:
                cap_top(t); t.spot(".mine", 6)
                t.say("Safe in your tent", f"We took {took}. We sit out the rest of this temple; whoever stays keeps turning cards without us.")
                t.unspot(); cap_low(t)
            t.hide()
            break
        before = t.ev(KEY)
        t.tap(TORCH, ms=400)
        reveal(t, before, first=turns == 1)
        explain_card(t, t.ev(STATE), seen)
    t.hide()

    t.chapter("The temple ends")
    if not camped and t.ev(V)["round"] == 1:
        t.say("We were caught inside", "A second hazard of one kind sent us running — the pot is gone. Better luck next temple.")
    # watch the bots finish the temple
    deadly = False
    for _ in range(240):
        v = t.ev("() => ({ r: window.__inc.S.view.round, p: window.__inc.S.view.phase })")
        if v["r"] > 1 or v["p"] == "gameOver": break
        if not deadly and t.ev("() => !!document.querySelector('.fx-banner .deadly')"):
            deadly = True; t.spot(".fx-banner", 6)
            t.say("Disaster!", "A second hazard of the same kind: everyone still inside runs out empty-handed and the pot is lost.")
            t.unspot()
        t.pause(250)
    t.say("Two ways a temple ends", "Everyone heads back to camp — or a second hazard of one kind turns up. Artifacts still on the path are lost.", ms=5600)
    t.until("() => !document.querySelector('.fx-banner')", 10); t.hide()
    if t.ev("() => Object.values(window.__inc.S.view.gone).some(Boolean)"):
        t.spot(".hz", 6); t.say("Next temple", "The hazard that struck is gone for good, shown as −1. The next artifact is shuffled in, and everyone goes back inside."); t.unspot()
    else:
        t.say("Next temple", "The next temple's artifact is shuffled in, the pot starts empty, and everyone goes back inside.")
    t.hide()

    t.chapter("Playing on")
    t.fast(moves=7, timeout=150)
    t.hide()
    t.chapter("Winning")
    t.until("() => !document.querySelector('.fx-banner')", 8)
    t.spot(".exp", 6)
    t.say("After five temples", "Tents are opened. Most treasure wins — gems plus artifacts. A tie goes to whoever has more artifacts.")
    t.unspot()
    t.say("Out of time?", "The game decides for you, weighing the danger against what you'd lose. Leave mid-game and a bot takes your seat.")
    t.hide(); t.title("Incan Gold", "Torch — or camp?", "Start a table, share the link, push your luck", ms=3800)


exec(open(Path(__file__).resolve().parents[2] / "shared/test/tutorial.py").read())
