"""Seven Marvels video tutorial (driver: shared/test/tutorial.py).  python3 marvels/test/tutorial.py [base_url]"""
import re
from pathlib import Path

HOOK, PLAYERS, TITLE, SUBTITLE = "__mar", 3, "Seven Marvels", "Three Ages, seven cards a hand, one city to build"
SETTINGS = {}
MY_TURN = "() => { const c = window.__mar, v = c.S.view; return !!v && ['pick', 'extra', 'salvage'].includes(v.phase) && v.waiting.includes(c.S.me) && !v.pick && !document.querySelector('.fx-welcome'); }"
_E2E = re.search(r'PLAN = """(.*?)"""', (Path(__file__).parent / "e2e.py").read_text(), re.S).group(1)
# the e2e PLAN picks a card; turn it into the on-screen taps (a person closes the battle summary first)
PLAN = """() => { if (document.querySelector('.fx-banner, .pop')) return null; const a = (%s)(); if (!a) return null; const u = window.__mar.ui; let taps = u.overlay === 'battle' ? ['.sheethead [data-act="close"]'] : [];
  if (a.type === 'pick') taps.push(`.hand [data-card="${a.card}"]`, `[data-act="pick"][data-how="${a.how}"][data-card="${a.card}"]`);
  else if (a.type === 'salvage') { if (u.overlay !== 'salvage') taps.push('[data-act="open-salvage"]'); taps.push(a.card ? `[data-act="salvage"][data-card="${a.card}"]` : '[data-act="salvage-skip"]'); }
  return { a, taps }; }""" % _E2E

# a card worth showing: something we can build (prefer resources early), else a Marvel stage, else sell
CHOOSE = """how => { const v = window.__mar.S.view, h = v.hand || [], o = v.options;
  if (how === 'build') { const b = h.filter(c => o[c].build.ok); return b.sort((x, y) => (o[x].build.total || 0) - (o[y].build.total || 0))[0] || null; }
  if (how === 'buy') return h.find(c => o[c].build.ok && (o[c].build.left || o[c].build.right)) || null;
  if (how === 'stage') return h.find(c => o[c].stage.ok) || null;
  return h[0] || null; }"""
# at 1280x720 the hand fills the bottom of the screen, so captions sit top-right, beside the neighbour chips
CAPTION_TOP = """() => { const s = document.createElement('style'); s.textContent = `#tut-cap{left:auto;right:150px;bottom:auto;top:62px;width:540px;transform:none}
  #tut-cap.hide{transform:translateY(-12px)}`; document.documentElement.append(s); }"""
WAIT_DONE = "() => { const v = window.__mar.S.view; return !v.pick; }"


def lobby(t):
    t.spot(".page .panel:nth-of-type(3)", 6)
    t.say("Set up the table", "Side A Marvels are simpler — good for a first game. The host also picks a turn timer: we use 2 minutes.", ms=4200)
    t.tap('[data-act="side"][data-v="A"]', ms=500); t.tap('[data-act="timer"][data-v="120"]', ms=700)
    t.unspot()


def close_battle(t):
    if t.ev("() => window.__mar.ui.overlay === 'battle'"): t.tap('.sheethead [data-act="close"]', ms=600, required=False)


def pick(t, card, how, ms=900):
    t.tap(f'.hand [data-card="{card}"]', ms=ms)
    return t.tap(f'[data-act="pick"][data-how="{how}"][data-card="{card}"]', ms=900)


def script(t):
    if t.ev("() => !!document.querySelector('.fx-welcome')"): t.pause(2500); t.tap(".fx-welcome", required=False)
    t.pause(900)
    t.ev(CAPTION_TOP)
    t.chapter("Your city")
    t.spot("#city", 6); t.say("You lead one ancient city", "Its Marvel is pictured here. Your city starts making one resource; everything you build adds to it.")
    t.spot("#marvel .stages", 6); t.say("Marvel stages", "Build them left to right. Each shows its cost, and what it gives: points, coins, shields or a special power.")
    t.spot("#city .stats", 6); t.say("Coins, shields, science", "You start with 3 coins. Shields fight your neighbours; science symbols score big together.")
    t.spot(".opps", 6); t.say("Your neighbours", "You trade and fight only with the players on your left and right. Their chips show coins, shields and what they produce.")
    t.unspot(); t.hide()

    t.wait_turn()
    t.chapter("1 · Pick a card")
    t.spot(".dock", 6); t.say("Seven cards in your hand", "Everyone picks one card at the same time — nobody sees your pick until all are in.")
    t.spot(".hand .hc", 4); t.say("Reading a card", "Its colour is its type. The band shows what it gives; the corner shows its cost. A coin badge means: you can build it if you pay that much.")
    t.unspot()
    c = t.ev(CHOOSE, "build") or t.ev(CHOOSE, "sell")
    how = "build" if t.ev(CHOOSE, "build") else "sell"
    t.tap(f'.hand [data-card="{c}"]', ms=900)
    t.spot(".sheet", 6); t.say("Three ways to use a card", "Build it in your city, tuck it under your Marvel to build the next stage, or sell it for 3 coins.")
    t.unspot()
    t.tap(f'[data-act="pick"][data-how="{how}"][data-card="{c}"]', ms=1000)
    t.say("Then everyone reveals", "You can tap Change until the last player picks. Then all picks are revealed together and the hands move on.")
    t.spot("#city .stacks", 6); t.say("Your city grows", "Built cards line up here by colour. Brown and grey ones make resources every turn — they are never used up.")
    t.unspot(); t.hide()

    t.wait_turn()
    t.chapter("2 · Pass the hand")
    t.spot(".passdir", 6); t.say("Hands move around the table", "After each pick you pass the rest of your hand on: left in Ages I and III, right in Age II. So this is a new hand.")
    t.unspot()
    b = t.ev(CHOOSE, "buy")
    if b:
        t.tap(f'.hand [data-card="{b}"]', ms=900)
        t.spot(".sheet .choices", 6); t.say("Missing a resource? Buy it", "Neighbours sell what they produce for 2 coins each. The game finds the cheapest deal and shows who gets paid.")
        t.unspot(); t.tap(f'[data-act="pick"][data-how="build"][data-card="{b}"]', ms=1000)
    else:
        c = t.ev(CHOOSE, "build")
        t.say("Missing a resource? Buy it", "Neighbours sell what they produce for 2 coins each. The game works out the cheapest deal before you confirm.")
        if c: pick(t, c, "build")
        else: pick(t, t.ev(CHOOSE, "sell"), "sell")
    t.hide()

    t.wait_turn()
    t.chapter("3 · Marvel stage")
    s = t.ev(CHOOSE, "stage")
    if s:
        t.tap(f'.hand [data-card="{s}"]', ms=900)
        t.spot(".sheet .choices", 6); t.say("Build your Marvel", "Any card can pay for a stage: it goes face down under your Marvel. You pay the stage's cost, not the card's.")
        t.unspot(); t.tap(f'[data-act="pick"][data-how="stage"][data-card="{s}"]', ms=1000)
    else:
        c = t.ev(CHOOSE, "build")
        t.say("Build your Marvel", "Any card can pay for a stage: it goes face down under your Marvel. You pay the stage's cost, not the card's.")
        pick(t, c, "build") if c else pick(t, t.ev(CHOOSE, "sell"), "sell")
    t.hide()

    t.chapter("End of an Age"); t.hide()
    t.fast(moves=2, timeout=90)
    t.say("Six turns per Age", "On the last turn you hold 2 cards: play one, the other is thrown away.")
    t.fast(moves=1, timeout=60)
    t.until("() => window.__mar.ui.overlay === 'battle' || window.__mar.S.view.age >= 2", 30)
    if t.ev("() => window.__mar.ui.overlay === 'battle'"):
        t.spot(".sheet", 6)
    t.say("Battles at every Age's end", "Your shields against each neighbour's.", ms=3600)
    t.unspot(); close_battle(t)
    t.say("Win +1, +3 or +5 — lose −1", "More shields than a neighbour wins 1 point in Age I, 3 in Age II, 5 in Age III. Fewer costs you 1. A tie gives nothing.")

    t.chapter("Ages II and III"); t.hide()
    t.say("Bigger buildings, free chains", "Later cards cost more, but a ⛓ card is free if you built the one named on it in an earlier Age. Guilds (purple) arrive in Age III.")
    t.hide()
    t.fast(moves=6, timeout=150)
    close_battle(t)

    for _ in range(3):  # a Royal Tomb / 7th-card choice of ours must be answered before anything else
        if t.ev("() => { const v = window.__mar.S.view; return ['salvage', 'extra'].includes(v.phase) && v.waiting.includes(window.__mar.S.me); }"): t.fast(moves=1, timeout=20)
    t.until("() => !document.querySelector('.fx-banner, .pop')", 8); t.pause(500); close_battle(t)
    t.chapter("Scoring")
    for _ in range(3):  # an end-of-Age battle sheet can pop up over the first tap
        t.tap('[data-act="scores"]', ms=1000)
        if t.ev("() => window.__mar.ui.overlay === 'scores'"): break
        close_battle(t)
    t.spot(".sheet", 6); t.say("Seven ways to score", "Battles, coins (1 per 3), Marvel, civic, science, commerce and guilds. After Age III, most points wins; a tie goes to more coins.")
    t.say("Science grows fast", "Each symbol scores its count squared, plus 7 for every set of Compass + Gear + Tablet.")
    t.unspot(); t.tap('.sheethead [data-act="close"]', ms=700, required=False)
    t.hide(); t.title("Seven Marvels", "Your move", "Start a table, share the link, raise your Marvel", ms=3800)


exec(open(Path(__file__).resolve().parents[2] / "shared/test/tutorial.py").read())
