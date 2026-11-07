"""Splendor (lodestone) video tutorial (driver: shared/test/tutorial.py).  python3 lodestone/test/tutorial.py [base_url]"""
import re
from pathlib import Path

HOOK, PLAYERS, TITLE, SUBTITLE = "__lode", 3, "Splendor", "Gather ores, build a trade empire, win the nobles"
SETTINGS = {}
MY_TURN = "() => { const c = window.__lode, v = c.S.view; return !!v && v.phase !== 'gameOver' && v.waiting.includes(c.S.me) && !document.querySelector('.fx-welcome'); }"
_E2E = re.search(r'PLAN = """(.*?)"""', (Path(__file__).parent / "e2e.py").read_text(), re.S).group(1)
# the e2e PLAN picks an action; turn it into the on-screen taps that make it
PLAN = """() => { const a = (%s)(); if (!a) return null; const t = a.type; let taps = [];
  if (t === 'take') taps = [...a.ores.map(o => `.tok[data-ore="${o}"]`), '[data-act="take"]'];
  else if (t === 'buy') taps = [`[data-card="${a.id}"]`, `[data-act="buy"][data-id="${a.id}"]`];
  else if (t === 'reserve') taps = a.id ? [`[data-card="${a.id}"]`, `[data-act="reserve"][data-id="${a.id}"]`] : [`.deck[data-level="${a.level}"]`, '[data-act="reserve-deck"]'];
  else if (t === 'discard') { for (const [o, n] of Object.entries(a.tokens)) for (let k = 0; k < n; k++) taps.push(`[data-act="dplus"][data-ore="${o}"]`); taps.push('[data-act="discard"]'); }
  else if (t === 'noble') taps = [`[data-act="choose-noble"][data-id="${a.id}"]`];
  else if (t === 'pass') taps = ['[data-act="pass"]'];
  const { from, ...act } = a; return { a: act, taps }; }""" % _E2E

# the face-up card this player is closest to affording (shortfall after bonuses and tokens; level 1 first)
TARGET = """() => { const { S, E } = window.__lode, v = S.view, P = v.players[v.me];
  const ids = [1, 2, 3].flatMap(l => v.market[l]).filter(Boolean);
  const short = id => { const c = E.cardOf(id); return E.ORES.reduce((s, o) => s + Math.max(0, (c.cost[o] || 0) - P.bonuses[o] - P.tokens[o]), 0) - P.tokens.gold; };
  return ids.map(id => ({ id, s: short(id), l: E.cardOf(id).level })).sort((a, b) => a.s - b.s || a.l - b.l)[0]?.id; }"""
# ores to take toward a card: up to 3 different colours it still needs (topped up with other colours in the bank)
ORES_FOR = """id => { const { S, E } = window.__lode, v = S.view, P = v.players[v.me], c = E.cardOf(id);
  const need = E.ORES.filter(o => (c.cost[o] || 0) - P.bonuses[o] - P.tokens[o] > 0 && v.bank[o] > 0).sort((a, b) => (c.cost[b] || 0) - (c.cost[a] || 0));
  const rest = E.ORES.filter(o => !need.includes(o) && v.bank[o] > 0).sort((a, b) => v.bank[b] - v.bank[a]);
  return [...need, ...rest].slice(0, Math.min(3, E.ORES.filter(o => v.bank[o] > 0).length)); }"""
CAN_BUY = "() => { const v = window.__lode.S.view; const P = v.players[v.me]; return [1,2,3].flatMap(l => v.market[l]).concat(P.reserved.map(r => r.id)).filter(id => id && v.pay[id]?.ok)[0] || null; }"
PHASE = "() => window.__lode.S.view?.phase"
# at 1280x720 the bank and the action bar sit along the bottom, so captions go in the open space beside the market
CAPTION_SIDE = """() => { const s = document.createElement('style'); s.textContent = `#tut-cap{left:auto;right:330px;bottom:150px;width:400px;transform:none}
  #tut-cap.hide{transform:translateY(16px)} html:has(.overlay) #tut-cap{right:40px;bottom:auto;top:70px}`; document.documentElement.append(s); }"""


def lobby(t):
    t.spot(".page .panel:nth-of-type(3)", 6)
    t.say("Set up the table", "Bank size, nobles and face-up cards follow the player count. The host picks a turn timer: we use 2 minutes.", ms=4200)
    t.tap('[data-act="timer"][data-v="120"]', ms=700)
    t.unspot()


def cleanup(t):
    """A forced sheet (too many tokens / two nobles) — answer it through the screen."""
    for _ in range(3):
        ph = t.ev(PHASE)
        if ph not in ("discard", "noble") or not t.ev(MY_TURN): return
        t.fast(moves=1, timeout=15)


def take(t, first=False):
    tgt = t.ev(TARGET); ores = t.ev(ORES_FOR, tgt)
    for k, o in enumerate(ores):
        t.tap(f'.tok[data-ore="{o}"]', ms=650)
        if first and k == 0: t.say("Tap an ore to pick it", "Each pick shows a +1 badge. Tap the same ore again for 2 of a kind — allowed only when its pile has 4 or more.")
    if first:
        t.spot(".actionbar", 6); t.say("Then tap Take", "Three different ores is the usual move. Gold can't be taken: it is the wild token, and only comes from reserving.")
        t.unspot()
    t.tap('[data-act="take"]', ms=1300); cleanup(t)


def script(t):
    if t.ev("() => !!document.querySelector('.fx-welcome')"): t.pause(2500); t.tap(".fx-welcome", required=False)
    t.pause(900)
    t.ev(CAPTION_SIDE)
    t.chapter("The table")
    t.spot(".main .sec:nth-of-type(2)", 6); t.say("The market", "Twelve face-up cards in three levels — cheap mines at the bottom, rich guilds at the top. Each level has its own deck on the left.")
    t.spot('.mrow[data-level="1"] .dcard', 6); t.say("Reading a card", "Top-left: prestige points. Top-right: the ore it gives you, forever. Down the side: what it costs to build.")
    t.spot(".main .sec:nth-of-type(1)", 6); t.say("Nobles", "Each noble wants a set of card bonuses. Reach it and the noble visits you for 3 points — no action needed.")
    t.spot(".bank", 6); t.say("The bank", "Five ores and Gold, the wild token. The number is how many are left in each pile.")
    t.spot(".side", 6); t.say("The players and your ledger", "Everyone's points, bonuses and tokens. Your ledger below shows what you hold and the bonus (+) each ore gives you.")
    t.unspot(); t.hide()

    t.wait_turn()
    t.chapter("1 · Take ores")
    t.spot(".actionbar", 6); t.say("One action per turn", "Take ores, reserve a card, or build a card. That's it — then play passes on.")
    t.unspot()
    take(t, first=True)
    t.hide()

    t.wait_turn()
    t.chapter("2 · Reserve a card")
    tgt = t.ev(TARGET)
    t.tap(f'[data-card="{tgt}"]', ms=900)
    t.spot(".sheet", 6); t.say("Tap a card to see it", "The sheet shows what you would pay. Build it now if you can — or reserve it so nobody else can take it.")
    t.unspot()
    t.tap(f'[data-act="reserve"][data-id="{tgt}"]', ms=1300); cleanup(t)
    t.spot(".myres", 6); t.say("Reserved, plus a Gold", "It waits in your ledger (up to 3 cards). Reserving also gives you a Gold, which pays for any one ore.")
    t.unspot(); t.hide()

    t.chapter("3 · Build a card")
    for k in range(3):
        t.wait_turn()
        cb = t.ev(CAN_BUY)
        if cb:
            t.spot(f'[data-card="{cb}"]', 6); t.say("A green tick means you can afford it", "Tap it, check the price, then Build. Your bonuses are taken off the cost first; spent ores go back to the bank.")
            t.unspot(); t.tap(f'[data-card="{cb}"]', ms=900); t.tap(f'[data-act="buy"][data-id="{cb}"]', ms=1500); cleanup(t)
            t.spot("#mine .holds", 6); t.say("Bonuses are forever", "That card now gives you +1 of its ore on every future build. Stack bonuses and big cards start to cost nothing at all.")
            t.unspot(); break
        if k == 0: t.say("Not quite yet", "Short of ores? Take some more. Watch the 10-token limit: you must hand back anything above 10 at the end of your turn.")
        take(t)
    t.hide()

    t.chapter("Nobles")
    t.spot(".main .sec:nth-of-type(1)", 6); t.say("Nobles count only bonuses", "Tokens never count. A gold outline means you already meet a noble. One noble per turn; if two qualify, you choose.")
    t.unspot()

    t.chapter("Playing on"); t.hide()
    t.fast(moves=8, timeout=180)
    t.say("The engine snowballs", "Early turns gather ores; mid-game, bonuses make cards cheap; late game, 3–5 point cards and nobles race you to 15.")

    t.chapter("How it ends")
    t.tap('[data-act="scores"]', ms=1000)
    t.spot(".sheet", 6); t.say("First to 15 points", "Reaching 15 triggers the final round: everyone finishes it so all players have had equal turns.")
    t.say("Highest prestige wins", "Points from cards plus nobles. A tie goes to whoever built fewer cards.")
    t.unspot(); t.tap('[data-act="close"]', ms=700, required=False)
    t.say("Your turn timer", "If the clock runs out, the game makes the best move it can find for you.")
    t.hide(); t.title("Splendor", "Your move", "Start a table, share the link, build your empire", ms=3800)


exec(open(Path(__file__).resolve().parents[2] / "shared/test/tutorial.py").read())
