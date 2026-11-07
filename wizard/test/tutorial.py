"""Wizard video tutorial (driver: shared/test/tutorial.py).  python3 wizard/test/tutorial.py [base_url]

Wizard runs on shared/room.js with its own landing and lobby (not shared/kit.js). The recorder's default flow still
fits it: #nm + submit to create / join, [data-act=start], [data-act=leave-ask] → [data-act=leave]. Lobby settings
are a <select> and a timer segment, so they're set in lobby() instead of SETTINGS.
"""
import time

HOOK, PLAYERS, TITLE, SUBTITLE = "__wiz", 4, "Wizard", "Predict your tricks — exactly"
SETTINGS = {}
WZ = "window.__wiz"  # (not W: the recorder defines W, H = 1280, 720)
MY_TURN = f"""() => {{ const S = {WZ}.S, v = S.view; if (!v || !S.me || !v.waiting.includes(S.me) || document.querySelector('.fx-welcome')) return false;
  if (['trickShow', 'roundEnd', 'gameOver'].includes(v.phase)) return false;
  if (v.phase === 'play' && v.legal.length === 1) return false;          // the table plays a forced card by itself
  if (v.phase === 'juggler' && v.pending.done.includes(S.me)) return false;
  return true; }}"""
# what the host does now, as screen taps (fast-forward + any special-card prompt the lesson runs into)
PLAN = f"""() => {{ const S = {WZ}.S, v = S.view; if (!v || !S.me) return null;
  const pick = a => a[Math.floor(Math.random() * a.length)], suits = ['blue', 'green', 'red', 'yellow'];
  if (v.phase === 'roundEnd') return {{ a: {{ type: 'nextRound' }}, taps: ['[data-act="next"]'] }};
  if (!v.waiting.includes(S.me)) return null;
  switch (v.phase) {{
    case 'bid': {{ const o = []; for (let n = 0; n <= v.round; n++) if (v.dealerBlocked !== n) o.push(n); const n = pick(o.slice(0, 3));
      return {{ a: {{ type: 'bid', n }}, taps: [`.bidbtn[data-n="${{n}}"]`] }}; }}
    case 'play': {{ if (v.legal.length === 1) return null; const id = pick(v.legal);
      return {{ a: {{ type: 'play', id }}, taps: [`.hcard[data-id="${{id}}"]`, '[data-act="playsel"]'] }}; }}
    case 'declare': {{ const n = v.pending.needs, d = {{}}, taps = [];
      if (n.includes('trump')) {{ d.trump = pick(suits); taps.push(`[data-act="decl-trump"][data-suit="${{d.trump}}"]`); }}
      if (n.includes('mode')) {{ d.mode = 'wizard'; taps.push('[data-act="decl-mode"][data-v="wizard"]'); }}
      if (n.includes('suit')) {{ d.suit = pick(suits); taps.push(`[data-act="decl-suit"][data-suit="${{d.suit}}"]`); }}
      return {{ a: {{ type: 'declare', ...d }}, taps }}; }}
    case 'werewolf': {{ const s = pick(suits); return {{ a: {{ type: 'werewolf', suit: s }}, taps: [`[data-act="werewolf"][data-suit="${{s}}"]`] }}; }}
    case 'trump': {{ const s = pick(suits); return {{ a: {{ type: 'trump', suit: s }}, taps: [`[data-act="trump"][data-suit="${{s}}"]`] }}; }}
    case 'cloud': {{ const b = v.players.find(p => p.id === S.me).bid, d = b > 0 ? pick([1, -1]) : 1;
      return {{ a: {{ type: 'cloud', delta: d }}, taps: [`[data-act="cloud"][data-d="${{d}}"]`] }}; }}
    case 'juggler': {{ if (v.pending.done.includes(S.me)) return null; const id = pick(v.hand);
      return {{ a: {{ type: 'pass', id }}, taps: [`.hcard[data-id="${{id}}"]`, '[data-act="passsel"]'] }}; }}
    case 'witch': {{ const g = pick(v.hand), t = pick(v.lastTrick.cards.filter(c => c !== 'sp-witch'));
      return {{ a: {{ type: 'witch', give: g, take: t }}, taps: [`.hcard[data-id="${{g}}"]`, `.tcard[data-id="${{t}}"]`, '[data-act="witchgo"]'] }}; }}
  }}
  return null; }}"""
# a sensible bid: Wizards, the Dragon and the Shapeshifter usually win; so do high trumps and 13s
BID = f"""() => {{ const v = {WZ}.S.view, E = {WZ}.E; let n = 0;
  for (const id of v.hand) {{ const c = E.card(id);
    if (['wizard', 'dragon', 'shapeshifter'].includes(c.kind)) n++;
    else if (c.kind === 'number' && c.suit === v.trump && c.rank >= 9) n++;
    else if (c.kind === 'number' && c.rank === 13) n += .5; }}
  n = Math.min(v.round, Math.round(n)); if (v.dealerBlocked === n) n = n > 0 ? n - 1 : 1; return n; }}"""
# card to play: strongest legal when the host still needs tricks, weakest otherwise
PICK = f"""() => {{ const v = {WZ}.S.view, E = {WZ}.E, me = v.players[v.me];
  const pow = id => {{ const c = E.card(id); return c.kind === 'dragon' ? 200 : c.kind === 'wizard' ? 150 : c.kind === 'jester' || c.kind === 'fairy' ? 0 : c.kind === 'number' ? (c.suit === v.trump ? 50 : 10) + c.rank : 30; }};
  const l = v.legal.slice().sort((a, b) => pow(a) - pow(b)); return me.won < me.bid ? l[l.length - 1] : l[0]; }}"""
PHASE = f"() => {WZ}.S.view?.phase"
SPECIAL_SAY = {
    "werewolf": ("You hold the Werewolf", "Swap it for the turned-up trump card, then name the trump suit — or no trump."),
    "trump": ("You're the dealer: name trump", "A Wizard (or a strong special) was turned up, so the dealer picks the trump suit."),
    "declare": ("Choose how your card counts", "Some specials ask you to pick: Wizard or Jester, a suit, or a new trump."),
    "juggler": ("The Juggler", "After this trick, everyone passes one card to the player on their left."),
    "cloud": ("The Cloud", "You won the Cloud's trick, so you must raise or lower your bid by one."),
    "witch": ("The Witch", "Swap one card from your hand with a card from the trick just played."),
}


CAP = {"mode": "hand"}


def lift(t):
    """keep the caption just above the hand (so it never covers your cards), or at the top while a sheet is open"""
    t.ev("""m => { const c = document.getElementById('tut-cap'), d = document.querySelector('#hand'); if (!c) return;
      if (m === 'top' || !d) Object.assign(c.style, { top: '64px', bottom: 'auto' });
      else Object.assign(c.style, { top: '', bottom: Math.max(22, innerHeight - d.getBoundingClientRect().top + 10) + 'px' }); }""", CAP["mode"])


def caption_above_hand(t):
    say = t.say
    def placed(title, body="", ms=None): lift(t); say(title, body, ms)
    t.say = placed


def do_plan(t):
    plan = t.ev(PLAN)
    if not plan: return
    before = t.ev(f"() => {WZ}.S.view?.seq")
    for sel in plan.get("taps", []):
        if not t.tap(sel, ms=500, required=False): break
    t.pause(500)
    if t.ev(f"() => {WZ}.S.view?.seq") == before and t.ev(PLAN):
        t.bugs.append(f"tap path did nothing: {plan.get('taps')} → used room.act"); t.ev(f"a => {WZ}.room.act(a)", plan["a"])


def wait_phase(t, want, timeout=90):
    """wait until it is the host's move in phase `want`; any special-card prompt on the way is explained and played"""
    end = time.time() + timeout; seen = set()
    while time.time() < end:
        ph = t.ev(PHASE)
        if ph == "gameOver": return False
        if ph == "roundEnd" and want != "roundEnd": do_plan(t); continue
        if t.ev(MY_TURN):
            if ph == want: return True
            if ph in SPECIAL_SAY and ph not in seen: seen.add(ph); t.say(*SPECIAL_SAY[ph], ms=3800)
            do_plan(t); continue
        t.pause(300)
    t.bugs.append(f"timed out waiting for my {want}"); return False


def lobby(t):
    t.page.select_option("#rounds", "3"); t.pause(300)
    t.tap('[data-act="timer"][data-v="120"]', ms=300)
    t.spot(".panel.settings", 6)
    t.say("Set up the table", "The host picks which of the nine special cards are in, the turn timer and how many rounds. This lesson plays three rounds.", ms=4600)
    t.unspot()


def script(t):
    t.tap(".fx-welcome", required=False); t.until("() => !document.querySelector('.fx-welcome')", 8); t.pause(600)
    caption_above_hand(t)
    t.chapter("The table")
    t.spot(".opps", 6); t.say("Everyone at the table", "Each player shows tricks won / bid and their score. D marks the dealer; BOT seats are played by the table.")
    t.spot(".trumpbox", 8); t.say("Trump", "After the deal, the next card is turned up: its suit is trump for the round. A Wizard means the dealer names trump; a Jester means no trump.")
    t.spot("#hand", 6); t.say("Your hand", "Round 1 deals one card each, round 2 two, and so on. Four suits of 1–13, four Wizards, four Jesters and the special cards.")
    t.unspot(); t.hide()

    # ---- round 1: bid
    wait_phase(t, "bid")
    t.chapter("1 · Bid")
    t.spot(".prompt", 8); t.say("How many tricks will you win?", "Starting left of the dealer, everyone bids. You see every bid made before yours. The goal is to win exactly that many.")
    t.say("The dealer rule", "Total bids can never equal the cards dealt, so the dealer — bidding last — can't pick the number that would make it even.")
    n = t.ev(BID); t.unspot()
    t.spot("#hand", 6); t.say(f"This hand bids {n}", "A Wizard or a high trump will usually win a trick. Low cards and Jesters usually won't.", ms=3600); t.unspot()
    t.tap(f'.bidbtn[data-n="{n}"]', ms=900); t.hide()

    # ---- round 1: play — one card each, so the table plays it for you; the round is over in seconds
    t.chapter("2 · Play")
    t.until(f"() => ['trickShow', 'roundEnd'].includes({WZ}.S.view.phase)", 40)
    CAP["mode"] = "top"
    t.say("Who wins the trick", "The first Wizard played wins. Otherwise the highest trump, otherwise the highest card of the led suit.", ms=3400)

    # ---- round 1: scoring (the results sheet stays up for 15 s before the next deal)
    t.until(f"() => {WZ}.S.view.phase === 'roundEnd' && !!document.querySelector('.sheet')", 20); t.pause(600)
    t.chapter("3 · Score"); CAP["mode"] = "top"
    t.spot(".sheet", 6)
    t.say("Exactly right pays", "Hit your bid: +20, plus +10 for every trick you bid. Bid 0 and win 0 is worth +20 too.", ms=4600)
    t.say("Wrong either way costs", "Miss by one, over or under: −20. Every extra trick off costs another 10.", ms=4400)
    t.unspot(); CAP["mode"] = "hand"
    if t.ev(PHASE) == "roundEnd": t.tap('[data-act="next"]', ms=1200)
    t.hide()

    # ---- round 2: bid + a real play
    if wait_phase(t, "bid"):
        t.chapter("Round 2")
        n = t.ev(BID); t.spot(".prompt", 8)
        t.say("Two cards now", "The bids so far are shown above the buttons. If every trick is already spoken for, someone is going to miss.", ms=4200)
        t.unspot()
        # the special cards, from the Rules sheet — opened while the table waits on this bid, so no round-results sheet can replace it
        t.chapter("Specials")
        t.tap('[data-act="guide"]', ms=900); t.tap('[data-act="gtab"][data-k="specials"]', ms=900); CAP["mode"] = "top"
        t.spot(".sheet", 6)
        t.say("Nine special cards", "Dragon beats everything but the Fairy. Bomb: nobody wins the trick. Werewolf, Vampire, Shapeshifter, Juggler, Cloud and Witch each bend a rule.")
        t.say("The Rules button has it all", "Card order, scoring and the full rules are always one tap away — tap any card to see it full size.", ms=3800)
        t.unspot(); t.tap('[data-act="close"]', ms=800); t.hide(); CAP["mode"] = "hand"
        t.chapter("Follow suit")
        t.tap(f'.bidbtn[data-n="{n}"]', ms=900); t.hide()
    if wait_phase(t, "play"):
        t.spot("#zone", 10); t.say("Follow suit if you can", "Play the led suit if you hold it; if not, play anything. Wizards, Jesters and specials can always be played.", ms=4400)
        t.spot("#hand", 6); t.say("Dimmed cards can't be played", "When you must follow suit, the cards you're not allowed to play are dimmed. With only one playable card, the table plays it for you.", ms=4400)
        cid = t.ev(PICK); t.unspot()
        t.tap(f'.hcard[data-id="{cid}"]', ms=700)
        t.say("Tap, then Play — or drag", "Tap a card to pick it up and press Play, or drag it straight onto the table.", ms=3200)
        t.tap('[data-act="playsel"]', ms=1000)
        if t.ev(f"() => {WZ}.S.view.phase") == "declare": do_plan(t)
        t.spot(".pressure", 8)
        t.say("Tricks wanted vs. tricks left", "This line shows whether the table bid more tricks than there are — so someone's going under — or fewer.", ms=4400)
        t.unspot(); t.hide()

    t.chapter("Playing on")
    if t.ev(PHASE) != "gameOver": t.say("The turn timer", "If you run out of time, the game makes a sensible move for you so the table keeps going.", ms=3400); t.hide()
    t.fast(moves=10, timeout=150, slow=400)
    end = time.time() + 120
    while t.ev(PHASE) != "gameOver" and time.time() < end: t.fast(moves=4, timeout=40, slow=400)
    t.chapter("Game over"); CAP["mode"] = "top"
    t.until("() => !!document.querySelector('.sheet')", 15); t.pause(1800)
    t.spot(".sheet", 6); t.say("Highest total wins", "After the last round the scores are added up. The top scorer wears the crown.", ms=4200); t.unspot()
    t.hide(); t.title("Wizard", "Read the table, call your tricks", "Start a game, send the link, play from any phone or laptop", ms=3800)


exec(open(__import__("pathlib").Path(__file__).resolve().parents[2] / "shared/test/tutorial.py").read())
