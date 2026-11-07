"""6 Nimmt! video tutorial (driver: shared/test/tutorial.py).  python3 nimmt/test/tutorial.py [base_url]"""
import re
from pathlib import Path

HOOK, PLAYERS, TITLE, SUBTITLE = "__nim", 4, "6 Nimmt!", "Don't take the sixth card"
SETTINGS = {"target": "0", "timer": "60"}
MY_TURN = "() => { const c = window.__nim, v = c.V(); return !!v && v.phase !== 'gameOver' && v.waiting.includes(c.S.me) && (v.phase !== 'pick' || v.myPick == null) && !document.querySelector('.fx-welcome') && !document.querySelector('.fx-banner'); }"
PLAN = re.search(r'PLAN = """(.*?)"""', (Path(__file__).parent / "e2e.py").read_text(), re.S).group(1)
# where each card in the host's hand would go: {card, row, len, gap} (row -1 = lower than every row)
FIT = """() => { const v = window.__nim.V();
  return v.hand.map(card => { let row = -1, end = -1;
    v.rows.forEach((r, i) => { const e = r[r.length - 1]; if (e < card && e > end) { end = e; row = i; } });
    return { card, row, len: row < 0 ? 0 : v.rows[row].length, gap: row < 0 ? 999 : card - end }; }); }"""


def safe_pick(fits):
    ok = [f for f in fits if f["row"] >= 0 and f["len"] <= 3]
    ok.sort(key=lambda f: f["gap"])
    return (ok or sorted(fits, key=lambda f: (f["len"] >= 5, f["gap"])))[0]


CAP = {"mode": "side"}
CAP_JS = """m => { const c = document.getElementById('tut-cap'); if (!c) return; const s = c.style;
  if (m === 'side') Object.assign(s, { left: 'auto', right: '76px', top: '40%', bottom: 'auto', transform: 'none', width: '400px' });
  else if (m === 'top') Object.assign(s, { left: '', right: '', top: '64px', bottom: 'auto', transform: '', width: '' });
  else Object.assign(s, { left: '', right: '', top: '', bottom: '', transform: '', width: '' }); }"""


def caption_placed(t):
    """at 1280x720 the rows fill the left of the table and the dock the bottom: captions sit on the right, clear of both"""
    say = t.say
    def placed(title, body="", ms=None): t.ev(CAP_JS, CAP["mode"]); say(title, body, ms)
    t.say = placed


def pick(t, card):
    try: ok = t.tap(f'.hand [data-card="{card}"]', ms=900, required=False)
    except Exception: ok = False   # the hand re-rendered under the pointer
    if not ok and t.ev("() => window.__nim.V().myPick == null"):
        t.bugs.append(f"hand card {card} not tappable → used room.act"); t.ev("c => window.__nim.room.act({ type: 'pick', card: c })", card)


def lobby(t):
    t.spot(".page .panel:nth-of-type(3)", 6)
    t.say("Set up the table", "The host chooses the game length: play to 66 or 100 bull heads, or a single round — which is what this lesson plays.", ms=4400)
    t.unspot()


def script(t):
    t.tap(".fx-welcome", required=False); t.until("() => !document.querySelector('.fx-welcome')", 8); t.pause(600)
    caption_placed(t)
    t.chapter("The table")
    t.spot(".rows", 6); t.say("Four rows", "Each row starts with one card. Rows only ever grow upward: every new card must be higher than the row's last card.")
    t.spot('.nrow[data-row="0"] .rb', 8); t.say("Bull heads", "Every card carries 1 to 7 bull heads — 55 has the most. The number at the end of a row is what it would cost to take it.")
    t.spot(".chips", 6); t.say("The players", "Each chip shows the bull heads that player has collected. Fewest bull heads wins.")
    t.spot(".dock", 6); t.say("Your hand", "Ten cards, lowest to highest. Only you can see them.")
    t.unspot(); t.hide()

    # ---- turn 1: a safe pick
    t.wait_turn()
    t.chapter("1 · Pick")
    t.spot(".hand", 6); t.say("Everyone picks at once", "Choose one card. Nobody sees anyone else's choice until every player has picked.")
    f = safe_pick(t.ev(FIT)); t.unspot()
    t.spot(f'.nrow[data-row="{f["row"]}"]' if f["row"] >= 0 else ".rows", 6)
    t.say(f"Where would {f['card']} go?", "A card goes on the row whose last card is the highest number still below it — the closest fit. This row has room, so it's a safe play.")
    t.unspot(); pick(t, f["card"])
    t.say("Lowest card goes first", "Once all cards are in, they're revealed and placed one by one, from the lowest number up.", ms=3600)
    t.hide()
    t.until("() => { const v = window.__nim.V(); return v.turn >= 1 || v.phase !== 'pick'; }", 40); t.pause(2600)
    t.chapter("2 · Sixth card")
    t.spot(".rows", 6); t.say("A row holds five cards", "The red slot marks the danger spot. Put the sixth card on a row and you take all five cards — and all their bull heads.")
    t.say("Your card starts the row", "After you take them, your card becomes the first card of that row. Plan ahead: watch which rows are close to full.")
    t.unspot(); t.hide()

    # ---- turn 2/3: a low card, or another safe pick
    t.wait_turn()
    fits = t.ev(FIT); low = [x for x in fits if x["row"] < 0]
    t.chapter("3 · Too low")
    if low:
        c = low[0]["card"]
        t.spot(".hand", 6); t.say(f"{c} is lower than every row", "A card that fits nowhere means you must take a row of your choice. Usually you take the cheapest one.")
        t.unspot(); pick(t, c); t.hide()
        if t.until("() => { const v = window.__nim.V(); return v.phase === 'row' && v.chooser === window.__nim.S.me; }", 30):
            t.pause(1500)
            b = t.ev("() => { const v = window.__nim.V(), E = window.__nim.E; const b = v.rows.map(r => r.reduce((s, x) => s + E.bulls(x), 0)); return b.indexOf(Math.min(...b)); }")
            t.spot(".rows", 6); t.say("Tap the row to take", "Every row lights up. Pick the one with the fewest bull heads — your card then starts it.")
            t.unspot(); t.tap(f'.nrow[data-row="{b}"]', ms=1500)
    else:
        t.spot(".hand", 6); t.say("If your card is lower than every row", "It fits nowhere, so you take a row of your choice — every row lights up and you tap the cheapest. Your card then starts it.")
        f = safe_pick(fits); t.unspot(); pick(t, f["card"])
    t.hide()

    t.chapter("Playing on")
    t.fast(moves=7, timeout=150)
    t.say("Taking a row hurts", "Each time someone takes cards, their bull heads pop up on their chip. The turn timer picks a safe card if you run out of time.", ms=4200)
    t.hide()
    while t.ev("() => !['roundOver', 'gameOver'].includes(window.__nim.V().phase)"): t.fast(moves=3, timeout=40)
    t.chapter("Scoring")
    t.pause(3200); CAP["mode"] = "top"
    t.say("Ten turns make a round", "Add up the bull heads you took. In a longer game, rounds repeat until someone reaches 66 or 100.", ms=4400)
    t.say("Fewest bull heads wins", "When the game ends, the player who collected the fewest bull heads takes the crown.", ms=3800)
    t.hide(); t.title("6 Nimmt!", "Mind the sixth card", "Start a table, share the link, keep your bull heads low", ms=3800)


exec(open(Path(__file__).resolve().parents[2] / "shared/test/tutorial.py").read())
