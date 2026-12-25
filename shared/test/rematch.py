"""Play again + someone arriving mid-game, on real pages: a real game is played to its end.
    python3 shared/test/rematch.py <game> <site_url> <screenshot_dir>"""
import sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
GAME, SITE, SHOTS = sys.argv[1], sys.argv[2].rstrip("/"), sys.argv[3]; B = f"{SITE}/{GAME}/"; R = "window.__tnRoom"; ROOT = Path(__file__).resolve().parents[2]
src = (ROOT / f"{GAME}/test/e2e.py").read_text(); PLAN = src.split('CHOOSE = """' if GAME == "wizard" else 'PLAN = """')[1].split('"""')[0]
if GAME == "kingscup": PLAN = f"() => {{ const p = ({PLAN})(); return p ? p.a : null; }}"
NAMES = ["Dhruv", "Anya", "Henry", "Freya", "Omar"][:5 if GAME == "avalon" else 3]; fails = []
def check(n, ok, d=""):
    print(f"{GAME}: {'PASS' if ok else 'FAIL'} {n}{' - ' + str(d) if d and not ok else ''}", flush=True); ok or fails.append(n)
def wait(f, secs=12):
    t = time.time()
    while time.time() - t < secs:
        try:
            if f(): return True
        except Exception: pass
        time.sleep(.2)
    return False
with sync_playwright() as pw:
    br = pw.chromium.launch(channel="chrome"); errs = []; pg = {}
    def person(n):
        c = br.new_context(**pw.devices["Pixel 7"]); c.set_default_timeout(8000); pg[n] = c.new_page(); pg[n].on("pageerror", lambda e: errs.append((n, str(e)))); return pg[n]
    mode = lambda p: p.evaluate(f"() => {R}.S.mode")
    h = person("Dhruv"); h.goto(B); h.fill("#nm", "Dhruv"); h.locator('button:has-text("Start a game")').first.click(); wait(lambda: mode(h) == "lobby"); link = f"{B}?g=" + h.evaluate(f"() => {R}.S.code")
    def join(n): p = person(n); p.goto(link); p.fill("#nm", n); p.locator('button:has-text("Join")').first.click(); return p
    for n in NAMES[1:]: join(n)
    wait(lambda: h.evaluate(f"() => {R}.S.lobby.players.length") == len(NAMES))
    if GAME == "wizard": h.select_option("#rounds", "3")
    if GAME == "lodestone": h.evaluate(f"() => {R}.settings({{ target: 10 }})")
    h.wait_for_timeout(400); h.locator('[data-act="start"]').click(); check("started", wait(lambda: all(mode(p) == "game" for p in pg.values())))
    late = join("Priya"); NOW = GAME in ("kingscup", "nomercy", "unoflip"); check("latecomer waits" if not NOW else "latecomer is in", wait(lambda: late.evaluate(f"() => !!{R}.S.me") if NOW else late.locator("#waitcard").is_visible()))
    late.wait_for_timeout(500); late.screenshot(path=f"{SHOTS}/late-{GAME}.png")
    
    if not NOW: late.click("#waitcard [data-how]"); check("latecomer can read how to play", wait(lambda: late.locator("#tn-guide .next").is_visible())); late.click("#tn-guide .skip")
    seated = list(pg.values()); t = time.time(); phase = lambda: h.evaluate(f"() => {R}.S.view?.phase")
    while time.time() - t < 150 and phase() != "gameOver":
        for p in seated:
            try: p.evaluate(f"() => {{ const a = ({PLAN})(); if (a) {{ delete a.from; {R}.act(a); }} }}")
            except Exception: pass
        h.wait_for_timeout(50)
    check("game played to the end", phase() == "gameOver", phase())
    if wait(lambda: h.locator("[data-rematch]").first.is_visible(), 9) is False:
        h.locator('[data-act="over"], [data-act="final"], button:has-text("Results")').last.click()
    check("host sees Play again", wait(lambda: h.locator("[data-rematch]").first.is_visible())); h.wait_for_timeout(600); h.screenshot(path=f"{SHOTS}/rematch-{GAME}.png")
    old = h.evaluate(f"() => {R}.S.view?.gameId || 0"); h.locator("[data-rematch]").first.click()
    check("one tap: everyone's in a new game, latecomer too", wait(lambda: all(mode(p) == "game" and p.evaluate(f"() => {R}.S.view.phase") != "gameOver" for p in pg.values())), [mode(p) for p in pg.values()])
    check("latecomer has a seat", late.evaluate(f"() => {R}.S.lobby.players.length") == len(NAMES) + 1 and not late.locator("#waitcard").count())
    h.wait_for_timeout(1500); check("old results are gone", all(not p.locator("[data-rematch]").count() for p in pg.values())); late.screenshot(path=f"{SHOTS}/dealt-{GAME}.png")
    check("no page errors", not errs, errs[:3])
print(f"{GAME}:", "ALL PASS" if not fails else f"{len(fails)} FAILED"); sys.exit(bool(fails))
