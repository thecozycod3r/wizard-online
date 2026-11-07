"""Power Grid video tutorial (driver: shared/test/tutorial.py).  python3 powergrid/test/tutorial.py [base_url]"""
from pathlib import Path

HOOK, PLAYERS, TITLE, SUBTITLE = "__powergrid", 3, "Power Grid", "Bid for plants, buy fuel, wire up India"
SETTINGS = {"map": "india"}
MY_TURN = "() => { const c = window.__powergrid, v = c.V(); return !!v && v.phase !== 'gameOver' && v.waiting.includes(c.S.me) && !document.querySelector('.fx-welcome'); }"
# fast-forward: the engine's own bot move for this seat, turned into the taps a person would make
PLAN = """() => { const c = window.__powergrid, v = c.V(); if (!v || !v.waiting.includes(c.S.me) || document.querySelector('.fx-welcome')) return null;
  const a = c.E.smartAction(v, c.S.me); if (!a) return null; const q = (k, x) => `[data-act="${k}"]` + (x || '');
  const taps = a.type === 'auction' ? [q('select-plant', `[data-id="${a.plant}"]`), q('auction')]
    : a.type === 'build' ? [q('city', `[data-id="${a.city}"]`), q('build')]
    : a.type === 'buy' ? [q('buy', `[data-r="${a.resource}"]`)]
    : a.type === 'power' ? [q('run-best'), q('power')]
    : a.type === 'discard' ? [q('scrap-select', `[data-id="${a.plant}"]`), q('keep-max'), q('scrap-confirm')]
    : [q(a.type)];
  return { a, taps }; }"""
V = "() => window.__powergrid.V()"
PH = "() => window.__powergrid.V().phase"


def cap(t, where):
    """Caption over the map (so the market and the right-hand rail stay visible) or back at the bottom."""
    t.ev("""w => { const c = document.getElementById('tut-cap'); if (c) c.style.cssText = w === 'map' ? 'left:465px;top:212px;bottom:auto;width:860px' : ''; }""", where)


def lobby(t):
    t.page.on("response", lambda r: print("  404:", r.url) if r.status == 404 else None)
    t.spot(".region-picks", 8)
    t.say("Set up the table", "The host picks the board (USA, Germany or India) and which connected regions are in play. Three players use three regions.", ms=5200)
    t.unspot()


def my_auctions(t, narrate):
    """Round 1: every company must buy. Open an auction on a plant, or pass on someone else's."""
    told_pass = False
    while t.ev(PH) == "auction":
        if not t.wait_turn(60) or t.ev(PH) != "auction": break
        v = t.ev(V)
        if v.get("auction"):
            if not told_pass:
                t.spot(".action-panel", 6); t.say("Someone else's auction", "Raise the bid or pass. Pass and you're out of this auction, but you can still buy a different plant later this round.")
                t.unspot(); told_pass = True
            t.tap('[data-act="pass"]', ms=900); continue
        mine = t.ev("() => { const v = window.__powergrid.V(), E = window.__powergrid.E, m = E.currentMarket(v); return m.find(id => E.PLANTS[id].type === 'coal') ?? E.smartAction(v, window.__powergrid.S.me).plant; }")
        if narrate:
            t.spot(".plant-market", 6)
            t.say("The power plant market", "The top row is for sale now: the four cheapest plants. The other four are the future market, and you can't buy them yet.")
            t.say("Reading a plant", "The big number is its minimum price. Below: the fuel it burns, and ⚡ how many cities it powers.")
            t.unspot()
        t.tap(f'[data-act="select-plant"][data-id="{mine}"]', ms=800)
        if narrate:
            t.spot(".action-panel", 6)
            t.say("Open the bidding", "Your opening bid has to be at least the plant's number. Then the others take turns to raise or pass. Highest bid buys it.")
            t.unspot()
        t.tap('[data-act="auction"]', ms=1400)
        if narrate:
            t.say("One plant each per round", "In round 1 every company must buy one. Later you may skip, and you can hold up to three plants (four with two players).")
        narrate = False
        t.pause(600)


def script(t):
    # chapter pill goes in the empty middle of the top bar, clear of the phase heading
    t.ev("() => { const c = document.getElementById('tut-chap'); if (c) c.style.cssText += ';left:50%;top:15px;transform:translateX(-50%)'; }")
    # the welcome card may already have closed itself while the friends were leaving
    if t.ev("() => !!document.querySelector('.fx-welcome')"): t.pause(2500); t.tap(".fx-welcome", required=False); t.pause(900)
    t.chapter("The board")
    t.spot(".map-viewport", 2); t.say("Your playing area", "Cities in the chosen regions are lit up. Pipelines join them, and the chip on each one is what that connection costs.")
    t.spot(".map-key", 4); t.say("Regions and house slots", "Each city holds one house per Step: 10 Elektro in Step 1, 15 in Step 2, 20 in Step 3.")
    t.spot(".phase-steps", 6); t.say("Every round has four phases", "Auction for plants, buy fuel, build houses, then power your cities and get paid.")
    t.spot(".player-strip", 4); t.say("The turn order", "Companies are ranked by cities, then by their biggest plant. The leader goes first in auctions, but last when buying fuel and building.")
    t.unspot(); t.hide()

    t.chapter("1 · Auction"); cap(t, "map")
    my_auctions(t, True)
    t.hide()

    t.chapter("2 · Resources")
    t.until("() => window.__powergrid.V().phase !== 'auction'", 60)
    t.say("Fuel is bought in reverse order", "The company in last place buys first, so it gets the cheapest fuel.")
    t.wait_turn(90)
    fuel = t.ev("() => { const v = window.__powergrid.V(), p = v.players[v.me], E = window.__powergrid.E; const c = E.PLANTS[p.plants[0]]; return { type: c.type === 'hybrid' ? 'coal' : c.type, n: c.fuel }; }")
    t.spot(".resource-market", 6)
    t.say("The resource market", "Each +1 buys one unit at the price shown. Every unit sold makes the next one cost more. A plant can store fuel for two runs.")
    t.unspot()
    if fuel["type"] != "green":
        for _ in range(fuel["n"]): t.tap(f'[data-act="buy"][data-r="{fuel["type"]}"]', ms=900)
    t.tap('[data-act="done"]', ms=1000)
    t.hide(); cap(t, "bottom")

    t.chapter("3 · Building")
    t.wait_turn(90)
    city = t.ev("() => { const v = window.__powergrid.V(); return Object.entries(v.quotes).filter(([, q]) => !q.error).sort((a, b) => a[1].cost - b[1].cost)[0][0]; }")
    t.spot(".map-viewport", 2)
    t.say("Your first house goes anywhere", "Pick any city in play. Later houses must connect to your network, and you pay the cheapest pipeline route there.")
    t.unspot(); t.tap(f'[data-act="city"][data-id="{city}"]', ms=900)
    cap(t, "map"); t.spot(".quote", 6)
    t.say("Price check before you build", "Tap a city to see the house plus the connection. The route lights up on the map.")
    t.unspot(); t.tap('[data-act="build"]', ms=1200)
    t.say("Build as many as you can afford", "Then tap Finish building. Only one company per city in Step 1, so race for the good spots.")
    t.tap('[data-act="done"]', ms=1000)
    t.hide()

    t.chapter("4 · Bureaucracy")
    t.wait_turn(90)
    t.spot(".action-panel", 6)
    t.say("Power your cities, get paid", "Choose which plants to run. Each one burns its fuel and powers up to its ⚡ number of your own cities.")
    t.tap('[data-act="run-best"]', ms=700)
    t.spot(".dispatch-total", 8)
    t.say("Pay day", "Income depends only on how many cities you power: 10 Elektro for none, 22 for one, up to 150 for twenty. Extra power is wasted.")
    t.unspot(); t.tap('[data-act="power"]', ms=1400)
    t.spot(".plant-market", 6)
    t.say("The world restocks", "The resource market refills a bit, and the most expensive plant in the market is put under the deck so new plants keep coming.")
    t.unspot(); t.hide(); cap(t, "bottom")

    t.chapter("Round 2")
    t.say("A new round", "The turn order is redone. From now on you may skip the auction, and you'll want more fuel and more cities.", ms=4200)
    t.hide()
    t.fast(moves=7, timeout=100)

    t.chapter("Steps and the end")
    cap(t, "map")
    t.say("Step 2", "Once someone has 7 cities, Step 2 starts: a second house fits in each city, for 15 Elektro.")
    t.spot(".plant-market", 6)
    t.say("Step 3", "When the Step 3 card comes out of the deck, the future market goes away. All six plants are for sale and a third house fits in each city.")
    t.unspot()
    t.spot(".your-company", 6)
    t.say("How it ends", "The game ends in the round someone reaches 17 cities. Whoever can power the most cities wins. Ties go to the most money, then the most cities.")
    t.unspot(); t.hide(); cap(t, "bottom")
    t.title("Power Grid", "Switch it on", "Start a table, share the link, build your network", ms=3800)


exec(open(Path(__file__).resolve().parents[2] / "shared/test/tutorial.py").read())
