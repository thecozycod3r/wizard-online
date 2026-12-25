"""The session score: it shows after a game, follows everyone to the next game, and the host ends it. Plays a real Kings Cup with the four seeded accounts from home.py (they've already
finished games tonight).   python3 shared/test/night.py <site_url> <screenshot_dir>"""
import sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
SITE, SHOTS = sys.argv[1].rstrip("/"), sys.argv[2]; R = "window.__tnRoom"; B = f"{SITE}/kingscup/"
PLAN = (Path(__file__).resolve().parents[2] / "kingscup/test/e2e.py").read_text().split('PLAN = """')[1].split('"""')[0]
with sync_playwright() as pw:
    br = pw.chromium.launch(channel="chrome"); pg = {}; errs = []
    for n in ("Dhruv", "Anya", "Henry", "Freya"):
        c = br.new_context(**pw.devices["Pixel 7"]); c.set_default_timeout(8000); c.add_init_script(f"localStorage.setItem('tn-test-uid', 'test-home-{n.lower()}')")
        pg[n] = c.new_page(); pg[n].on("pageerror", lambda e: errs.append(str(e)))
    h = pg["Dhruv"]; h.goto(B); h.fill("#nm", "Dhruv"); h.locator('button:has-text("Start a game")').first.click(); h.wait_for_function(f"() => {R}?.S.code && {R}.S.mode === 'lobby'")
    for n in ("Anya", "Henry", "Freya"): pg[n].goto(f"{B}?g={h.evaluate(f'() => {R}.S.code')}&n={n}")
    for n in ("Anya", "Henry", "Freya"):
        try: pg[n].wait_for_function(f"() => {R}?.S.mode === 'lobby'", timeout=3000)
        except Exception: pg[n].fill("#nm", n); pg[n].locator('button:has-text("Join")').first.click()
    h.wait_for_function(f"() => {R}.S.lobby.players.length === 4"); h.locator('[data-act="start"]').click()
    t = time.time()
    while time.time() - t < 60 and h.evaluate(f"() => {R}.S.view?.phase") != "gameOver":
        for p in pg.values(): p.evaluate(f"() => {{ const p = ({PLAN})(); if (p) {R}.act(p.a); }}")
        h.wait_for_timeout(60)
    over = h.evaluate(f"() => {R}.S.view?.phase") == "gameOver"; h.wait_for_timeout(4500)
    fails = []
    def check(n, ok, d=""):
        print(f"night: {'PASS' if ok else 'FAIL'} {n}{' - ' + str(d) if d and not ok else ''}", flush=True); ok or fails.append(n)
    def wait(f, secs=10):
        t = time.time()
        while time.time() - t < secs:
            try:
                if f(): return True
            except Exception: pass
            time.sleep(.2)
        return False
    everyone = lambda f: all(f(p) for p in pg.values())
    txt = h.inner_text("#nightbar") if h.locator("#nightbar.on").count() else ""; h.screenshot(path=f"{SHOTS}/night.png")
    check("score bar after the game", over and "Dhruv 2" in txt and "after 4 games" in txt, txt)
    h.evaluate(f"() => {R}.moveTo('coup', 'U')")
    check("everyone moves to the next game", wait(lambda: everyone(lambda p: p.evaluate(f"() => location.pathname.startsWith('/coup/') && {R}.S.mode") == "lobby"), 20), [p.url for p in pg.values()])
    check("the score came along", wait(lambda: everyone(lambda p: p.locator("#nighttab").is_visible()))); h.wait_for_timeout(800); h.screenshot(path=f"{SHOTS}/night-tab.png")
    a = pg["Anya"]; a.click("#nighttab"); check("others can look but not end it", "Score so far" in a.inner_text("#nightsheet") and not a.locator("#nightsheet .end").count()); a.click("#nightsheet [data-x]")
    h.click("#nighttab"); h.wait_for_timeout(300); h.screenshot(path=f"{SHOTS}/night-sheet.png"); h.click("#nightsheet .end"); h.wait_for_timeout(500)
    check("ending asks twice", "again" in h.inner_text("#nightsheet .end").lower()); h.click("#nightsheet .end")
    check("everyone gets the final tally", wait(lambda: everyone(lambda p: "Dhruv wins the session" in p.inner_text("#nightsheet")))); a.wait_for_timeout(400); a.screenshot(path=f"{SHOTS}/night-final.png")
    for p in pg.values(): p.click("#nightsheet [data-x]")
    h.wait_for_timeout(1200); check("it closes and stays closed", everyone(lambda p: not p.locator("#nightsheet").count() and not p.locator("#nighttab").is_visible()))
    h.locator('[data-act="start"]').click(); check("the next game starts", wait(lambda: everyone(lambda p: p.evaluate(f"() => {R}.S.mode") == "game")))
    check("no page errors", not errs, errs[:3]); print("night:", "ALL PASS" if not fails else f"{len(fails)} FAILED"); sys.exit(bool(fails))
