// node forsale/test/sim.mjs — thousands of For Sale games with random and smart players; rules checked every step.
import * as E from "../engine.js";
let fails = 0;
const bad = m => { fails++; if (fails < 10) console.log("FAIL", m); };
const ok = (c, m) => (c ? console.log("ok  ", m) : bad(m));
const stats = { games: 0, smartWins: 0, bids: 0 };
for (let g = 0; g < 4000; g++) {
  const n = 3 + (g % 4), players = Array.from({ length: n }, (_, i) => ({ id: "p" + i, name: "P" + i }));
  const G = E.newGame(players), total0 = n * E.SETUP[n].cash;
  ok.silent = true;
  let steps = 0;
  while (G.phase !== "gameOver" && steps++ < 5000) {
    for (const pid of E.waitingOn(G)) {
      const a = (pid === "p0" || g % 3 === 0 ? E.smartAction : E.autoAction)(G, pid);
      if (a.type === "bid") stats.bids++;
      try { E.act(G, pid, a); } catch (e) { bad("threw " + e.message); break; }
      const held = Object.values(G.cash).reduce((s, x) => s + x, 0) + Object.values(G.stake).reduce((s, x) => s + x, 0);
      if (G.phase === "buy" && held + G.spent !== total0) bad("cash not conserved");
      if (Object.values(G.cash).some(x => x < 0)) bad("negative cash");
      if (G.phase === "buy") break;   // one actor at a time in auctions
    }
  }
  if (G.phase !== "gameOver") { bad("never ended"); continue; }
  const per = (30 - E.SETUP[n].remove) / n;
  if (G.players.some(p => G.cheques[p.id].length !== per)) bad("not one cheque per sale each");
  if (G.players.some(p => G.owned[p.id].length)) bad("unsold property left");
  stats.games++; if (G.result.winners.includes("p0")) stats.smartWins++;
}
ok(E.refundOf(3) === 1 && E.refundOf(4) === 2 && E.refundOf(0) === 0 && E.refundOf(1) === 0, "refund rounds down: 3→1, 4→2, 1→0");
ok(E.CHEQUES.length === 30 && E.CHEQUES.reduce((s, x) => s + x, 0) === 238, "cheques: 30 cards worth $238k");
{ // worked example 9.1 from the rules: A bid 1, B bid 2, C pass, D bid 3, A raise 4, B pass, D pass, A wins
  const G = E.newGame(["A", "B", "C", "D"].map(id => ({ id, name: id })));
  G.market = [4, 12, 21, 29]; G.starter = G.turn = "A"; G.active = ["A", "B", "C", "D"];
  for (const [p, a] of [["A", { type: "bid", total: 1 }], ["B", { type: "bid", total: 2 }], ["C", { type: "pass" }], ["D", { type: "bid", total: 3 }], ["A", { type: "bid", total: 4 }], ["B", { type: "pass" }], ["D", { type: "pass" }]]) E.act(G, p, a);
  ok(G.owned.A.includes(29) && G.owned.B.includes(12) && G.owned.C.includes(4) && G.owned.D.includes(21), "worked example: A 29, B 12, C 4, D 21");
  ok(G.cash.A === 14 && G.cash.B === 17 && G.cash.C === 18 && G.cash.D === 16 && G.starter === "A", "worked example: cash 14/17/18/16, A starts next");
}
{ // can't match the high bid or overspend
  const G = E.newGame(["A", "B", "C"].map(id => ({ id, name: id }))); G.turn = "A"; G.active = ["A", "B", "C"]; G.starter = "A";
  E.act(G, "A", { type: "bid", total: 5 });
  let t1 = false, t2 = false; try { E.act(G, "B", { type: "bid", total: 5 }); } catch { t1 = true; } try { E.act(G, "B", { type: "bid", total: 99 }); } catch { t2 = true; }
  ok(t1 && t2, "matching the high bid or bidding beyond your cash is refused");
}
{ // sale: properties [3,30,12] vs cheques [15,0,7] → 0? no: 30 takes 15, 12 takes 7, 3 takes 0
  const G = E.newGame(["A", "B", "C"].map(id => ({ id, name: id })));
  G.phase = "sell"; G.propDeck = []; G.owned = { A: [3], B: [30], C: [12] }; G.cheques = { A: [], B: [], C: [] }; G.market = [15, 7, 0]; G.chequeDeck = []; G.picks = {};
  E.act(G, "A", { type: "sell", card: 3 }); E.act(G, "B", { type: "sell", card: 30 }); E.act(G, "C", { type: "sell", card: 12 });
  ok(G.cheques.A[0] === 0 && G.cheques.B[0] === 15 && G.cheques.C[0] === 7 && G.phase === "gameOver", "sale: highest property takes highest cheque");
}
console.log({ ...stats, smartWinRate: (stats.smartWins / stats.games * 100).toFixed(0) + "%" });
console.log(fails ? `${fails} FAILURES` : "all checks passed"); process.exitCode = fails ? 1 : 0;
