# Table Night

Free card games to play with friends in the browser: start a table, share the link, play. No accounts.

| Path | Game |
|---|---|
| `/` | Table Night hub |
| `/wizard/` | Wizard — AMIGO 30th-anniversary rules, all 9 special cards |
| `/lodestone/` | Lodestone — Splendor rules with an ore theme; twin-deck mode for 5–6 players |
| `/marvels/` | Seven Marvels — 7 Wonders rules (3–7 players, simultaneous picks), original cities and art |
| `/shared/` | Table logic every game uses: `room.js` (lobby, share link, join by name, failover, seat reclaim, turn timer) and `net.js` (Supabase Realtime) |

Every game exports a pure engine (`newGame, act, viewFor, waitingOn, autoAction, smartAction`) and builds its UI on `shared/room.js`.

Tests (serve this folder with `python3 -m http.server 8765` first):
- `node wizard/test/sim.mjs`, `node wizard/test/smart.mjs`, `node lodestone/test/sim.mjs`, `node marvels/test/sim.mjs` — rules engines
- `python3 wizard/test/mobile.py <url> 3 <players>`, `python3 lodestone/test/e2e.py <url> <players>`, `python3 marvels/test/e2e.py <url> <players>` — full games on emulated phones
- `python3 wizard/test/failover.py <url>`, `python3 lodestone/test/failover.py <url>`, `python3 marvels/test/failover.py <url>` — host drops, takeover, rejoin from a phone
- `python3 shared/test/timer.py <game> [url]` — turn timer + takeover mid-countdown
- `python3 shared/test/edge.py <game> [url]` — 16 edge cases
- `python3 shared/test/fx.py <game> [url]` — animation probe: every effect a full game should show
- `python3 shared/test/leave.py <game> [url]` — a player leaves mid-game (bot takes the seat), the host leaves, the player rejoins

- `python3 shared/test/swipe.py <game> [url]` — phone swipes on every side-scrolling row (starting on a card) while moves land: the row follows the finger, stays put through updates, never picks a card up.
- `python3 shared/test/ergo.py <game> [url]` — full table, every seat on a different screen (SE, Pixel, phone sideways, iPad, laptop, S9+, Pro Max): no sideways scroll, tap targets ≥32px, no text <10px, nothing tappable covered, own area on screen. Screenshots to the scratchpad.
- `python3 shared/test/resume.py <game> [url]` — a phone goes to the background (page frozen, 40 s) mid-game, as a guest and as the device running the table: it catches up, the game never goes backwards, the table never splits. `QUIET=1` sleeps with no offline/visibility events.
- `python3 shared/test/slow.py <game> [url]` — joining on slow 4G (1.6 Mbps, 150 ms): join form, table and on-screen pictures timings, plus a 5 s signal drop.
- `SCALE=1.3 python3 shared/test/ergo.py <game>` — the ergonomics sweep with the phone's large-text setting.

## Avalon (`avalon/`)
The Resistance: Avalon, 5–10 players. Pure engine `avalon/engine.js`; screens `avalon/app.js`; drawn crests `avalon/art.js` (painted art slots in when OpenAI credits are back — set `PAINTED`).
- `node avalon/test/sim.mjs` — 3,000 games at 5–10 players + rule checks (roles, knowledge, votes/ties, five rejections, two-fail quest, Lady, Assassin, no role leaks in views).
- `python3 avalon/test/e2e.py <url> <N> [min] [nice]` — N phones play through the UI (`nice`: Evil never fails, so the Assassin acts).
- `python3 avalon/test/failover.py [url]` — host drops, takeover, host rejoins from a phone.
- Shared suites take `avalon` (5 players where others use 4). `swipe.py` doesn't apply: Avalon's table has no sideways rows.

## Incan Gold (`incan/`)
Incan Gold (Moon & Faidutti), 3–8 players. Engine `incan/engine.js`; screens `incan/app.js`; drawn art `incan/art.js`. Between temples the table runner moves on by itself (`E.pause` → room `timers`).
- `node incan/test/sim.mjs` — 4,000 games at 3–8 players + rule checks (splits and leftovers, lone-leaver artifacts, 5/10 artifact values, double hazards, removed hazards, lost/undrawn artifacts, private tents).
- `python3 incan/test/e2e.py <url> <N>` · `python3 incan/test/failover.py [url]` · shared suites take `incan` (no sideways rows, so no swipe test).

## Catan (`catan/`)

CATAN base rules with optional Seafarers (Heading for New Shores) and Cities & Knights. Supports 3–6 players, including the sixth-edition paired-turn extension. New games use v4 state; custom-rule v3 saves are preserved separately.

- `node --test catan/test/rules.mjs` — focused rule and privacy regressions.
- `node catan/test/placement.mjs` — intersection/edge geometry and setup placement.
- `node catan/test/sim.mjs 2` — 32 complete games covering all player counts and module combinations.
- `node catan/test/fuzz.mjs 8` — invalid actions must leave state unchanged.
- `node catan/test/browser.mjs http://127.0.0.1:8766/catan/` — desktop/phone board clicks and controls (requires a local server and Playwright).

See `catan/RULES-AUDIT.md` for supported scope and official rulebook references.

## Katootsie (`katootsie/`)

Spoken word race for 2–10 players, using the supplied `katootsie-rules.md` as the rules reference. Includes two letters per category, Q/X/Z anywhere, a 10-second bet, steals, FIFO IOUs, simultaneous-answer tiebreaks, and sudden death. Tap **I have it** immediately after speaking to pause a bet before typing; another player records the table's decision. No bot-generated answers or automatic category judgments.

The supplied document omitted the printed decks. This implementation uses 60 original category prompts and two copies of A–Z. The in-game rules describe interpretations for multiple IOUs, tiebreak bets, and a simultaneous tie on the final available letter.

- `node --test katootsie/test/rules.mjs` — scoring, timing, privacy of draw order, IOUs, tiebreaks, sudden death, and 100 complete games.
- `node katootsie/test/network.mjs http://127.0.0.1:8877` — two isolated browser clients create/join, play an answer, and resolve a timed bet through the existing network service.
- `node shared/test/party-browser.mjs http://127.0.0.1:8877` — real UI controls with local engine fixtures for Katootsie and Spyfall; checks 320–1280px layouts. Requires Playwright and a running static server.

## Spyfall interface refresh

Compact interrogation table, question prompts, a private location notebook with filtering/reset, confirmation before accusations, and an eight-second secret-card reveal that closes on blur or app switching. The question passes after the answer is heard. Scoring and multiplayer transport are unchanged.

## Device support and layout checks

The 20 games other than **Power Grid, Risk and Azul** load `shared/phone.css`. Phone layouts support portrait and landscape, preserve pinch-to-zoom, use at least 44px-high standard buttons, and keep crowded action panels scrollable. Splendor and Seven Marvels have compact landscape arrangements; Bluff uses separately tappable cards with horizontal hand scrolling.

**Power Grid, Risk and Azul are desktop-only.** They retain their desktop board layouts and require a window at least 1,000px wide. Smaller windows show a clear explanation, a copy-link button and a route back to phone-friendly games. The home page and game-switcher label these games as desktop-only.

Run the complete layout regression sweep against a local static server:

```sh
node shared/test/device-audit.mjs http://127.0.0.1:8877
BROWSER=webkit node shared/test/device-audit.mjs http://127.0.0.1:8877
```

Each sweep checks all 23 games: 320×568, 390×844 and 844×390 for phone games; 1280×800 and 1440×900 for desktop games. It covers landing pages, full-table lobbies, initial and progressed game views, rules and scores panels. Checks include sideways overflow, standard button height, obstructed controls, action-panel visibility and browser errors. Exploding Kittens uses the 10-player Party Pack for the full-table check. The test uses local rules-engine fixtures; it does not require creating live multiplayer rooms. `GAMES=spyfall,bluff` limits the sweep; `AUDIT_DIR` selects the screenshot/JSON output directory.

These are browser-emulation checks, not physical-device testing or an exhaustive traversal of every possible game state. Catan's separate `catan/test/browser.mjs` exercises actual board clicks, building and trading on desktop and phone layouts.

Latest results: [device audit summary](shared/test/device-audit-summary.json). Bluff touch scrolling and selection can be checked with `node bluff/test/touch.mjs http://127.0.0.1:8877/bluff/`.
