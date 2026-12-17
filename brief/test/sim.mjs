// Pictionary engine sim: random games end to end, answer checking, refused moves change nothing.
//   node brief/test/sim.mjs [games]
import * as E from "../engine.js";
import { CLIENTS, JARGON, LIFE, TURF } from "../decks.js";
const N = +process.argv[2] || 400;
const assert = (c, m) => { if (!c) throw new Error(m); };
// answer checking
const A = (w, alts) => E.answersFor(w, alts);
assert(E.check("rochambeau", A("Rochambeau Roadside Inn", ["rochambeau"])) === "right", "alias");
assert(E.check("Aahana", A("Aahana, The Corbett Wilderness")) === "right", "comma part");
assert(E.check("cauvry peak", A("Cauvery Peak")) === "right", "typo");
assert(E.check("roas", A("ROAS", ["return on ad spend"])) === "right", "short exact");
assert(E.check("roast", A("ROAS")) !== "right", "short typo refused");
assert(E.check("pivot", A("Pivot table")) === "close", "close");
assert(E.check("banana", A("Pivot table")) === null, "wrong");
for (const [w, , alts] of [...CLIENTS, ...JARGON, ...LIFE, ...Object.values(TURF).flat()]) assert(E.check(w, A(w, alts)) === "right", "own word " + w);

let finished = 0, turns = 0, steals = 0;
for (let g = 0; g < N; g++) {
  const n = 4 + Math.floor(Math.random() * 13);
  const players = Array.from({ length: n }, (_, i) => ({ id: "p" + i, name: "P" + i }));
  const G = E.newGame(players, { timer: 60, rounds: 1 + Math.floor(Math.random() * 3), allEvery: [0, 4, 5][g % 3] });
  // random team shuffles, then make it ready
  for (let k = 0; k < 10; k++) { const p = players[Math.floor(Math.random() * n)].id; E.act(G, p, { type: "team", team: ["sales", "meta", "creative"][k % 3] }); }
  if (!E.ready(G)) { players.forEach((p, i) => E.act(G, p.id, { type: "team", team: ["sales", "analytics", "meta"][i % 2] })); }
  assert(E.ready(G), "ready");
  E.act(G, "p0", { type: "begin" });
  let guard = 0;
  while (G.phase !== "gameOver" && guard++ < 5000) {
    const c = G.cur, R = Math.random(), snap = JSON.stringify(G);
    // a refused move must change nothing
    try { E.act(G, players.find(p => p.id !== c.drawer).id, { type: "skip" }); } catch { assert(JSON.stringify(G) === snap, "refused move changed state"); }
    if (G.phase === "pick") { turns++; E.act(G, c.drawer, R < .2 ? { type: "deck", deck: "turf", turf: "google" } : { type: "deck", deck: ["clients", "jargon", "life", "random"][Math.floor(R * 4)] }); continue; }
    if (G.phase === "draw") {
      E.act(G, c.drawer, { type: "ink", id: 1, c: 0, w: 1, p: [1, 2, 3, 4] });
      const gs = G.players.map(p => p.id).filter(p => E.canGuess(G, p));
      if (R < .4 && gs.length) E.act(G, gs[0], { type: "guess", text: c.word });
      else if (R < .6 && gs.length) E.act(G, gs[0], { type: "guess", text: "zzzz" });
      else if (R < .7) E.act(G, c.drawer, c.all ? { type: "said", team: G.order[0] } : { type: "said" });
      else if (R < .8 && n > 6 && Math.random() < .1) E.removeSeat(G, G.players[G.players.length - 1].id);
      else E.act(G, c.drawer, { type: "timeup" });
      continue;
    }
    if (G.phase === "steal") { steals++; const gs = G.players.map(p => p.id).filter(p => E.canGuess(G, p)); if (R < .5 && gs.length) E.act(G, gs[0], { type: "guess", text: c.word }); else { G.stealEnds = 0; E.act(G, G.players[0].id, { type: "stealEnd" }); } continue; }
    if (G.phase === "reveal") { G.revealEnds = 0; E.act(G, G.players[0].id, { type: "next" }); continue; }
  }
  assert(G.phase === "gameOver", "game did not finish");
  const sum = Object.values(G.score).reduce((a, b) => a + b, 0), hist = G.history.reduce((a, h) => a + h.pts, 0);
  assert(sum === hist, "score = history");
  for (const p of G.players) E.viewFor(G, p.id);
  finished++;
}
console.log(`ok: ${finished} games, ${turns} turns, ${steals} steal steps`);
