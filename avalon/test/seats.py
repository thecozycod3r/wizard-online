"""Seat guard: a fresh phone can't take a seat being played elsewhere (no role leaks); a dropped player can rejoin with two taps."""
import time
from playwright.sync_api import sync_playwright
import sys
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8790/avalon/"
names = ["Dhruv", "Anya", "Henry", "Freya", "Kabir"]
res = []; errs = []
def check(name, ok, extra=""): res.append(ok); print(("PASS " if ok else "FAIL ") + name, extra)
with sync_playwright() as pw:
    cr = pw.chromium.launch(channel="chrome")
    ctxs = [cr.new_context(viewport={"width": 390, "height": 844}) for _ in names]; pages = [c.new_page() for c in ctxs]
    for n, p in zip(names, pages): p.on("pageerror", lambda e, n=n: errs.append((n, str(e))))
    h = pages[0]; h.goto(BASE); h.fill("#nm", "Dhruv"); h.click("text=Start a game"); h.wait_for_selector("#link"); link = h.inner_text("#link")
    for p, n in zip(pages[1:], names[1:]): p.goto(link); p.fill("#nm", n); p.click("text=Join game")
    h.wait_for_selector("text=5/", timeout=40000); time.sleep(1); h.click('[data-act="start"]'); time.sleep(5)
    roles = {n: p.evaluate("() => window.__ava.S.view.role") for n, p in zip(names, pages)}
    print("roles", roles)
    # 1. a stranger's phone (fresh storage, e.g. WhatsApp's in-app browser) opens the link mid-game
    x = cr.new_context(viewport={"width": 390, "height": 844}).new_page(); x.on("pageerror", lambda e: errs.append(("stranger", str(e))))
    x.goto(link); x.fill("#nm", "Anya"); x.click("text=Join game")
    x.wait_for_selector("text=Which player are you?", timeout=20000); time.sleep(2)
    print("   stranger sees online:", x.evaluate("() => window.__ava.S.lobby.players.map(p => p.name + ':' + p.online)"), "| host sees:", h.evaluate("() => window.__ava.S.lobby.players.map(p => p.name + ':' + p.online)"))
    btns = x.locator('[data-act="claim"]').count(); inuse = x.locator("text=in use").count()
    check("busy seats show no 'This is me' button", btns == 0 and inuse == 5, f"(buttons {btns}, in use {inuse})")
    # force it anyway, straight through the room API, for every seat
    for pid in x.evaluate("() => window.__ava.S.lobby.players.map(p => p.id)"):
        x.evaluate("pid => window.__ava.room.claim(pid)", pid); time.sleep(1.2)
    check("forced claims all refused (stranger has no seat, no role)", x.evaluate("() => !window.__ava.S.me && !window.__ava.S.view"),
          x.evaluate("() => document.querySelector('.err')?.innerText || ''")[:70])
    check("all 5 players still hold their own seats", all(p.evaluate("() => !!window.__ava.S.view?.role") for p in pages))
    x.context.close()
    # 2. Anya's phone dies; she reopens the link in another browser and takes her seat back (two taps)
    ctxs[1].close(); t = time.time()
    y = cr.new_context(viewport={"width": 390, "height": 844}).new_page(); y.on("pageerror", lambda e: errs.append(("anya2", str(e))))
    y.goto(link); y.fill("#nm", "Anya"); y.click("text=Join game"); y.wait_for_selector("text=Which player are you?", timeout=20000)
    btn = y.locator('li:has-text("Anya") [data-act="claim"]')
    btn.wait_for(timeout=40000); print(f"   Anya's seat free to take after {time.time() - t:.0f}s")
    btn.click(); time.sleep(.3)
    check("first tap only asks to confirm", "Yes, I'm Anya" in btn.inner_text() and not y.evaluate("() => window.__ava.S.me"))
    btn.click(); y.wait_for_selector(".bar", timeout=20000)
    check("second tap rejoins with her own role", y.evaluate("() => window.__ava.S.view.role") == roles["Anya"], y.evaluate("() => window.__ava.S.view.role"))
    print("page errors:", errs or "none"); print("ALL PASS" if all(res) and not errs else "SOME FAILED")
    cr.close()
