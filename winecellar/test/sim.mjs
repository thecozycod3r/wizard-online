// node winecellar/test/sim.mjs — thousands of Wine Cellar games with random and smart players; rules checked every step.
import * as E from "../engine.js";
import { bottle, client } from "../cards.js";
let fails = 0;
const bad = m => { fails++; if (fails < 10) console.log("FAIL", m); };
const ok = (c, m) => (c ? console.log("ok  ", m) : bad(m));
const stats = { games: 0, smartWins: 0, top: 0 };
for (let g = 0; g < 3000; g++) {
  const n = 2 + (g % 7), players = Array.from({ length: n }, (_, i) => ({ id: "p" + i, name: "P" + i }));
  const G = E.newGame(players);
  let steps = 0;
  while (G.phase !== "gameOver" && steps++ < 2000) {
    const w = E.waitingOn(G);
    for (const pid of (G.phase === "take" ? w.slice(0, 1) : w)) {
      const a = (pid === "p0" ? E.smartAction : E.autoAction)(G, pid);
      const before = G.phase === "bid" ? null : G.prizes.length;
      try { E.act(G, pid, a); } catch (e) { bad("threw " + e.message); break; }
      if (a.type === "take" && G.phase !== "gameOver" && G.phase === "take" && G.prizes.length !== before - 1) bad("prize not removed");
    }
    // every bottle in exactly one place
    const all = [...Object.values(G.hands).flat(), ...Object.values(G.cellar).flat(), ...G.prizes, ...(G.phase === "bid" ? Object.values(G.bids) : [])];
    if (G.phase !== "gameOver" && G.phase !== "take" && (all.length !== 9 * n || new Set(all).size !== all.length)) bad(`bottles lost or doubled (${all.length}/${9 * n}) in ${G.phase}`);
  }
  if (G.phase !== "gameOver") { bad("never ended"); continue; }
  if (G.players.some(p => G.cellar[p.id].length !== 8 || G.hands[p.id].length !== 0)) bad("cellar not 8 / hand not empty");
  stats.games++; if (G.result.winners.includes("p0")) stats.smartWins++; stats.top += G.result.rows[0].total;
}
{ // bids decide pick order; bids become next prizes; cellar ends only
  const G = E.newGame(["a", "b", "c"].map(id => ({ id, name: id })));
  G.hands = { a: [22, 1], b: [4, 2], c: [15, 3] }; G.prizes = [5, 6, 7];
  for (const p of ["a", "b", "c"]) E.act(G, p, { type: "client", id: G.offers[p][0] });
  E.act(G, "a", { type: "bid", card: 22 }); E.act(G, "b", { type: "bid", card: 4 }); E.act(G, "c", { type: "bid", card: 15 });
  ok(G.order.join() === "a,c,b", "highest bid picks first (22, 15, 4)");
  E.act(G, "a", { type: "take", card: 7, end: "top" }); E.act(G, "c", { type: "take", card: 5, end: "top" }); E.act(G, "b", { type: "take", card: 6, end: "top" });
  ok(G.prizes.join() === "4,15,22" && G.round === 2, "this round's bids are next round's prizes");
  E.act(G, "a", { type: "bid", card: 1 }); E.act(G, "b", { type: "bid", card: 2 }); E.act(G, "c", { type: "bid", card: 3 });
  E.act(G, "c", { type: "take", card: 22, end: "bottom" });
  ok(G.cellar.c.join() === "5,22", "bottom placement keeps the first bottle on top");
  let threw = false; try { E.act(G, "b", { type: "take", card: 4, end: "middle" }); } catch { threw = true; } ok(threw, "no placing in the middle");
}
{ // scoring: age by final position + type and country bonuses (Alley de la Duraznos: Sparkling +6, White +1, France/Italy at 3–4 players, +3)
  const s = E.scoreCellar([1, 9], 1, 2);   // Cava (Sparkling, Spain) top: age 6 + 6; Chardonnay (White, France) 2nd: age 2 + 1 + 3
  ok(s.total === 6 + 6 + 2 + 1 + 3 && client(1).name === "Alley de la Duraznos" && bottle(1).name === "Cava", "scoring: age at final position plus every bonus (18)");
}
console.log({ ...stats, avgWinning: (stats.top / stats.games).toFixed(1), smartWinRate: (stats.smartWins / stats.games * 100).toFixed(0) + "%" });
console.log(fails ? `${fails} FAILURES` : "all checks passed"); process.exitCode = fails ? 1 : 0;
