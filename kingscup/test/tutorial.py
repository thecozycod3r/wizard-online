"""Kings Cup video tutorial (driver: shared/test/tutorial.py).  python3 kingscup/test/tutorial.py [base_url]"""
import re
from pathlib import Path

HOOK, PLAYERS, TITLE, SUBTITLE = "__kc", 4, "Kings Cup", "Draw from the ring — every card has a rule · 18+"
SETTINGS = {"jack": "thumb", "queen": "question", "timer": "60"}
MY_TURN = "() => { const c = window.__kc, v = c.V(); return !!v && v.phase !== 'gameOver' && v.waiting.includes(c.S.me) && !document.querySelector('.fx-welcome') && !document.querySelector('.fx-banner'); }"
PLAN = re.search(r'PLAN = """(.*?)"""', (Path(__file__).parent / "e2e.py").read_text(), re.S).group(1)
V = "() => window.__kc.V()"


def lobby(t):
    t.spot("section.panel:has([data-k=jack])", 6)
    t.say("House rules", "The host picks what Jacks and Queens mean: Thumb Master or Make a Rule, Question Master or Never Have I Ever.", ms=4600)
    t.unspot()


def my_draw(t, talk=True):
    """One full host turn: draw, read the rule, pick a target if the card needs one, pass it on."""
    t.wait_turn(); t.pause(300)
    if talk: t.spot('.dock [data-act="draw"]', 6); t.say("Your turn: draw a card", "Tap Draw a card. Everyone at the table sees what you drew and its rule."); t.unspot()
    t.tap('.dock [data-act="draw"]', ms=700)
    t.until("() => window.__kc.V()?.phase !== 'draw'", 8)
    t.until("() => !document.querySelector('.fx-banner')", 6); t.pause(400)
    v = t.ev(V)
    if v["phase"] == "gameOver": return v
    rule = v["rule"]
    if talk:
        t.spot(".rulecard", 8); t.say(f"{rule['name']}", rule["text"]); t.unspot()
    if rule.get("target"):
        if talk:
            t.spot(".dock .actions", 6)
            t.say("Pick a player" if rule["target"] == "drink" else "Pick your mate",
                  "Tap a name below. They drink." if rule["target"] == "drink" else "Your mate drinks whenever you do, for the rest of the game — and mates chain.")
            t.unspot()
        plan = t.ev(PLAN)
        for sel in (plan or {}).get("taps", []): t.tap(sel, ms=900)
    else:
        if talk: t.spot('.dock [data-act="done"]', 6); t.say("Do it, then pass it on", "Once the table has done the rule, tap Next player."); t.unspot()
        t.tap('.dock [data-act="done"]', ms=900)
    t.until("() => !document.querySelector('.fx-banner')", 6)
    return t.ev(V)


def script(t):
    welcome(t)
    t.chapter("The table")
    t.spot(".table-c", 6); t.say("The ring and the cup", "52 cards lie face down in a ring around the King's Cup. Each turn, one player draws one.")
    t.spot(".bar .info", 6); t.say("Kings drawn", "The counter shows how many of the four Kings have turned up and how many cards are left.")
    t.spot(".chips", 6); t.say("The players", "Whose turn it is glows. Chips also show mates (🤝), the Thumb Master (👍) and the Question Master (❓).")
    t.unspot(); t.hide()

    t.chapter("1 · Your turn")
    my_draw(t)
    t.hide()
    t.chapter("2 · The card rules")
    t.say("Every rank has a rule", "A Waterfall · 2 You · 3 Me · 4 Floor · 5 Guys · 6 Chicks · 7 Heaven · 8 Mate · 9 Rhyme · 10 Categories.")
    t.say("Jacks and Queens make Masters", "Thumb Master: thumb on the table, last to copy drinks. Question Master: answer their question, you drink. Each lasts until the next Jack or Queen.")
    t.hide()
    my_draw(t)
    t.hide()
    t.chapter("3 · Kings")
    t.say("Kings fill the cup", "Each King drawn means pouring some of your drink into the cup. Watch the cup fill up.")
    t.hide()
    for _ in range(30):
        v = t.ev(V)
        if v["phase"] == "gameOver" or v["kings"] >= 1: break
        if not t.until(f"() => ({MY_TURN})() || window.__kc.V()?.kings >= 1 || window.__kc.V()?.phase === 'gameOver'", 40): break
        if t.ev(MY_TURN): my_draw(t, talk=False)
    v = t.ev(V)
    if v["phase"] != "gameOver":
        t.until("() => !document.querySelector('.fx-banner')", 6); t.pause(200)
        t.spot(".cup", 10); t.say(f"{v['kings']} of 4 Kings", "The fourth King ends the game: whoever draws it drinks the whole King's Cup."); t.unspot()
    t.chapter("4 · Playing on"); t.hide()
    t.fast(moves=6, timeout=60)
    t.until("() => !document.querySelector('.fx-banner')", 6)
    t.tap('[data-act="scores"]', ms=900, required=False)
    t.spot(".sheet", 4); t.say("Who's drawn what", "Scores shows cards drawn, mates and Masters for everyone at the table."); t.unspot()
    if not t.tap('.sheethead [data-act="close"]', ms=600, required=False): t.page.keyboard.press("Escape")
    t.say("Turn timer", "Run out of time and the game draws or passes for you. Drink responsibly: sips count, water counts, and nobody has to drink.")
    t.hide(); t.title("Kings Cup", "Your round", "Start a table, share the link, draw a card", ms=3800)


exec(open(Path(__file__).resolve().parents[2] / "drinks/test/tutorial_common.py").read())
exec(open(Path(__file__).resolve().parents[2] / "shared/test/tutorial.py").read())
