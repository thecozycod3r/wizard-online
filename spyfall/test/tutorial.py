"""Spyfall video tutorial (driver: shared/test/tutorial.py).  python3 spyfall/test/tutorial.py [base_url]

Spyfall is a talking game, so the friends stay at the table (no bots): their browsers are driven from here to ask, answer,
accuse and vote, and the captions say what was spoken out loud and what the other screens show.
"""
import re
from pathlib import Path

HOOK, PLAYERS, TITLE, SUBTITLE = "__spy", 3, "Spyfall", "Everyone knows where you are, except the spy"
SETTINGS = {"rounds": 3, "mins": 8}
MY_TURN = "() => { const c = window.__spy, v = c.V(); return !!v && v.phase !== 'gameOver' && v.waiting.includes(c.S.me) && !document.querySelector('.fx-welcome'); }"
PLAN = re.search(r'PLAN = """(.*?)"""', (Path(__file__).parent / "e2e.py").read_text(), re.S).group(1)

F = {}   # friend name -> their page (they stay seated; we drive them)
# the whole table as the host's device runs it (the host's page keeps a copy in localStorage) — used only to write captions
TRUE = "() => { const c = window.__spy; return JSON.parse(localStorage.getItem('spy-state-' + c.S.code)).G; }"
PID = "n => window.__spy.V().players.find(p => p.name === n).id"


def friend_join(page, name):
    page.fill("#nm", name); page.click('button[type="submit"]'); F[name] = page


def friend_leave(page): pass   # nobody leaves: this is a talking game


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
    t.say("Set up the table", "Pick how many rounds and how long each round lasts. First game? Give it 8 minutes. The turn timer only covers votes.", ms=5200)
    t.unspot()


def ftap(name, sel):
    p = F[name]
    try: p.wait_for_selector(sel, timeout=8000); p.click(sel); p.wait_for_timeout(500); return True
    except Exception as e: print("  friend tap failed:", name, sel, e); return False


def G(t): return t.ev(TRUE)
def name_of(t, pid): return next(p["name"] for p in G(t)["players"] if p["id"] == pid)
def pid(t, name): return t.ev(PID, name)
def loc_name(t, lid): return t.ev("id => document.querySelector(`.locs .lc[data-l=\"${id}\"]`)?.textContent.trim().replace(/^\\S+\\s*/, '')", lid) or lid


def hide_fx(t): t.ev("() => document.querySelectorAll('.fx-banner').forEach(d => d.remove())")


def ask_chain(t, qs):
    """Pass the mic round the table: whoever has it asks someone (the host by tapping, friends on their own screens)."""
    for q in qs:
        g = G(t); R = g["R"]; asker = name_of(t, R["asker"])
        others = [p["name"] for p in g["players"] if p["id"] != R["asker"] and (p["id"] != R["prevAsker"])]
        target = "Dhruv" if asker != "Dhruv" and "Dhruv" in others else others[0]
        if asker == "Dhruv":
            t.spot(".dock", 6)
            t.say("You have the mic", f"Ask anyone a question out loud, by name — then tap who you asked. You: “{target}, {q}”")
            t.unspot(); t.tap(f'[data-act="ask"][data-t="{pid(t, target)}"]', ms=1200)
            t.say(f"{target} answers, then asks next", "The mic moves to whoever you asked. You can't ask straight back the person who just asked you.")
        else:
            t.say(f"{asker} asks {'you' if target == 'Dhruv' else target}", f"“{'Dhruv' if target == 'Dhruv' else target}, {q}” — then {asker} taps {'your' if target == 'Dhruv' else target + chr(39) + 's'} name on their phone.", ms=4200)
            ftap(asker, f'[data-act="ask"][data-t="{pid(t, target)}"]'); t.pause(900)


def script(t):
    autoplace(t)
    if t.ev("() => !!document.querySelector('.fx-welcome')"): t.pause(2500); t.tap(".fx-welcome", required=False); t.pause(900)   # the welcome screen, if it's still up
    t.chapter("Your secret card")
    t.spot(".secret", 6); t.say("Everyone gets a secret card", "Tap to peek, and keep it hidden. Everyone sees the same place and their own role — except one player, the spy.")
    t.tap('[data-act="peek"]', ms=900)
    g = G(t); R = g["R"]; me = pid(t, "Dhruv"); spy = name_of(t, R["spy"]); place = loc_name(t, R["loc"])
    if R["spy"] == me:
        t.say("You're the spy this round", f"Your card has no location. Anya and Henry both see the {place} — and a role there. You have to work it out from what they say.")
    else:
        other = next(n for n in ("Anya", "Henry") if n != spy)
        t.say(f"You're at the {place}", f"Your role: {R['roles'][me]}. {other} sees the same place with a different role. {spy}'s card says SPY — but only {spy} knows that.")
    t.tap('[data-act="peek"]', ms=600); t.unspot()
    t.spot(".chips", 6); t.say("The table", "The mic icon marks who is asking now. Points build up here over the rounds.", ms=3600)
    t.spot(".locs", 6); t.say("Every possible location", "All 30 places are listed for everyone. Tap one to cross it off — the spy uses this to narrow it down.")
    t.unspot()
    for l in t.ev("() => [...document.querySelectorAll('.locs .lc')].map(b => b.dataset.l)")[:40]:
        if l != R["loc"] and t.ev("() => document.querySelectorAll('.locs .lc.x').length") < 3: t.tap(f'.locs .lc[data-l="{l}"]', ms=350)
    t.hide()

    t.chapter("Asking questions")
    t.say("Questions go round the table", "Ask things only someone who's really there could answer — without naming the place. The spy is listening.")
    ask_chain(t, ["how did you get here today?", "what are you wearing?", "would you bring your kids here?"])

    g = G(t); R = g["R"]
    if R["spy"] == me:
        t.chapter("The spy's guess")
        t.spot(".dock", 6); t.say("You think you know", "While the clock runs, the spy can reveal themselves and guess the location. Right: the spy wins. Wrong: everyone else does.")
        t.unspot(); t.tap('[data-act="guess-open"]', ms=900)
        t.tap(f'[data-act="guesspick"][data-l="{R["loc"]}"]', ms=700)
        t.say("Pick the place, then reveal", "Crossed-off places drop out of this list. There's no taking it back.", ms=3400)
        t.tap('[data-act="guessgo"]', ms=3200)
    else:
        t.chapter("Catching the spy")
        t.spot(".dock", 6); t.say("Stop the clock and accuse", f"Once per round, anyone can stop the clock and name a suspect. {spy}'s answers sounded vague…")
        t.unspot(); t.tap('[data-act="accuse-open"]', ms=900); t.tap(f'[data-act="accuse"][data-t="{R["spy"]}"]', ms=1600)
        voter = next(n for n in ("Anya", "Henry") if n != spy)
        t.say("Everyone else votes", f"Everyone except the suspect votes. It must be unanimous — one “No” and the clock runs again. {voter} votes on their phone…", ms=4600)
        ftap(voter, '[data-act="vote"][data-y="1"]'); t.pause(3200)
    hide_fx(t)
    t.chapter("Round over")
    t.spot(".reveal-r", 6)
    t.say("The cards turn over", "Everyone sees the location, who the spy was, and the points scored.", ms=4200)
    t.unspot()

    t.chapter("Round 2")
    t.tap('[data-act="next"]', ms=2600, required=False); hide_fx(t)
    t.spot(".secret", 6); t.say("New place, new spy", "Every round deals a fresh location and picks a new spy at random. Peek again.", ms=3400)
    t.tap('[data-act="peek"]', ms=1000)
    g = G(t); R = g["R"]; spy = name_of(t, R["spy"]); place = loc_name(t, R["loc"])
    others = [n for n in ("Anya", "Henry") if n != spy]
    if R["spy"] == me:
        t.say("This time you're the spy", f"Anya and Henry both know it's the {place}. Bluff your answers — and listen hard.")
        t.tap('[data-act="peek"]', ms=500); t.unspot()
        ask_chain(t, ["what's the first thing you notice here?"])
        accuser = others[0]
        t.say(f"{accuser} accuses you!", f"{accuser} stops the clock. Now everyone except you votes — you can only plead your case out loud.", ms=4200)
        ftap(accuser, '[data-act="accuse-open"]'); ftap(accuser, f'[data-act="accuse"][data-t="{me}"]'); t.pause(1800); hide_fx(t)
        t.spot(".dock", 6); t.say("You're the suspect", f"Your screen just waits. {others[1]} decides — and votes No. One No is enough: the clock runs again.", ms=4600); t.unspot()
        ftap(others[1], '[data-act="vote"][data-y="0"]'); t.pause(2200); hide_fx(t)
        t.say("Still free — now guess", "The vote failed, so the clock is running again. The spy can reveal themselves and name the place at any moment.", ms=4400)
        t.tap('[data-act="guess-open"]', ms=900); t.tap(f'[data-act="guesspick"][data-l="{R["loc"]}"]', ms=700); t.tap('[data-act="guessgo"]', ms=3200)
    else:
        t.say(f"The {place}", f"You're the {R['roles'][me]}. One of Anya and Henry is the spy this time.", ms=3600)
        t.tap('[data-act="peek"]', ms=500); t.unspot()
        ask_chain(t, ["what time of day do you usually come here?"])
        accuser, suspect = others[0], spy
        t.say(f"{accuser} accuses {suspect}", f"{accuser} stops the clock on their phone. Your screen asks you to vote.", ms=3800)
        ftap(accuser, '[data-act="accuse-open"]'); ftap(accuser, f'[data-act="accuse"][data-t="{R["spy"]}"]'); t.pause(1800); hide_fx(t)
        t.wait_turn(10)
        t.spot(".dock", 6); t.say("Your vote", "Yes if you think they're the spy, No if not. The suspect doesn't vote.")
        t.unspot(); t.tap('[data-act="vote"][data-y="1"]', ms=3400)
    hide_fx(t)
    t.spot(".reveal-r", 6); t.pause(3000)
    t.spot(".chips", 6)
    t.say("Scoring", "Spy caught: everyone else +1, and +2 for whoever accused. Spy guesses right or gets an innocent convicted: +4. Nobody convicted: spy +2.")
    t.unspot()

    t.chapter("When time runs out")
    t.say("If the clock reaches zero", "Players take turns accusing, starting with the dealer. The first unanimous vote ends the round; if nobody is convicted, the spy wins.")
    t.say("Winning", "Play 3, 5 or 8 rounds. After the last one, the most points wins.")
    t.hide(); t.title("Spyfall", "Who's the spy?", "Start a table, share the link, and ask sharp questions", ms=3800)


exec(open(Path(__file__).resolve().parents[2] / "shared/test/tutorial.py").read())
