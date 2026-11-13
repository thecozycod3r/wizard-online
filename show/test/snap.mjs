// Match anytime: bot games where, after every move, the other players race to match the pile out of turn.
// Checks: the first match on a drop wins; everyone after who aimed at that drop keeps their cards and draws one penalty card
// (once), the turn and its clock never move, cards are conserved, nobody matches away their last card or their own drop,
// a match can't be matched, and the two table settings (snap off, no penalty) are honoured.
import * as E from "../engine.js";
const N = +(process.argv[2] || 700);
const count = G => Object.values(G.hands).reduce((s, h) => s + h.length, 0) + G.stock.length + G.pile.reduce((s, d) => s + d.cards.length, 0) + 1;
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fail = m => { throw new Error(m); };
const st = { games: 0, matches: 0, penalties: 0, penaltyAfterTurnMatch: 0, doublePenaltyRefused: 0, slowNoPenalty: 0, snapOffRefused: 0, ownDrop: 0 };
for (const mode of ["default", "nopenalty", "off"]) for (let n = E.MIN_PLAYERS; n <= E.MAX_PLAYERS; n++) for (let g = 0; g < N / 7 / (mode === "default" ? 1 : 3); g++) {
  const settings = { target: [50, 100][g % 2], ...(mode === "nopenalty" ? { slow: "none" } : mode === "off" ? { snap: "off" } : {}) };
  const G = E.newGame(Array.from({ length: n }, (_, i) => ({ id: "p" + i, name: "P" + i })), settings);
  let t = 0;
  while (G.phase !== "gameOver") {
    if (count(G) !== G.total) fail(`cards lost ${count(G)} != ${G.total}`);
    if (G.phase === "roundEnd") { E.act(G, "p0", { type: "deal" }); continue; }
    const turnPid = E.waitingOn(G)[0], key = E.timerKey(G), aim = G.drop, top = E.topCard(G);
    let winner = null;
    for (const pid of shuffle(E.activeIds(G).filter(p => p !== turnPid))) {
      const h = G.hands[pid], m = h.filter(c => E.rankKey(c) === E.rankKey(top));
      if (!m.length || Math.random() < 0.3) continue;
      const before = JSON.stringify(G), hb = h.length, stock = G.stock.length + G.pile.length;
      let ok = true, msg = "";
      try { E.act(G, pid, { type: "snap", cards: m, drop: aim }); } catch (e) { ok = false; msg = e.message; }
      if (mode === "off") { if (ok) fail("snap accepted with it switched off"); st.snapOffRefused++; continue; }
      if (ok) {
        if (E.timerKey(G) !== key) fail("clock restarted"); if (E.waitingOn(G)[0] !== turnPid) fail("turn moved");
        if (G.last.kind === "snap") {
          if (winner) fail("second match went through"); winner = pid; st.matches++;
          if (!G.hands[pid].length) fail("matched away last card");
        } else if (G.last.kind === "penalty") {
          if (mode === "nopenalty") fail("penalty with penalty off");
          if (!winner && !G.matchLog[aim]) fail("penalty with no winner");
          if (h.length !== hb + (G.last.got ? 1 : 0)) fail("penalty didn't add a card");
          if (!m.every(c => h.includes(c))) fail("penalised player lost their match cards");
          st.penalties++; if (!winner) st.penaltyAfterTurnMatch++;
          // the same player again on the same drop: refused, no second penalty
          const b2 = JSON.stringify(G);
          try { E.act(G, pid, { type: "snap", cards: m, drop: aim }); fail("double penalty"); } catch (e) { if (e.message === "double penalty") throw e; }
          if (JSON.stringify(G) !== b2) fail("double attempt changed state"); st.doublePenaltyRefused++;
        } else fail("unexpected " + G.last.kind);
      } else {
        if (JSON.stringify(G) !== before) fail("refused match changed state: " + msg);
        if (msg.startsWith("Too slow")) { if (mode !== "nopenalty") fail("too slow refused while penalty on"); st.slowNoPenalty++; }
        else if (msg.includes("own drop")) st.ownDrop++;
        else if (msg.includes("at least one") || msg.includes("can't be matched")) { /* fine */ }
        else fail("unexpected refusal: " + msg);
      }
    }
    try { E.act(G, turnPid, { type: "snap", cards: G.hands[turnPid].slice(0, 1), drop: G.drop }); fail("turn player snapped"); } catch (e) { if (e.message === "turn player snapped") throw e; }
    const h = G.hands[turnPid], same = h.filter(c => E.rankKey(c) === E.rankKey(E.topCard(G))), hb = h.length;
    const a = winner && same.length && same.length < h.length ? { type: "turn", cards: same, draw: "stock" } : Math.random() < 0.6 ? E.botAction(G, turnPid) : { ...E.smartAction(G, turnPid), auto: false };
    const prevDrop = G.drop;
    E.act(G, turnPid, a);
    if (winner && a.cards === same && G.phase === "play") { if (G.last.match) fail("turn match on a matched drop skipped the draw"); if (G.hands[turnPid].length !== hb - same.length + 1) fail("no draw"); }
    // someone was a beat behind the turn player's match on the previous drop: they get the penalty too
    if (mode === "default" && G.phase === "play" && G.last?.kind === "turn" && G.last.match) {
      const late = E.activeIds(G).find(p => p !== G.last.pid && p !== E.waitingOn(G)[0] && G.hands[p].some(c => E.rankKey(c) === E.rankKey(G.last.cards[0])));
      if (late) { const hh = G.hands[late], mm = hh.filter(c => E.rankKey(c) === E.rankKey(G.last.cards[0])), b = hh.length;
        E.act(G, late, { type: "snap", cards: mm, drop: prevDrop });
        if (G.last.kind !== "penalty" || hh.length !== b + (G.last.got ? 1 : 0)) fail("late to a turn match: no penalty");
        st.penalties++; st.penaltyAfterTurnMatch++; }
    }
    if (++t > 30000) fail("no end");
  }
  st.games++;
}
console.log(st);
