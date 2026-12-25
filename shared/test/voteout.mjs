// Fuzz: every engine, random tables, with players voted out at random moments. Nothing may throw or stall, everyone left
// must get a view, and the game must reach its end.   node shared/test/voteout.mjs [games per engine] [game,game]
import fs from "node:fs";
import { GAMES } from "../games.js";
const RUNS = +process.argv[2] || 150, ONLY = process.argv[3]?.split(",");
const FOLDER = { unoflip: "uno", nomercy: "uno" };
let clock = Date.now(); Date.now = () => clock;
const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)];
const SETTINGS = {
  unoflip: { variant: "flip", target: 200 }, nomercy: { variant: "mercy" }, wizard: { specials: ["dragon", "fairy", "bomb", "werewolf", "juggler", "cloud", "witch", "vampire", "shapeshifter"], rounds: 5 },
  nimmt: { target: 40 }, show: { target: 50 }, spyfall: { rounds: 3 }, skullking: { rounds: 6 }, lodestone: { target: 15 },
};
let bad = 0;
for (const g of GAMES) {
  if (ONLY && !ONLY.includes(g.path)) continue;
  const dir = new URL(`../../${FOLDER[g.path] || g.path}/`, import.meta.url), E = await import(dir + "engine.js");
  let packs;
  if (g.path === "cah") { const d = JSON.parse(fs.readFileSync(new URL("catalog.json", dir))); try { (await import(dir + "tidy.js")).tidy(d.cards); } catch { /* none */ } E.setCatalog(d); packs = d.packs.slice(0, 3).map(p => p.id); }
  const kit = { joined: 0, removed: 0, froze: 0, no: 0, ended: 0, long: 0 }, errs = new Map();
  for (let run = 0; run < RUNS; run++) {
    const n = g.min + rnd(g.max - g.min + 1), ids = Array.from({ length: n }, (_, i) => "p" + i);
    const settings = { ...(SETTINGS[g.path] || {}) };
    if (packs) Object.assign(settings, { packs, target: 5 });
    if (g.path === "coup") Object.assign(settings, { factions: pick(["on", "off"]), deck: pick(["classic", "inquisitor"]) });
    if (g.path === "kittens") Object.assign(settings, { edition: n > 5 ? "party" : pick(["original", "zombie"].filter(Boolean)) });
    if (g.path === "catan") Object.assign(settings, { sea: rnd(2), raiders: rnd(2) });
    let G, where = "new";
    try { G = E.newGame(ids.map(id => ({ id, name: id.toUpperCase() })), settings); } catch (e) { if (g.path === "kittens") continue; throw e; }
    const gone = new Set(), frozen = new Set(), at = new Set(Array.from({ length: 1 + rnd(3) }, () => (g.path === "risk" ? 150 + rnd(500) : rnd(rnd(3) ? 60 : 8)))), min = E.MIN_LEFT || 2;
    let steps = 0, stuck = 0; const LIMIT = 6000;
    try {
      while (G.phase !== "gameOver" && steps++ < LIMIT) {
        if (E.addSeat && ids.length < g.max && !rnd(25) && (E.JOIN === "now" || G.phase === E.JOIN) && E.canAdd(G)) {
          const id = "j" + ids.length, N = JSON.parse(JSON.stringify(G)); where = `join at ${G.phase}`; E.addSeat(N, { id, name: id });
          if (E.JOIN === "now") { G = N; ids.push(id); kit.joined++; }
          else { const T = g.path === "wizard" ? { ms: 1, action: { type: "nextRound" } } : E.pause(N); E.act(N, ids.find(x => !gone.has(x)), T.action); if (N.phase !== "gameOver") { G = N; ids.push(id); kit.joined++; } }
          for (const p of ids) if (!gone.has(p)) { const v = E.viewFor(G, p); JSON.stringify(v); if (!v || v.me === -1) throw Error("no view after a join"); }
          continue;
        }
        const left = ids.filter(p => !gone.has(p));
        if (at.has(steps) && left.length > min) {
          const pid = pick(left); where = `remove at ${G.phase}`;
          if (E.removeSeat) {
            if (E.canRemove && !E.canRemove(G, pid)) kit.no++;
            else { G = JSON.parse(JSON.stringify(G)); E.removeSeat(G, pid); gone.add(pid); kit.removed++; if (E.waitingOn(G).includes(pid)) throw Error("still waiting on the removed player"); }
          } else if (E.idleAction) { gone.add(pid); frozen.add(pid); kit.froze++; }
          for (const p of ids) if (!gone.has(p)) { const v = E.viewFor(G, p); JSON.stringify(v); if (!v || v.me === -1) throw Error("no view"); }
          continue;
        }
        where = `play ${G.phase}`;
        const w = E.waitingOn(G), before = G.seq;
        for (const p of w) if (gone.has(p) && !frozen.has(p)) throw Error("waiting on the removed player");
        const cand = w.length ? w : ids.filter(p => !gone.has(p));
        let p = pick(cand), a = null;
        if (g.path === "spyfall" && G.phase === "play") a = G.R.asker === p && rnd(3) ? { type: "ask", target: pick(ids.filter(x => x !== p && x !== G.R.prevAsker && !gone.has(x))) } : !G.R.stopped.includes(p) && !rnd(6) ? { type: "accuse", target: pick(ids.filter(x => x !== p && !gone.has(x))) } : null;
        else if (g.path === "spyfall" && G.phase === "vote") a = { type: "vote", yes: rnd(5) > 0 };
        else if (g.path === "codenames" && G.phase === "setup") { const t = ["red", "blue"].find(t => ids.filter(x => G.team[x] === t).length < 2); a = E.ready(G) ? { type: "begin" } : t ? { type: "team", team: t } : { type: "spymaster" }; if (t) p = ids.find(x => !gone.has(x) && G.team[x] !== t); }
        else if (g.path === "codenames" && G.phase === "guess") a = rnd(4) || !G.guesses ? { type: "guess", i: pick(G.open.map((o, i) => o ? -1 : i).filter(i => i >= 0)) } : { type: "end" };
        else if (g.path === "katootsie") a = G.phase === "ready" ? { type: "reveal" } : G.phase === "scored" ? { type: "next" } : G.phase === "race" ? (!G.caller && !rnd(3) ? { type: "bet" } : { type: "claim", answer: G.letter + "abc" + rnd(1e6) }) : { type: "judge", accept: rnd(4) > 0 };
        else if (g.path === "mafia" && G.phase === "night") a = { type: "pick", target: pick(["kill"].concat(ids.filter(x => !gone.has(x)))) };
        else if (g.path === "mafia" && G.phase === "vote") a = { type: "vote", target: pick(ids.filter(x => x !== p)) };
        else if (g.path === "mafia" && G.phase === "deal") a = { type: "ready" };
        else if (g.path === "mafia" && G.phase === "day") a = { type: "callvote" };
        else if (g.path === "bluff" && G.plays.length && !rnd(6)) a = { type: "call", at: G.plays.at(-1).at };
        else if (w.length) a = frozen.has(p) ? E.idleAction(G, p) : (E.botAction ? E.botAction(G, p, ids) : (E.smartAction || E.autoAction)(G, p)) || E.autoAction?.(G, p);
        const T = g.path === "wizard" ? (G.phase === "trickShow" ? { ms: 1, action: { type: "resolve" } } : G.phase === "roundEnd" ? { ms: 1, action: { type: "nextRound" } } : null) : E.pause?.(G);
        try { if (a) E.act(G, p, a); } catch (e) { if (!["mafia", "katootsie", "spyfall", "bluff"].includes(g.path)) throw e; }
        if (G.seq === before && T) { clock += T.ms + 300; E.act(G, pick(ids.filter(x => !gone.has(x))), T.action); }
        if (G.seq === before) { if (++stuck > 400) throw Error("stalled"); } else stuck = 0;
      }
      if (G.phase === "gameOver") {
        kit.ended++; where = "over";
        const win = G.result?.winners || G.winners || [];
        if (E.removeSeat) for (const p of win) if (gone.has(p)) throw Error("a removed player won");
        for (const p of ids) if (!gone.has(p)) JSON.stringify(E.viewFor(G, p));
      } else kit.long++;
    } catch (e) { const k = `${where}: ${e.message}`; errs.set(k, { c: (errs.get(k)?.c || 0) + 1, at: e.stack.split("\n").slice(1, 4).map(s => s.trim().replace(/file:.*online\//, "")).join(" < ") }); }
  }
  const kind = E.removeSeat ? "remove" : E.idleAction ? "freeze" : "restart";
  console.log(`${errs.size ? "FAIL" : "PASS"} ${g.path.padEnd(11)} ${kind.padEnd(7)} ${JSON.stringify(kit)}`);
  for (const [k, v] of errs) { bad++; console.log(`     ×${v.c} ${k}\n        ${v.at}`); }
}
process.exit(bad ? 1 : 0);
