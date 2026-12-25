"""Voting out a player who left, on real pages, for any Table Night game; plus the first-game guide and the home page.

    python3 shared/test/voteout.py <game> [site_url] [screenshot_dir] [--drop]

Henry leaves (with --drop: loses the page instead). The others see the bar; nobody can be voted out while they're here.
One vote isn't enough, the deciding vote asks twice, then the game goes on. Henry sees that the table played on, and the
home page takes Dhruv back to the same table.
"""
import sys, time
from playwright.sync_api import sync_playwright
args = [a for a in sys.argv[1:] if not a.startswith("--")]; DROP = "--drop" in sys.argv
GAME = args[0]; SITE = (args[1] if len(args) > 1 else "http://localhost:8765").rstrip("/"); SHOTS = args[2] if len(args) > 2 else None
BASE = f"{SITE}/{GAME}/"; R = "window.__tnRoom"; NAMES = ["Dhruv", "Anya", "Henry", "Freya", "Omar", "Priya"][:{"avalon": 6, "codenames": 5, "mafia": 6}.get(GAME, 4)]
fails = []
def check(n, ok, d=""):
    print(f"{GAME}: {'PASS' if ok else 'FAIL'} {n}{' — ' + str(d) if d and not ok else ''}", flush=True)
    if not ok: fails.append(n)
def wait(pred, secs=15):
    t = time.time()
    while time.time() - t < secs:
        try:
            if pred(): return True
        except Exception: pass
        time.sleep(0.25)
    return False
with sync_playwright() as pw:
    br = pw.chromium.launch(channel="chrome"); errs = []; pg = {}; ctx = {}
    dev = {} if GAME in ("azul", "powergrid", "risk") else pw.devices["Pixel 7"]
    for n in NAMES:
        ctx[n] = br.new_context(**dev); ctx[n].set_default_timeout(20000); pg[n] = ctx[n].new_page(); pg[n].on("pageerror", lambda e, n=n: errs.append((n, str(e))))
    shot = lambda p, n: SHOTS and p.screenshot(path=f"{SHOTS}/{GAME}-{n}.png")
    h, a, x = pg["Dhruv"], pg["Anya"], pg["Henry"]
    h.goto(BASE + "?guide=1"); h.fill("#nm", "Dhruv"); h.locator('[data-act="create"], button:has-text("Start a game")').first.click()
    check("guide shows on the first visit", wait(lambda: h.locator("#tn-guide .next").is_visible())); h.wait_for_timeout(500); shot(h, "guide")
    for i in range(3): h.click("#tn-guide .next")
    check("guide closes after three cards", wait(lambda: not h.locator("#tn-guide").count()))
    code = h.evaluate(f"() => {R}.S.code"); link = f"{BASE}?g={code}"
    for n in NAMES[1:]:
        pg[n].goto(link + f"&n={n}")
    if not wait(lambda: h.evaluate(f"() => {R}.S.lobby.players.length") == len(NAMES), 6):
        for n in NAMES[1:]:
            if pg[n].locator("#nm").count() and pg[n].locator("#nm").is_visible(): pg[n].fill("#nm", n); pg[n].locator('button:has-text("Join")').first.click()
    check("everyone at the table", wait(lambda: h.evaluate(f"() => {R}.S.lobby.players.length") == len(NAMES)))
    h.reload(); h.wait_for_timeout(1500); check("guide only shows once", not h.locator("#tn-guide").count())
    wait(lambda: h.evaluate(f"() => {R}.S.mode") == "lobby"); print("host after reload:", [n for n in NAMES if pg[n].evaluate(f"() => {R}.isHost")]); h.evaluate(f"() => {R}.start ? {R}.start() : document.querySelector('[data-act=\"start\"]').click()")
    check("game started", wait(lambda: all(p.evaluate(f"() => {R}.S.mode") == "game" for p in pg.values())), [p.evaluate(f"() => {R}.S.mode") for p in pg.values()])
    pid = x.evaluate(f"() => {R}.S.me")
    a.evaluate(f"p => {R}.voteOut(p)", pid); a.wait_for_timeout(600)
    check("can't vote out someone who's here", not a.evaluate(f"() => {R}.S.away.length"))
    t0 = time.time()
    if DROP: ctx["Henry"].set_offline(True); x.goto("about:blank")
    else: x.evaluate(f"() => {R}.leave()")
    vote = lambda p: p.locator('#awaybar [data-away="vote"]')
    check("everyone still here sees the bar", wait(lambda: all(vote(pg[n]).count() == 1 for n in NAMES if n != "Henry"), 45)); took = time.time() - t0
    if DROP: check("dropped player gets at least 20 s", took > 19, took)
    a.evaluate("() => document.querySelector('.fx-welcome')?.remove()"); a.wait_for_timeout(3500); shot(a, "bar")
    kind = a.evaluate(f"() => {R}.S.away[0].kind"); need = a.evaluate(f"() => {R}.S.away[0].need"); voters = [n for n in NAMES if n != "Henry"]
    for n in voters[:need - 1]: vote(pg[n]).click()
    check("votes counted", wait(lambda: a.evaluate(f"() => {R}.S.away[0].yes.length") == need - 1)); last = pg[voters[need - 1]]
    vote(last).click(); last.wait_for_timeout(500)
    check("deciding vote asks twice", "again" in vote(last).inner_text().lower() and last.evaluate(f"() => {R}.S.away.length") == 1)
    vote(last).click()
    check(f"out ({kind})", wait(lambda: all(not pg[n].evaluate(f"() => {R}.S.away.length") for n in voters)))
    last.wait_for_timeout(1200); shot(last, "after")
    want = "lobby" if kind == "end" else "game"
    check(f"others are in the {want}", all(pg[n].evaluate(f"() => {R}.S.mode") == want for n in voters))
    if DROP: ctx["Henry"].set_offline(False)
    x.goto(link)
    if kind in ("remove", "freeze"): check("Henry is told the table played on", wait(lambda: x.locator("#outcard").is_visible())); shot(x, "out")
    hub = ctx["Dhruv"].new_page(); hub.on("pageerror", lambda e: errs.append(("hub", str(e)))); hub.goto(SITE + "/")
    check("home page: back to your table", wait(lambda: hub.locator("#back a").is_visible())); hub.wait_for_timeout(1500); shot(hub, "hub")
    h.close(); hub.click("#back a"); check("one tap and I'm back in my seat", wait(lambda: hub.evaluate(f"() => {R}.S.mode") == want and hub.evaluate(f"() => {R}.S.me")), hub.url)
    check("no page errors", not errs, errs[:3])
print(f"{GAME}: {'ALL PASS' if not fails else str(len(fails)) + ' FAILED'}"); sys.exit(bool(fails))
