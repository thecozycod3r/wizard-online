"""Skull King video tutorial (driver: shared/test/tutorial.py).  python3 skullking/test/tutorial.py [base_url]"""
import re
from pathlib import Path

HOOK, PLAYERS, TITLE, SUBTITLE = "__sk", 4, "Skull King", "Bid your tricks, matey — then take exactly that many"
SETTINGS = {"rounds": "3", "timer": "60"}
MY_TURN = "() => { const c = window.__sk, v = c.V(); return !!v && v.phase !== 'gameOver' && v.waiting.includes(c.S.me) && !document.querySelector('.fx-welcome') && !document.querySelector('.fx-banner'); }"
PLAN = re.search(r'PLAN = """(.*?)"""', (Path(__file__).parent / "e2e.py").read_text(), re.S).group(1)
V = "() => window.__sk.V()"
# a sensible bid for the host's hand: count the cards that usually win a trick
BID = """() => { const v = window.__sk.V(), E = window.__sk.E; let n = 0;
  for (const id of v.hand) { const c = E.cardOf(id); if (c.kind === 'king' || c.kind === 'pirate' || c.kind === 'tigress') n++;
    else if (c.kind === 'mermaid' && v.round > 1) n += .5; else if (c.kind === 'suit' && c.suit === 'k' && c.rank >= 9) n++; else if (c.kind === 'suit' && c.rank >= 13) n += .5; }
  return Math.min(v.round, Math.round(n)); }"""
# pick a card to play: strongest legal card when the host still needs tricks, weakest otherwise
PICK = """() => { const v = window.__sk.V(), E = window.__sk.E, me = v.players[v.me];
  const pow = id => { const c = E.cardOf(id); return c.kind === 'king' ? 100 : c.kind === 'pirate' || c.kind === 'tigress' ? 90 : c.kind === 'mermaid' ? 80 : c.kind === 'escape' ? 0 : (c.suit === 'k' ? 40 : 10) + c.rank; };
  const l = v.legal.slice().sort((a, b) => pow(a) - pow(b)); return (me.won < me.bid ? l[l.length - 1] : l[0]); }"""


def lift(t, sel=".dock"):
    """keep the caption just above the dock, so it never covers the hand or the bid buttons"""
    t.ev("""s => { const c = document.getElementById('tut-cap'), d = document.querySelector(s); if (!c) return;
      c.style.bottom = d ? Math.max(22, innerHeight - d.getBoundingClientRect().top + 12) + 'px' : ''; }""", sel)


def caption_above_dock(t):
    global SAY
    say = SAY = t.say
    def placed(title, body="", ms=None): lift(t); say(title, body, ms)
    t.say = placed


def lobby(t):
    t.spot(".page .panel:nth-of-type(3)", 6)
    t.say("Set up the table", "The host picks how many rounds. A full game is ten; this lesson plays a short three-round game.", ms=4200)
    t.unspot()


def play_card(t, cid):
    t.tap(f'.hand [data-id="{cid}"]', ms=700)
    if cid == "tig":
        t.spot(".sheet", 6); t.say("The Tigress: your choice", "Play her as a Pirate to try to win the trick, or as an Escape to lose it on purpose."); t.unspot()
        t.tap('[data-act="tig"][data-as="pirate"]', ms=700)


def script(t):
    t.tap(".fx-welcome", required=False); t.until("() => !document.querySelector('.fx-welcome')", 8); t.pause(600)
    caption_above_dock(t)
    t.chapter("The table")
    t.spot(".chips", 6); t.say("The crew", "Each chip shows a player's score, their bid, and how many tricks they've won so far. Bots are playing for friends who left.")
    t.spot(".rnd", 8); t.say("Rounds grow", "Round 1 deals one card each, round 2 two cards, and so on — so every round is a bigger puzzle.")
    t.spot(".dock", 6); t.say("Your hand", "Your cards sit at the bottom. Nobody else can see them.")
    t.unspot(); t.hide()

    # ---- round 1: bid
    t.wait_turn()
    t.chapter("1 · Bid")
    t.spot(".bids", 8); t.say("Bid how many tricks you'll take", "Going round the table, everyone says a number. You can see the bids made before yours. The aim: take exactly that many.")
    n = t.ev(BID); hand = t.ev("() => window.__sk.V().hand")
    t.unspot(); t.spot(".hand", 6)
    t.say("Read your hand", f"One card this round. A Pirate, the Skull King or a high black card usually wins — so bid 1. A weak card? Bid 0. This hand says {n}.")
    t.unspot(); t.tap(f'.bids [data-n="{n}"]', ms=900)
    t.say("Bids are public", "Once everyone has bid, the table shows all the bids. Now the tricks begin.", ms=3200); t.hide()

    # ---- round 1: play
    t.wait_turn()
    t.chapter("2 · Play")
    v = t.ev(V)
    t.spot(".trick", 8)
    if v["trick"]: t.say("Follow the suit that was led", "If you hold the led suit you must play it. Special cards — Pirates, Mermaids, the Skull King, Escapes, the Tigress — can always be played instead.")
    else: t.say("You lead", "The leader plays any card. Everyone else must follow that suit if they can; specials can always be played instead.")
    t.unspot()
    play_card(t, t.ev(PICK)); t.hide()
    t.until("() => { const v = window.__sk.V(); return v.trick.length === v.players.length || v.phase !== 'play'; }", 30)
    t.spot(".trick", 8)
    t.say("Who takes the trick?", "Highest card of the led suit wins — unless a black Jolly Roger (trump) is played. Specials beat all suit cards.")
    t.unspot()

    # ---- scoring after round 1
    t.chapter("3 · Score")
    t.say("Exactly right pays", "Hit your bid: 20 points per trick, plus bonuses. Miss it: lose 10 for every trick you were off.")
    t.say("Bidding zero is bold", "Bid 0 and take nothing: +10 × the round number. Take even one trick: −10 × the round.")
    t.hide()

    # ---- round 2 narrated
    t.wait_turn()
    t.chapter("Round 2")
    v = t.ev(V)
    if v["phase"] == "bid":
        n = t.ev(BID); t.spot(".dock", 6)
        t.say("Two cards, bid 0 to 2", "Count your likely winners. Bids so far are shown next to the question — they hint at how crowded the round is.")
        t.unspot(); t.tap(f'.bids [data-n="{n}"]', ms=900); t.hide()
        t.wait_turn()
    t.spot(".trick", 8)
    t.say("The special cards", "The Skull King beats Pirates. Pirates beat Mermaids. A Mermaid captures the Skull King. Escapes always lose.")
    t.unspot()
    if t.ev("() => window.__sk.V().phase") == "play" and t.ev(MY_TURN): play_card(t, t.ev(PICK))
    t.say("Bonuses for big captures", "Your Pirate takes a Mermaid: +20. Skull King takes a Pirate: +30. Mermaid takes the Skull King: +50. A captured 14: +10 (black 14: +20).")
    t.hide()

    t.chapter("Playing on")
    t.fast(moves=8, timeout=120)
    t.say("The turn timer", "Run out of time and the game bids or plays a sensible card for you, so the table never stalls.", ms=3400)
    t.hide()
    t.until("() => window.__sk.V().phase === 'gameOver'", 90)
    t.chapter("Game over")
    t.pause(3500); t.say = SAY  # the results sheet fills the middle: caption back to the top, clear of it
    t.ev("() => Object.assign(document.getElementById('tut-cap').style, { top: '64px', bottom: 'auto' })")
    t.say("Highest score wins", "After the last round, the player with the most points is the Skull King of the table.", ms=4200)
    t.hide(); t.title("Skull King", "Your bid, captain", "Start a table, share the link, take exactly what you bid", ms=3800)


exec(open(Path(__file__).resolve().parents[2] / "shared/test/tutorial.py").read())
