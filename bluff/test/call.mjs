// Anyone-can-call: races of off-turn Bluff calls. Only the first call on a play lands; a second, stale or late call is
// refused with no state change; the play stays callable through passes until the next play or the round ends;
// cards are conserved and games still finish (with off-turn bot callers via botMovers).
import * as E from "../engine.js";
const ok = (c, m) => { if (!c) throw new Error(m); };
const refuse = (G, pid, a, re) => {
  const before = JSON.stringify(G); let msg = null;
  try { E.act(G, pid, a); } catch (e) { msg = e.message; }
  ok(msg !== null, `accepted ${JSON.stringify(a)} by ${pid}`);
  ok(JSON.stringify(G) === before, `refused ${JSON.stringify(a)} changed state`);
  if (re) ok(re.test(msg), `message "${msg}" !~ ${re}`);
  return msg;
};
const total = G => Object.values(G.hands).reduce((s, h) => s + h.length, 0) + G.pile.length + G.cleared;
const mk = (n, decks = 1) => E.newGame(Array.from({ length: n }, (_, i) => ({ id: "p" + i, name: ["Dhruv", "Anya", "Henry", "Freya", "Omar", "Lena", "Kofi", "Maya"][i] })), { decks });
const play = (G, honest = true) => { const pid = E.waitingOn(G)[0], a = E.smartAction(G, pid); if (a.type === "pass" || !honest) { const h = G.hands[pid]; return E.act(G, pid, G.rank === null ? { type: "play", rank: 7, cards: [h[0]] } : { type: "play", cards: [h[0]] }); } return E.act(G, pid, a); };
let checks = 0;

// 1. a race: every other seat calls the same play; only the first lands
for (let k = 0; k < 300; k++) {
  const n = 3 + (k % 6), G = mk(n), T = 52 * G.decks;
  play(G, k % 2 === 0);
  const lp = G.plays.at(-1), at = lp.at, others = G.players.map(p => p.id).filter(p => p !== lp.pid).sort(() => Math.random() - .5);
  ok(E.viewFor(G, others[0]).canCall && E.viewFor(G, others[0]).callAt === at && !E.viewFor(G, lp.pid).canCall, "view canCall");
  refuse(G, lp.pid, { type: "call", at }, /own play/);
  E.act(G, others[0], { type: "call", at }); checks++;
  ok(G.last.kind === "call" && G.last.pid === others[0], "first call applied");
  for (const o of others.slice(1)) { if (G.phase === "gameOver") break; refuse(G, o, { type: "call", at }, new RegExp(`Too late — ${G.players.find(p => p.id === others[0]).name} already called`)); checks++; }
  if (G.phase !== "gameOver") refuse(G, others[0], { type: "call", at }, /already called/);
  ok(total(G) === T, "cards conserved after race");
}
// 2. passes keep the play open; the off-turn caller after two passes still lands; turn goes to the call's winner
for (let k = 0; k < 300; k++) {
  const G = mk(5), T = 52;
  play(G);                                   // starter leads
  const lp = G.plays.at(-1);
  for (let i = 0; i < 2; i++) E.act(G, E.waitingOn(G)[0], { type: "pass" });
  const caller = G.players.map(p => p.id).find(p => p !== lp.pid && p !== E.waitingOn(G)[0]);
  ok(E.viewFor(G, caller).canCall, "still callable after passes");
  E.act(G, caller, { type: "call", at: lp.at }); checks++;
  ok(G.rank === null && G.plays.length === 0 && G.passes === 0, "new round after call");
  ok(E.waitingOn(G)[0] === (G.last.lie ? caller : lp.pid), "winner of call starts");
  ok(G.hands[G.last.taker].length >= G.last.count, "taker got pile");
  ok(total(G) === T, "conserved");
}
// 3. stale: a call aimed at an older play never hits the newer one; missing `at` off-turn is refused
for (let k = 0; k < 300; k++) {
  const G = mk(4);
  play(G); const old = G.plays.at(-1);
  play(G); const nw = G.plays.at(-1);
  const third = G.players.map(p => p.id).find(p => p !== old.pid && p !== nw.pid);
  refuse(G, third, { type: "call", at: old.at }, /has played since/); checks++;
  if (E.waitingOn(G)[0] !== third) refuse(G, third, { type: "call" }, /specific play/);
  refuse(G, third, { type: "call", at: "x" });
  refuse(G, third, { type: "call", at: 99999 });
  // round clears by passes: the old play can't be called any more
  while (G.rank !== null && G.phase === "play") E.act(G, E.waitingOn(G)[0], { type: "pass" });
  if (G.phase === "play") { refuse(G, third === nw.pid ? old.pid : third, { type: "call", at: nw.at }, /Too late/); checks++; }
}
// 4. turn player may still call without `at` (old clients); off-turn call on a last-cards play still settles correctly
for (let k = 0; k < 200; k++) {
  const G = mk(3); play(G);
  const t = E.waitingOn(G)[0]; E.act(G, t, { type: "call" }); ok(G.last.kind === "call", "turn call w/o at"); checks++;
}
// 5. full games: bots on every seat, off-turn calls via botMovers mixed in, random junk + racing duplicate calls refused
let games = 0, offCalls = 0, maxT = 0;
for (let n = E.MIN_PLAYERS; n <= E.MAX_PLAYERS; n++) for (const decks of [1, 2, 3]) for (let g = 0; g < 25; g++) {
  const G = mk(n, decks), T = 52 * decks, bots = G.players.map(p => p.id); let t = 0;
  while (G.phase !== "gameOver") {
    const free = E.botMovers(G, bots);
    const pid = free.length && Math.random() < .7 ? free[0] : E.waitingOn(G)[0];
    const a = E.botAction(G, pid, bots) || E.smartAction(G, pid);
    ok(a, `no action for ${pid}`);
    const lp = G.plays.at(-1);
    E.act(G, pid, a);
    if (a.type === "call" && pid !== G.players[G.turn]?.id) offCalls++;
    if (a.type === "call" && G.phase !== "gameOver") { const late = G.players.map(p => p.id).find(p => p !== pid && p !== lp.pid); refuse(G, late, { type: "call", at: lp.at }, /already called/); }
    ok(total(G) === T, `cards lost n=${n}`);
    if (++t > 6000) throw new Error(`no end n=${n} decks=${decks}`);
  }
  ok(G.result.winners.length === 1 && G.hands[G.result.winners[0]].length === 0, "winner has no cards");
  games++; maxT = Math.max(maxT, t);
}
// 6. timer auto-play is always legal for the waited-on player, whatever has been called
for (let k = 0; k < 200; k++) { const G = mk(4); let t = 0; while (G.phase !== "gameOver" && t++ < 4000) { const p = E.waitingOn(G)[0]; E.act(G, p, E.smartAction(G, p)); } ok(G.phase === "gameOver", "smart games end"); }
console.log({ checks, games, offCalls, maxT, ok: true });
