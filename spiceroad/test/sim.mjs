// node spiceroad/test/sim.mjs — thousands of Spice Road games with random and smart players; rules checked every step.
import * as E from "../engine.js";
import { POINTS, MERCHANTS, size, C, byId } from "../cards.js";
let fails = 0;
const bad = m => { fails++; if (fails < 10) console.log("FAIL", m); };
const ok = (c, m) => (c ? console.log("ok  ", m) : bad(m));
const stats = { games: 0, turns: 0, smartWins: 0, smartGames: 0, top: 0 };
for (let g = 0; g < 2000; g++) {
  const n = 2 + (g % 4), players = Array.from({ length: n }, (_, i) => ({ id: "p" + i, name: "P" + i }));
  const G = E.newGame(players), smart = g % 2 ? ["p0"] : players.map(p => p.id);
  if (g % 5 === 0) { G.mdeck = []; G.market = G.market.slice(0, 2); }   // a merchant row that runs dry
  let steps = 0;
  while (G.phase !== "gameOver" && steps++ < 4000) {
    const [pid] = E.waitingOn(G), wasDiscard = G.phase === "discard";
    const a = (smart.includes(pid) ? E.smartAction : E.autoAction)(G, pid);
    try { E.act(G, pid, a); } catch (e) { bad(`threw ${e.message} on ${JSON.stringify(a)}`); break; }
    for (const p of G.players) { if (C.some(c => G.caravan[p.id][c] < 0)) bad("negative spice"); if (G.phase === "turn" && E.waitingOn(G)[0] !== p.id && size(G.caravan[p.id]) > 10 && !wasDiscard) bad("over 10 after the turn"); }
    if (G.goldLeft < 0 || G.silverLeft < 0) bad("coins below zero");
    stats.turns++;
  }
  if (G.phase !== "gameOver") { bad(`never ended (${n}p, round ${G.round}, won ${G.players.map(p => G.won[p.id].length)})`); continue; }
  if (!G.players.some(p => G.won[p.id].length >= G.endAt)) bad("ended without a trigger");
  stats.games++; stats.top += G.result.rows[0].points;
  if (g % 2) { stats.smartGames++; if (G.result.winners[0] === "p0") stats.smartWins++; }
}
ok(MERCHANTS.length === 43 && POINTS.length === 36, "43 merchant cards, 36 point cards");
ok(POINTS.every(p => p.pts >= 6 && p.pts <= 21), "point cards worth 6–21");
{ // acquire: pay one onto each skipped card, collect the cubes on the chosen card
  const G = E.newGame([{ id: "a", name: "A" }, { id: "b", name: "B" }]); const a = G.players[0].id;
  G.caravan[a] = { Y: 3, R: 0, G: 0, B: 0 }; G.market[3].cubes.R = 1; const id = G.market[3].id;
  E.act(G, a, { type: "acquire", idx: 3 });
  ok(G.caravan[a].Y === 0 && G.caravan[a].R === 1 && G.hand[a].includes(id) && G.market.slice(0, 3).every(m => m.cubes.Y === 1), "acquire 4th card: pay 3, collect its red");
}
{ // upgrade 2: Y→G in two steps; trades repeat; caravan limit asks for a discard
  const G = E.newGame([{ id: "a", name: "A" }, { id: "b", name: "B" }]); const a = G.players[0].id, b = G.players[1].id;
  G.caravan[a] = { Y: 1, R: 0, G: 0, B: 0 }; E.act(G, a, { type: "play", card: "s2", ups: ["Y", "R"] });
  ok(G.caravan[a].G === 1 && G.caravan[a].Y === 0, "upgrade twice: one turmeric becomes cardamom");
  G.caravan[b] = { Y: 7, R: 0, G: 0, B: 0 }; G.hand[b].push("m11");   // YY → G
  E.act(G, b, { type: "play", card: "m11", times: 3 });
  ok(G.caravan[b].Y === 1 && G.caravan[b].G === 3, "trade repeated 3 times: 7 turmeric → 1 turmeric + 3 cardamom");
  G.caravan[a] = { Y: 9, R: 0, G: 0, B: 0 }; E.act(G, a, { type: "play", card: "s1" });
  ok(G.phase === "discard" && E.waitingOn(G)[0] === a, "11 spices at the end of a turn: put one back");
  E.act(G, a, { type: "discard", drop: { Y: 1 } }); ok(G.phase === "turn" && G.caravan[a].Y === 10, "back to 10, turn passes");
}
{ // claim: coin by position; the round finishes after the trigger; ties go to the later player
  const G = E.newGame([{ id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "C" }, { id: "d", name: "D" }]); const [p1, p2, p3, p4] = G.players.map(p => p.id);
  G.won[p2] = ["p1", "p2", "p3", "p4"]; G.caravan[p2] = { ...byId[G.prow[0]].need }; G.turnIdx = 1;
  E.act(G, p2, { type: "claim", idx: 0 });
  ok(G.gold[p2] === 1 && G.ending && G.phase === "turn" && E.waitingOn(G)[0] === p3, "5th card at 4 players: gold coin, the round carries on");
  E.act(G, p3, { type: "acquire", idx: 0 }); E.act(G, p4, { type: "acquire", idx: 0 });
  ok(G.phase === "gameOver", "game over when the round is complete (player 1 doesn't go again)");
}
console.log({ ...stats, avgTurns: (stats.turns / stats.games).toFixed(0), avgWinning: (stats.top / stats.games).toFixed(0), smartWinRate: (stats.smartWins / stats.smartGames * 100).toFixed(0) + "%" });
console.log(fails ? `${fails} FAILURES` : "all checks passed"); process.exitCode = fails ? 1 : 0;
