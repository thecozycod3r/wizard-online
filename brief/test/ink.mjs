// node brief/test/ink.mjs — the "only new ink" updates rebuild exactly the board a full update shows (undo, clear, rejoin, new turns)
import assert from "node:assert";
import { createTable } from "../../server/table.js";
import * as E from "../engine.js";
const t = createTable({ code: "GTST", game: "brief", engine: E, cfg: { min: 4, max: 20, hostOnly: [], defaults: {} }, timers: () => null });
const mk = (uid, lite) => { const c = { uid, pid: null, lite, ink: null, n: 0, small: 0, ws: { readyState: 1, send: raw => { const m = JSON.parse(raw); if (m.t !== "state") return; const v = m.st.view; c.n++; c.small += raw.length;
  if (v?.ink) { const d = v.ink, b = (d.full ? [] : c.board).slice(0, d.len); for (const [i, f, s] of d.up) b[i] = f ? { ...s, p: b[i].p.concat(s.p) } : s; c.board = b; } else if (v) c.board = v.strokes; c.v = v; } } }; t.attach(c); return c; };
const cs = ["a", "b", "c", "d"].map((u, i) => mk(u, i > 0)); cs.forEach((c, i) => t.hello(c, "P" + i)); t.start(cs[0]);
cs.forEach((c, i) => t.act(c, { type: "team", team: i % 2 ? "sales" : "meta" })); t.act(cs[0], { type: "begin" });
const R = n => Math.floor(Math.random() * n); let turns = 0, id = 0;
for (let k = 0; k < 6000 && cs[0].v.phase !== "gameOver"; k++) {
  const v = cs[0].v, d = cs.find(c => c.pid === v.cur?.drawer);
  if (v.phase === "pick") { t.act(d, { type: "deck", deck: "jargon" }); turns++; id = 0; }
  else if (v.phase === "draw") { const r = Math.random(); t.act(d, r < .9 ? { type: "ink", id: r < .2 ? ++id : id, c: 0, w: 1, p: Array.from({ length: 2 * (1 + R(12)) }, () => R(1000)) } : r < .95 ? { type: "undo" } : r < .97 ? { type: "clear" } : r < .973 ? { type: "skip" } : { type: "ink", id, c: 1, w: 0, p: [1, 2] }); }
  else { t.T.G.deadline = 0; const p = E.pause(t.T.G); if (p) { for (const key of ["stealEnds", "revealEnds", "until", "end"]) if (key in t.T.G) t.T.G[key] = 0; const real = Date.now; Date.now = () => real() + 60000; try { E.act(t.T.G, d?.pid || cs[0].pid, p.action); } finally { Date.now = real; } t.tick(real(), 5); } }
  if (R(60) === 0) { const c = cs[1 + R(3)]; c.ink = null; t.hello(c, "x"); }       // a phone reloads
  for (const c of cs.slice(1)) assert.deepEqual(c.board, cs[0].board);
}
console.log(`ink updates match full updates over ${turns} turns; bytes full ${cs[0].small} vs trimmed ${cs[1].small}`);
process.exit(0);
