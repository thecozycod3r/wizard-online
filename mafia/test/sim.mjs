// node mafia/test/sim.mjs [games] — random full games at every table size, checking the rules and that no phone learns a secret
import assert from "node:assert";
import * as E from "../engine.js";
import { ROLES, isMafia, lineup, mafiaCount } from "../roles.js";
const GAMES = +process.argv[2] || 2000, any = a => a[Math.floor(Math.random() * a.length)], wins = {};
const mk = n => Array.from({ length: n }, (_, i) => ({ id: "p" + i, name: "N" + i }));
const set = (G, roles) => { G.players.forEach((p, i) => { p.role = roles[i]; }); G.ready = []; return G; };
const toNight = G => { G.deadline = 0; E.act(G, "p0", { type: "timeup" }); if (G.phase !== "night") toNight(G); };
const pick = (G, i, t) => E.act(G, "p" + i, { type: "pick", target: t === null ? null : "p" + t });
const up = G => { G.deadline = 0; E.act(G, "p0", { type: "timeup" }); };
const R7 = ["mafia", "doctor", "police", "sniper", "civilian", "civilian", "civilian"];

{ // the three roles as Dhruv wrote them
  let G = set(E.newGame(mk(7)), R7); toNight(G);
  pick(G, 0, 4); pick(G, 1, 4); pick(G, 2, 0); pick(G, 3, null); pick(G, 4, 0); pick(G, 5, 0); pick(G, 6, 0);
  assert(G.phase === "dawn" && G.dawn.saved && !G.dawn.deaths.length, "doctor saves from the mafia");
  assert.deepEqual(E.viewFor(G, "p2").you.checks, [{ day: 1, target: "p0", mafia: true }]);
  toNight(G);
  assert.throws(() => pick(G, 1, 4), /last night/);
  pick(G, 1, 5); pick(G, 3, 5); pick(G, 0, 5); pick(G, 2, 4); for (const i of [4, 5, 6]) pick(G, i, 0);
  assert(!G.players[5].alive && G.players[5].out.by === "sniper", "the sniper's shot beats the doctor");
  assert(!G.players[3].alive && G.players[3].out.by === "guilt", "shooting a civilian kills the sniper too");
  assert.equal(E.viewFor(G, "p2").you.checks[1].mafia, false);
}
{ // a good shot: the sniper lives and has no second bullet
  const G = set(E.newGame(mk(9)), ["mafia", "mafia", "sniper", "doctor", "police", "civilian", "civilian", "civilian", "civilian"]); toNight(G);
  pick(G, 2, 0); pick(G, 0, 5); pick(G, 1, 5); pick(G, 3, 5); up(G);
  assert(!G.players[0].alive && G.players[2].alive); toNight(G); assert.equal(E.viewFor(G, "p2").night.duty, "hunch", "one shot only");
}
{ // sniper takes the last mafia: town wins at dawn
  const G = set(E.newGame(mk(7)), R7); toNight(G); pick(G, 3, 0); up(G); up(G);
  assert(G.phase === "gameOver" && G.result.side === "town");
}
{ // godfather fools the police; silencer mutes; mayor counts twice; jester wins alone and play goes on
  const G = set(E.newGame(mk(9)), ["godfather", "silencer", "police", "mayor", "jester", "civilian", "civilian", "civilian", "civilian"]); toNight(G);
  pick(G, 0, 8); pick(G, 1, 7); assert.equal(E.viewFor(G, "p0").night.done, false, "a split team isn't done"); pick(G, 1, 8);
  E.act(G, "p1", { type: "silence", target: "p5" }); pick(G, 2, 0); for (const i of [3, 4, 5, 6, 7, 8]) pick(G, i, 0);
  assert.equal(G.phase, "dawn"); assert.equal(G.checks.p2[0].mafia, false); up(G); assert.equal(G.phase, "day");
  assert.throws(() => E.act(G, "p5", { type: "callvote" }), /silenced/); up(G);
  assert.throws(() => E.act(G, "p5", { type: "vote", target: "p0" }), /silenced/);
  for (const [a, t] of [[3, "p4"], [0, "p6"], [1, "skip"], [2, "skip"], [4, "skip"], [6, "p4"]]) E.act(G, "p" + a, { type: "vote", target: t });
  E.act(G, "p7", { type: "vote", target: "p6" });
  assert.equal(G.verdict.counts.p4, 3); assert.equal(G.verdict.tie, true, "3 v 3 skips: nobody goes");
  toNight(G); up(G); if (G.phase === "dawn") up(G);
  if (G.phase === "day" && G.players[4].alive) { up(G); for (const p of G.players.filter(p => p.alive && p.id !== "p4" && p.id !== G.silenced)) { if (G.phase === "vote") E.act(G, p.id, { type: "vote", target: "p4" }); } if (G.phase === "vote") up(G); assert(G.jesterWon.includes("p4")); assert.equal(G.phase, "verdict"); }
}
function secrets(G) {     // nobody is told a role they shouldn't know, and nothing shows who is busy at night
  assert.deepEqual(E.waitingOn(G), []);
  for (const p of G.players) {
    const v = E.viewFor(G, p.id), raw = JSON.stringify(v);
    assert(v.waiting.every(x => x === p.id)); if (G.phase === "gameOver") continue;
    assert(v.log === null && v.result === null);
    if (!p.alive) continue;
    for (const q of v.players) { if (!q.role || q.id === p.id) continue; const o = G.players.find(x => x.id === q.id);
      assert((isMafia(p.role) && isMafia(o.role)) || (!o.alive && (G.settings.reveal || G.jesterWon.includes(o.id))), "role leak"); }
    if (G.phase === "night") { assert(v.last.kind === "night" && v.dawn === null); if (!isMafia(p.role)) assert(!v.night.team && !raw.includes('"team"')); }
    assert(!raw.includes('"by":'), "cause of death or saver leaked");
  }
}
for (let g = 0; g < GAMES; g++) {
  const n = 5 + g % 16, s = { mafia: any([0, 0, 1, 2, 3, 4, 5, 6]), reveal: any([0, 1]) };
  for (const k of ["doctor", "police", "sniper"]) s[k] = any([0, 1, 1, 1]);
  for (const k of ["godfather", "silencer", "mayor", "jester"]) s[k] = any([0, 1]);
  assert.equal(lineup(n, s).length, n); assert.equal(lineup(n, s).filter(isMafia).length, mafiaCount(n, s));
  assert(mafiaCount(n, s) < n / 2);
  const G = E.newGame(mk(n), s); let steps = 0; const bots = g % 3 === 0 ? ["p1", "p2"] : [];
  while (G.phase !== "gameOver") {
    assert(++steps < 4000, "stalled " + G.phase); if (steps % 5 === 0) secrets(G);
    const bot = E.botMovers(G, bots)[0]; if (bot && Math.random() < .5) { E.act(G, bot, E.botAction(G, bot)); continue; }
    const p = any(G.players), v = E.viewFor(G, p.id);
    if (Math.random() < .04) { G.deadline = 0; E.act(G, p.id, { type: "timeup" }); continue; }
    assert.throws(() => E.act(G, p.id, { type: "timeup" })); if (!p.alive && G.phase !== "deal") { assert.throws(() => E.act(G, p.id, { type: "vote", target: "skip" })); if (Math.random() < .9) continue; G.deadline = 0; E.act(G, p.id, { type: "timeup" }); continue; }
    if (G.phase === "deal") E.act(G, p.id, { type: "ready" });
    else if (G.phase === "night") {
      if (v.night.duty === "kill" ? !v.night.done : v.night.pick === undefined) E.act(G, p.id, { type: "pick", target: v.night.duty === "shoot" && Math.random() < .7 ? null : any(v.night.can) });
      if (G.phase === "night" && p.role === "silencer" && !(p.id in G.N.silence)) E.act(G, p.id, { type: "silence", target: any([null, ...v.night.can]) });
    } else if (G.phase === "day" && p.id !== G.silenced) E.act(G, p.id, { type: "callvote" });
    else if (G.phase === "vote" && p.id !== G.silenced) E.act(G, p.id, { type: "vote", target: any(["skip", ...G.players.filter(q => q.alive && q.id !== p.id).map(q => q.id)]) });
  }
  secrets(G);
  const a = G.players.filter(p => p.alive), m = a.filter(p => isMafia(p.role)).length;
  assert(G.result.side === "town" ? m === 0 : m >= a.length - m);
  const rs = new Set(G.players.map(p => JSON.stringify(E.viewFor(G, p.id).result))); assert.equal(rs.size, 1);
  wins[G.result.side] = (wins[G.result.side] || 0) + 1;
}
console.log(`${GAMES} games ok (5-20 players), random play:`, wins);
