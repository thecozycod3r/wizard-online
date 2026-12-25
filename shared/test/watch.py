"""Arriving mid-game, on real pages: join in games that allow it, otherwise watch through each player's eyes.
    python3 shared/test/watch.py <game> <site_url> <screenshot_dir>"""
import sys, time
from playwright.sync_api import sync_playwright
GAME, SITE, SHOTS = sys.argv[1], sys.argv[2].rstrip("/"), sys.argv[3]; B = f"{SITE}/{GAME}/"; R = "window.__tnRoom"
NAMES = ["Dhruv", "Anya", "Henry", "Freya", "Omar"][:{"avalon": 5, "mafia": 5, "codenames": 4, "cah": 4}.get(GAME, 3)]; NOW = GAME in ("kingscup", "cah", "katootsie", "codenames", "unoflip", "nomercy"); fails = []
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
    br = pw.chromium.launch(channel="chrome"); errs = []; pg = {}; dev = {"viewport": {"width": 1280, "height": 800}} if GAME in ("azul", "powergrid", "risk") else pw.devices["iPhone 13"]
    dev = {k: v for k, v in dev.items() if k != "default_browser_type"}
    def person(n):
        c = br.new_context(**dev); c.set_default_timeout(20000); p = pg[n] = c.new_page(); p.on("pageerror", lambda e: errs.append((n, str(e)))); return p
    st = lambda p, k: p.evaluate(f"() => {R}.S.{k}")
    def join(n):
        p = person(n); p.goto(link + f"&n={n}")
        if not wait(lambda: st(p, "code") and p.evaluate(f"() => !!({R}.S.me || {R}.S.wait)"), 2.5) and p.locator("#nm").is_visible(): p.fill("#nm", n); p.locator('button:has-text("Join")').first.click()
        return p
    h = person("Dhruv"); h.goto(B); h.fill("#nm", "Dhruv"); h.locator('[data-act="create"], button:has-text("Start a game")').first.click(); wait(lambda: st(h, "mode") == "lobby"); link = f"{B}?g=" + st(h, "code")
    for n in NAMES[1:]: join(n)
    wait(lambda: h.evaluate(f"() => {R}.S.lobby.players.length") == len(NAMES)); h.wait_for_timeout(500); h.evaluate(f"() => {R}.start()")
    check("started", wait(lambda: all(st(pg[n], "mode") == "game" for n in NAMES)), [st(pg[n], "mode") for n in NAMES])
    late = join("Priya")
    if NOW:
        if GAME == "codenames": pass
        check("straight into the game", wait(lambda: st(late, "mode") == "game" and st(late, "me") and not st(late, "watching")), st(late, "mode"))
        check("everyone sees them", wait(lambda: all(p.evaluate(f"() => {R}.S.view.players.some(x => x.name === 'Priya')") for p in pg.values())))
        late.wait_for_timeout(4500); late.screenshot(path=f"{SHOTS}/join-{GAME}.png")
    else:
        check("offered to watch", wait(lambda: late.locator("[data-watch]").is_visible())); late.wait_for_timeout(400); late.screenshot(path=f"{SHOTS}/offer-{GAME}.png"); late.click("[data-watch]")
        check("watch bar", wait(lambda: late.locator("#watchbar [data-p]").count() == len(NAMES)))
        for n in NAMES:
            late.locator(f'#watchbar [data-p]:has-text("{n}")').click(); pid = st(pg[n], "me")
            check(f"sees {n}'s side", wait(lambda: st(late, "watching") == pid and late.evaluate(f"() => {R}.S.view.me") == pg[n].evaluate(f"() => {R}.S.view.me")))
        late.evaluate("() => document.querySelector('.fx-welcome')?.remove()"); late.wait_for_timeout(6000); late.screenshot(path=f"{SHOTS}/watch-{GAME}.png")
        fit = late.evaluate("() => { const b = document.body.getBoundingClientRect(), w = document.querySelector('#watchbar').getBoundingClientRect(); return [b.top >= w.bottom - 1, b.bottom <= innerHeight + 1, document.documentElement.scrollWidth <= innerWidth]; }")
        check("table fits under the bar", all(fit), fit)
        check("the table sees who's watching", wait(lambda: "Priya watching" in h.inner_text("#watchtab"))); h.screenshot(path=f"{SHOTS}/watched-{GAME}.png")
        seq = st(h, "view.seq"); late.evaluate(f"() => {R}.act({{ type: 'ready' }})"); late.click("#watchbar .x")
        check("stop goes back to the waiting page", wait(lambda: late.locator("#waitcard").is_visible() and not late.locator("#watchbar").count())); check("no marks left on the page", not late.evaluate("() => document.documentElement.classList.contains('tn-watching')"))
    check("no page errors", not errs, errs[:3])
print(f"{GAME}:", "ALL PASS" if not fails else f"{len(fails)} FAILED"); sys.exit(bool(fails))
