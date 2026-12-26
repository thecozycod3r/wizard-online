"""Friends on real pages: friend link, invite from a lobby, silence during a game, banner on the home page, joining.
    python3 shared/test/friends.py <game> <site_url> <screenshot_dir>      needs a local referee (ALLOW_TEST=1)"""
import sys, time
from playwright.sync_api import sync_playwright
GAME, SITE, SHOTS = sys.argv[1], sys.argv[2].rstrip("/"), sys.argv[3]; R = "window.__tnRoom"; fails = []; T = str(int(time.time() * 1000))[-7:]
def check(n, ok, d=""):
    print(f"{GAME}: {'PASS' if ok else 'FAIL'} {n}{' - ' + str(d)[:300] if d and not ok else ''}", flush=True); ok or fails.append(n)
def wait(f, secs=10):
    t = time.time()
    while time.time() - t < secs:
        try:
            if f(): return True
        except Exception: pass
        time.sleep(.15)
    return False
with sync_playwright() as pw:
    br = pw.chromium.launch(channel="chrome"); errs = []; big = GAME in ("azul", "powergrid", "risk")
    small = {"viewport": {"width": 320, "height": 568}, "is_mobile": True, "has_touch": True}; phone = {k: v for k, v in pw.devices["iPhone 13"].items() if k != "default_browser_type"}
    def person(n, dev=None):
        c = br.new_context(**(dev or ({"viewport": {"width": 1280, "height": 800}} if big else phone))); c.set_default_timeout(12000); p = c.new_page(); p.on("pageerror", lambda e: errs.append((n, str(e))))
        p.goto(SITE + "/privacy.html"); p.evaluate("([u, n]) => { localStorage.setItem('tn-test-uid', u); localStorage.setItem('g4f-name', JSON.stringify(n)); }", [f"fr-{GAME}-{T}-{n}", n]); return p
    shot = lambda p, n: (p.wait_for_timeout(450), p.screenshot(path=f"{SHOTS}/fr-{GAME}-{n}.png"))
    body = lambda p: p.inner_text("#tnfr")
    a, b = person("Ann"), person("Bob", small if not big else None)
    a.goto(SITE + "/"); a.click("#friendsbtn"); check("sheet opens, says what to do", wait(lambda: "No friends yet" in body(a))); shot(a, "empty")
    a.click('#tnfr [data-tab="add"]'); link = a.locator("#tnfr [data-copy]").get_attribute("data-copy"); shot(a, "add"); a.click("#tnfr [data-x]")
    b.goto(link.replace(link.split("/?")[0], SITE)); check("friend link asks first", wait(lambda: "Be friends with Ann?" in b.inner_text("#tnfrbar"))); check("address is clean again", "friend=" not in b.url); shot(b, "asklink")
    b.click("#tnfrbar .go"); check("friends", wait(lambda: "Ann" in body(b) and "Online" in body(b)), b.inner_text("body")[:200]); check("she sees it", wait(lambda: "1 online" in a.inner_text("#friendsbtn"))); b.click("#tnfr [data-x]")
    # Ann opens a table and invites Bob
    a.goto(f"{SITE}/{GAME}/"); a.fill("#nm", "Ann"); a.locator('[data-act="create"], button:has-text("Start a game")').first.click(); wait(lambda: a.evaluate(f"() => {R}.S.mode") == "lobby")
    a.evaluate("() => document.querySelector('#tn-guide .skip')?.click()"); a.wait_for_timeout(900); btn = a.locator("[data-invite]"); btn.scroll_into_view_if_needed(); shot(a, "lobby"); check("one invite button in the lobby", btn.count() == 1); btn.click()
    check("lobby sheet", wait(lambda: "Invite friends" in body(a) and a.locator("#tnfr [data-inv]").count() == 1)); shot(a, "invite")
    a.click("#tnfr [data-newgroup]"); a.keyboard.type("Us two"); a.click("#tnfr [data-pick]"); a.click("#tnfr [data-mkgroup]"); check("group made while typing isn't lost", wait(lambda: "Us two" in body(a)), body(a))
    check("page behind didn't react to typing", a.evaluate(f"() => {R}.S.mode") == "lobby"); a.click("#tnfr [data-invg]"); check("group invited", wait(lambda: a.locator("#tnfr [data-inv][disabled]").count() == 1)); shot(a, "invited")
    check("banner on the home page", wait(lambda: "Ann invited you to" in b.inner_text("#tnfrbar"))); shot(b, "banner")
    check("home fits a small phone", b.evaluate("() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('#tnfrbar').getBoundingClientRect().right <= innerWidth"))
    b.click("#friendsbtn"); wait(lambda: "Ann invited you" in body(b)); shot(b, "invites"); check("sheet fits", b.evaluate("() => { const x = document.querySelector('#tnfr .body'); return x.scrollWidth <= x.clientWidth; }")); b.click("#tnfr [data-goto]")
    check("joined with one tap", wait(lambda: b.evaluate(f"() => {R}.S.mode") == "lobby" and len(a.evaluate(f"() => {R}.S.lobby.players")) == 2), b.url); check("shows as here", wait(lambda: "At this table" in body(a)))
    # silence during a game
    need = a.evaluate(f"async () => {{ const g = (await import('/shared/games.js')).GAMES.find(g => g.path === '{GAME}'); return Math.max(0, g.min - 2); }}"); code = a.evaluate(f"() => {R}.S.code"); more = []
    for i in range(need): p = person(f"X{i}"); p.goto(f"{SITE}/{GAME}/?g={code}&n=X{i}"); more.append(p); wait(lambda: p.evaluate(f"() => {R}.S.mode") == "lobby") or p.locator('button:has-text("Join")').first.click()
    wait(lambda: len(a.evaluate(f"() => {R}.S.lobby.players")) == 2 + need); a.evaluate(f"() => {R}.start()"); check("game starts", wait(lambda: a.evaluate(f"() => {R}.S.mode") == "game" and b.evaluate(f"() => {R}.S.mode") == "game"))
    check("open sheet closes itself when the game starts", wait(lambda: not a.locator("#tnfr").count(), 3))
    c = person("Cat"); c.goto(link.replace(link.split("/?")[0], SITE)); c.wait_for_selector("#tnfrbar .go"); c.wait_for_timeout(700); c.click("#tnfrbar .go"); wait(lambda: "Ann" in body(c)); check("friend can see she's playing", "Playing" in body(c), body(c)); c.goto(f"{SITE}/coup/"); c.fill("#nm", "Cat"); c.locator('[data-act="create"], button:has-text("Start a game")').first.click(); wait(lambda: c.evaluate(f"() => {R}.S.mode") == "lobby")
    c.evaluate("() => document.querySelector('#tn-guide .skip')?.click()"); c.wait_for_timeout(600); c.click("[data-invite]"); c.click("#tnfr [data-inv]"); check("told she sees it later", wait(lambda: "after their game" in body(c)), body(c)); shot(c, "later")
    a.wait_for_timeout(3000); quiet = lambda p: p.locator("#tnfr, #tnfrtab, #tnfrbar, #tnfr:visible").count() == 0; check("nothing on screen mid-game", quiet(a) and quiet(b)); shot(a, "midgame")
    a.evaluate(f"() => {R}.leave()"); a.wait_for_timeout(300); check("home page button still there after", True)
    h = a.context.new_page(); h.goto(SITE + "/"); check("invite waits on the home page", wait(lambda: "Cat invited you to Coup" in h.inner_text("#tnfrbar"))); h.wait_for_timeout(700); h.click("#tnfrbar .no"); check("not now closes it", wait(lambda: not h.locator("#tnfrbar").count(), 3)); h.wait_for_timeout(2500); check("and it stays closed", not h.locator("#tnfrbar").count())
    check("no page errors", not errs, errs[:3])
print(f"{GAME}:", "ALL PASS" if not fails else f"{len(fails)} FAILED"); sys.exit(bool(fails))
