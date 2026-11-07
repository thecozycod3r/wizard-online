"""Catan video tutorial (driver: shared/test/tutorial.py).  python3 catan/test/tutorial.py [base_url]

The board is a 3D canvas, so board moves are clicks on the glowing targets the world reports on screen
(window.__tideW.targetsOnScreen(), the same thing test/browser.mjs taps). Base game, 3 players.
"""
import time
from pathlib import Path

HOOK, PLAYERS, TITLE, SUBTITLE = "__tide", 3, "Catan", "Settle the island: trade, build, reach 10 points"
SETTINGS = {"timer": 300}
ME = "(v => v.players[v.me]?.id)"
MY_TURN = f"() => {{ const v = window.__tide.V(); if (!v || v.phase === 'gameOver' || document.querySelector('.fx-welcome')) return false; return v.waiting.includes({ME}(v)); }}"
# fast() in the shared recorder is not used: board moves need canvas clicks, see move() below
PLAN = "() => null"
V = "window.__tide.V()"
# the dock (roll / build buttons) runs along the bottom, so captions sit in the open sea right of the island
CAPTION_SIDE = """() => { const s = document.createElement('style'); s.textContent = `#tut-cap{left:auto;right:18px;bottom:auto;top:84px;width:340px;transform:none}
  #tut-cap .box{padding:12px 16px 13px;gap:12px} #tut-cap .t{font-size:18px} #tut-cap .b{font-size:15px} #tut-cap.hide{transform:translateY(-12px)}`; document.documentElement.append(s); }"""

# pickers over on-screen targets ({x, y, t}); each returns the best one
P_CORNER = """ts => { const v = window.__tide.V(), pip = m => m ? 6 - Math.abs(7 - m) : 0;
  const val = o => o.t.v.split('~').reduce((n, k) => { const x = v.tiles[k]; return n + (x?.land ? pip(x.mark) : 0); }, 0);
  return ts.filter(o => o.t?.v).sort((a, b) => val(b) - val(a))[0]; }"""
P_LINK = "ts => ts.sort((a, b) => Math.hypot(a.x - innerWidth / 2, a.y - innerHeight * .42) - Math.hypot(b.x - innerWidth / 2, b.y - innerHeight * .42))[0]"
P_ROBBER = """ts => { const v = window.__tide.V(), me = v.players[v.me].id, pip = m => m ? 6 - Math.abs(7 - m) : 0;
  const val = o => v.builds.filter(b => b.v.split('~').includes(o.t.k)).reduce((n, b) => n + (b.pid === me ? -10 : 1) * (b.kind === 'city' ? 2 : 1) * pip(v.tiles[o.t.k]?.mark), 0);
  return ts.filter(o => o.t?.k).sort((a, b) => val(b) - val(a))[0]; }"""
STATE = f"""() => {{ const v = {V}, me = {ME}(v); return {{ phase: v.phase, seq: v.seq, mine: v.waiting.includes(me), cur: v.cur === me, task: v.task && v.task.pid === me ? {{ kind: v.task.kind,
  spatial: v.task.options.some(o => o.v || o.a || o.k), opts: v.task.options.map(o => ({{ value: o.value, label: o.label, v: !!o.v, a: !!o.a, k: !!o.k }})) }} : null,
  can: [...new Set(v.actions.map(o => o.action.type === 'build' ? o.action.kind : o.action.type))], hand: v.hand, roads: v.trails ? v.builds.length : 0,
  myRoads: (v.trails || []).filter(x => x.pid === me).length }}; }}"""


def board(t, picker, ms=900, label="board target"):
    """Click the best glowing spot on the 3D board, with the tutorial pointer."""
    t.pause(250)
    p = t.ev(f"""() => {{ const W = window.__tideW; W.renderOnce();
      const ts = W.targetsOnScreen().filter(o => o.y < innerHeight - 10 && document.elementFromPoint(o.x, o.y)?.tagName === 'CANVAS');
      const o = ({picker})(ts); return o ? {{ x: o.x, y: o.y }} : null; }}""")
    if not p:
        t.bugs.append(f"no clickable {label} on screen"); return False
    t.ov("move", p["x"], p["y"]); t.pause(650); t.ov("click"); t.page.mouse.click(p["x"], p["y"]); t.pause(ms)
    return True


def settle(t, seq):
    """Wait for the screen to move past this state (the dice roll animates for a moment)."""
    t.until(f"() => {V}.seq !== {seq}", 12); t.pause(400)


def roll(t, ms=2600):
    s = t.ev(STATE); t.tap('[data-act="roll"]', ms=400); settle(t, s["seq"]); t.pause(ms)


def task(t, s):
    """Answer a choice that belongs to us (robber, discard, steal...) through the screen."""
    k = s["task"]["kind"]
    if s["task"]["spatial"]:
        o = s["task"]["opts"]
        if any(x["k"] for x in o): return board(t, P_ROBBER, label=f"{k} tile")
        if any(x["v"] for x in o): return board(t, P_CORNER, label=f"{k} corner")
        return board(t, P_LINK, label=f"{k} edge")
    opts = s["task"]["opts"]
    pick = opts[0]
    if k == "discard" and s["hand"]:
        pick = max(opts, key=lambda o: s["hand"].get(o["value"], -1))
    return t.tap(f'[data-act="choose"][data-value="{pick["value"]}"]', ms=700)


def build(t, kind, ms=1100):
    t.tap('[data-act="sheet"][data-k="build"]', ms=700)
    t.tap(f'[data-act="build"][data-k="{kind}"]', ms=700)
    if kind == "development": t.pause(ms); return True
    return board(t, P_LINK if kind in ("road", "ship") else P_CORNER, ms=ms, label=kind)


def move(t):
    """One of our moves, played the way a person would. Returns what it did."""
    s = t.ev(STATE)
    if not s["mine"]: return None
    if s["task"]: task(t, s); return "task"
    if s["phase"] == "setup":
        board(t, P_CORNER, ms=700, label="setup corner"); board(t, P_LINK, ms=900, label="setup edge"); return "setup"
    if s["phase"] == "roll": roll(t); return "roll"
    if s["phase"] == "act":
        for k in ("city", "settlement", "development"):
            if k in s["can"]: build(t, k); return k
        if "road" in s["can"] and s["myRoads"] < 7: build(t, "road"); return "road"
        t.tap('[data-act="end"]', ms=900); return "end"
    return None


def fast(t, turns=3, timeout=240):
    end = time.time() + timeout; done = 0
    while done < turns and time.time() < end:
        if t.ev(f"() => {V}.phase") == "gameOver": break
        if not t.ev(MY_TURN): t.pause(300); continue
        before = t.ev(f"() => {V}.seq")
        what = move(t)
        if what == "end": done += 1
        t.pause(300)
        if what and t.ev(f"() => {V}.seq") == before and t.ev(MY_TURN):
            t.bugs.append(f"screen move did nothing: {what}"); t.tap('[data-act="close"]', required=False)


def lobby(t):
    t.spot(".page .panel:nth-of-type(3)", 6)
    t.say("Set up the table", "This is the base game. The host can add Seafarers or Cities & Knights, and pick a turn timer.", ms=4000)
    t.unspot()


def script(t):
    if t.ev("() => !!document.querySelector('.fx-welcome')"): t.pause(2500); t.tap(".fx-welcome", required=False)
    t.pause(1200)
    t.ev(CAPTION_SIDE)
    t.chapter("The island")
    t.say("An island of 19 land hexes", "Forests, hills, pastures, fields and mountains make wood, brick, wool, wheat and ore. The desert makes nothing.")
    t.say("Numbers decide what produces", "Each turn two dice are rolled. Every hex showing that number pays its neighbours. 6 and 8 come up most; 2 and 12 rarely.")
    t.say("Drag to turn the board", "Scroll or pinch to zoom. The ⌖ button brings it back to the centre.")
    t.spot(".rail", 6); t.say("The players", "Cards in hand, development cards, and victory points out of 10. The glowing chip is whose turn it is.")
    t.unspot(); t.hide()

    t.chapter("Setup")
    t.wait_turn()
    t.spot(".dock", 6); t.say("Two free settlements each", "Players place a settlement and a road, then do it again in reverse order.")
    t.unspot()
    t.say("Pick a glowing corner", "Settlements stand where hexes meet. Pick corners touching good numbers and different resources.")
    t.hide(); board(t, P_CORNER, ms=900, label="setup corner")
    t.say("Then a road beside it", "Roads run along edges. No two settlements may ever be neighbours: that's the distance rule.")
    t.hide(); board(t, P_LINK, ms=1200, label="setup edge")
    t.wait_turn()
    t.say("Your second settlement", "This one pays you a starting card from every hex it touches.")
    t.hide(); board(t, P_CORNER, ms=900, label="setup corner"); board(t, P_LINK, ms=1400, label="setup edge")
    t.spot(".resbar", 6); t.say("Your starting hand", "Your cards show along the bottom: wood, brick, wool, wheat and ore.")
    t.unspot(); t.hide()

    t.chapter("1 · Roll")
    t.wait_turn()
    s = t.ev(STATE)
    if s["task"]: task(t, s); t.wait_turn(); s = t.ev(STATE)
    t.spot('[data-act="roll"]', 6); t.say("Every turn starts with the dice", "Tap Roll. Everyone with a building on a matching hex collects — even on other players' turns.")
    t.unspot(); t.hide(); roll(t)
    t.spot(".rollline", 6); t.say("Who got paid", "The line above your cards says what this roll gave everyone. A city collects two cards instead of one.")
    t.unspot()
    s = t.ev(STATE)
    if s["task"]:
        t.chapter("A seven: the robber")
        t.say("Rolled a 7!", "Nothing produces. Anyone holding more than 7 cards discards half. Then you move the robber onto a hex — it stops that hex producing.")
        t.hide()
        for _ in range(4):
            s = t.ev(STATE)
            if not s["task"]: break
            task(t, s); t.pause(600)
        t.say("…and steal a card", "You take one random card from a player with a building on the robbed hex.")

    t.chapter("2 · Trade and build")
    t.tap('[data-act="sheet"][data-k="build"]', ms=900)
    t.spot(".sheet", 6); t.say("What things cost", "Road: wood + brick. Settlement: wood, brick, wool, wheat. City: 3 ore + 2 wheat. Development card: ore, wool, wheat.")
    t.unspot(); t.tap('[data-act="close"]', ms=600, required=False)
    t.tap('[data-act="sheet"][data-k="bank"]', ms=900)
    t.spot(".sheet", 6); t.say("Short of something? Trade", "The bank swaps 4 of a kind for any 1. A port on your coast makes it 3:1 or 2:1. Trade offers other players a deal.")
    t.unspot(); t.tap('[data-act="close"]', ms=600, required=False)
    s = t.ev(STATE)
    built = False
    for k in ("city", "settlement", "development", "road"):
        if k in s["can"]:
            t.say(f"Build a {k}" if k != "development" else "Buy a development card", "Tap Build, pick it, then tap a glowing spot on the board.")
            t.hide(); build(t, k, ms=1500); built = True; break
    if not built: t.say("Nothing to build yet", "That's normal early on. Save your cards for the next turn.")
    t.spot('[data-act="end"]', 6); t.say("End your turn", "Play passes to the next player.")
    t.unspot(); t.tap('[data-act="end"]', ms=1200); t.hide()

    t.chapter("Your next turn")
    t.wait_turn()
    t.say("Roll, trade, build, end", "Every turn has the same rhythm. Here is a whole one.")
    t.hide()
    for _ in range(8):
        t.wait_turn(timeout=60)
        if move(t) == "end": break

    t.chapter("The robber")
    t.say("When anyone rolls a 7", "No hex pays. Players with more than 7 cards discard half. The roller moves the robber to block a hex and steals a card.")
    t.say("Knights move it too", "A Knight development card moves the robber. The first to play 3 Knights takes Largest Army: 2 points.")

    t.chapter("Playing on"); t.hide()
    fast(t, turns=3, timeout=240)

    t.chapter("How to win")
    t.spot(".rail", 6); t.say("First to 10 points", "Settlement 1, city 2, Longest Road (5+ roads) 2, Largest Army 2, and hidden victory-point cards 1 each.")
    t.say("You can only win on your turn", "Reach 10 during your own turn and the game ends at once.")
    t.unspot()
    t.hide(); t.title("Catan", "Your move", "Start a table, share the link, settle the island", ms=3800)


exec(open(Path(__file__).resolve().parents[2] / "shared/test/tutorial.py").read())
