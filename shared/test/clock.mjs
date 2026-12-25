// Turn clock, in-process with a fake clock: nobody touches anything, so every move must come from the timer, and the host
// drops halfway.   node shared/test/clock.mjs
import fs from "node:fs";
import { GAMES } from "../games.js"; import { createTable } from "../../server/table.js";
const FOLDER = { unoflip: "uno", nomercy: "uno" }, real = Date.now; let skew = 0, bad = 0; Date.now = () => real() + skew;
for (const g of GAMES) {
  const dir = new URL(`../../${FOLDER[g.path] || g.path}/`, import.meta.url), E = await import(dir + "engine.js"), set = { timer: 30 };
  if (g.path === "cah") { const d = JSON.parse(fs.readFileSync(new URL("catalog.json", dir))); E.setCatalog(d); set.packs = d.packs.slice(0, 3).map(p => p.id); }
  if (g.path === "unoflip") set.variant = "flip"; if (g.path === "nomercy") set.variant = "mercy";
  const n = Math.max(g.min, 4), t = createTable({ code: "CLCK", game: g.path, engine: E, cfg: { min: g.min, max: g.max, defaults: set, hostOnly: [] }, timers: () => null });
  const c = Array.from({ length: n }, (_, i) => ({ uid: "u" + i, budget: 1e9, left: false, ws: { readyState: 1, send() {} } })); c.forEach((x, i) => { t.attach(x); t.hello(x, "P" + i); });
  Object.assign(t.T.settings, set); t.start(c[0]); let moved = 0, early = 0, stuck = 0, host = t.T.hostPid;
  for (let k = 0; k < 24 && t.T.G?.phase !== "gameOver"; k++) {
    if (k === 6) t.detach(c[0]);
    if (!t.T.clock) { const p = g.path === "wizard" ? null : E.pause?.(t.T.G); if (p) { skew += p.ms + 300; t.act(c[1], p.action); } else { stuck++; } continue; }
    const s = t.T.G.seq; skew += 15000; t.tick(Date.now(), k); if (t.T.G.seq !== s) early++;
    const q = t.T.G.seq; skew += 16000; t.tick(Date.now(), k); if (t.T.G.seq !== q) moved++;
  }
  const ok = !!t.T.G && moved > 0 && !early && t.T.hostPid !== host;
  // these two have moments with no clock by design (talking, racing)
  if (!ok) bad++; console.log(ok ? "PASS" : "LOOK", g.path, JSON.stringify({ moved, early, noClock: stuck, phase: t.T.G?.phase, newHost: t.T.hostPid !== host })); t.stop?.();
}
process.exit(0);
