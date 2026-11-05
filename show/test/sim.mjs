// Bot-vs-bot Show games at every table size: cards are conserved, refused moves change nothing, scoring follows the rules, every game ends.
import * as E from "../engine.js";
const N = +(process.argv[2] || 400);
let games = 0, rounds = 0, turns = 0, bad = 0, wrong = 0, removed = 0;
const count = G => Object.values(G.hands).reduce((s, h) => s + h.length, 0) + G.stock.length + G.pile.reduce((s, d) => s + d.cards.length, 0) + 1;
for (let n = E.MIN_PLAYERS; n <= E.MAX_PLAYERS; n++) for (let g = 0; g < N / 7; g++) {
  const target = [20, 50, 100, 150, 200, 1000][g % 6];
  const G = E.newGame(Array.from({ length: n }, (_, i) => ({ id: "p" + i, name: "P" + i })), { target });
  if (G.total !== (n <= 3 ? 53 : 106)) throw new Error("deck size");
  let t = 0;
  while (G.phase !== "gameOver") {
    if (count(G) !== G.total) throw new Error(`cards lost ${count(G)} != ${G.total}`);
    if (G.phase === "roundEnd") {
      const r = G.result, act = Object.keys(r.totals);
      if (r.valid) { for (const p of act) if (r.delta[p] !== r.totals[p] - r.low) throw new Error("valid show delta"); }
      else { wrong++; for (const p of act) if (r.delta[p] !== (p === r.caller ? 20 : 0)) throw new Error("wrong show delta"); }
      E.act(G, "p0", { type: "deal" }); rounds++;
      for (const p of E.activeIds(G)) if (G.hands[p].length !== 5) throw new Error("deal size");
      if (E.isJoker(G.jokerCard)) throw new Error("joker flipped as joker card");
      continue;
    }
    const pid = E.waitingOn(G)[0], roll = Math.random();
    // mix bots, the clock's honest move, and the odd timeout streak (to exercise two-misses removal)
    const a = roll < 0.6 ? E.botAction(G, pid) : roll < 0.985 ? { ...E.smartAction(G, pid), auto: false } : E.smartAction(G, pid);
    const before = JSON.stringify(G), who = G.players[Math.floor(Math.random() * n)].id;
    if (who !== pid) {
      const junk = [{ type: "turn", cards: [] }, { type: "turn", cards: ["99Z"], draw: "stock" }, { type: "show" }, { type: "deal" }, { type: "turn", cards: G.hands[who].slice(0, 1), draw: "stock" }, null][Math.floor(Math.random() * 6)];
      try { E.act(G, who, junk); bad++; } catch { /* refused */ }
      if (JSON.stringify(G) !== before) throw new Error("refused move changed state");
    }
    const h = G.hands[pid];
    try { E.act(G, pid, { type: "turn", cards: h.length >= 2 && E.rankKey(h[0]) !== E.rankKey(h[1]) ? [h[0], h[1]] : [], draw: "stock" }); bad++; } catch { /* mixed ranks refused */ }
    if (JSON.stringify(G) !== before) throw new Error("mixed-rank drop changed state");
    E.act(G, pid, a);
    if (G.status[pid] === "removed") removed++;
    // now and then the host removes a disconnected player, on anyone's turn or between rounds
    if (Math.random() < 0.002 && G.phase !== "gameOver") {
      const live = E.activeIds(G), out = live[Math.floor(Math.random() * live.length)];
      E.removeSeat(G, out); removed++;
      if (G.phase === "play" && G.status[E.waitingOn(G)[0]] !== "in") throw new Error("turn on a removed player");
      if (G.hands[out].length) throw new Error("removed player kept cards");
    }
    if (++t > 20000) throw new Error(`no end n=${n}`);
  }
  if (E.activeIds(G).length > 1) throw new Error("ended with 2+ active");
  games++; turns += t;
}
console.log({ games, rounds, avgTurns: (turns / games).toFixed(0), wrongShows: wrong, removed, acceptedJunk: bad });
if (bad) process.exit(1);
