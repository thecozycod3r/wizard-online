Both browser suites are running (4-player e2e and host failover). I'll get a notification when each one finishes.

The failover test passed: takeover happened in 7.7s, the seat was reclaimed, all 4 devices agree on the result, and there were no errors. The 4-player e2e is still running.

My targeted UI check passes again with 0 failures. The 4-player e2e rerun is still going.

I finished the review and fixed what I found in the Cards Against Humanity game. All suites pass: the rules tests, a 4-phone browser game, host failover, and my own UI checks. I didn't run the desktop browser pass because permission for the command was denied. I committed and deployed nothing, and didn't touch `catalog.json`, `import-report.json`, `scripts/*`, other games or shared code.

## Files changed
- `cah/app.js`: mostly rewritten (readable layout)
- `cah/engine.js`: one change, to the "next round" action
- `cah/style.css`: additions only
- `cah/test/rules.mjs`: new tests added
- Scratch test, outside the repo: `/tmp/cahcheck/ui_check.py`

## Fixed
1. **Browsing packs (your concern).** I removed the MutationObserver and the reopen workaround. The pack list now renders with the rest of the lobby, and whether each section is open is remembered between redraws. Typing in search keeps focus, cursor position and list scroll even while players join or the host toggles sets.
2. **Pack browser started on one set.** It was pre-filtered to "Base edition", so it showed 1 of 42. It now shows all 42.
3. **Deck warnings.** The lobby now warns when there are no sets, no prompts, or not enough responses for the current number of players. Lobby-only guests no longer see the preset buttons; they see read-only chips instead of disabled buttons. Unknown pack ids in saved settings no longer crash the lobby.
4. **Double taps.** Lock-in, Award and Next now block repeat taps until the host confirms. "Next round" now carries the round number, so a late second press is rejected with "The next round has already started." The engine has a test for this.
5. **Taps being swallowed.** This was the biggest real-play problem. Lock-in and Award are now always tappable and show a hint ("Tap an answer first") instead of being truly disabled. Before, the kit could briefly show a stale disabled button after a scroll and eat a valid tap. The 4-phone e2e went from **15 failed taps to 0**.
6. **Judging and reading aloud.** Each answer now shows the prompt with the answers filled into its blanks in order, highlighted. This appears in your own answer preview, the judging view, the reveal and the scores history. On phones the duplicate card faces are hidden in answer tiles.
7. **Picking cards.** For pick-1 prompts, tapping a new card swaps your choice. For pick-2 and pick-3, cards show numbered badges and extra taps are refused.
8. **Phone layout.**
   - Hand cards are smaller.
   - While you choose, the prompt sticks to the top of the screen, without the score strip.
   - Cards brought into view by scrolling or keyboard focus land below the prompt, not under it.
9. **Accessibility.** The brand text on cards is hidden from screen readers, chosen cards announce "Choice 1/2", and answer tiles have labels.
10. **Bug I introduced and fixed:** a variable used before it was set, which broke the lobby for a few minutes. It's fixed and covered by the browser runs.

## Test results
- **Rules tests:** pass, including the existing 120 full games and failover replay. New tests cover the stale-"next" guard and deck recycling: a 50-response deck runs a full first-to-10 game, both decks wrap around, and no card is ever held or played twice at once.
- **4-player phone e2e (WebKit and Chromium):** every screen reaches game over and they all agree. 0 failed taps, no page errors, no horizontal overflow.
- **Failover:** host takeover in 7.7s, the seat was reclaimed, all 4 devices agree, no errors.
- **My UI check:** 0 failures. It covers:
  - 42/42 sets selected by default
  - search kept through player joins
  - the browser staying open through redraws
  - guests can't edit sets
  - presets and warnings
  - private, non-overlapping hands
  - pick-2 ordering
  - only the Czar can choose, and answers are anonymous while judging
  - the winner shown on every screen
  - no overflow

## Remaining risks
- I didn't run the desktop browser pass. Its CSS changes were only checked by reading them.
- On WebKit, clicking a pack with a mouse doesn't move focus to it, so that case can't keep focus. Keyboard toggling does keep it.
- The sticky prompt is capped at 34% of screen height and scrolls inside itself; the 207-character prompts weren't tested on an iPhone SE.
- The 3-player run you started separately loaded pages while I was editing, including the few minutes the lobby was broken. Its results may be stale.
- The new hub card in `index.html` reuses Power Grid's animation-delay value (`--i:0`). That's cosmetic, and I left it alone.
