"""Risk video tutorial (driver: shared/test/tutorial.py).  python3 shardfront/test/tutorial.py [base_url]"""
import re
from pathlib import Path

HOOK, PLAYERS, TITLE, SUBTITLE = "__shard", 3, "Risk", "Take the world, one province at a time"
SETTINGS = {"map": "earth"}
MY_TURN = "() => { const c = window.__shard, v = c.V(); return !!v && v.phase !== 'gameOver' && v.waiting.includes(c.S.me) && !document.querySelector('.fx-welcome'); }"
PLAN = re.search(r'PLAN = """(.*?)"""', (Path(__file__).parent / "e2e.py").read_text(), re.S).group(1)
# what the engine's bot would do next, from this screen's view (used to pick sensible moves to narrate)
NEXT = """() => { const c = window.__shard, v = c.V(), E = c.E, G = { seed: v.seed, mapId: v.mapId, owner: v.owner, armies: v.armies, cur: v.cur, phase: v.phase, pending: v.pending, pool: v.pool,
  players: v.players.map(p => ({ id: p.id })), crates: Object.fromEntries(v.players.map(p => [p.id, p.crates])) }; return E.botAction(G, c.S.me); }"""
pv = lambda t: f"#pv{t} circle"


def lobby(t):
    t.spot(".page .panel:nth-of-type(3)", 6)
    t.say("Set up the table", "The host picks the board — the whole Earth, or a freshly drawn hex continent — and how to win.", ms=4200)
    t.unspot()


def script(t):
    t.until("() => !!document.querySelector('.fx-welcome')", 8); t.pause(3300); t.tap(".fx-welcome", required=False); t.pause(900)
    t.chapter("The board")
    t.spot(".mapwrap", 4); t.say("47 provinces, six continents", "Every province shows its armies on a token in its owner's colour. Dotted red lines are sea routes: they connect coasts like a border does.")
    t.spot(".regs", 6); t.say("Continents pay a bonus", "Hold every province of a continent at the start of your turn and you draw its bonus armies. The list shows how many you hold.")
    t.spot(".chips", 6); t.say("The players", "Provinces held (the big number), armies, and how many armies you will draw next turn. A crown marks the single leader.")
    t.unspot(); t.hide()
    t.wait_turn()
    t.chapter("1 · Reinforce")
    t.spot(".dock", 6); t.say("Your turn starts with reinforcements", "You draw provinces ÷ 3 (at least 3), plus every continent bonus you hold.")
    a = t.ev(NEXT)
    if a and a.get("type") == "trade": t.tap('[data-act="trade"]'); t.say("Supply crates", "Three crates trade for extra armies. Every trade at the table pays more than the last."); a = t.ev(NEXT)
    t.unspot()
    if a and a.get("type") == "place":
        t.tap('[data-act="amt"][data-v="3"]'); t.tap(pv(a["t"]), ms=900)
        t.say("Tap your provinces to place", "Choose +1, +3 or All, then tap. Stack armies on a border you plan to attack from.")
        t.tap('[data-act="amt"][data-v="all"]', required=False); a = t.ev(NEXT)
        if a and a.get("type") == "place": t.tap(pv(a["t"]), ms=1100)
    t.chapter("2 · Attack")
    for k in range(4):
        a = t.ev(NEXT)
        if not a or a.get("type") != "attack": break
        t.tap(pv(a["from"]), ms=700)
        if k == 0: t.say("Pick a province with 2+ armies", "Its enemy neighbours light up with dashed outlines — those are the provinces you can attack.")
        t.tap(pv(a["to"]), ms=700)
        if k == 0:
            t.say("Pick a target, then roll", "Roll fights one battle. Blitz keeps rolling until you win or you are down to one army.")
            t.tap('[data-act="roll"]', ms=1400); t.spot("#tray", 8)
            t.say("How dice battles work", "You roll up to 3 dice, the defender up to 2. Highest dice pair off; the higher die wins each pair and ties go to the defender. Faded dice lost.")
            t.unspot()
            if t.ev("() => window.__shard.V().phase") == "attack" and t.box('[data-act="blitz"]'): t.tap('[data-act="blitz"]', ms=1600)
        else: t.tap('[data-act="blitz"]', ms=1600)
        if t.ev("() => window.__shard.V().phase") == "move":
            t.spot(".dock", 6); t.say("You took it!", "Move armies in: at least as many as the dice you rolled. Slide, then Move."); t.unspot()
            t.tap('[data-act="move"]', ms=1100)
        if t.ev("() => window.__shard.V().phase") == "gameOver": return
    t.chapter("3 · Fortify")
    if t.ev("() => window.__shard.V().phase") == "attack": t.tap('[data-act="endAttack"]', ms=900)
    t.spot(".dock", 6); t.say("Fortify once, then pass", "Move armies between two of your provinces linked through your own land — or just end the turn."); t.unspot()
    a = t.ev(NEXT)
    if a and a.get("type") == "fortify":
        t.tap(pv(a["from"]), ms=700); t.tap(pv(a["to"]), ms=700); t.tap('[data-act="fortify"]', ms=1200)
    elif t.box('[data-act="end"]'): t.tap('[data-act="end"]', ms=1200)
    t.chapter("Supply crates")
    t.say("Take a province, earn a crate", "Capture at least one province in a turn and you get a supply crate (▣). Three crates trade for 4, 6, 8, 10, 12, 15 armies, then +5 each time.")
    t.say("Knock players out", "Take a player's last province and they're out — you get their crates. Last player standing wins, or the first to hold the lobby's target.")
    t.chapter("Playing on"); t.hide()
    t.fast(moves=16, timeout=150)
    t.say("Your turn timer", "The clock restarts after every move. If it runs out, the game finishes your turn safely — it never attacks for you.")
    t.hide(); t.title("Risk", "Your move", "Start a table, share the link, conquer the world", ms=3800)


exec(open(Path(__file__).resolve().parents[2] / "shared/test/tutorial.py").read())
