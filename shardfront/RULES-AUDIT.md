# World map + unit cards — 2026-11-07

New rooms play on Shardfront's original 47-territory world map (`earth.js`: own territory split, borders and region bonuses NA +3, SA +2, Europe +4, Africa +3, Asia +6, Oceania +2) with the classic dice/card mechanics below. The 42-territory classic board files were deleted on 7 Nov with the user's approval. Public name is **Shardfront**.

Cards: 47 territory cards + 2 wilds. Units are Drone / Mech / Railgun (16 / 16 / 15), cycled through each region so every region has all three. Art (`art/cards/*.webp`, sources in `art/cards/src/`) was generated with Codex on the ChatGPT plan. Print deck: `node shardfront/tools/print_deck.mjs out.pdf` while serving on :8780.

2-player: 47 territories dealt three ways (16 / 16 / 15 neutral); each player places 24 more, and neutral totals 40.

---

# Classic Risk conversion — 2026-11-06

New rooms use classic world domination. Reference: [Hasbro/Parker Brothers Risk](https://www.hasbro.com/common/instruct/risk.pdf), including its two-player neutral-force rules and adjacent-territory fortification. Secret missions and capital variants are not included.

Implemented: 42-territory graph (83 undirected borders), continent bonuses 5/2/5/3/7/2; player-driven claiming and deployment; correct starting armies at every player count; 44 territory/wild cards with legal sets, global trade escalation, owned-territory bonus and elimination trades; separate attacker/defender dice choices, defender-wins-ties, capture movement, one conquest card per turn, adjacent fortification, and classic victory conditions.

Original geographic artwork is built from public-domain Natural Earth, with classic territory names and the explicit classic adjacency graph. Troop symbols use an original balanced assignment (14 infantry, 14 cavalry, 14 artillery); specific territory-to-symbol pairings can differ from physical printings. This is an unofficial adaptation with original assets, not scanned Hasbro artwork.

The old implementation was a variant: 47 world territories or 30 generated hexes, nonstandard continent bonuses/starting armies, generic crates, maximum combat dice and connected-path fortification. `legacy-engine.js` preserves those rules for version-1 saved rooms. New `v:2` games use `classic-engine.js`; `/shardfront/`, H room codes and saved-room keys remain stable. Public name: **Risk**.

Online accommodations: per-action timers and bot takeover; private cards are omitted from other players' rendered views. Like Table Night's other peer-hosted games, full recovery snapshots are replicated to peers for host failover; this is a trusted-friends game, not a cheat-resistant server. The obsolete variant video is disabled for this game in the local shared UI.

Validation:
- `node shardfront/test/classic.mjs`: setup 2–6, map connectivity/borders, card rules and view redaction, invalid-action atomicity, combat, elimination trades, adjacent fortification, legacy dispatch, 20 full games and card/army invariants.
- `node shardfront/test/browser.mjs [base]`: real UI at 1366×768, 1920×1080 and 390×844.
- `node shardfront/test/multiplayer.mjs [base]`: independent online clients through setup and combat; host failover and rejoin.

Map geometry is built by `python3 shardfront/tools/build_earth.py` (Natural Earth). Runtime has no build step.
