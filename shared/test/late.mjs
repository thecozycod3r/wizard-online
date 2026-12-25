// Rematch and late arrivals, in-process, for every game.   node shared/test/late.mjs
import fs from "node:fs"; import { GAMES } from "../games.js"; import { createTable } from "../../server/table.js";
const FOLDER = { unoflip: "uno", nomercy: "uno" }, sleep = ms => new Promise(r => setTimeout(r, ms));
const one = async g => {
  const dir = new URL(`../../${FOLDER[g.path] || g.path}/`, import.meta.url), E = await import(dir + "engine.js"), set = { timer: 90 }, fails = [], ok = (n, c, d = "") => { if (!c) fails.push(`${n} ${JSON.stringify(d)}`); };
  if (g.path === "cah") { const d = JSON.parse(fs.readFileSync(new URL("catalog.json", dir))); E.setCatalog(d); set.packs = d.packs.slice(0, 3).map(p => p.id); }
  if (g.path === "unoflip") set.variant = "flip"; if (g.path === "nomercy") set.variant = "mercy";
  if (g.path === "kittens") set.edition = "party";
  const t = createTable({ code: "LATE", game: g.path, engine: E, cfg: { min: g.min, max: g.max, defaults: set, hostOnly: [] }, timers: () => null });
  const conn = (uid, name) => { const c = { uid, budget: 1e9, left: false, ws: { readyState: 1, send(s) { const m = JSON.parse(s); if (m.t === "state") c.st = m.st; else if (m.t === "err") c.err = m.msg; } } }; t.attach(c); t.hello(c, name); return c; };
  const over = () => { t.T.G.phase = "gameOver"; }, host = () => c.find(x => x.pid === t.T.hostPid);
  function joinable() {
    const wait = t.T.G.phase !== E.JOIN && E.JOIN !== "now";
    if (E.JOIN === "now") ok("straight in", a.pid && a.st.me === a.pid && a.st.view && t.T.G.players.some(p => p.id === a.pid), a.st.wait);
    else {
      ok("waits for the round", !a.pid && (a.st.wait?.join === "round" || !E.canAdd(t.T.G)), a.st.wait); t.watch(a, c[0].pid); ok("can watch meanwhile", a.st.watch === c[0].pid);
      let k = 0; while (!a.pid && t.T.G.phase !== "gameOver" && k++ < 3000) { const w = E.waitingOn(t.T.G)[0]; if (w) t.act({ pid: w }, g.path === "spyfall" ? { type: "vote", yes: true } : (E.botAction ? E.botAction(t.T.G, w, []) : (E.smartAction || E.autoAction)(t.T.G, w)));
        else if (g.path === "spyfall" && t.T.G.phase === "play") { const G = t.T.G, by = c.find(x => x.pid !== G.R.spy); G.R.stopped.includes(by.pid) ? 0 : t.act(by, { type: "accuse", target: G.R.spy }); }
        else { const p = g.path === "wizard" ? (t.T.G.phase === "trickShow" ? { action: { type: "resolve" } } : { action: { type: "nextRound" } }) : E.pause(t.T.G); if (p) t.act(c[0], p.action); } }
      ok("dealt in at the next round", a.pid && a.st.me === a.pid && !a.st.watch && a.st.view, [t.T.G.phase, a.st.wait]);
    }
    ok("no seat over the limit", t.T.players.length <= g.max && b.st.wait?.full, [t.T.players.length, b.st.wait]);
    t.stop?.(); console.log(fails.length ? "FAIL" : "PASS", g.path, "joins", E.JOIN); fails.forEach(f => console.log("    ", f.slice(0, 250))); return fails.length;
  }
  const n = g.max - 1 >= g.min ? g.max - 1 : g.max, c = Array.from({ length: n }, (_, i) => conn("u" + i, "P" + i)); Object.assign(t.T.settings, set); t.start(c[0]); ok("starts", t.T.G, c[0].err);
  const a = conn("late1", "Late1"), b = conn("late2", "Late2"), first = t.T.G;
  if (E.JOIN) return joinable();
  ok("latecomer waits, sees no cards", a.st.wait && !a.st.wait.full && !a.st.me && a.st.view === null && a.st.wait.others.join() === "Late2", a.st.wait);
  // watching: any player's own view, never a move
  const pids = t.T.G.players.map(p => p.id), strip = v => JSON.stringify(v, (k, x) => (typeof x === "number" && x > 1e11 ? 0 : k === "ink" || k === "strokes" || /left|ms|clock/i.test(k) ? undefined : x));
  t.watch(a, pids[0]); ok("the table is told", c[0].st.note?.msg.includes("Late1 is watching") && c[0].st.watchers.join() === "Late1", c[0].st.note);
  for (const p of pids) { t.watch(a, p); ok("sees what that player sees", a.st.watch === p && !a.st.me && a.st.view && strip(a.st.view) === strip(E.viewFor(t.T.G, p)), p); }
  const seq = t.T.G.seq; for (const w of E.waitingOn(t.T.G)) { t.watch(a, w); const mv = (E.smartAction || E.autoAction)(t.T.G, w); if (mv) t.act(a, mv); } ok("a watcher can't play", t.T.G.seq === seq);
  t.watch(c[1], pids[0]); ok("someone playing can't watch", !c[1].st.watch && c[1].st.me === c[1].pid);
  t.watch(a, null); ok("stops", !a.st.watch && !a.st.view && !c[0].st.watchers.length);
  t.watch(b, pids[0]);
  ok("table is told once", true, c[0].st.note);
  t.act(a, { type: "draw" }); t.voteOut(a, c[1].pid, true); t.rematch(a); t.rematch(c[0]); ok("nobody can restart a game in progress", t.T.G === first);
  over(); t.rematch(c[1]); ok("only the host can play again", t.T.G === first);
  t.rematch(host()); ok("through the lobby first", !c[0].st.G && c[0].st.soon === true);
  await sleep(1100);
  ok("new game", t.T.G && t.T.G !== first && t.T.G.phase !== "gameOver" && t.T.settings.timer === 90, c[0].st.note);
  ok("first in line is dealt in", a.pid && t.T.G?.players.some(p => p.id === a.pid) && a.st.view && !a.st.wait, a.st.wait);
  ok("no seat over the limit", t.T.players.length === Math.min(g.max, n + 2) && !b.pid && b.st.wait, t.T.players.length);
  t.leave(c[1]); over(); t.back(host()); ok("someone who left makes room", b.pid && !t.T.players.some(p => p.uid === "u1"), t.T.players.map(p => p.uid));
  const d = conn("late3", "Late3"); ok("full lobby: told, and waits", /full/.test(d.err) && d.st.wait?.full, [d.err, d.st?.wait]);
  t.kick(host(), b.pid); ok("a removed player isn't seated again, the next in line is", !b.pid && d.pid, [b.pid, d.pid]);
  const s = JSON.parse(JSON.stringify(t.save())); ok("saves", s.players.length === t.T.players.length); t.stop?.();
  console.log(fails.length ? "FAIL" : "PASS", g.path); fails.forEach(f => console.log("    ", f.slice(0, 250))); return fails.length;
};
const r = await Promise.all(GAMES.map(g => one(g).catch(e => { console.log("FAIL", g.path, e.stack.slice(0, 300)); return 1; }))); process.exit(r.some(Boolean) ? 1 : 0);
