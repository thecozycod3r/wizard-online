// The referee's table, driven in-process for every game: someone leaves, the rest vote, the right thing happens, the game is
// finished and its result is remembered once.   node shared/test/table.mjs [game,game]
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { GAMES } from "../games.js";
import { createTable } from "../../server/table.js";
import { openResults } from "../../server/results.js";
const ONLY = process.argv[2]?.split(","), FOLDER = { unoflip: "uno", nomercy: "uno" };
const SET = { unoflip: { variant: "flip", target: 200 }, nomercy: { variant: "mercy" }, wizard: { rounds: 3 }, nimmt: { target: 40 }, show: { target: 50 }, spyfall: { rounds: 2 }, skullking: { rounds: 4 }, lodestone: { target: 15 }, coup: { factions: "off" } };
let bad = 0; const pick = a => a[Math.floor(Math.random() * a.length)];
const realNow = Date.now; let skew = 0; Date.now = () => realNow() + skew;
for (const g of GAMES) {
  if (ONLY && !ONLY.includes(g.path)) continue;
  const dir = new URL(`../../${FOLDER[g.path] || g.path}/`, import.meta.url), E = await import(dir + "engine.js");
  const settings = { ...(SET[g.path] || {}) };
  if (g.path === "cah") { const d = JSON.parse(fs.readFileSync(new URL("catalog.json", dir))); E.setCatalog(d); Object.assign(settings, { packs: d.packs.slice(0, 3).map(p => p.id), target: 4 }); }
  const data = fs.mkdtempSync(path.join(os.tmpdir(), "tn-")), results = openResults(data), fails = [];
  const ok = (n, c, d = "") => { if (!c) fails.push(`${n} ${d}`); };
  const cfg = { min: g.min, max: g.max, hostOnly: [], defaults: settings };
  const mk = () => createTable({ code: "TEST", game: g.path, engine: E, cfg, timers: () => null, results });
  let t = mk(); const T0 = t.T;
  const conn = i => ({ uid: "u" + i, last: null, left: false, alive: true, budget: 1e9, ws: { readyState: 1, OPEN: 1, bufferedAmount: 0, send(s) { const m = JSON.parse(s); if (m.t === "state") c[i].last = m.st; else if (m.t === "err") c[i].err = m.msg; } } });
  const n = Math.min(g.max, Math.max(g.min + 1, 4)), c = []; for (let i = 0; i < n; i++) { c.push(conn(i)); t.attach(c[i]); t.hello(c[i], "P" + i); }
  let kind = "?";
  try {
    Object.assign(t.T.settings, settings); t.start(c[0]);
    ok("started", t.T.G, c[0].err); if (!t.T.G) throw Error("no game: " + c[0].err);
    const victim = c[1], vid = victim.pid;
    ok("can't vote out someone who's here", (t.voteOut(c[0], vid, true), !t.T.votes[vid]));
    t.leave(victim);
    const a = c[0].last.away; kind = a[0]?.kind; ok("bar shows who left", a.length === 1 && a[0].id === vid && a[0].left, JSON.stringify(a));
    const others = c.filter(x => x !== victim), need = a[0].need;
    ok("needs more than half", need === Math.floor(others.length / 2) + 1, need);
    for (let i = 0; i < need - 1; i++) t.voteOut(others[i], vid, true);
    ok("not out before enough votes", c[0].last.away[0]?.yes.length === need - 1);
    t.voteOut(others[0], vid, false); ok("a vote can be taken back", c[0].last.away[0]?.yes.length === Math.max(0, need - 2)); t.voteOut(others[0], vid, true);
    t.voteOut(others[need - 1], vid, true);
    ok("out after the last vote", !c[0].last.away.length, JSON.stringify(c[0].last.away) + c[0].last.note?.msg);
    if (kind === "remove" || kind === "freeze") {
      t.rejoin(victim, "P1"); ok("voted-out player is told, has no seat", victim.last.out === true && !victim.pid, JSON.stringify([victim.last.out, victim.pid]));
      ok("not listed as a table to go back to", t.seatFor("u1") === null);
      ok("host is someone still playing", others.some(x => x.pid === t.T.hostPid));
    }
    // a restart in the middle (server deploy) keeps all of it
    if (t.T.G) { const s = JSON.parse(JSON.stringify(t.save())), old = t; old.stop?.(); t = mk(); t.restore(s); for (const x of c) { x.pid = null; t.attach(x); if (!x.left) t.hello(x, x.uid); } }
    if (t.T.G) {
      const G = () => t.T.G; let k = 0, same = 0, seq = -1;
      while (G() && G().phase !== "gameOver" && k++ < 9000) {
        const w = E.waitingOn(G()), live = c.filter(x => x.pid); let p = pick(w.length ? w : live.map(x => x.pid)), act = null;
        const ids = G().players.map(x => x.id);
        if (g.path === "codenames" && G().phase === "setup") { const tt = ["red", "blue"].find(q => live.filter(x => G().team[x.pid] === q).length < 2); act = E.ready(G()) ? { type: "begin" } : tt ? { type: "team", team: tt } : { type: "spymaster" }; if (tt) p = live.find(x => G().team[x.pid] !== tt).pid; }
        else if (g.path === "codenames" && G().phase === "guess") act = { type: "guess", i: pick(G().open.map((o, i) => o ? -1 : i).filter(i => i >= 0)) };
        else if (g.path === "katootsie") act = G().phase === "ready" ? { type: "reveal" } : G().phase === "scored" ? { type: "next" } : G().phase === "race" ? { type: "claim", answer: G().letter + "abc" + k } : { type: "judge", accept: true };
        else if (g.path === "mafia" && G().phase !== "gameOver") act = G().phase === "night" ? { type: "pick", target: pick(live).pid } : G().phase === "vote" ? { type: "vote", target: pick(live).pid } : G().phase === "deal" ? { type: "ready" } : { type: "callvote" };
        else if (g.path === "spyfall" && G().phase === "vote") act = { type: "vote", yes: true };
        else if (w.length) act = t.T.out.includes(p) ? E.idleAction(G(), p) : (E.botAction ? E.botAction(G(), p, []) : (E.smartAction || E.autoAction)(G(), p)) || E.autoAction?.(G(), p);
        const pa = g.path === "wizard" ? (G().phase === "trickShow" ? { ms: 1, action: { type: "resolve" } } : G().phase === "roundEnd" ? { ms: 1, action: { type: "nextRound" } } : null) : E.pause?.(G());
        const x = live.find(x => x.pid === p) || { pid: p, uid: "bot" };
        if (act) t.act(x, act);
        if (G().seq === seq && pa) { skew += pa.ms + 300; t.act(live[0], pa.action); }
        if (G().seq === seq) { if (++same > 500) throw Error(`stuck in ${G().phase}`); } else { same = 0; seq = G().seq; }
      }
      if (G()?.phase !== "gameOver") { if (!["risk", "coup", "catan"].includes(g.path)) ok("finished", false, G()?.phase); }
      else {
        t.tick?.(Date.now(), 5); const lines = fs.readFileSync(path.join(data, "games.jsonl"), "utf8").trim().split("\n").map(JSON.parse), end = lines.filter(l => l.t === "end");
        ok("result saved once", end.length === 1, end.length);
        const e = end[0], won = e.players.filter(p => p.won);
        if (g.path !== "kingscup") ok("someone won", won.length > 0, JSON.stringify(e));
        ok("the voted-out player didn't win", !e.players.some(p => p.uid === "u1" && (p.won || (!p.left && kind !== "restart"))));
        const st = results.statsFor("u0", Date.now()); ok("scores show it", st.played === 1 && st.session?.games.length === 1 && !JSON.stringify(st).match(/"u\d/), JSON.stringify(st));
        ok("reopened file gives the same scores", JSON.stringify(openResults(data).statsFor("u0", Date.now())) === JSON.stringify(st));
        if (kind !== "restart") { t.back(c.find(x => x.pid === t.T.hostPid)); ok("score still there in the lobby", c.find(x => x.pid === t.T.hostPid).last.night?.games.length === 1);
          t.endNight(victim); ok("only the host ends the session", !t.T.tally); t.endNight(c.find(x => x.pid === t.T.hostPid)); ok("everyone gets the final tally", c.filter(x => x.pid).every(x => x.last.tally?.ended && x.last.night === null));
          ok("back in for the next game", victim.pid === vid && !victim.last.out && t.T.players.length === n, `${victim.pid} ${t.T.players.length}`); }
      }
    } else ok("only ends when too few are left", kind === "end");
  } catch (e) { fails.push(e.stack.split("\n").slice(0, 3).join(" | ")); }
  t.stop?.(); if (fails.length) bad++;
  console.log(`${fails.length ? "FAIL" : "PASS"} ${g.path.padEnd(11)} ${kind}`); fails.forEach(f => console.log("     " + f.slice(0, 400)));
}
process.exit(bad ? 1 : 0);
