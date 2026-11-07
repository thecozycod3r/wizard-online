"""Record a narrated tutorial video for a Table Night game (desktop, 1280x720).

A game's test/tutorial.py sets a few names and then exec()s this file:

    HOOK = "__risk"            # window global of the game's table kit / app
    PLAYERS = 3                 # seats at the table (the narrated host + bot friends)
    SETTINGS = {"map": "earth"} # lobby settings the host picks: {key: value} → clicks [data-k=key][data-v=value]
    MY_TURN = "() => ..."       # JS: true when it is the host's move
    PLAN = "() => ..."          # JS: the game's e2e PLAN ({a, taps} or null) — used to fast-forward the host's own moves
    def script(t): ...          # the lesson: t.chapter(), t.say(), t.tap(), t.wait_turn(), t.fast(), ...

Friends join on their own browsers, then leave right after the start so table bots play their seats (that is the real
leave/bot feature, so the video shows the game exactly as people see it). The host's screen is recorded with a caption bar,
a visible pointer and spotlights, then exported with ffmpeg to <game>/tutorial/tutorial.mp4 + poster.jpg + chapters.json.

    python3 <game>/test/tutorial.py [base_url]
"""
import json, os, shutil, subprocess, sys, tempfile, time
from pathlib import Path
from playwright.sync_api import sync_playwright

GAME_DIR = Path(sys.argv[0]).resolve().parents[1]
SLUG = GAME_DIR.name
BASE = sys.argv[1] if len(sys.argv) > 1 else f"http://localhost:8765/{SLUG}/"
OUT = GAME_DIR / "tutorial"
_W, _H = 1280, 720
J = f"window.{HOOK}"  # noqa: F821

OVERLAY = r"""(() => {
  if (window.__tut) return;
  const css = document.createElement('style');
  css.textContent = `
  #tut-cap{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:2147483000;width:min(880px,92vw);pointer-events:none;
    font-family:"Bricolage Grotesque","Inter",system-ui,sans-serif;color:#fff;transition:opacity .35s,transform .35s}
  #tut-cap.hide{opacity:0;transform:translate(-50%,16px)}
  #tut-cap.top{bottom:auto;top:22px}
  #tut-cap .box{background:rgba(8,12,14,.9);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,.16);
    border-radius:18px;padding:14px 20px 15px;box-shadow:0 18px 50px rgba(0,0,0,.55);display:flex;gap:16px;align-items:flex-start}
  #tut-cap .n{flex:none;min-width:34px;height:34px;border-radius:10px;display:grid;place-items:center;font-weight:800;font-size:15px;background:#f2c14e;color:#1d1405}
  #tut-cap .t{font-weight:800;font-size:19px;line-height:1.2;margin:2px 0 3px}
  #tut-cap .b{font-size:16px;line-height:1.4;color:rgba(255,255,255,.86)}
  #tut-chap{position:fixed;left:24px;top:76px;z-index:2147483000;pointer-events:none;font:800 12px "Bricolage Grotesque",system-ui;letter-spacing:.22em;
    text-transform:uppercase;color:#f2c14e;background:rgba(8,12,14,.82);padding:7px 12px;border-radius:999px;border:1px solid rgba(242,193,78,.4);transition:opacity .3s}
  #tut-ptr{position:fixed;z-index:2147483001;width:26px;height:26px;margin:-4px 0 0 -4px;pointer-events:none;transition:left .55s cubic-bezier(.3,.7,.2,1),top .55s cubic-bezier(.3,.7,.2,1);left:640px;top:360px}
  #tut-ptr svg{width:100%;height:100%;filter:drop-shadow(0 3px 6px rgba(0,0,0,.6))}
  #tut-ptr.click::after{content:"";position:absolute;left:-10px;top:-10px;width:30px;height:30px;border-radius:50%;border:3px solid #f2c14e;animation:tutclick .5s ease-out forwards}
  @keyframes tutclick{from{transform:scale(.3);opacity:1}to{transform:scale(1.6);opacity:0}}
  #tut-spot{position:fixed;z-index:2147482999;pointer-events:none;border-radius:14px;box-shadow:0 0 0 3px #f2c14e,0 0 0 9999px rgba(0,0,0,.45);transition:all .45s cubic-bezier(.3,.7,.2,1);opacity:0}
  #tut-spot.on{opacity:1}
  #tut-title{position:fixed;inset:0;z-index:2147483002;display:grid;place-items:center;background:radial-gradient(ellipse at 50% 45%,rgba(20,26,30,.92),rgba(4,6,8,.98));transition:opacity .6s;pointer-events:none}
  #tut-title.hide{opacity:0}
  #tut-title div{text-align:center;font-family:"Bricolage Grotesque",system-ui;color:#fff}
  #tut-title small{display:block;font-weight:800;letter-spacing:.3em;font-size:14px;color:#f2c14e;text-transform:uppercase;margin-bottom:14px}
  #tut-title b{display:block;font-size:64px;line-height:1;font-weight:800}
  #tut-title p{margin:16px 0 0;font-size:20px;color:rgba(255,255,255,.75)}`;
  document.documentElement.append(css);
  const el = (id, html = '') => { const d = document.createElement('div'); d.id = id; d.innerHTML = html; document.documentElement.append(d); return d; };
  const cap = el('tut-cap', '<div class="box"><div class="n"></div><div><div class="t"></div><div class="b"></div></div></div>'); cap.classList.add('hide');
  const chap = el('tut-chap'); chap.style.opacity = 0;
  const ptr = el('tut-ptr', '<svg viewBox="0 0 24 24"><path d="M3 2l16 9-7 1.6L8.6 20z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>');
  const spot = el('tut-spot');
  window.__tut = {
    say(n, t, b, pos) { cap.classList.toggle('top', pos === 'top'); cap.querySelector('.n').textContent = n; cap.querySelector('.t').textContent = t; cap.querySelector('.b').innerHTML = b || ''; cap.classList.remove('hide'); },
    hide() { cap.classList.add('hide'); },
    chapter(t) { chap.textContent = t; chap.style.opacity = 1; },
    move(x, y) { ptr.style.left = x + 'px'; ptr.style.top = y + 'px'; },
    click() { ptr.classList.remove('click'); void ptr.offsetWidth; ptr.classList.add('click'); },
    spot(r, pad = 8) { if (!r) { spot.classList.remove('on'); return; } Object.assign(spot.style, { left: r.x - pad + 'px', top: r.y - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' }); spot.classList.add('on'); },
    title(small, big, p) { let d = document.getElementById('tut-title'); if (!d) d = el('tut-title'); d.className = ''; d.innerHTML = `<div><small>${small}</small><b>${big}</b>${p ? `<p>${p}</p>` : ''}</div>`; },
    untitle() { document.getElementById('tut-title')?.classList.add('hide'); },
  };
})()"""


class Tut:
    def __init__(s, page):
        s.page = page; s.t0 = time.time(); s.chapters = []; s.n = 0; s.bugs = []
        page.on("pageerror", lambda e: s.bugs.append(f"pageerror: {e}"))
        page.on("console", lambda m: s.bugs.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)

    def ov(s, js, *args): s.page.evaluate(f"(a) => {{ {OVERLAY}; return window.__tut.{js}(...a); }}", list(args))
    def at(s): return round(time.time() - s.t0, 2)
    def pause(s, ms): s.page.wait_for_timeout(ms)

    def title(s, small, big, p="", ms=3200):
        s.ov("title", small, big, p); s.pause(ms); s.ov("untitle"); s.pause(600)

    def chapter(s, name):
        s.chapters.append({"t": s.at(), "title": name}); s.ov("chapter", name)

    def say(s, title, body="", ms=None, pos="bottom"):
        """Caption on screen (pos="top" keeps it off a hand or dock at the bottom); time scales with the words."""
        s.n += 1; s.ov("say", str(s.n), title, body, pos)
        words = len((title + " " + body).split()); s.pause(ms or max(2600, min(9000, 1400 + words * 260)))

    def hide(s): s.ov("hide")

    def box(s, sel):
        loc = s.page.locator(sel).first
        if not loc.count(): return None
        try: loc.scroll_into_view_if_needed(timeout=1500)
        except Exception: pass
        return loc.bounding_box()

    def spot(s, sel, pad=8, ms=0):
        b = s.box(sel); s.ov("spot", b, pad)
        if ms: s.pause(ms)
        return b

    def unspot(s): s.ov("spot", None)

    def point(s, sel):
        b = s.box(sel)
        if b: s.ov("move", b["x"] + b["width"] / 2, b["y"] + min(b["height"] / 2, 30)); s.pause(650)
        return b

    def tap(s, sel, ms=500, required=True):
        b = s.point(sel)
        if not b:
            if required: s.bugs.append(f"missing control: {sel}")
            return False
        s.ov("click"); s.page.mouse.click(b["x"] + b["width"] / 2, b["y"] + min(b["height"] / 2, 30)); s.pause(ms)
        return True

    def ev(s, js, arg=None): return s.page.evaluate(js, arg) if arg is not None else s.page.evaluate(js)

    def until(s, js, timeout=60, step=250):
        end = time.time() + timeout
        while time.time() < end:
            try:
                if s.page.evaluate(js): return True
            except Exception: pass
            s.pause(step)
        s.bugs.append(f"timed out waiting for: {js[:120]}"); return False

    def wait_turn(s, timeout=90): return s.until(MY_TURN, timeout)  # noqa: F821

    def fast(s, moves=8, timeout=120, slow=350):
        """Play the host's own moves through the screen with the game's e2e PLAN (pointer visible, no captions)."""
        end = time.time() + timeout; done = 0
        while done < moves and time.time() < end:
            if s.ev(f"() => {J}.V()?.phase") == "gameOver": break
            plan = s.ev(PLAN)  # noqa: F821
            if not plan: s.pause(300); continue
            before = s.ev(f"() => {J}.V()?.seq")
            for sel in plan.get("taps", []):
                if not s.tap(sel, ms=slow, required=False): break
            s.pause(400)
            if s.ev(f"() => {J}.V()?.seq") == before:
                s.bugs.append(f"tap path did nothing: {plan.get('taps')} → used room.act"); s.ev(f"a => {J}.room.act(a)", plan["a"])
            done += 1


# default table flow (shared/kit.js games); a game's tutorial.py may define host_create / friend_join / start_game / friend_leave
def _create(host, name):
    host.fill("#nm", name); host.click('button[type="submit"]'); host.wait_for_selector("#link", timeout=20000); return host.inner_text("#link")
def _join(p, name): p.fill("#nm", name); p.click('button[type="submit"]')
def _start(host): host.click('[data-act="start"]')
def _leave(p):
    p.wait_for_selector('[data-act="leave-ask"]', timeout=20000)
    p.evaluate("() => document.querySelector('.fx-welcome')?.remove()")   # the welcome splash would hold the click for 3+ s
    p.click('[data-act="leave-ask"]'); p.click('[data-act="leave"]')


def main():
    tmp = Path(tempfile.mkdtemp(prefix=f"tut-{SLUG}-"))
    with sync_playwright() as pw:
        br = pw.chromium.launch(channel="chrome")
        host_ctx = br.new_context(viewport={"width": _W, "height": _H}, record_video_dir=str(tmp), record_video_size={"width": _W, "height": _H}, device_scale_factor=1)
        host = host_ctx.new_page(); t = Tut(host)
        names = ["Dhruv", "Anya", "Henry", "Freya", "Omar", "Lena", "Kofi", "Maya"][:PLAYERS]  # noqa: F821
        host.goto(BASE); host.wait_for_selector("#nm", timeout=20000)
        t.title("Table Night · How to play", TITLE if "TITLE" in globals() else SLUG.title(), SUBTITLE if "SUBTITLE" in globals() else "")  # noqa: F821
        G = globals()
        link = G["host_create"](host, names[0]) if "host_create" in G else _create(host, names[0])
        friends = []
        for nm in names[1:]:
            c = br.new_context(viewport={"width": 900, "height": 700}); p = c.new_page(); p.goto(link)
            (G["friend_join"] if "friend_join" in G else _join)(p, nm); friends.append(p)
        t.until(f"() => document.body.innerText.includes('{PLAYERS}/')", 40)  # noqa: F821
        for k, v in (SETTINGS if "SETTINGS" in globals() else {}).items():  # noqa: F821
            host.click(f'[data-k="{k}"][data-v="{v}"]'); host.wait_for_timeout(300)
        if "lobby" in G: lobby(t); t.hide()  # noqa: F821
        (G["start_game"] if "start_game" in G else _start)(host)
        for p in friends:
            try: (G["friend_leave"] if "friend_leave" in G else _leave)(p)
            except Exception as e: t.bugs.append(f"friend could not leave: {e}")
        host.wait_for_timeout(1200)
        try:
            script(t)  # noqa: F821
        finally:
            t.hide(); t.unspot(); host.wait_for_timeout(800)
            video = host.video.path() if host.video else None
            host_ctx.close()
            for p in friends: p.context.close()
            br.close()
    OUT.mkdir(exist_ok=True)
    mp4 = OUT / "tutorial.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", video, "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", str(mp4)], check=True)
    mid = max(2, (t.chapters[1]["t"] if len(t.chapters) > 1 else 8) + 2)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", str(mid), "-i", str(mp4), "-frames:v", "1", "-q:v", "4", str(OUT / "poster.jpg")], check=True)
    dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(mp4)]).decode().strip())
    (OUT / "chapters.json").write_text(json.dumps({"game": SLUG, "title": TITLE if "TITLE" in globals() else SLUG, "duration": round(dur, 1), "chapters": t.chapters}, indent=1, ensure_ascii=False))  # noqa: F821
    print(f"  raw recording kept at {tmp}")
    print(f"{SLUG}: {mp4} {mp4.stat().st_size // 1024} KB, {dur:.0f}s, {len(t.chapters)} chapters")
    seen = set()
    for b in t.bugs:
        if b not in seen: print("  BUG?", b); seen.add(b)


main()
