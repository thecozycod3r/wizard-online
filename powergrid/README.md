# Power Grid · Table Night

Desktop-first multiplayer implementation of the classic 2004 base game (August 2009 clarifications), with USA and Germany city networks, 2–6 players and original generated artwork. Open `/powergrid/`, enter a name, choose the map and connected regions, and share the room link. Room codes start with P.

Uses the existing `shared/kit.js` and `shared/room.js` lobby, Supabase Realtime transport, reconnection, host election, private player views, turn timers and bot seat takeover. No new service or dependency is required.

## Run

From the `online` directory:

```sh
python3 -m http.server 8774 --bind 127.0.0.1
```

Open http://127.0.0.1:8774/powergrid/ . For multiple physical devices, serve the folder on a reachable host or deploy the existing Table Night project. Room synchronization uses the same internet connection to Supabase as other games.

## Verification

```sh
node --test powergrid/test/rules.mjs
node powergrid/test/sim.mjs
node powergrid/test/browser.mjs http://127.0.0.1:8774/powergrid/
node powergrid/test/multiplayer.mjs http://127.0.0.1:8774/powergrid/
```

- 21 focused rule regressions, including atomic rejection, three Step 3 timings, hybrid constraints, zero-cost routes, auctions, replacement, privacy, and scoring.
- 80 complete simulated games on both boards, across every supported player count; money, resources, card uniqueness, occupancy, storage and termination checked after every move.
- Browser controls tested on both boards at 1366×768, 1920×1080 and 390×844, with no page errors or document horizontal overflow.
- Three real independent browser sessions: joined a room, synchronized settings and eight moves, closed the host, elected one replacement, and rejoined the original host into the preserved game.

## Files

- `data.js`: all 42 plant definitions, payment table, refill tables and player-count exceptions.
- `maps.js`: 42 cities per map and all weighted routes, plus schematic coordinates.
- `engine.js`: serializable rules state, validated actions, shortest routes and bot decisions.
- `app.js`, `style.css`: desktop board, auctions, storage, city quotes, production and results.
- `rules.js`: in-game rules and source links.
- `art/`: cover and six plant-family images. Full-resolution generated originals remain in Codex's generated-images folder; optimized project assets are WebP.

## Rules and scope

Classic edition, not Recharged: deterministic initial 3–10 market with plant 13 first in the deck; no discount token, USA reserve-coal rule, nuclear phase-out or Trust variant. Two players follow classic rules: three regions, four owned plants, Step 2 at ten cities, end at 21.

The city graphic is an original schematic, not a scan of the printed board. City connectivity and edge costs were compared with photographs of the original boards. Region selection is validated for graph connectivity. Resource storage is pooled with exact compatible-capacity constraints, equivalent to freely rearranging fuel among plants. Hybrid generation lets the player choose the coal/oil split. Cash is hidden in rendered views; the existing peer-hosted room protocol broadcasts snapshots for failover and is intended for trusted game-night players, not adversarial competition.

## Sources and credits

Game design: Friedemann Friese, 2F-Spiele; English edition Rio Grande Games.

- Publisher classic rulebook: https://www.riograndegames.com/wp-content/uploads/2020/03/Power-Grid_rules1_2013.pdf
- Network data: Richard Darst, https://github.com/rkdarst/board-game-networks, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Corrected the Germany southern region from the dataset's erroneous blue label to the sixth region, and city spellings. New schematic coordinates.
- Plant values cross-checked against https://github.com/camelwater/POWERGRID/blob/master/src/main/resources/files/PowerPlants.txt . No application code or artwork was copied from that project.

## Publication

Published to the existing Table Night Vercel project on 2026-11-06: https://table-night-games.vercel.app/powergrid/ . Deployment dpl_2YFjmazcPDEmZa2jhPMtJzxErvDf. Release was built from the previous live deployment plus Power Grid and its two hub registrations, preserving unrelated local work. Multiplayer synchronization and failover were rechecked against the staged live runtime before release.
