"""UNO No Mercy video tutorial (driver: shared/test/tutorial.py, helpers: uno/test/tutorial_common.py).

    python3 nomercy/test/tutorial.py [base_url]
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
exec(open(ROOT / "uno/test/tutorial_common.py").read())

PLAYERS, TITLE, SUBTITLE = 3, "UNO No Mercy", "Stack everything. 25 cards and you're out."
SETTINGS = {"timer": 60}
PEND = "() => !!window.__uno.S.view?.pend && window.__uno.S.view.waiting.includes(window.__uno.S.me)"


def lobby(t):
    t.spot("section.panel:nth-of-type(3)", 6)
    t.say("House rules", "No Mercy plays the official rules. The host only sets how long each turn may take.", ms=4000)
    t.unspot()


def script(t):
    welcome(t)
    t.chapter("The table")
    t.spot(".opps", 6); t.say("Your opponents", "Each shows how many cards they hold. Keep an eye on the counts: 25 cards knocks a player out.")
    t.spot(".center", 10); t.say("Draw pile and discard pile", "Match the top card by colour, number or symbol. The glowing ring shows the colour in play.")
    t.spot(".dock", 6); t.say("Your hand", "When it's your turn, the cards you can play glow. In No Mercy you may only draw when nothing fits.")
    t.unspot(); t.hide()

    t.chapter("1 · Your turn")
    turn(t, pref=["7", "0"])
    t.hide()
    turn(t, pref=["d2", "d4", "wd6", "wd10", "wrd4"])
    t.hide()

    t.chapter("2 · Stacking"); hide_over(t)
    t.say("Draw cards stack — any colour", "Hit with +2, +4, +6 or +10? Play any Draw card worth the same or more and the total passes on. Can't? Take it all and lose your turn.")
    t.hide()
    hit = play_until(t, PEND, turns=5, pref=["d2", "d4", "wd6", "wd10", "wrd4"], timeout=55)
    if hit and not is_over(t):
        t.until("() => !document.querySelector('.fx-banner')", 6); t.pause(400)
        t.spot(".discard", 14); t.say("A penalty is coming your way", "The number on the pile is the running total. Stack a big enough Draw card, or take it."); t.unspot()
        turn(t, pref=["d2", "d4", "wd6", "wd10", "wrd4"])
    t.hide()

    t.chapter("3 · The nasty cards"); hide_over(t)
    t.say("7s and 0s move hands", "A 7 swaps your hand with a player you pick. A 0 makes everyone pass their hand to the next player.")
    t.say("Skip Everyone and Discard All", "Skip Everyone: you go again. Discard All: every card of that colour leaves your hand at once.")
    t.say("Colour Roulette", "The next player names a colour and flips cards until it turns up — keeping every one.")
    t.hide()
    if not is_over(t): play_until(t, None, turns=3, pref=["skipall", "7"], timeout=40)

    t.chapter("4 · Mercy and winning")
    t.say("The Mercy rule", "Reach 25 cards and you're knocked out of the game.")
    t.say("Call UNO!", "With two cards left, tap UNO! before you play. Forget, and anyone who taps Catch makes you draw 2.")
    ending(t, "The first player with no cards wins — and so does the last one standing if everyone else is knocked out.",
           "First player out of cards — or the last one standing — wins the game.")
    hide_over(t)
    t.say("Your turn timer", "Run out of time and the game plays a sensible move for you. Leave mid-game and a bot keeps your seat.")
    t.hide(); t.title("UNO No Mercy", "Show no mercy", "Start a table, share the link, stack it high", ms=3800)


exec(open(ROOT / "shared/test/tutorial.py").read())
