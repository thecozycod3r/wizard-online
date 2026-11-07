"""Ride the Bus video tutorial (driver: shared/test/tutorial.py).  python3 ridebus/test/tutorial.py [base_url]"""
from pathlib import Path

HOOK, PLAYERS, TITLE, SUBTITLE = "__rb", 3, "Ride the Bus", "Guess, build the pyramid, don't end up on the bus · 18+"
SETTINGS = {"timer": "60"}
MY_TURN = "() => { const c = window.__rb, v = c.V(); return !!v && v.phase !== 'gameOver' && v.waiting.includes(c.S.me) && !document.querySelector('.fx-welcome') && !document.querySelector('.fx-banner'); }"
V = "() => window.__rb.V()"
# a guess with the odds (like the table's own bots), plus the taps that make it
PLAN = """() => {
  const c = window.__rb, v = c.V(); if (!v || !c.S.me || !v.waiting.includes(c.S.me)) return null;
  const me = v.players[v.me], o = v.players.filter(p => p.id !== c.S.me).sort((a, b) => a.taken - b.taken), t = o[0].id, r = x => parseInt(x);
  const best = (q, prev) => q === 0 ? (Math.random() < .5 ? 'red' : 'black') : q === 1 ? (r(prev[0]) >= 7 ? 'lower' : 'higher')
    : q === 2 ? (Math.abs(r(prev[0]) - r(prev[1])) > 6 ? 'inside' : 'outside') : ['S', 'H', 'D', 'C'][Math.floor(Math.random() * 4)];
  if (v.phase === 'guess') { const g = best(v.q, me.hand); return { a: { type: 'guess', g }, taps: [`[data-act="guess"][data-g="${g}"]`] }; }
  if (v.phase === 'give') return { a: { type: 'give', target: t }, taps: [`[data-act="give"][data-target="${t}"]`] };
  if (v.phase === 'match') { const top = v.pyramid[v.flipped - 1], card = me.hand.find(x => r(x) === r(top));
    if (!card) return { a: { type: 'pass' }, taps: ['[data-act="pass"]'] };
    return { a: { type: 'match', card, target: t }, taps: [`[data-act="mcard"][data-card="${card}"]`, `[data-act="match"][data-target="${t}"]`] }; }
  if (v.phase === 'bus') { const g = best(v.bus.step, v.bus.cards); return { a: { type: 'ride', g }, taps: [`[data-act="ride"][data-g="${g}"]`] }; }
  return null;
}"""
WHY = {
    0: ("Round 1: red or black?", "Guess the colour of your next card. Hearts and diamonds are red; spades and clubs are black. Worth 1 drink."),
    1: ("Round 2: higher or lower?", "Will the next card beat your first one? The same rank counts as wrong. Worth 2 drinks."),
    2: ("Round 3: inside or outside?", "Between your first two cards, or beyond them? Landing on an edge is wrong. Worth 3."),
    3: ("Round 4: which suit?", "One in four — the hardest guess, worth 4 drinks."),
}


def banner_clear(t): t.until("() => !document.querySelector('.fx-banner')", 8); t.pause(300)


def do_plan(t, talk_give=False):
    plan = t.ev(PLAN)
    if not plan: return None
    before = t.ev("() => window.__rb.V()?.seq")
    for i, sel in enumerate(plan["taps"]):
        t.tap(sel, ms=700, required=False)
        if talk_give and "mcard" in sel:
            t.spot(".dock .actions", 6); t.say("Tap the card, then a player", "They drink as many as the row is worth: 1 on the bottom row, up to 4 at the top."); t.unspot()
    t.pause(300)
    if t.ev("() => window.__rb.V()?.seq") == before:
        t.bugs.append(f"tap path did nothing: {plan['taps']} → used room.act"); t.ev("a => window.__rb.room.act(a)", plan["a"])
    banner_clear(t)
    return plan


def guess_round(t, q):
    t.wait_turn(); banner_clear(t)
    t.spot(".dock", 6); t.say(*WHY[q]); t.unspot()
    do_plan(t)
    v = t.ev(V)
    last = v["last"] if v["last"].get("kind") == "guess" else None
    if v["phase"] == "give" and v["give"]["pid"] == t.ev("() => window.__rb.S.me"):
        t.spot(".dock", 6); t.say("Right! Hand out the drinks", f"Pick who takes your {v['give']['n']}. Get it wrong and you drink them yourself."); t.unspot()
        do_plan(t)
    elif last and not last["win"] and q == 0:
        t.say("Wrong — you drink", "Miss a guess and you take that round's drinks. Every card you're dealt stays in your hand.")
    t.hide()


def script(t):
    welcome(t)
    t.chapter("Three stages")
    t.say("Guesses, the pyramid, the bus", "Four rounds of guesses deal everyone four cards. Then a pyramid of ten cards hands out drinks. Whoever is left holding the most cards rides the bus.")
    t.spot(".chips", 6); t.say("The players", "Each chip shows drinks taken and given, and the cards that player holds."); t.unspot()
    t.hide()
    t.chapter("1 · Guesses")
    guess_round(t, 0)
    guess_round(t, 1)
    t.say("The others guess too", "Round by round, every player guesses about their own next card.")
    t.hide()
    guess_round(t, 2)
    guess_round(t, 3)

    t.chapter("2 · The pyramid")
    t.until("() => window.__rb.V()?.stage === 'pyramid'", 60); banner_clear(t)
    t.spot(".pyr", 8); t.say("Ten cards, rows of 4-3-2-1", "They flip one at a time, bottom row first. Rows are worth 1, 2, 3 and 4 drinks."); t.unspot()
    t.hide()
    talked = False
    while t.ev("() => window.__rb.V()?.stage") == "pyramid":
        t.until(f"() => ({MY_TURN})() || window.__rb.V()?.stage !== 'pyramid'", 30)
        if t.ev("() => window.__rb.V()?.stage") != "pyramid": break
        if not t.ev(MY_TURN): continue
        if not talked:
            t.spot(".dock", 6); t.say("You hold that rank!", "Lay your matching card down and give the row's drinks away — or keep it."); t.unspot()
        do_plan(t, talk_give=not talked); talked = True; t.hide()
    t.chapter("3 · The bus")
    t.until("() => window.__rb.V()?.stage !== 'pyramid'", 20); banner_clear(t)
    v = t.ev(V)
    rider_me = v.get("rider") == t.ev("() => window.__rb.S.me")
    t.spot(".busbox", 8)
    t.say("Most cards left rides the bus", "The same four guesses on fresh cards — get all four right in a row to get off. Every miss is a drink and back to step 1.")
    t.unspot(); t.hide()
    if rider_me:
        for _ in range(40):
            if t.ev("() => window.__rb.V()?.phase") == "gameOver": break
            if not t.until(f"() => ({MY_TURN})() || window.__rb.V()?.phase === 'gameOver'", 30): break
            if t.ev("() => window.__rb.V()?.phase") == "gameOver": break
            do_plan(t)
    else:
        t.until("() => window.__rb.V()?.phase === 'gameOver'", 120)
    t.chapter("Results")
    banner_clear(t); t.pause(1500)
    if not t.ev("() => !!document.querySelector('.sheet')"): t.tap('[data-act="over"]', ms=1000, required=False)
    t.spot(".sheet", 4); t.say("Who drank the most", "Results list drinks taken and given. The bus lets its rider off after 10 misses, so the game always ends.")
    t.say("Play responsibly", "Sips count, water counts, and nobody has to drink. If the timer runs out, the game guesses with the odds for you."); t.unspot()
    t.hide(); t.title("Ride the Bus", "All aboard", "Start a table, share the link, make your guess", ms=3800)


exec(open(Path(__file__).resolve().parents[2] / "drinks/test/tutorial_common.py").read())
exec(open(Path(__file__).resolve().parents[2] / "shared/test/tutorial.py").read())
