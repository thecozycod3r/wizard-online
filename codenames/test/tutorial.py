"""Codenames video tutorial (driver: shared/test/tutorial.py).  python3 codenames/test/tutorial.py [base_url]

4 players: you (Red spymaster), Henry (Red operative), Anya (Blue spymaster), Freya (Blue operative). Anya and Freya leave
after the start, so bots play Blue. Bots only guess when no human teammate can, so Henry stays at the table and is driven
from here: he marks and guesses the words your clue points to. Later he leaves too, and his bot plays on.
"""
import re
from pathlib import Path

HOOK, PLAYERS, TITLE, SUBTITLE = "__cn", 4, "Codenames", "One word. One number. Find your agents."
SETTINGS = {}
MY_TURN = "() => { const c = window.__cn, v = c.V(); return !!v && v.phase !== 'gameOver' && v.waiting.includes(c.S.me) && !document.querySelector('.fx-welcome'); }"
PLAN = re.search(r'PLAN = """(.*?)"""', (Path(__file__).parent / "e2e.py").read_text(), re.S).group(1)

F = {}
# Clue themes: a clue word and the board words it points at. The script picks the theme that covers the most of your
# team's words without touching the assassin or the other team's words.
THEMES = {
    "OCEAN": "Fish Shark Whale Octopus Seal Wave Ship Sub Scuba Pirate Atlantis Beach Port Water Penguin Net Submarine",
    "COSMOS": "Moon Star Jupiter Saturn Mercury Satellite Alien Telescope Space Ray Light Night",
    "ZOO": "Lion Bear Kangaroo Penguin Seal Platypus Octopus Eagle Hawk Rabbit Buffalo Scorpion Spider Bat Shark Whale",
    "FANTASY": "Dragon Unicorn Centaur Phoenix Witch Ghost Giant Dwarf Leprechaun Angel Spell Knight Princess Wizard",
    "ROYAL": "King Queen Princess Crown Knight Court Ring Diamond Gold Ivory",
    "MUSIC": "Band Concert Conductor Flute Piano Organ Note Opera Bugle Horn Beat Sound Pitch Bell String",
    "FOOD": "Apple Berry Carrot Chocolate Ham Honey Jam Ketchup Lemon Mint Olive Orange Pie Pumpkin Kiwi Nut Turkey",
    "KITCHEN": "Pan Plate Fork Knife Cook Mug Glass Bottle Sink Washer Table",
    "CLOTHES": "Dress Pants Sock Shoe Boot Glove Belt Tie Cap Hood Cloak Suit Button Cotton",
    "SPORT": "Ball Racket Cricket Pitch Court Field Club Stadium Pool Track Match Point Round Shot Strike Swing",
    "MONEY": "Bank Bill Change Check Casino Pound Stock Millionaire Gold Copper Card Buck Mint Bond",
    "CITY": "London Berlin Beijing Moscow Rome Tokyo Washington Hollywood",
    "NATION": "Africa America Australia Canada China Czech Egypt England France Germany Greece Mexico Turkey",
    "MEDICAL": "Doctor Nurse Hospital Ambulance Disease Cell Vet Lab Poison Needle Heart Tooth Spine",
    "BODY": "Arm Back Eye Face Foot Hand Head Heart Mouth Spine Thumb Tooth Tail Lap Chest",
    "WEAPON": "Pistol Missile Bomb Knife Laser Bow Spike Shot Fighter Soldier Ninja Whip War Charge",
    "CRIME": "Thief Smuggler Police Spy Agent Lawyer Court Poison Lock Key Code",
    "VEHICLE": "Car Van Train Plane Jet Helicopter Ship Sub Limousine Ambulance Engine Cycle",
    "FLIGHT": "Plane Jet Helicopter Pilot Parachute Eagle Hawk Fly Air Wind Bat Robin Angel Phoenix",
    "WINTER": "Snow Snowman Ice Cold Penguin Antarctica Alps Glove",
    "TREE": "Palm Maple Olive Root Forest Log Bark Trunk Stick Apple Orange Lemon",
    "GARDEN": "Rose Grass Root Worm Slug Spring Fence Yard Park Pumpkin Carrot Mole",
    "SCHOOL": "Teacher Pupil Ruler Board Paper Note Degree Lab Genius Novel Tablet",
    "SCIENCE": "Lab Microscope Scientist Telescope Laser Robot Cell Genius Mercury",
    "METAL": "Iron Copper Gold Lead Mercury Nail Bolt Pin Needle Key",
    "FLAME": "Fire Torch Light Match Phoenix Dragon Oil Gas Bomb",
    "MOVIE": "Film Hollywood Cast Screen Star Comic Superhero Plot Play Theater",
    "TOOL": "Drill Hook Nail Bolt Crane Brush Needle Pin Scale Ruler Pipe",
    "POKER": "Card Deck Dice Roulette Casino Club Diamond Heart Jack King Queen Luck",
    "ANCIENT": "Egypt Pyramid Aztec Rome Greece Temple Mammoth Dinosaur Olympus Atlantis",
    "HALLOWEEN": "Witch Ghost Pumpkin Spider Web Bat Spell Death Shadow Poison Cloak",
    "COMPUTER": "Server Screen Mouse Web Code File Link Tablet Robot Switch",
    "RIVER": "Stream Water Fish Bridge Bank Well Fall Wave Log Row Duck",
    "ELECTRIC": "Battery Charge Switch Light Bolt Cell Engine Laser Robot",
    "DARK": "Night Shadow Ghost Moon Bat Hole Mine Pit",
    "MOUNTAIN": "Mount Alps Cliff Olympus Rock Snow",
}


def friend_join(page, name):
    page.fill("#nm", name); page.click('button[type="submit"]'); F[name] = page


def friend_leave(page):
    if page is F.get("Henry"): return   # Henry stays: bots don't guess while a human teammate can
    page.wait_for_selector('[data-act="leave-ask"]', timeout=20000); page.click('[data-act="leave-ask"]'); page.click('[data-act="leave"]')


def V(t): return t.ev("() => window.__cn.V()")
def hide_fx(t): t.ev("() => document.querySelectorAll('.fx-banner').forEach(d => d.remove())")


def ftap(name, sel):
    p = F[name]
    try: p.wait_for_selector(sel, timeout=8000); p.click(sel); p.wait_for_timeout(450); return True
    except Exception as e: print("  friend tap failed:", name, sel, e); return False


def pick_clue(v, used=()):
    team = v["team"][next(p["id"] for p in v["players"] if p["name"] == "Dhruv")]
    words = [w.lower() for i, w in enumerate(v["words"]) if not v["open"][i]]
    key = {w: v["key"][i] for i, w in enumerate(v["words"]) if not v["open"][i]}
    best = None
    for clue, ws in THEMES.items():
        lw = clue.lower()
        if clue in used or any(w == lw or (len(lw) >= 3 and lw in w) or (len(w) >= 3 and w in lw) for w in words): continue
        hits = [w for w in ws.split() if w.lower() in words]
        hits = [h for h in hits if h in key]
        if any(key[h] == "assassin" for h in hits): continue
        mine = [h for h in hits if key[h] == team]; bad = [h for h in hits if key[h] not in (team, "neutral")]
        score = min(len(mine), 3) * 10 - len(bad) * 8 - (len(hits) - len(mine) - len(bad)) * 2
        if mine and (best is None or score > best[0]): best = (score, clue, mine[:3])
    return best


def give_clue(t, clue, n):
    t.tap("#clue", ms=300); t.page.locator("#clue").type(clue, delay=110); t.pause(400)
    t.tap(f'[data-act="num"][data-n="{n}"]', ms=500); t.tap('[data-act="giveclue"]', ms=2200); hide_fx(t)


def idx(v, w): return v["words"].index(w)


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

def script(t):
    autoplace(t)
    if t.ev("() => !!document.querySelector('.fx-welcome')"): t.pause(2500); t.tap(".fx-welcome", required=False); t.pause(900)   # the welcome screen, if it's still up
    t.chapter("Teams")
    t.spot(".teams", 6)
    t.say("Two teams, two jobs", "Red and Blue. Each team has one spymaster, who gives the clues, and operatives, who guess. Tap to switch team or become spymaster.")
    t.say("This table", "You're Red's spymaster with Henry guessing for you. Anya and Freya play Blue — they've left, so bots are holding their seats.")
    t.unspot()
    t.tap('[data-act="begin"]', ms=2400); hide_fx(t)

    t.chapter("The key")
    v = V(t)
    t.spot(".board", 6)
    t.say("25 words — and you see the key", "As spymaster your board is tinted: red and blue agents, beige bystanders, and one black-outlined assassin.")
    t.say("Your team sees plain words", "Henry, Anya's and Freya's screens show no colours at all. Only the two spymasters see the key.")
    t.unspot()
    t.spot(".topbar .info, .bar .info", 6); t.say("Words left to find", f"{v['start'].title()} goes first with 9 agents; the other team has 8. First to find all of theirs wins.", ms=4200); t.unspot()
    t.hide()

    if v["turn"] != "red":
        t.say("Blue goes first", "Blue's bot spymaster gives a blank clue and its operative takes one random guess. Watch the board.", ms=3600)
        t.wait_turn(60); hide_fx(t)
    else: t.wait_turn(30)

    t.chapter("Giving a clue")
    v = V(t); best = pick_clue(v)
    score, clue, mine = best
    n = min(2, len(mine)); mine = mine[:n]
    t.spot(".board", 6)
    t.say("Find words that belong together", f"{' and '.join(mine)} are both red — so one clue can point at {'both' if n > 1 else 'it'}. Stay clear of the assassin and Blue's words.")
    t.spot(".dock", 6)
    t.say("One word and a number", f"Type a single word (not one on the board), then how many of your words it links: “{clue} · {n}”.", ms=4200)
    t.unspot(); give_clue(t, clue, n)

    t.chapter("Guessing")
    t.spot(".clue", 6); t.say("Henry's turn to guess", f"Henry sees “{clue} · {n}” and plain words. He may guess up to {n + 1}: the number, plus one.", ms=4400); t.unspot()
    for k, w in enumerate(mine):
        ftap("Henry", f'[data-act="card"][data-i="{idx(v, w)}"]'); t.pause(1300)
        if k == 0:
            t.spot(f".board .w:nth-child({idx(v, w) + 1})", 6)
            t.say("Mark, then confirm", f"Henry taps {w} to mark it — his team sees his initial on it — then confirms the guess.", ms=4200); t.unspot()
        ftap("Henry", '[data-act="guess"]'); t.pause(2200)
        if k == 0: t.say("Right colour: keep going", "A red word flips to a red agent and the turn carries on.", ms=3200)
    hide_fx(t)
    if t.ev("() => window.__cn.V().phase") == "guess" and t.ev("() => window.__cn.V().turn") == "red":
        t.say("Stop while you're ahead", "After the first guess the team can end its turn any time. Henry taps End turn.", ms=3600)
        ftap("Henry", '[data-act="end"]'); t.pause(1800); hide_fx(t)

    t.chapter("Blue's turn")
    t.say("Now Blue plays", "Bots stand in for the Blue players: a blank clue, one random guess. Real players talk it over out loud.", ms=4200)
    t.hide(); t.wait_turn(60); t.pause(800); hide_fx(t)
    if t.ev("() => window.__cn.V().phase") == "gameOver": return outro(t)

    t.chapter("A wrong guess")
    v = V(t); best = pick_clue(v, used=(clue,)) or (0, "", [])
    _, clue2, mine2 = best
    if clue2:
        give_clue(t, clue2, 1)
        t.say(f"“{clue2} · 1”", "One more clue. This time Henry gets it, then pushes his luck with a bonus guess…", ms=3600)
        ftap("Henry", f'[data-act="card"][data-i="{idx(v, mine2[0])}"]'); ftap("Henry", '[data-act="guess"]'); t.pause(2200); hide_fx(t)
        v = V(t)
        if v["phase"] == "guess" and v["turn"] == "red":
            wrong = next(i for i, k in enumerate(v["key"]) if k == "neutral" and not v["open"][i])
            ftap("Henry", f'[data-act="card"][data-i="{wrong}"]'); ftap("Henry", '[data-act="guess"]'); t.pause(1900)
            t.say("A bystander — turn over", "A bystander or the other team's word ends your turn at once. The other team's word also helps them.", ms=4400)
            hide_fx(t)

    t.chapter("The assassin")
    t.spot(".board", 6)
    t.say("Never touch the assassin", "Turn over the assassin and your team loses on the spot. Spymasters: keep your clues well away from it.", ms=4600)
    t.unspot()
    t.chapter("Playing on")
    t.say("Henry hands his seat to a bot", "From here bots guess at random, so the game races to the finish.", ms=3200); t.hide()
    try: F["Henry"].click('[data-act="leave-ask"]'); F["Henry"].click('[data-act="leave"]')
    except Exception as e: t.bugs.append(f"Henry could not leave: {e}")
    used = [clue, clue2]
    for _ in range(8):   # keep giving real clues; Henry's bot takes one guess for each
        if not t.until("() => { const v = window.__cn.V(); return v.phase === 'gameOver' || v.waiting.includes(window.__cn.S.me); }", 60): break
        v = V(t)
        if v["phase"] == "gameOver": break
        b = pick_clue(v, used=tuple(used))
        c = b[1] if b else next(w for w in ("SHINY", "ANCIENT", "QUICK", "DANGER", "HIDDEN", "TINY", "LOUD", "SOFT") if w not in used); used.append(c)
        give_clue(t, c, 1); t.pause(600)
    outro(t)


def outro(t):
    t.pause(2500)
    t.say("How it ends", "Find all your agents first — even if the other team turns over your last one — or win when they hit the assassin.")
    t.hide(); t.title("Codenames", "Give a great clue", "Start a table, share the link, split into two teams", ms=3800)


exec(open(Path(__file__).resolve().parents[2] / "shared/test/tutorial.py").read())
