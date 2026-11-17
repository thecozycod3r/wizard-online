# Exploding Kittens · Table Night

Playable multiplayer card game at `/kittens/`, room prefix **E**. Uses the existing Table Night rooms, private rendered views, turn timers, bot replacement, reconnect and host failover. No new service or dependency. Original digital cat illustrations; no scanned publisher cards.

## Included

- Original 56-card registry and 2–5-player setup; Original + Imploding or Barking allows six, Original + Zombie supports up to nine.
- All six named expansion toggles from the supplied specification: Imploding (20), Streaking (15), Barking (20), Zombie expansion (22), Aggro (11), Creepy (11). Curse cards can be omitted separately.
- Zombie standalone (61-card registry), Good vs. Evil (53 deck cards + Godcat/Devilcat playmat), and Party Pack (120 physical cards before player-count selection).
- Party Pack uses the publisher’s paw/non-paw split for 2–3 / 4–7 / 8–10 players.
- Recipes for Disaster: all **15 recipes currently listed by the publisher**, with 51 supported player-count configurations, exact card inventories and individual starting-hand rules. This exceeds the 13 recipes named in the supplied document. Unsupported player counts return a useful setup error.
- Card combos, Nope/Yup response windows, nested NOW interrupts, private future reordering, exact insertion positions, dead-player interrupts, revival, blind hands, public marked cards, Tower stash, Barking pairs, Armageddon, deck orientation and multi-turn attacks.
- Names and text for every effect are available on cards and in the in-game rules.

NSFW is mechanically identical to Original and does not have a separate artwork skin. The document labels the compact 2-player edition and promotional bonus cards as reference-only; those are not separate selectable decks. Recipes may be mixed with toggled packs, but those mixtures are custom decks rather than the publisher’s original recipe. Adding Streaking also adds its required extra hazard so a protected kitten cannot prevent the game ending.

## Rules profile and explicit decisions

The supplied `/Users/dhruvshricharan/Downloads/exploding-kittens-spec.md` is the primary behavior reference. It contains several statements that differ from current publisher rules. This build identifies itself as the **supplied-spec rules profile**, rather than claiming every printing behaves identically:

- Pairs/triples use matching Cat Cards with Feral wilds; five different cards can reclaim an older discard. The current publisher allows broader same-title combos and some printings omit the five-card combo.
- Share the Future exposes the reordered three cards to everyone, as requested by the spec (current publisher shows only the next seat).
- Targeted Attack permits self-targeting. Normal Personal Attack becomes three owed turns; existing attack debt gains three. Ordinary Attack carries all unspent attack debt plus two.
- Holding both Barking Kittens (including one already face-up) lets you choose a living opponent, filling a missing case in the supplied spec. Barking receives the standard Nope window; Godcat is un-Nopeable. Feed the Dead is an action in this profile. These follow the supplied document, despite publisher variants.
- Bury resolves without triggering its inspected card’s hazard. The supplied profile does not forbid Bury when an I’ll Take That attachment is present.
- Blind invalid combos are discarded. Exploding Kittens cannot be spent in combos or given to a dead player; blindly playing one triggers survival instead of removing a needed hazard. Blindly played cards without an action effect are wasted. Blind survival attempts may waste an unsuitable selected card. Drawing clears the curse, including a draw diverted by I’ll Take That.
- Host starts the first turn. An eight-second default Nope window closes automatically or earlier when all eligible players pass; another Nope restarts the window. Timeout/bot decisions use deterministic valid choices where appropriate and never inspect hidden draw order for strategic decisions.
- A critical omitted zombie rule is implemented: a dead player retains their fatal kitten separately; resurrection reinserts it as well as the current exploding kitten. Without that lifecycle, revival can exhaust all hazards and make the game impossible to finish.

Godcat can copy action/NOW effects or serve as survival protection; it cannot become a passive card, Cat combo wildcard or new hazard. The exact timing-only I’ll Take It from Here is played directly during another player’s Defuse insertion.

## Sources and verification limits

Publisher sources checked on 2026-11-16:

- [Current comprehensive field guide](https://www.explodingkittens.com/pages/comprehensive-field-guide)
- [Original rules](https://www.explodingkittens.com/pages/rules-kittens)
- [Party Pack PDF](https://cdn.shopify.com/s/files/1/0345/9180/1483/files/ekpp-instructions-english.pdf?v=1743819467)
- [Good vs. Evil PDF](https://cdn.shopify.com/s/files/1/0345/9180/1483/files/EKG-GVSE_Instructions_V1-4_04APR2025_Web2.pdf?v=1743818860)
- [Publisher recipe data](https://www.explodingkittens.com/pages/recipes), embedded `data-recipe-settings` inventories recorded in `recipes.js`.

Aggro and Creepy are absent from the publisher field guide and the supplied document provides only themes, not card lists. Their implemented inventories and effects use community-transcribed records: [Aggro](https://boardgamegeek.com/boardgame/477504/exploding-kittens-aggro-kittens) and [Creepy](https://boardgamegeek.com/boardgame/477505/exploding-kittens-creepy-kittens). These two packs have **not** been verified against an obtainable publisher rulebook. No speculative cards were invented.

Exploding Kittens and its characters belong to their respective creators. This is an unofficial Table Night implementation.

## Run and test

From `online/`:

```sh
python3 -m http.server 8775 --bind 127.0.0.1
node --test kittens/test/rules.mjs kittens/test/effects.mjs
node kittens/test/browser.mjs http://127.0.0.1:8775/kittens/
node kittens/test/multiplayer.mjs http://127.0.0.1:8775/kittens/
```

Open `http://127.0.0.1:8775/kittens/`.

`rules.mjs` independently covers turn debt, Nope parity, validation atomicity, private views, hazards, Streaking transfers, Tower behavior, future ordering and mandatory Zombie revival. `effects.mjs` resolves every registered action and checks all 51 recipe inventories, Party/GVE counts, nested NOW windows, revival hazards and 130 complete games across packs/editions/recipes.

Browser verification passed at 1366×768, 390×844 and 320×568 with no document overflow or runtime errors. Choice fixtures exercised reordering, insertion, survival/revival, draw positions and Armageddon. The multiplayer test used three independent browser contexts, synchronized lobby settings and real card/draw/Nope actions, closed the host, verified one replacement host, and rejoined the original host into the preserved game.

The existing Table Night protocol sends full snapshots to participating trusted devices for host takeover. Rendered player views hide opponents’ hands and the deck, but this is a friends’ table, not an anti-cheat server. Pending choices, response windows, turn debt and all zones are JSON-serializable for failover.

## Final audit

Claude Code independently ran all 100 then-current engine tests and Azul’s browser/multiplayer suites successfully. Its wider source audit was interrupted by its five-hour usage limit; no complete Claude audit approval is claimed. Its actionable preliminary findings were addressed: empty-discard combo progression, opaque identifiers/rekeying for cursed hands, blind bot choices, and host-only automatic reaction closure. Additional regressions cover paired Barking cards and mixed recipe hazards. The final direct engine run passes 110 tests across both games (94 Kittens, 16 Azul). Browser/mobile and real multiplayer/failover checks passed for both games.

## Publication

Published on 2026-11-17 at https://table-night-games.vercel.app/kittens/ as deployment `dpl_5fw58qvacs3Zqo93CuMKBmDJKuzp`. Live files were compared byte-for-byte with the tested engine, UI, registry and recipe source. Three separate players synchronized real actions on the production URL; host failover and original-host rejoin passed.
