"""UNO Flip video tutorial (driver: shared/test/tutorial.py, helpers: uno/test/tutorial_common.py).

    python3 unoflip/test/tutorial.py [base_url]
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
exec(open(ROOT / "uno/test/tutorial_common.py").read())

PLAYERS, TITLE, SUBTITLE = 3, "UNO Flip", "Light side, dark side — first out of cards wins"
SETTINGS = {"target": 0, "timer": 60}
DARK = "() => window.__uno.S.view?.side === 'dark'"
LIGHT = "() => window.__uno.S.view?.side === 'light'"


def lobby(t):
    t.spot("section.panel:nth-of-type(3)", 6)
    t.say("House rules", "The host picks one round or first to 250 / 500 points, and how long each turn may take.", ms=4200)
    t.unspot()


def script(t):
    welcome(t)
    t.chapter("The table")
    t.spot(".opps", 6); t.say("Your opponents", "Each shows how many cards they hold. In Flip you see the other side of their cards — and they see the other side of yours.")
    t.spot(".center", 10); t.say("Draw pile and discard pile", "Play onto the discard pile. Its glowing ring shows the colour in play. The draw pile shows the back of its next card: that's its dark side.")
    t.spot(".bar .info", 6); t.say("Which side is up", "You start on the Light Side. The arrow shows the direction of play.")
    t.spot(".dock", 6); t.say("Your hand", "Your cards sit at the bottom. When it's your turn, the cards you can play glow.")
    t.unspot(); t.hide()

    t.chapter("1 · Your turn")
    turn(t)
    t.hide()
    t.chapter("2 · Playing on")
    t.say("The bots take their turns", "Everyone plays in order, matching colour, number or symbol. Draw One, Skip and Reverse change who goes next.")
    t.hide()
    turn(t, pref=["flip"])
    t.hide()

    t.chapter("3 · The Flip"); hide_over(t)
    t.say("Flip turns everything over", "Play a Flip card and every card — the piles and every hand — turns over to the Dark Side.")
    t.hide()
    flipped = not is_over(t) and play_until(t, DARK, turns=12, pref=["flip"], timeout=110)
    if flipped:
        t.until("() => !document.querySelector('.fx-banner')", 6); t.pause(500)
        t.spot(".bar .info", 6); t.say("Welcome to the Dark Side", "New colours — orange, pink, teal, purple — and harsher cards.")
        t.spot(".center", 10); t.say("Nastier penalties", "Draw Five, Skip Everyone (you go again) and Wild Draw Color: the next player draws until they hit your colour.")
        t.unspot()
    else:
        t.say("The Dark Side", "After a Flip the colours become orange, pink, teal and purple, with Draw Five, Skip Everyone and Wild Draw Color.")
    t.hide()
    t.chapter("4 · Stacking"); hide_over(t)
    t.say("Pass the penalty on", "Hit by a Draw card? Stack the same card — Draw One on Draw One, Draw Five on Draw Five — and the total moves on. Can't? Take it all and lose your turn.")
    t.say("The catch on Wild Draw cards", "Wild Draw Two and Wild Draw Color only fit when you hold nothing of the colour in play.")
    t.hide()
    if not is_over(t): play_until(t, None, turns=3, pref=["flip"], timeout=40)
    t.chapter("5 · UNO and winning"); hide_over(t)
    t.say("Call UNO!", "With two cards left, tap UNO! before you play. Forget, and anyone who taps Catch makes you draw 2.")
    ending(t, "First out of cards wins. In a points game the winner scores what's left in everyone else's hands.", "First out of cards wins the round and scores what's left in everyone else's hands, counted on the side the round ends on.")
    hide_over(t)
    t.say("Your turn timer", "Run out of time and the game plays a sensible move for you. Leave mid-game and a bot keeps your seat.")
    t.hide(); t.title("UNO Flip", "Your move", "Start a table, share the link, flip the deck", ms=3800)


exec(open(ROOT / "shared/test/tutorial.py").read())
