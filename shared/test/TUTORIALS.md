# Video tutorials: brief for each game

Every Table Night game gets a narrated, recorded lesson: `/<game>/tutorial/tutorial.mp4` + `poster.jpg` + `chapters.json`,
played by the shared player page `/tutorial/?g=<game>`. Kit games (shared/kit.js) already show a "▶ Tutorial" button on
the landing page and a "Watch the video tutorial" link at the top of the Rules sheet.

## How it works

`shared/test/tutorial.py` is the recorder. A game's `test/tutorial.py` sets a few names and `exec()`s it — copy
**`risk/test/tutorial.py`** as the model. The recorder:

1. opens the game at 1280×720 desktop with video recording on, shows a title card, creates a table as "Dhruv";
2. friends join from other browsers and **leave right after the start**, so the table's bots play their seats;
3. runs your `script(t)`: captions, chapter markers, a visible pointer, spotlights, real clicks;
4. exports with ffmpeg and prints `BUG?` lines (page errors, console errors, missing controls, taps that did nothing).

The `t` helpers: `t.chapter(name)` · `t.say(title, body, ms=None)` (time scales with word count) · `t.hide()` ·
`t.spot(sel)` / `t.unspot()` · `t.point(sel)` · `t.tap(sel, ms=500, required=True)` · `t.ev(js)` · `t.until(js, timeout)` ·
`t.wait_turn()` (uses your `MY_TURN`) · `t.fast(moves, timeout)` (replays your game's e2e `PLAN` through the screen) ·
`t.title(small, big, p)` · `t.pause(ms)`.

Names a game's tutorial.py sets: `HOOK`, `PLAYERS`, `TITLE`, `SUBTITLE`, `SETTINGS` (lobby {key: value} clicked as
`[data-k=key][data-v=value]`), `MY_TURN`, `PLAN` (reuse the game's e2e PLAN with the regex trick in the model), optional
`lobby(t)`, and `script(t)`. Games that don't use the kit's landing/lobby can also define `host_create(page, name) → link`,
`friend_join(page, name)`, `start_game(host)`, `friend_leave(page)`.

Run: `python3 <game>/test/tutorial.py` (local server on :8765 serving `~/wizard-deck/online` — start one with
`python3 -m http.server 8765` from that folder if `curl localhost:8765` fails). Check the result by pulling frames:
`ffmpeg -ss <sec> -i <game>/tutorial/tutorial.mp4 -frames:v 1 /tmp/x.png` and look at them.

## What a good lesson looks like

- 2–4 minutes. Chapters follow the game's real turn structure (setup → a full turn of each kind → scoring → end).
- Captions in plain words, written fresh from the game's own rules.js (don't paste long rule text). One idea per caption.
- Show, don't tell: spotlight the control, then tap it. Narrate the host's first turn(s) in full, then `t.fast()` with a
  short caption to show the game flowing, then explain scoring / how it ends, then an outro title card.
- Desktop at 1280×720 must look right: nothing clipped, nothing overlapping the caption bar's area that matters.

## Rules for this job (binding)

- **Only edit files inside your own game folders** (plus the game's own `test/`). Do **not** edit anything under
  `shared/`, `index.html`, other games, or `vercel.json`. If a fix belongs in shared code, describe it in your report.
- **Never delete anything** (files, folders, git history). No `rm`, no `git checkout --`/`restore`/`reset`/`stash`, no
  overwriting a file wholesale that you have not read. If something must go, list it in your report instead.
- **No git commits, no pushes, no deploys** (`vercel`). The lead does that.
- Several game folders already hold uncommitted work from earlier sessions (`git diff --stat <folder>` shows it). Keep it:
  edit on top of it, never revert it.
- Bugs you find while recording (errors, controls that don't work, layout problems at 1280×720, rules that misbehave):
  fix them in your game folder, then run that game's existing tests (`node <game>/test/sim.mjs`, other `test/*.mjs`, and
  `python3 <game>/test/e2e.py http://localhost:8765/<game>/ 4` where it exists) and make sure they still pass.
- Non-kit games (no `startTable` from shared/kit.js in app.js): add a visible "▶ Tutorial" link to
  `../tutorial/?g=<game>` on the game's landing screen and next to/inside its Rules view, matching that game's style.
- No paid services. No sound.

## Report back (keep it short)

Per game: video path, length, chapter list, bugs found → fixed (file:line, one line each), tests run with pass/fail,
anything you could not fix, and any shared-code change you need.
