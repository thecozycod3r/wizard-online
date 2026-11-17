# Azul · Table Night

Standard coloured-wall Azul for 2–4 players at `/azul/`. Room-code prefix **Z**. Uses the existing Table Night lobby, Supabase Realtime transport, timers, reconnect, host failover and bot seat takeover. No additional dependencies or service configuration.

## Play locally

From `online`, run `python3 -m http.server 8775 --bind 127.0.0.1` and open `http://127.0.0.1:8775/azul/`. Start a room and share its link with another browser. For other physical devices, serve on a network-reachable address.

Pick a colour in a factory or the centre, then select a highlighted pattern line. All tiles of that colour are taken. Placement previews show overflow. Selecting the floor discards the whole pick. Wall scoring, floor penalties, bag refills and end bonuses are automatic. Round results remain visible for ten seconds, or a player can advance immediately.

## Scope

Implements the base game using the coloured wall, 100 tiles (20 of each colour), 5/7/9 factories, clockwise draft turns, first-player marker, pattern restrictions, incomplete-line retention, top-to-bottom adjacency scoring, floor penalties, discard recycling, end bonuses and row-count tiebreaks. The host starts the first round as the digital equivalent of choosing a starting player. Grey-wall variant and expansions are not included.

Game design: Michael Kiesling. This is an unofficial implementation with original digital artwork. Rules verified against the [Next Move publisher rulebook](https://cdn.svc.asmodee.net/production-nextmove/uploads/sites/4/2024/06/EN-Azul-Rules-Next-Move-web.pdf).

## Verification

- `node --test azul/test/rules.mjs`: 16 tests, including 300 complete 2–4-player simulations with per-colour tile conservation after every move and JSON state restoration. Covers invalid-action atomicity, scoring, starter, floor overflow, refills, bonuses and ties.
- `node azul/test/browser.mjs [url]`: desktop/tablet/phone layouts (1440, 1024, 390, 320 pixels); selection, cancel, placement, round scoring, next round and results. Requires local server and existing Playwright installation.
- `node azul/test/multiplayer.mjs [url]`: three isolated browser sessions, settings and eight synchronized moves, host failure and rejoin.

The shared peer-hosted transport is intended for trusted friends. The game view hides bag order, but the room's failover snapshots contain full engine state, as with the other Table Night games.

## Publication

Published on 2026-11-17 at https://table-night-games.vercel.app/azul/ as deployment `dpl_5fw58qvacs3Zqo93CuMKBmDJKuzp`. Three independent browser sessions synchronized settings and eight moves on the production URL, elected one replacement host, and restored the original host into the preserved game.
