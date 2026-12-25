"""The home page: scores, recently played, "What should we play?", one app. Needs a local referee started with DATA_DIR=<dir>
holding the games.jsonl this writes (it writes first, so start the referee after:  python3 home.py --seed <dir>).

    python3 shared/test/home.py --seed <dir>   ·   python3 shared/test/home.py <site_url> <screenshot_dir>
"""
import json, sys, time
from playwright.sync_api import sync_playwright
U = {n: f"test-home-{n.lower()}" for n in ("Dhruv", "Anya", "Henry", "Freya")}
if sys.argv[1] == "--seed":
    now = int(time.time() * 1000); rows = []
    for i, (game, won, ago) in enumerate([("wizard", "Dhruv", 50), ("coup", "Anya", 49), ("show", "Dhruv", 1), ("nimmt", "Dhruv", .6), ("coup", "Henry", .2)]):
        rows.append({"t": "end", "id": f"seed{i}", "game": game, "at": now - int(ago * 36e5), "mins": 20, "s": "seedA" if ago > 12 else "seedB", "players": [{"uid": U[n], "name": n, "won": n == won, "points": 5} for n in U]})
    open(sys.argv[2] + "/games.jsonl", "a").write("".join(json.dumps(r) + "\n" for r in rows)); sys.exit()
SITE, SHOTS = sys.argv[1].rstrip("/"), sys.argv[2]; fails = []
def check(n, ok, d=""):
    print(f"home: {'PASS' if ok else 'FAIL'} {n}{' — ' + str(d) if d and not ok else ''}", flush=True); ok or fails.append(n)
with sync_playwright() as pw:
    br = pw.chromium.launch(channel="chrome"); errs = []
    for label, dev in (("phone", pw.devices["iPhone 13"]), ("small", {"viewport": {"width": 320, "height": 568}, "is_mobile": True, "has_touch": True}), ("wide", {"viewport": {"width": 1280, "height": 800}})):
        dev = {k: v for k, v in dev.items() if k != "default_browser_type"}
        c = br.new_context(**dev); c.set_default_timeout(8000); p = c.new_page(); p.on("pageerror", lambda e: errs.append(str(e)))
        p.goto(SITE + "/"); p.wait_for_timeout(1200)
        check(f"{label}: a new visitor sees no table, scores or recents", not any(p.locator(s).is_visible() for s in ("#back", "#mystats", "#recent")))
        p.evaluate("u => { localStorage.setItem('tn-test-uid', u); localStorage.setItem('tn-recent', JSON.stringify(['coup','nimmt','show','gone','<img src=x>'])); }", U["Dhruv"]); p.reload()
        p.wait_for_selector("#mystats button"); p.wait_for_timeout(1500)
        check(f"{label}: total", "3 wins from 5 games" in p.inner_text("#mystats").replace("\n", " "), p.inner_text("#mystats"))
        check(f"{label}: session leader", "this session Dhruv leads with 2 wins" in p.inner_text("#mystats"), p.inner_text("#mystats"))
        check(f"{label}: recently played", p.locator("#recent a").all_inner_texts() and len(p.locator("#recent a").all_inner_texts()) == 3, p.locator("#recent a").all_inner_texts())
        check(f"{label}: NEW on three games", p.locator(".game small", has_text="NEW").count() == 3)
        check(f"{label}: no sideways scroll", p.evaluate("() => document.documentElement.scrollWidth <= innerWidth"))
        p.screenshot(path=f"{SHOTS}/home-{label}.png")
        p.locator("#games").scroll_into_view_if_needed(); p.wait_for_timeout(700); p.screenshot(path=f"{SHOTS}/home-{label}-games.png")
        p.click("#mystats button"); t = p.inner_text(".tnsheet"); p.wait_for_timeout(300); p.screenshot(path=f"{SHOTS}/home-{label}-scores.png")
        check(f"{label}: scores sheet", all(x in t for x in ("This session", "You against", "By game", "Last games", "Henry")) and "test-home" not in t, t[:200])
        p.keyboard.press("Escape"); p.click("#whatplay"); p.wait_for_selector(".pick"); first = p.locator(".pick b").all_inner_texts()
        check(f"{label}: three picks", len(first) == 3, first); p.wait_for_timeout(300); p.screenshot(path=f"{SHOTS}/home-{label}-pick.png")
        p.click("[data-again]"); check(f"{label}: others are different", not set(first) & set(p.locator(".pick b").all_inner_texts()), (first, p.locator(".pick b").all_inner_texts()))
        p.click('[data-v="lie"]'); lie = p.locator(".pick").count(); check(f"{label}: mood narrows it", 0 < lie <= 3)
        for _ in range(20): p.click('.tnsheet [data-n="1"]')
        check(f"{label}: stops at 20 people", p.inner_text(".tnsheet output") == "20" and p.locator(".pick").count() >= 1, p.inner_text(".tnsheet"))
        p.click('[data-v="cards"]'); check(f"{label}: says when nothing fits", "Nothing fits" in p.inner_text(".tnsheet"), p.inner_text(".tnsheet"))
        if label == "phone":
            m = p.evaluate("async () => { const u = document.querySelector('link[rel=manifest]').href, m = await (await fetch(u)).json(); const ok = await Promise.all(m.icons.map(async i => (await fetch(i.src)).ok)); return [m.name, m.start_url, ok]; }")
            check("one app: opens the home page", m == ["Table Night", "/", [True, True]], m)
        c.close()
    check("no page errors", not errs, errs[:3])
print("home:", "ALL PASS" if not fails else f"{len(fails)} FAILED"); sys.exit(bool(fails))
