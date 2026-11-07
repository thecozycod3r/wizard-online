"""Avalon video tutorial (driver: shared/test/tutorial.py).  python3 avalon/test/tutorial.py [base_url]

5 players (Avalon's minimum): you plus four friends who leave after the start, so bots play their seats. Your screen only
shows your own role, so the captions peek at the whole table (the host's device runs it) to say what the others know.
"""
from pathlib import Path

HOOK, PLAYERS, TITLE, SUBTITLE = "__ava", 5, "Avalon", "Loyal knights, hidden traitors, five quests"
SETTINGS = {}
MY_TURN = "() => { const a = window.__ava, v = a.S.view; return !!v && v.phase !== 'gameOver' && v.waiting.includes(a.S.me) && !document.querySelector('.fx-welcome') && !document.querySelector('.fx-banner'); }"
# the host's own move, through the screen (Avalon's e2e PLAN returns bare actions; this one adds the taps)
PLAN = """() => {
  const { S, ui } = window.__ava, v = S.view; if (!v || !S.me || !v.waiting.includes(S.me) || document.querySelector('.fx-banner')) return null;
  const ids = v.players.map(p => p.id), others = ids.filter(x => x !== S.me), evil = new Set((v.knows || []).map(k => k.id)), good = v.side === 'good';
  const k = id => `.knight[data-pid="${id}"]`;
  switch (v.phase) {
    case 'reveal': return { a: { type: 'ready' }, taps: ['.dock [data-act="role"]', '[data-act="ready"]'] };
    case 'propose': {
      const pool = good ? others.filter(x => !evil.has(x)) : others.filter(x => !evil.has(x));
      const team = [S.me, ...pool, ...others].filter((x, i, a) => a.indexOf(x) === i).slice(0, v.size);
      return { a: { type: 'propose', team }, taps: [...ui.pick.filter(x => !team.includes(x)).map(k), ...team.filter(x => !ui.pick.includes(x)).map(k), '[data-act="propose"]'] };
    }
    case 'vote': { const yes = v.attempt >= 5 ? good : good ? !v.team.some(x => evil.has(x)) : v.team.some(x => x === S.me || evil.has(x));
      return { a: { type: 'vote', yes }, taps: [`[data-act="vote"][data-yes="${yes ? 1 : 0}"]`] }; }
    case 'quest': { const ok = good; return { a: { type: 'quest', ok }, taps: [`[data-act="quest"][data-ok="${ok ? 1 : 0}"]`] }; }   // Evil fails when it can
    case 'lady': return { a: { type: 'lady', target: v.ladyTargets[0] }, taps: [k(v.ladyTargets[0]), '[data-act="lady"]'] };
    case 'assassin': { const t = others.filter(x => !evil.has(x))[0]; return { a: { type: 'assassinate', target: t }, taps: [k(t), '[data-act="assassinate"]'] }; }
  }
  return null;
}"""
TRUE = "() => { const a = window.__ava; return JSON.parse(localStorage.getItem('ava-state-' + a.S.code)).G; }"
RN = {"merlin": "Merlin", "assassin": "the Assassin", "servant": "a Loyal Servant", "minion": "a Minion of Mordred", "percival": "Percival", "morgana": "Morgana", "mordred": "Mordred", "oberon": "Oberon"}
EVIL = {"assassin", "minion", "morgana", "mordred", "oberon"}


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
    t.say("Pick the characters", "Merlin and the Assassin are always in. The host can add Percival, Morgana, Mordred, Oberon and the Lady of the Lake. First game? Keep it simple.", ms=5600)
    t.unspot()


def G(t): return t.ev(TRUE)
def V(t): return t.ev("() => window.__ava.S.view")
def ME(t): return t.ev("() => window.__ava.S.me")
def nm(g, pid): return next(p["name"] for p in g["players"] if p["id"] == pid)
def names(g, ids): ids = [nm(g, x) for x in ids]; return ", ".join(ids[:-1]) + " and " + ids[-1] if len(ids) > 1 else ids[0]
def fx_done(t, timeout=12): t.until("() => !document.querySelector('.fx-banner')", timeout)


def wait_me(t, timeout=60):
    t.until("() => { const a = window.__ava, v = a.S.view; return v && (v.phase === 'gameOver' || (v.waiting.includes(a.S.me) && !document.querySelector('.fx-banner'))); }", timeout)


def host_move(t):
    plan = t.ev(PLAN)
    if not plan: return False
    before = t.ev("() => window.__ava.S.view.seq")
    for sel in plan["taps"]: t.tap(sel, ms=450, required=False)
    t.pause(500)
    if t.ev("() => window.__ava.S.view.seq") == before: t.bugs.append(f"tap path did nothing: {plan['taps']}"); t.ev("a => window.__ava.room.act(a)", plan["a"])
    return True


def script(t):
    autoplace(t)
    if t.ev("() => !!document.querySelector('.fx-welcome')"): t.pause(2500); t.tap(".fx-welcome", required=False); t.pause(900)   # the welcome screen, if it's still up
    me = ME(t); g = G(t); role = g["roles"][me]; evil = [p for p, r in g["roles"].items() if r in EVIL]
    merlin = next(p for p, r in g["roles"].items() if r == "merlin")
    t.chapter("Your secret role")
    t.spot(".dock", 6); t.say("Everyone gets a secret role", "Three of you are loyal to Arthur (Good), two serve Mordred (Evil). Only your own phone shows your role.")
    t.unspot(); t.tap('.dock [data-act="role"]', ms=1400)
    t.spot(".rolecard", 6)
    if role == "merlin":
        t.say("You are Merlin", f"You see who is Evil: {names(g, evil)}. Steer Good towards the right teams — but subtly. If the Assassin spots you at the end, Evil wins.")
    elif role in EVIL:
        mate = [x for x in evil if x != me]
        t.say(f"You are {RN[role]}", f"You serve Mordred and you know your partner: {names(g, mate)}. Get on quests and fail them — without being caught.")
    else:
        t.say("You are a Loyal Servant", "You know nothing but your own loyalty. Watch how people vote and which quests fail.")
    if role == "merlin": seen = f"{names(g, evil)} see each other as partners. The Loyal Servants see nobody — and nobody knows you're Merlin."
    elif role in EVIL: seen = f"{nm(g, merlin)} is Merlin and can see both of you. The Loyal Servants see nobody."
    else: seen = f"{nm(g, merlin)} is Merlin and sees {names(g, evil)} as Evil. Those two see each other. The other servant, like you, sees nobody."
    t.say("What the others see", "Behind the scenes: " + seen)
    t.unspot(); t.tap('[data-act="ready"]', ms=1200)
    t.say("Ready when you've read it", "The game starts once everyone has seen their role. Tap Your role any time to look again.", ms=3400)
    t.hide(); t.until("() => window.__ava.S.view.phase === 'propose'", 30); fx_done(t); t.pause(400)

    t.chapter("The table")
    t.spot(".track", 6); t.say("Five quests", "Each circle says how many knights go on that quest — 2, 3, 2, 3, 3 with five players. Three successes win for Good; three failures win for Evil.")
    t.spot(".votes", 6); t.say("Rejected teams", "Five rejected teams in a row in one round and Evil wins outright.", ms=3400)
    t.spot(".knights", 6); t.say("The knights", "The crown marks the leader. Each player's last vote shows here after every vote.", ms=3600)
    t.unspot()

    led = voted = quested = False
    for _ in range(14):
        wait_me(t, 75); v = V(t); g = G(t)
        if v["phase"] == "gameOver" or (len(v["results"]) >= 2 and led and voted and quested) or len(v["results"]) >= 3: break
        ph = v["phase"]
        if ph == "propose":
            if not led:
                t.chapter("Leading a team")
                t.spot(".knights", 6); t.say("You lead this round", f"Tap {v['size']} knights for quest {v['quest']} — you can include yourself. Talk it over out loud first: everyone argues for their picks.")
                t.unspot(); led = True
            host_move(t); fx_done(t)
        elif ph == "vote":
            if not voted:
                t.chapter("The vote")
                lead = "Your" if v["leader"] == me else nm(g, v["leader"]) + "'s"
                t.spot(".knights", 6); t.say(f"{lead} team: {names(g, v['team'])}", "Everyone votes Approve or Reject at the same time, and all votes are shown. More than half must approve — a tie is a rejection.")
                bad = [x for x in v["team"] if x in evil]
                t.say("Why vote no?", (f"{names(g, bad)} {'is' if len(bad) == 1 else 'are'} secretly Evil — only Merlin and Evil know it." if bad else "Nobody on it is Evil — but only Merlin and Evil can be sure.") + " Rejecting passes the crown to the next leader.")
                t.unspot(); voted = True
            host_move(t); t.pause(800)
            if t.until("() => !!document.querySelector('.fx-banner')", 8):
                t.pause(2400); fx_done(t)
        elif ph == "quest":
            if not quested:
                t.chapter("The quest")
                t.spot(".dock", 6)
                if v["side"] == "good": t.say("Play a card in secret", "Good knights can only play Success. Evil may play Success or Fail. Nobody learns who played what — only how many Fails.")
                else: t.say("Play a card in secret", "You're Evil, so you may play Fail. One Fail and the quest fails — but a failed quest puts everyone on it under suspicion.")
                t.unspot(); quested = True
            host_move(t)
            if t.until("() => !!document.querySelector('.fx-banner')", 15):
                t.pause(3400)
                r = V(t)["results"]
                if r and len(r) == 1:
                    last = r[-1]
                    t.say(f"Quest 1 {'succeeded' if last['success'] else 'failed'}", (f"{last['fails']} Fail card — so someone on that team is Evil. " if not last["success"] else "No Fails this time — though Evil may have played Success to stay hidden. ") + "Then the crown passes on.", ms=5000)
                fx_done(t)
        else: host_move(t)
        if not t.ev("() => window.__ava.S.view.waiting.includes(window.__ava.S.me)"): t.hide()
    t.hide()

    if not quested:   # the bots never put us on a team: say it anyway
        t.say("On a quest", "Each team member secretly plays Success or Fail. Good must play Success; Evil may play either. Only the number of Fails is shown.")

    t.chapter("Playing on"); t.hide()
    for _ in range(40):
        v = V(t)
        if v["phase"] == "gameOver": break
        if not t.until(MY_TURN, 60): break
        host_move(t); t.pause(400); fx_done(t, 15)
    v = V(t); g = G(t)
    t.chapter("The end")
    if v["phase"] == "gameOver":
        t.pause(1500)
        why = v["result"]["why"]
        t.say(("Good wins" if v["result"]["winner"] == "good" else "Evil wins"), f"{why} All roles are revealed at the end.")
    t.say("Good's last hurdle: the Assassin", "When Good completes three quests, Evil talks it over and the Assassin names one player as Merlin. Right: Evil steals the win.")
    t.say("So Merlin must hide", "Merlin wants Good to win without ever looking like they know. Everyone may say anything — true or false — but never show their screen.")
    t.hide(); t.title("Avalon", "Trust carefully", "Start a table, share the link, 5–10 players on a call or round a table", ms=3800)


exec(open(Path(__file__).resolve().parents[2] / "shared/test/tutorial.py").read())
