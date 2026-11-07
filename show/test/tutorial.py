"""Show video tutorial (driver: shared/test/tutorial.py).  python3 show/test/tutorial.py [base_url]"""
import re
from pathlib import Path

HOOK, PLAYERS, TITLE, SUBTITLE = "__show", 4, "Show", "Five cards. Lowest total wins."
SETTINGS = {"target": 100, "timer": 120}   # 2-minute clock: the narration never runs a turn out
MY_TURN = "() => { const c = window.__show, v = c.V(); return !!v && v.phase === 'play' && v.waiting.includes(c.S.me) && !document.querySelector('.fx-welcome') && !document.querySelector('.fx-banner:not(.turnfx)'); }"
PLAN = re.search(r'PLAN = """(.*?)"""', (Path(__file__).parent / "e2e.py").read_text(), re.S).group(1)
V = "() => window.__show.V()"
card = lambda c: f'[data-act="card"][data-card="{c}"]'
ROUND_END = "() => { const v = window.__show.V(); return v.phase !== 'play'; }"
# the move this screen would pick, worked out in the page with the game's own engine helpers
CHOICE = """() => { const c = window.__show, v = c.V(), E = c.E, jr = v.jokerRank, h = v.hand, key = E.rankKey, val = x => E.cardValue(x, jr);
  const m = v.top ? h.filter(x => key(x) === key(v.top)) : [];
  const g = {}; for (const x of h) (g[key(x)] ||= []).push(x);
  const best = Object.values(g).sort((a, b) => val(b[0]) * b.length - val(a[0]) * a.length)[0];
  return { match: m.length && m.length < h.length ? m : null, best, bestVal: val(best[0]), top: v.top, topVal: v.top ? val(v.top) : null, total: v.total }; }"""


# the caption bar sits over the dock at 1280x720: lift it to the top while we work in the hand, drop it back for the table
def cap_top(t): t.ev("() => { const c = document.getElementById('tut-cap'); if (c) { c.style.top = '326px'; c.style.bottom = 'auto'; } }")
def cap_low(t): t.ev("() => { const c = document.getElementById('tut-cap'); if (c) { c.style.top = ''; c.style.bottom = ''; } }")
# the chapter pill moves to the top centre, clear of the round / out-at info in the top-left corner
def chap_mid(t): t.ev("() => { const c = document.getElementById('tut-chap'); if (c) { c.style.left = '50%'; c.style.transform = 'translateX(-50%)'; } }")


def lobby(t):
    t.spot('[data-k="target"]', 8)
    t.say("Set up the table", "The host sets the points limit. Reach it and you're out — the last player left wins.", ms=4600)
    t.unspot()


def quiet_turn(t):
    plan = t.ev(PLAN)
    if not plan: return
    if plan["a"]["type"] == "show": return "show"
    for sel in plan["taps"]: t.tap(sel, ms=380, required=False)
    t.pause(700)


def script(t):
    t.until("() => !document.querySelector('.fx-welcome')", 8); t.pause(2400)   # the packs open and the deal lands
    chap_mid(t)
    t.chapter("The table")
    t.spot(".felt", 8); t.say("Stock, open pile and the Joker", "Draw from the face-down stock on the left. Dropped cards land face up in the middle.")
    t.spot("#jok", 6); t.say("The round's joker rank", "One card is flipped and set aside each round. Every card of that rank is worth 0 — and so are the real Jokers.")
    cap_top(t)
    t.spot(".dock", 6); t.say("Your five cards", "Ace is 1, 2 to 10 are their number, Jack, Queen and King are 10. Your total is top right. Lower is better.")
    cap_low(t)
    t.spot(".chips", 6); t.say("Scores", "Points add up over the rounds. Hit the limit and you're out. The lowest score wears the crown.")
    t.unspot(); t.hide()

    t.wait_turn(120)
    t.chapter("Drop, then draw")
    c = t.ev(CHOICE)
    if c["match"]:
        t.spot("#pile", 6); t.say("A match!", "Our card matches the rank on top of the pile. Drop it and you skip the draw — your hand shrinks by one."); t.unspot()
        for x in c["match"]: t.tap(card(x), ms=450)
        t.tap('[data-act="drop"]', ms=1600)
    else:
        cap_top(t)
        t.spot(".dock .hand", 6); t.say("Drop one card — or a set", "Tap a card to pick it. Same-rank cards can go down together. Getting rid of high cards lowers your total fast."); t.unspot()
        for x in c["best"]: t.tap(card(x), ms=450)
        t.spot(".dock .actions", 6)
        t.say("Then draw one", "Take the top of the stock (a surprise) or the card the last player just dropped (you know what you get)."); t.unspot()
        pile = c["top"] and c["topVal"] is not None and c["topVal"] <= 3
        t.tap(f'[data-act="drop"][data-draw="{"pile" if pile else "stock"}"]', ms=1600)
    t.hide(); cap_low(t)

    # a second narrated turn, then quiet turns until the round ends — calling Show ourselves when the hand is low
    shown_show = False; turns = 0
    while not t.ev(ROUND_END) and turns < 14:
        if not t.until(f"() => ({MY_TURN})() || ({ROUND_END})()", 120): break
        if t.ev(ROUND_END): break
        turns += 1; c = t.ev(CHOICE)
        if c["total"] <= 7 or (turns >= 2 and c["total"] <= 14) or turns >= 4:
            t.chapter("Call Show"); cap_top(t)
            t.spot(".dock", 6); t.say(f"Our total is {c['total']}", "Think you're lowest at the table? Instead of dropping, call Show. Every hand is turned over."); t.unspot()
            t.say("Tap twice", "Show asks for a second tap, so you never call it by accident.", ms=3200)
            t.tap('[data-act="show"]', ms=1200)   # arms it for 4 seconds: the second tap must land inside that
            t.tap('[data-act="show"]', ms=500); shown_show = True; t.hide(); cap_low(t); break
        if turns == 1:
            t.chapter("Matching")
            t.spot("#pile", 6); t.say("Watch the top of the pile", "If you hold its rank, drop that and skip the draw. Five cards become four — the fastest way down.")
            t.unspot(); t.hide()
            if c["match"]:
                for x in c["match"]: t.tap(card(x), ms=450)
                cap_top(t)
                t.spot(".dock .actions", 6); t.say("Drop · match", "The button changes when your pick matches. No draw this turn."); t.unspot()
                t.tap('[data-act="drop"]', ms=1600); t.hide(); cap_low(t); continue
            cap_top(t); t.say("No match this time", "So we drop our highest card and draw again."); t.hide(); cap_low(t)
        quiet_turn(t)

    t.chapter("Round end")
    t.until("() => window.__show.V().phase === 'roundEnd' && !!document.querySelector('.revealall')", 60)
    t.until("() => !document.querySelector('.fx-banner')", 8); t.pause(600)
    r = t.ev("() => window.__show.V().result") or {}
    # the host has 20 seconds before the table deals by itself: say the outcome, the other case, then deal
    who = "We" if shown_show else "Someone"
    right = ("Right Show", "Lowest total (ties count): the caller, and anyone tied, scores 0. Everyone else adds their total minus the lowest.")
    wrong = ("Wrong Show", "Someone was lower than the caller, so the caller takes a flat +20 and nobody else scores this round.")
    t.spot(".revealall", 6)
    first, then = (right, wrong) if r.get("valid", True) else (wrong, right)
    t.say(f"{who} called Show: {first[0].lower()}", first[1], ms=6200)
    t.unspot()
    t.ev("() => { const c = document.getElementById('tut-cap'); if (c) { c.style.top = '478px'; c.style.bottom = 'auto'; } }")
    t.spot('[data-act="deal"]', 6)
    t.say("Next round", "The host deals when everyone has seen the hands, or the table deals by itself after 20 seconds.", ms=4200); t.unspot()
    t.tap('[data-act="deal"]', ms=900, required=False); t.hide(); cap_low(t)
    t.until("() => !document.querySelector('.fx-banner')", 8); t.pause(400)
    t.say("Had it gone the other way", then[1].replace("Someone was lower than the caller, so the", "If anyone is lower, the").replace("Lowest total", "With the lowest total"), ms=6000)
    t.hide()
    t.chapter("Playing on")
    for _ in range(3):
        if not t.until(f"() => ({MY_TURN})() || ({ROUND_END})()", 60) or t.ev(ROUND_END): break
        quiet_turn(t)
    t.chapter("How it ends")
    t.say("Last one standing", "Reach the points limit and you're out — you keep watching. When one player is left, they win.")
    t.say("Out of time?", "The game moves for you: it drops matching cards, or your highest card and draws. It never calls Show. Miss two turns in a row and you're removed.")
    t.hide(); t.title("Show", "Keep it low", "Start a table, share the link, call Show", ms=3800)


exec(open(Path(__file__).resolve().parents[2] / "shared/test/tutorial.py").read())
