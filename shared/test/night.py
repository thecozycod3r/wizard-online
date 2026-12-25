"""After a game: the "Wins tonight" bar. Plays a real Kings Cup with the four seeded accounts from home.py (they've already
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
    txt = h.inner_text("#nightbar") if h.locator("#nightbar.on").count() else ""; h.screenshot(path=f"{SHOTS}/night.png")
    ok = over and "Wins tonight" in txt and "Dhruv 2" in txt and not errs
    print("night:", "ALL PASS" if ok else "FAIL", over, txt.replace("\n", " "), errs[:2]); sys.exit(not ok)
