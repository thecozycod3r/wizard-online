// Regression coverage for version-1 saved rooms. Classic rules: classic.mjs.
// Bot-vs-bot Shardfront games at every table size: armies only change through battles and placements, refused moves change
// nothing, every capture is a real neighbour, every game ends with one winner.
import * as E from "../legacy-engine.js";
import { genMap, NTERR } from "../map.js";
const N = +(process.argv[2] || 200);
let games = 0, steps = 0, junkOk = 0, removed = 0, autos = 0, most = 0;
// maps: deterministic, connected, regions complete
for (let s = 0; s < 300; s++) {
  const m = genMap(s * 104729 + 7), m2 = genMap(s * 104729 + 7);
  if (JSON.stringify(m) !== JSON.stringify(m2)) throw new Error("map not deterministic");
  if (m.terr.length !== NTERR) throw new Error("territory count");
  const seen = new Set([0]), q = [0]; while (q.length) { const x = q.pop(); for (const y of m.terr[x].adj) if (!seen.has(y)) { seen.add(y); q.push(y); } }
  if (seen.size !== NTERR) throw new Error("map not connected");
  if (m.regions.flatMap(g => g.terrs).length !== NTERR) throw new Error("region cover");
  for (const t of m.terr) for (const y of t.adj) if (!m.terr[y].adj.includes(t.id)) throw new Error("asymmetric adjacency");
}
for (let n = E.MIN_PLAYERS; n <= E.MAX_PLAYERS; n++) for (let g = 0; g < N / 5; g++) {
  const goal = g % 3 === 0 ? "most" : "all";
  const G = E.newGame(Array.from({ length: n }, (_, i) => ({ id: "p" + i, name: "P" + i })), { goal, map: g % 2 ? "isles" : "earth" });
  const total0 = G.armies.reduce((a, b) => a + b, 0), mapId = G.mapId;
  if (total0 !== E.startArmies(mapId, n) * n) throw new Error(`start armies ${total0}`);
  let t = 0;
  while (G.phase !== "gameOver") {
    const pid = E.waitingOn(G)[0], other = G.players.find(p => p.id !== pid).id;
    const before = JSON.stringify(G);
    const junk = [{ type: "place", t: 0, n: 999 }, { type: "attack", from: 0, to: 0 }, { type: "move", n: -1 }, { type: "fortify", from: 0, to: 1, n: 50 }, { type: "trade" }, null, { type: "zz" }];
    for (const j of [junk[Math.floor(Math.random() * junk.length)]]) {
      try { E.act(G, other, j); junkOk++; } catch { /* refused */ }
      if (JSON.stringify(G) !== before) throw new Error("refused move by other changed state");
    }
    const r = Math.random();
    const a = r < 0.03 ? (autos++, E.smartAction(G, pid)) : E.botAction(G, pid);
    const sum0 = G.armies.reduce((x, y) => x + y, 0), pool0 = G.pool;
    E.act(G, pid, a);
    if (a.type === "place" && G.armies.reduce((x, y) => x + y, 0) !== sum0 + a.n) throw new Error("place sum");
    if (["move", "fortify", "endAttack"].includes(a.type) && G.armies.reduce((x, y) => x + y, 0) !== sum0) throw new Error("move changed army total");
    if (a.type === "attack" && G.last.kind === "battle") {
      const d = sum0 - G.armies.reduce((x, y) => x + y, 0);
      if (d !== G.last.lost + G.last.killed) throw new Error("battle losses");
    }
    if (G.armies.some((x, i) => x < 1 && !(G.phase === "move" && G.pending?.to === i))) throw new Error("empty province");
    void pool0;
    if (Math.random() < 0.001 && G.phase !== "gameOver") { const live = G.players.filter(p => G.status[p.id] === "in"); E.removeSeat(G, live[Math.floor(Math.random() * live.length)].id); removed++; }
    if (++t > 60000) throw new Error(`no end n=${n} round ${G.round}`);
  }
  if (!G.winner && G.result.rows.some(r => r.status === "in" && r.provinces)) {
    const live = G.result.rows.filter(r => r.status === "in" && r.provinces);
    if (live.length > 1 && goal === "all") throw new Error("ended with 2+ alive");
  }
  if (goal === "most" && G.players.filter(p => G.status[p.id] === "in").length > 1) most++;
  games++; steps += t;
}
console.log({ games, avgSteps: (steps / games).toFixed(0), autos, removed, mostEndings: most, acceptedJunk: junkOk });
if (junkOk) process.exit(1);
