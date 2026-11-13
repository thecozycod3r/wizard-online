# Cards Against Humanity · Table Night

Online 4–12-player game at `/cah/`, using the existing Table Night room links, Supabase synchronization, reconnect, seat reclaim and host failover. Room-code prefix: **J**.

## Approved card selection

The default deck selects **38 of the 42 sets** (Design Pack and the three Picture packs start off: their cards need pictures we don't have): Classic International (INTL v2.4, the latest International version marked in the supplied spreadsheet), **7 major expansions**, and **34 themed packs**. There are **3,238 unique cards: 595 prompts and 2,643 responses**.

The seven expansions are Red Box, Blue Box, Green Box, Absurd Box, Everything Box, Hot Box, and More Cards Against Humanity. One latest listed revision of each product is included. Text repeated between products is deduplicated when those products are combined.

Excluded: Weed and Pride packs, Family Edition, special editions (including Clams and Bōks), original numbered First–Sixth expansions, older revisions, historical/event/promotional packs, unofficial decks, mechanic cards, and procedural generation templates. The explicit product allowlist is in `scripts/curation.json`; `import-report.json` lists counts and revisions for every included set.

Source: https://docs.google.com/spreadsheets/d/1lsy7lIwBe-DWOi2PALZPf5DgXHx9MEvKfRw1GaWQkzg/edit — imported 2026-11-10. Card content belongs to its respective creators. Unofficial adaptation. Spreadsheet counts are retained honestly: some sets have missing or extra entries versus advertised box counts. Picture packs contain the spreadsheet's text descriptions, not original image assets. No missing card text or art has been invented.

To reproduce the card data, download the spreadsheet as XLSX and run:

```sh
python3 cah/scripts/import_cards.py /path/to/export.xlsx
```

This uses only Python's standard library, reads explicit card types and version-membership columns, applies the allowlist, and deduplicates whitespace, quotation, blank-length and terminal-period variants. The downloaded workbook is not shipped. Only the curated cards are present in the deployed catalog.

## Play and implementation

Ten-card hands, ordered Pick 2/3/4 answers, Draw bonuses, shuffled anonymous answer reveals, Czar-selected winners, rotating Czar, targets of 5/7/10 points. Turn timeouts use random valid actions, as do disconnected players. After 15 seconds the next round starts automatically; players can also advance manually. Exhausted decks cycle without dealing cards still held or submitted. Seeds/cursors keep room messages small instead of broadcasting the entire catalog.

The shared Table Night transport replicates the full game state to participating devices for failover. Views hide other hands and submission authors during judging, but this is a trusted-friends game, not a server-authoritative anti-cheat system.

## Verification

```sh
node cah/test/rules.mjs
python3 -m http.server 8776
# With the existing Playwright-enabled virtualenv:
/Users/dhruvshricharan/wizard-deck/.venv/bin/python cah/test/e2e.py http://127.0.0.1:8776/cah/ 4 8
/Users/dhruvshricharan/wizard-deck/.venv/bin/python cah/test/failover.py http://127.0.0.1:8776/cah/
```

Rules tests cover full games for 4/6/8/12 players, card references, curation exclusions, invalid actions, view privacy, ordered answers, unique active cards, winning scores, bounded network-state size, and deterministic deck reconstruction after failover.

## Implementation review

At the user's request, Claude Code performed the final implementation review and fixes while Codex curated and verified the card import. See `CLAUDE-REVIEW.md`. The revised four-player WebKit/Chromium phone run completed with zero fallback actions, no JavaScript errors, no horizontal overflow, and identical final scores. A separate host-failover run passed takeover, seat reclaim and convergence across all devices.

Deployment remains pending: the existing Vercel CLI login returned `Not authorized` on 2026-11-10. No production deployment or hosting migration has been performed.

Final desktop verification also passed: three players across WebKit and Chromium completed a game with zero fallback actions, no page errors or overflow, and matching final scores.
