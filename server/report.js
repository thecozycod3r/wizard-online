// Which games get finished?   node report.js [games.jsonl]     (on the box: /var/lib/table-ref/games.jsonl)
import fs from "node:fs";
const file = process.argv[2] || "/var/lib/table-ref/games.jsonl", by = new Map();
const last = new Map();     // game id → its latest line
if (fs.existsSync(file)) for (const l of fs.readFileSync(file, "utf8").split("\n")) { if (!l) continue; try { const r = JSON.parse(l); if (r.t !== "over") last.set(r.id, { ...last.get(r.id), ...r }); } catch { /* skip */ } }
for (const r of last.values()) {
  const g = by.get(r.game) || { started: 0, finished: 0, stopped: 0, quiet: 0, playing: 0, mins: [], quit: {} }; by.set(r.game, g);
  g.started++;
  if (r.t === "end") { g.finished++; if (r.mins != null) g.mins.push(r.mins); }
  else if (r.t === "quit") { g.stopped++; g.quit[r.why] = (g.quit[r.why] || 0) + 1; }
  else if (Date.now() - r.at > 6 * 36e5) g.quiet++; else g.playing++;
}
const med = a => (a.length ? a.sort((x, y) => x - y)[Math.floor(a.length / 2)] : "-");
const rows = [...by].map(([game, g]) => ({ game, started: g.started, finished: g.finished, "finished %": g.started - g.playing ? Math.round(100 * g.finished / (g.started - g.playing)) : "-", "stopped early": g.stopped, "went quiet": g.quiet, "median min": med(g.mins) }))
  .sort((a, b) => b.started - a.started);
if (rows.length) console.table(rows); else console.log("No games recorded yet.");
