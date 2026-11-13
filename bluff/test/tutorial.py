"""Bluff video tutorial (driver: shared/test/tutorial.py).  python3 bluff/test/tutorial.py [base_url]"""
import re
from pathlib import Path

HOOK, PLAYERS, TITLE, SUBTITLE = "__bluff", 4, "Bluff", "Lie with a straight face. Catch the liars."
SETTINGS = {"timer": 60}
MY_TURN = "() => { const c = window.__bluff, v = c.V(); return !!v && v.phase !== 'gameOver' && v.waiting.includes(c.S.me) && !document.querySelector('.fx-welcome') && !document.querySelector('.fx-banner'); }"
PLAN = re.search(r'PLAN = """(.*?)"""', (Path(__file__).parent / "e2e.py").read_text(), re.S).group(1)
V = "() => window.__bluff.V()"
card = lambda c: f'[data-act="card"][data-card="{c}"]'
rk = lambda c: int(re.match(r"\d+", c).group(0))
NAMES = {1: "Aces", 6: "Sixes", 11: "Jacks", 12: "Queens", 13: "Kings"}
plural = lambda r: NAMES.get(r, f"{r}s")


def lobby(t):
    t.spot('[data-k="decks"]', 8)
    t.say("Set up the table", "The host picks how many decks to deal. Auto uses one deck up to six players. Every card is dealt out.", ms=5200)
    t.unspot()


# the caption bar sits over the dock at 1280x720: lift it to the top while we work in the hand, drop it back for the table
def cap_top(t): t.ev("() => { const c = document.getElementById('tut-cap'); if (c) { c.style.top = '62px'; c.style.bottom = 'auto'; } }")
def cap_low(t): t.ev("() => { const c = document.getElementById('tut-cap'); if (c) { c.style.top = ''; c.style.bottom = ''; } }")
# the chapter pill moves to the top centre, clear of the table's own info in the top-left corner
def chap_mid(t): t.ev("() => { const c = document.getElementById('tut-chap'); if (c) { c.style.left = '50%'; c.style.transform = 'translateX(-50%)'; } }")


def script(t):
    t.until("() => !document.querySelector('.fx-welcome')", 8); t.pause(600)
    chap_mid(t)
    t.chapter("The table")
    t.spot(".table-mid", 6); t.say("The pile in the middle", "Cards go down face down. Up here you see the rank being claimed, how many have been claimed and how big the pile is.")
    t.spot(".chips", 6); t.say("The players", "Everyone's card count, and how many cards they put down this round. Fewest cards wears the crown.")
    cap_top(t)
    t.spot(".dock .hand", 6); t.say("Your hand", "All 13 of your cards, sorted by rank. Get rid of every one of them to win.")
    t.unspot(); t.hide()
    shown = set()
    for turn in range(9):
        if {"lead", "follow", "lie", "pass", "call"} <= shown: break
        if not t.wait_turn(120): break
        v = t.ev(V)
        if v["phase"] == "gameOver": break
        hand = v["hand"]
        if v["rank"] is None:
            cnt = {}
            for c in hand: cnt[rk(c)] = cnt.get(rk(c), 0) + 1
            r = max(cnt, key=lambda x: cnt[x]); cards = [c for c in hand if rk(c) == r][:4]
            if "lead" not in shown:
                t.chapter("Start a round"); cap_top(t)
                t.spot(".dock .actions", 6); t.say("You start the round", "Name a rank, then lay 1 to 4 cards face down claiming they are all that rank.")
                t.unspot()
            t.tap(f'[data-act="rank"][data-r="{r}"]', ms=700)
            for c in cards: t.tap(card(c), ms=450)
            if "lead" not in shown:
                t.say(f"{len(cards)} {plural(r)}, honestly", "We hold the most of this rank, so we name it and pick them. The picked cards lift up. Tap Play.")
            t.tap('[data-act="play"]', ms=1500); t.hide(); shown.add("lead"); continue
        claimed = sum(p["count"] for p in v["plays"]); mine = [c for c in hand if rk(c) == v["rank"]]
        last = v["plays"][-1] if v["plays"] else None
        impossible = claimed + len(mine) > 4 * v["decks"]
        if v["canCall"] and "call" not in shown and (impossible or "follow" in shown or "lie" in shown):
            t.chapter("Call Bluff!"); cap_low(t)
            t.spot(".table-mid", 6)
            why = f"{claimed} {plural(v['rank'])} are claimed and we hold {len(mine)} ourselves — there are only {4 * v['decks']}." if impossible else "Anyone at the table can call the latest play, on their turn or not — first call wins. It stands once the next cards go down."
            t.say("Think they lied?", why); t.unspot()
            cap_top(t)
            t.spot('[data-act="call"]', 6); t.say("Tap Bluff!", "Their cards are turned over. Caught lying: they pick up the whole pile. All true: you pick it up."); t.unspot()
            t.hide(); t.tap('[data-act="call"]', ms=300); shown.add("call")
            t.until("() => !!document.querySelector('.fx-banner')", 6, step=100); t.pause(2600)
            last = t.ev("() => window.__bluff.V().last") or {}
            if last.get("kind") == "call":
                t.say("Caught!" if last.get("lie") else "They told the truth", ("A card that wasn't the rank — they take the pile, and we start the next round." if last.get("lie") else "Every card was real, so we take the pile, and they start the next round."), ms=4200)
            t.until("() => !document.querySelector('.fx-banner')", 8); t.hide()
            continue
        if mine and "follow" not in shown:
            t.chapter("Follow the rank"); cap_top(t)
            t.spot(".dock", 6); t.say(f"The rank is {plural(v['rank'])}", "Everyone after the starter claims the same rank. Matching cards in your hand get a gold edge."); t.unspot()
            for c in mine[:4]: t.tap(card(c), ms=450)
            t.say("Play the real thing", "We have some, so we put them down truthfully. You could also tap Bluff! on the last play, or Pass.")
            t.tap('[data-act="play"]', ms=1500); t.hide(); shown.add("follow"); continue
        if not mine and "lie" not in shown:
            t.chapter("Tell a lie"); cap_top(t)
            t.spot(".dock", 6); t.say(f"No {plural(v['rank'])} in hand?", "Nobody can see your cards. Put down anything and claim it's the rank."); t.unspot()
            c = hand[0]; t.tap(card(c), ms=600)
            t.say("One card, one lie", f"We play a card that is not one of the {plural(v['rank'])}. If the next player calls Bluff!, we pick up the pile.")
            t.tap('[data-act="play"]', ms=1500); t.hide(); shown.add("lie"); continue
        if "pass" not in shown and not mine:
            t.chapter("Passing"); cap_top(t)
            t.spot('[data-act="pass"]', 6); t.say("Or just pass", "Passing is safe. If everyone passes after a play, the pile is cleared out of the game and the last player starts a new round with any rank.")
            t.unspot(); t.tap('[data-act="pass"]', ms=1500); t.hide(); shown.add("pass"); continue
        # anything else: play it straight through the e2e plan
        plan = t.ev(PLAN)
        if plan:
            for sel in plan["taps"]: t.tap(sel, ms=400, required=False)
        t.pause(800)
    t.chapter("Playing on"); t.hide(); cap_low(t)
    t.say("Keep an eye on the count", "With one deck there are only four of each rank. If more than that get claimed in a round, someone is lying.", ms=5200); t.hide()
    t.fast(moves=6, timeout=100)
    t.chapter("Winning")
    t.say("Play your last cards — and survive", "Once the next player plays or passes and nobody has called, you're out of cards and you win. If anyone calls and you lied, you pick up the pile.")
    t.say("Out of time?", "When the clock runs out the game plays for you honestly, or passes. It never calls Bluff! for you. Leave mid-game and a bot takes your seat.")
    t.hide(); t.title("Bluff", "Keep a straight face", "Start a table, share the link, call their bluff", ms=3800)


exec(open(Path(__file__).resolve().parents[2] / "shared/test/tutorial.py").read())
