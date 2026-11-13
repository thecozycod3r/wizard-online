// Match anytime: bot games where, after every move, the other players race to match the pile out of turn.
// Checks: only the first match on a drop goes through, everyone after is refused with no change, cards are conserved,
// nobody matches away their last card or their own drop, a match can't be matched, the turn clock doesn't restart.
import * as E from "../engine.js";
const N = +(process.argv[2] || 700);
const count = G => Object.values(G.hands).reduce((s, h) => s + h.length, 0) + G.stock.length + G.pile.reduce((s, d) => s + d.cards.length, 0) + 1;
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
let games = 0, snaps = 0, refusedSlow = 0, turnMatchAfterSnap = 0, ownDrop = 0, lastCard = 0;
const fail = m => { throw new Error(m); };
for (let n = E.MIN_PLAYERS; n <= E.MAX_PLAYERS; n++) for (let g = 0; g < N / 7; g++) {
  const G = E.newGame(Array.from({ length: n }, (_, i) => ({ id: "p" + i, name: "P" + i })), { target: [50, 100][g % 2] });
  let t = 0;
  while (G.phase !== "gameOver") {
    if (count(G) !== G.total) fail(`cards lost ${count(G)} != ${G.total}`);
    if (G.phase === "roundEnd") { E.act(G, "p0", { type: "deal" }); continue; }
    // the race: everyone not on turn who holds the top rank tries, in random order
    const top = E.topCard(G), turnPid = E.waitingOn(G)[0], key = E.timerKey(G);
    let winner = null;
    for (const pid of shuffle(E.activeIds(G).filter(p => p !== turnPid))) {
      const h = G.hands[pid], m = h.filter(c => E.rankKey(c) === E.rankKey(top));
      if (!m.length || Math.random() < 0.3) continue;
      const before = JSON.stringify(G), dropBy = G.dropBy;
      try {
        E.act(G, pid, { type: "snap", cards: m });
        if (winner) fail("second match went through");
        if (dropBy === pid) fail("matched own drop");
        if (!G.hands[pid].length) fail("matched away last card");
        if (E.timerKey(G) !== key) fail("match restarted the turn clock");
        if (E.waitingOn(G)[0] !== turnPid) fail("match moved the turn");
        winner = pid; snaps++;
      } catch (e) {
        if (e.message.startsWith("second") || e.message.startsWith("matched") || e.message.includes("clock") || e.message.includes("moved")) throw e;
        if (JSON.stringify(G) !== before) fail("refused match changed state: " + e.message);
        if (e.message.startsWith("Too slow")) { refusedSlow++; if (!winner && !(G.last?.kind === "turn" && G.last.match)) fail("too slow with no winner"); }
        else if (e.message.includes("own drop")) ownDrop++;
        else if (e.message.includes("at least one")) { lastCard++; if (m.length < h.length) fail("wrongly refused"); }
        else fail("unexpected refusal: " + e.message);
      }
    }
    // the turn player can't snap
    try { E.act(G, turnPid, { type: "snap", cards: G.hands[turnPid].slice(0, 1) }); fail("turn player snapped"); } catch (e) { if (e.message === "turn player snapped") throw e; }
    // the turn player's move; after a snap their same-rank drop is not a match any more
    const h = G.hands[turnPid], same = h.filter(c => E.rankKey(c) === E.rankKey(E.topCard(G)));
    const a = winner && same.length && same.length < h.length ? { type: "turn", cards: same, draw: "stock" } : Math.random() < 0.6 ? E.botAction(G, turnPid) : { ...E.smartAction(G, turnPid), auto: false };
    const handBefore = h.length;
    E.act(G, turnPid, a);
    if (winner && a.cards === same && G.phase === "play") { turnMatchAfterSnap++; if (G.last.match) fail("turn match on a matched drop skipped the draw"); if (G.hands[turnPid].length !== handBefore - same.length + 1) fail("no draw after matched drop"); }
    // straight after a turn-match, its drop can't be matched
    if (G.phase === "play" && G.last?.kind === "turn" && G.last.match) {
      const other = E.activeIds(G).find(p => p !== E.waitingOn(G)[0] && p !== G.last.pid && G.hands[p].some(c => E.rankKey(c) === E.rankKey(E.topCard(G))));
      if (other) { const hh = G.hands[other], mm = hh.filter(c => E.rankKey(c) === E.rankKey(E.topCard(G))); if (mm.length < hh.length) { try { E.act(G, other, { type: "snap", cards: mm }); fail("matched a match"); } catch (e) { if (e.message === "matched a match") throw e; } } }
    }
    if (++t > 30000) fail("no end");
  }
  games++;
}
console.log({ games, snaps, refusedSlow, turnMatchAfterSnap, ownDrop, lastCard });
