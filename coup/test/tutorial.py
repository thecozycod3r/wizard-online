"""Coup video tutorial (driver: shared/test/tutorial.py).  python3 coup/test/tutorial.py [base_url]

The friends leave after the start and bots play their seats. Captions peek at the whole table (the host's device runs it)
to say what the others hold — the host's own screen only ever shows face-down cards for them.
"""
import re
from pathlib import Path

HOOK, PLAYERS, TITLE, SUBTITLE = "__coup", 3, "Coup", "Bluff, steal and assassinate your way to the throne"
SETTINGS = {"window": 20, "timer": 60}
MY_TURN = "() => { const c = window.__coup, v = c.V(); return !!v && v.phase !== 'gameOver' && v.waiting.includes(c.S.me) && !document.querySelector('.fx-welcome'); }"
PLAN = re.search(r'PLAN = """(.*?)"""', (Path(__file__).parent / "e2e.py").read_text(), re.S).group(1)
TRUE = "() => { const c = window.__coup; return JSON.parse(localStorage.getItem('coup-state-' + c.S.code)).G; }"
RN = {"duke": "Duke", "assassin": "Assassin", "captain": "Captain", "ambassador": "Ambassador", "contessa": "Contessa", "inquisitor": "Inquisitor"}
ME = "() => window.__coup.S.me"


# The caption bar sits at the bottom, right over the dock where this game's buttons are. Before each caption, move it to
# the top when the spotlight is on the lower part of the screen, or when nothing is spotlit and the dock has buttons.
PLACE = """() => { const c = document.getElementById('tut-cap'); if (!c) return;
  const sp = document.getElementById('tut-spot'), H = innerHeight; let top;
  if (sp && sp.classList.contains('on')) { const y = parseFloat(sp.style.top), b = y + parseFloat(sp.style.height); top = b > H - 170 && (y + b) / 2 > H * .45; /* the spot's target box: it may still be sliding there */ }
  else top = !!document.querySelector('.dock .actions');
  c.style.top = top ? '62px' : ''; c.style.bottom = top ? 'auto' : ''; }"""


def autoplace(t):
    if getattr(t, "placed", False): return
    t.placed = True; say = t.say
    def placed(title, body="", ms=None):
        if t.n == 0: t.ov("hide")   # make sure the caption bar exists before placing it
        t.ev(PLACE); return say(title, body, ms)
    t.say = placed

def lobby(t):
    autoplace(t)
    t.spot(".page .panel:nth-of-type(3)", 6)
    t.say("Set up the table", "Classic characters or the Inquisitor, optional Factions, and how long everyone gets to react to a claim.", ms=4600)
    t.unspot()


def G(t): return t.ev(TRUE)
def name(t, pid): return next(p["name"] for p in G(t)["players"] if p["id"] == pid)
def hidden(g, pid): return [c["r"] for c in g["cards"][pid] if not c["up"]]
def phase(t): return t.ev("() => window.__coup.V()?.phase")
def hide_fx(t): t.ev("() => document.querySelectorAll('.fx-banner').forEach(d => d.remove())")


def settle(t, ms=9000):
    """let a claim's reaction window play out (bots answer in about a second each)"""
    t.until("() => { const v = window.__coup.V(); return v.phase === 'gameOver' || v.waiting.includes(window.__coup.S.me) || !v.T; }", ms / 1000)


def lose_if_needed(t):
    if phase(t) == "lose" and t.ev("() => window.__coup.V().waiting.includes(window.__coup.S.me)"):
        t.spot(".dock", 6); t.say("You lose an influence", "You choose which of your cards to turn face up. Keep the one that helps you most.")
        t.unspot(); t.tap('[data-act="lose"]', ms=1500)


def script(t):
    autoplace(t)
    if t.ev("() => !!document.querySelector('.fx-welcome')"): t.pause(2500); t.tap(".fx-welcome", required=False); t.pause(900)   # the welcome screen, if it's still up
    me = t.ev(ME); g = G(t)
    bots = [p for p in g["players"] if p["id"] != me]
    t.chapter("The court")
    t.spot(".dock .mycards", 6)
    mine = hidden(g, me)
    t.say("Your two characters", f"You hold a {RN[mine[0]]} and a {RN[mine[1]]}. These are your influence — lose both and you're out.")
    t.spot(".chips", 6)
    a = bots[0]
    t.say("Everyone else is face down", f"You see only card backs for the others. Behind the scenes {a['name']} really has {' and '.join(RN[r] for r in hidden(g, a['id']))} — but nobody else knows that.")
    t.say("Coins", "Everyone starts with 2 coins. Coins buy assassinations and coups.", ms=3200)
    t.spot(".claim", 6); t.say("The claim in the middle", "Whatever someone claims to be doing shows here, and the log below keeps the last few moves.", ms=4200)
    t.unspot(); t.hide()

    t.wait_turn(60)
    t.chapter("Your turn")
    t.spot(".acts", 6)
    t.say("Pick one action", "Income (+1) and Coup (pay 7) need no character. Foreign Aid (+2) can be blocked by anyone claiming the Duke.")
    t.say("Character actions", "Tax, Steal, Assassinate and Exchange each claim a character. Gold-edged buttons are ones you really hold — but you may claim any of them.")
    t.unspot()
    g = G(t)
    if "duke" in hidden(g, me):
        t.say("Claim the Duke: take 3", "You really have the Duke, so this claim is safe if anyone challenges.", ms=3600)
    else:
        t.say("Bluff the Duke: take 3", "You don't hold a Duke — claim it anyway. If someone challenges, you lose a card. If not, 3 coins.", ms=4600)
    t.tap('[data-act="do"][data-a="tax"]', ms=900)
    t.spot(".claim", 6); t.say("Everyone may react", "The others get a short window to challenge. If nobody does, the Duke's tax goes through.", ms=4400); t.unspot()
    settle(t); lose_if_needed(t); hide_fx(t)

    t.chapter("Reacting to others")
    shown = False; passes = 0
    for _ in range(8):
        if not t.until("() => { const c = window.__coup, v = c.V(); return v.phase === 'gameOver' || (v.waiting.includes(c.S.me) && !document.querySelector('.fx-welcome')); }", 60): break
        ph = phase(t); g = G(t); v = t.ev("() => window.__coup.V()")
        if ph == "gameOver": break
        if ph == "action":
            act = "aid" if not shown else ("coup" if g["coins"][me] >= 7 else "income")
            if act == "coup":
                tgt = next(p["id"] for p in g["players"] if p["id"] != me and hidden(g, p["id"]))
                t.say("Launch a Coup", "With 7 coins you can Coup: pay 7 and a player loses an influence. It can't be blocked or challenged.", ms=4200)
                t.tap('[data-act="do"][data-a="coup"]', ms=700); t.tap(f'[data-act="tgt"][data-t="{tgt}"]', ms=1200)
            elif act == "aid":
                t.say("Foreign Aid: +2", "No character needed — but anyone can block it by claiming the Duke.", ms=3400)
                t.tap('[data-act="do"][data-a="aid"]', ms=900)
            else: t.tap('[data-act="do"][data-a="income"]', ms=900)
            settle(t); lose_if_needed(t); hide_fx(t); continue
        if ph in ("respond", "blockRespond"):
            T = g["T"]; who = name(t, T["blocker"] or T["actor"])
            claim = T["blockAs"] if ph == "blockRespond" else T["claim"]
            bluff = claim and claim not in hidden(g, T["blocker"] if ph == "blockRespond" else T["actor"])
            t.spot(".dock", 6)
            if not shown and not passes:
                t.say("Your reaction", "Let it happen, Challenge the claim, or — when you can — Block it by claiming a character yourself.", ms=4200)
            can = v.get("can") or {}
            if claim and can.get("challenge") and bluff:
                t.say(f"Challenge {who}!", f"{who} claimed the {RN[claim]} — and doesn't have one. A challenged bluffer loses a card; a truthful claim costs the challenger one.", ms=5200)
                t.unspot(); t.tap('[data-act="challenge"]', ms=3000); shown = True
            elif can.get("blocks"):
                r = can["blocks"][0]; real = r in hidden(g, me)
                t.say(f"Block as the {RN[r]}", ("You have it, so this block is safe." if real else "You don't have it — a bluff block. If they challenge, you lose a card.") + " Blocks can be challenged too.", ms=4800)
                t.unspot(); t.tap(f'[data-act="block"][data-as="{r}"]', ms=3000); shown = True
            else:
                if not passes: t.say("Let it happen", f"{who} really holds the {RN[claim]}, so a challenge would cost you a card." if claim else "Nothing to gain by fighting this one.", ms=4200)
                t.unspot(); t.tap('[data-act="pass"]', ms=1500); passes += 1
            settle(t); lose_if_needed(t); hide_fx(t)
            if shown or passes >= 2: break
            continue
        lose_if_needed(t)
        if ph in ("exchange", "examineShow", "examineDecide"): t.fast(moves=1, timeout=10)
    t.hide()

    t.chapter("Losing influence")
    t.say("Challenges and blocks", "A truthful claim is shown, shuffled back and replaced with a fresh card. Coins paid for an action stay spent, even if it's blocked.")
    t.say("Two cards face up = out", "Each lost influence turns one card face up for everyone to see. Lose both and you're out of the game.")

    t.chapter("Playing on"); t.hide()
    t.fast(moves=10, timeout=110)
    t.say("10 coins: Coup is forced", "Hold 10 or more coins at the start of your turn and you must launch a Coup.")
    t.say("Last one standing wins", "Keep your influence, knock everyone else out, and you rule the court.")
    t.hide(); t.title("Coup", "Trust no one", "Start a table, share the link, and lie with a straight face", ms=3800)


exec(open(Path(__file__).resolve().parents[2] / "shared/test/tutorial.py").read())
