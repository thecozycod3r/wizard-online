"""RETIRED: tests shared/idle.js, which voteout.py --drop and shared/away.js replaced in December 2026.

Removing a disconnected player mid-game, for any Table Night game.

    python3 shared/test/idle.py <game> <base_url> [--blip]

3+ phones. One loses signal. Nobody is offered Remove before a minute is up; after it, only the device running the table is.
One tap only arms it; the second removes. The game carries on, and the player who comes back gets a sensible screen.
With `--blip`, the player first drops for 25 s and returns: the minute must start over.
"""
import sys, time
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith("--")]
GAME, BASE = args[0], args[1].rstrip("/") + f"/{args[0]}/"
BLIP = "--blip" in sys.argv
MINP = {"avalon": 5, "codenames": 4}.get(GAME, 3)
R = "window.__tnRoom"
fails = []
DBG = None
def check(name, ok, detail=""):
    if not ok and DBG:
        try: detail = f"{detail} | {DBG()}"
        except Exception as e: detail = f"{detail} | dbg failed {e}"
    print(f"{GAME}: {'PASS' if ok else 'FAIL'} {name}{' — ' + str(detail) if detail else ''}", flush=True)
    if not ok: fails.append(name)
def wait(pred, secs):
    t = time.time()
    while time.time() - t < secs:
        try:
            if pred(): return True
        except Exception: pass
        time.sleep(0.5)
    return False

with sync_playwright() as pw:
    br = pw.chromium.launch(channel="chrome"); errs = []
    names = ["Dhruv", "Anya", "Henry", "Freya", "Omar"][:MINP]
    ctx = {n: br.new_context(**pw.devices["Pixel 7"]) for n in names}
    pg = {n: ctx[n].new_page() for n in names}
    for n, p in pg.items(): p.on("pageerror", lambda e, n=n: errs.append((n, str(e))))
    h, a, gone = pg["Dhruv"], pg["Anya"], pg["Henry"]
    def runner():   # the device running the table can change (failover); the prompt belongs to whichever it is
        global h, a
        for n in names:
            if n != "Henry" and pg[n].evaluate(f"() => {R}.isHost"): h = pg[n]; a = pg[next(m for m in names if m not in (n, "Henry"))]; return
    h.goto(BASE); h.fill("#nm", "Dhruv"); h.click("text=Start a game"); h.wait_for_selector("#link"); link = h.inner_text("#link")
    for n in names[1:]:
        pg[n].goto(link); pg[n].fill("#nm", n); pg[n].click("text=Join game")
    check("everyone at the table", wait(lambda: h.evaluate(f"() => {R}.S.lobby.players.length") == MINP, 30))
    h.locator('[data-act="start"]').click()
    check("game started", wait(lambda: all(p.evaluate(f"() => {R}.S.mode") == "game" for p in pg.values()), 20))
    for p in pg.values(): p.evaluate("() => document.querySelector('.fx-welcome')?.remove()")
    pid = gone.evaluate(f"() => {R}.S.me")
    online = lambda: h.evaluate(f"p => {R}.S.online[p]", pid)
    bar = lambda p: p.locator('#idlebar [data-idle="remove"]').count()
    DBG = lambda: h.evaluate(f"() => ({{host: {R}.isHost, mode: {R}.S.mode, net: {R}.S.net, online: {R}.S.online, idle: {R}.idleSeats(), bots: {R}.S.bots, now: Date.now()}})")

    if BLIP:
        gone.close(); check("blip: seen offline", wait(lambda: not online(), 90))
        h.wait_for_timeout(25000)
        gone = ctx["Henry"].new_page(); gone.goto(link); check("blip: back online", wait(online, 40))
    # (Playwright's offline switch leaves open WebSockets running, so a dead phone is a closed page)
    gone.close()
    check("Henry shows as offline", wait(lambda: not online(), 90))
    t0 = time.time()
    h.wait_for_timeout(40000)
    runner()
    check("no Remove before a minute is up", bar(h) == 0 and not h.evaluate(f"() => {R}.idleSeats().length"))
    check("a direct removal is refused before a minute", h.evaluate(f"p => {R}.removeIdle(p)", pid) is False)
    check("host is offered Remove after a minute", wait(lambda: (runner(), bar(h) == 1)[1], 40), f"{time.time() - t0:.0f}s after going offline")
    if h.evaluate(f"() => {R}.S.mode") == "game" and bar(h): h.screenshot(path=f"/tmp/idle-{GAME}.png")
    check("other players are not offered it", bar(a) == 0)
    if BLIP:   # (slow, so only on the full run) Wait hides the prompt for a minute, then it asks again
        h.locator('#idlebar [data-idle="wait"]').click(); h.wait_for_timeout(300)
        check("Wait hides it", bar(h) == 0)
        h.wait_for_timeout(50000); check("still hidden at 50 s", bar(h) == 0)
        check("it asks again after a minute", wait(lambda: bar(h) == 1, 20))
    if not bar(h): br.close(); print(f"{GAME}: FAILED {fails}"); sys.exit(1)
    h.locator('#idlebar [data-idle="remove"]').click(); h.wait_for_timeout(300)
    check("first tap only arms it", "Tap again" in h.inner_text("#idlebar") and pid not in h.evaluate(f"() => {R}.S.bots"))
    h.locator('#idlebar [data-idle="remove"]').click()
    if GAME == "show":
        check("Show takes the player off the table", wait(lambda: a.evaluate(f"p => {R}.S.view.players.find(x => x.id === p).status", pid) == "removed", 10))
    else:
        check("a bot takes the seat", wait(lambda: pid in a.evaluate(f"() => {R}.S.bots"), 10))
    check("prompt gone after removal", wait(lambda: bar(h) == 0, 5))
    gone = ctx["Henry"].new_page(); gone.on("pageerror", lambda e: errs.append(("Henry", str(e)))); gone.goto(link)
    if GAME == "show":
        check("returning player watches", wait(lambda: gone.evaluate(f"() => {R}.S.mode === 'game' && {R}.S.view.players[{R}.S.view.me].status === 'removed'"), 40))
    else:
        # the seat belongs to his Google account: coming back takes it straight back from the bot
        check("returning player gets his seat back", wait(lambda: gone.evaluate(f"() => {R}.S.mode") == "game" and gone.evaluate(f"() => {R}.S.me") == pid and pid not in a.evaluate(f"() => {R}.S.bots"), 40))
    check("no page errors", not errs, errs[:2] or "")
    br.close()
print(f"{GAME}: {'ALL PASS' if not fails else 'FAILED ' + str(fails)}", flush=True)
sys.exit(1 if fails else 0)
