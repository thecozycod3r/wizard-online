// Shardfront — territory war on a generated hex continent. Pure engine: no DOM, no network.
// A turn: Reinforce (place the armies you draw; trade 3 supply crates for more) → Attack (dice battles into neighbours;
// win a province and move armies in) → Fortify (one move through your own land) → next player.
// Actions: {type:"place", t, n} · {type:"trade"} · {type:"attack", from, to, blitz} · {type:"move", n} (after a capture)
//          {type:"endAttack"} · {type:"fortify", from, to, n} · {type:"end"} · {type:"auto"} (the clock ran out: finish the turn quietly)
import { genMap } from "./map.js";
import { EARTH } from "./earth.js";

export const MIN_PLAYERS = 2, MAX_PLAYERS = 6, CRATE_CAP = 5;
export const START = { 2: 30, 3: 26, 4: 22, 5: 19, 6: 16 };
export const GOALS = ["all", "most"];   // all = last player standing · most = hold 2/3 of the map
export const goalOf = s => (s?.goal === "most" ? "most" : "all");
export const MAPS = ["earth", "isles"];   // earth = the world · isles = a fresh hex continent every game
export const mapIdOf = s => (s?.map === "isles" ? "isles" : "earth");
export const sizeOf = id => (id === "isles" ? 30 : EARTH.terr.length);
export const mostOf = id => Math.ceil(sizeOf(id) * 2 / 3);
export const startArmies = (id, n) => Math.round(START[n] * sizeOf(id) / 30);
const err = m => { throw new Error(m); };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const mapOf = G => (G.mapId === "isles" ? genMap(G.seed) : EARTH);
export const tradeValue = k => (k < 6 ? [4, 6, 8, 10, 12, 15][k] : 15 + 5 * (k - 5));

export function newGame(players, settings = {}) {
  const n = players.length;
  if (n < MIN_PLAYERS || n > MAX_PLAYERS) err(`Risk needs ${MIN_PLAYERS} to ${MAX_PLAYERS} players.`);
  const seed = (Math.random() * 4294967296) >>> 0, mapId = mapIdOf(settings), NT = sizeOf(mapId);
  const G = {
    v: 1, game: "shardfront", gameId: Math.random().toString(36).slice(2, 10), seq: 0, n: 0, seed, mapId, goal: goalOf(settings),
    players: players.map(p => ({ id: p.id, name: p.name })),
    status: Object.fromEntries(players.map(p => [p.id, "in"])),   // in · out (conquered) · removed (host took them off)
    crates: Object.fromEntries(players.map(p => [p.id, 0])),
    owner: Array(NT).fill(0), armies: Array(NT).fill(1),
    cur: Math.floor(Math.random() * n), round: 1, phase: "reinforce", pool: 0, trades: 0, captured: false, pending: null, fortified: false,
    out: [], last: null, winner: null, result: null, roll: null, log: [],
  };
  const ids = shuffle([...Array(NT).keys()]);
  ids.forEach((t, i) => { G.owner[t] = i % n; });
  for (let p = 0; p < n; p++) {
    const own = ids.filter(t => G.owner[t] === p);
    for (let extra = startArmies(mapId, n) - own.length; extra > 0; extra--) G.armies[own[Math.floor(Math.random() * own.length)]]++;
  }
  startTurn(G, true);
  return G;
}
const pidOf = (G, i) => G.players[i]?.id;
const idxOf = (G, pid) => G.players.findIndex(p => p.id === pid);
export const owned = (G, i) => G.owner.reduce((s, o, t) => (o === i ? (s.push(t), s) : s), []);
export const activeIdx = G => G.players.map((p, i) => i).filter(i => G.status[pidOf(G, i)] === "in");
export const waitingOn = G => (G.phase === "gameOver" ? [] : [pidOf(G, G.cur)]);
export const timerKey = G => `${G.seq}`;
export function regionsHeld(G, i) { return mapOf(G).regions.filter(g => g.terrs.every(t => G.owner[t] === i)); }
export function income(G, i) { return Math.max(3, Math.floor(owned(G, i).length / 3)) + regionsHeld(G, i).reduce((s, g) => s + g.bonus, 0); }
const adj = (G, t) => mapOf(G).terr[t].adj;
export const foes = (G, t) => adj(G, t).filter(j => G.owner[j] !== G.owner[t]);
export function reach(G, src) {
  const own = G.owner[src], seen = new Set([src]), q = [src];
  while (q.length) { const x = q.pop(); for (const j of adj(G, x)) if (!seen.has(j) && G.owner[j] === own) { seen.add(j); q.push(j); } }
  seen.delete(src); return seen;
}
const note = (G, msg, p = G.cur) => { G.log.unshift({ msg, p }); if (G.log.length > 40) G.log.length = 40; };
const nm = (G, i) => G.players[i]?.name || "Neutral";
const tn = (G, t) => mapOf(G).terr[t].name;

function startTurn(G, first = false) {
  const pid = pidOf(G, G.cur);
  Object.assign(G, { phase: "reinforce", captured: false, pending: null, fortified: false, roll: null });
  G.pool = income(G, G.cur);
  const traded = [];
  while (G.crates[pid] >= CRATE_CAP) traded.push(doTrade(G));
  note(G, `${nm(G, G.cur)} draws ${G.pool} armies`);
  G.last = { n: ++G.n, kind: "turn", pid, pool: G.pool, round: G.round, first, traded };
}
function doTrade(G) {
  const pid = pidOf(G, G.cur), v = tradeValue(G.trades);
  G.crates[pid] -= 3; G.trades++; G.pool += v;
  note(G, `${nm(G, G.cur)} trades 3 crates for +${v}`);
  return v;
}
function nextTurn(G) {
  const pid = pidOf(G, G.cur);
  if (G.captured) { G.crates[pid]++; note(G, `${nm(G, G.cur)} earns a supply crate`); }
  let i = G.cur;
  for (let k = 0; k < G.players.length; k++) { i = (i + 1) % G.players.length; if (i === 0) G.round++; if (G.status[pidOf(G, i)] === "in") break; }
  G.cur = i;
  startTurn(G);
}

export function act(G, pid, a) {
  if (!a || typeof a !== "object") err("Unknown action.");
  if (G.phase === "gameOver") err("The game is over.");
  const me = idxOf(G, pid);
  if (me < 0) err("You're not in this game.");
  if (me !== G.cur) err("It's not your turn.");
  const int = x => Number.isInteger(x);
  switch (a.type) {
    case "place": {
      if (G.phase !== "reinforce") err("You can only place armies at the start of your turn.");
      if (!int(a.t) || G.owner[a.t] !== me) err("Place armies on your own provinces.");
      const n = a.n === "all" ? G.pool : a.n;
      if (!int(n) || n < 1 || n > G.pool) err("You don't have that many armies to place.");
      G.armies[a.t] += n; G.pool -= n;
      G.last = { n: ++G.n, kind: "place", pid, t: a.t, k: n };
      if (G.pool === 0) G.phase = "attack";
      break;
    }
    case "trade": {
      if (G.phase !== "reinforce") err("Trade crates at the start of your turn.");
      if (G.crates[pid] < 3) err("You need 3 supply crates.");
      const v = doTrade(G);
      G.last = { n: ++G.n, kind: "trade", pid, v };
      break;
    }
    case "attack": {
      if (G.phase !== "attack") err(G.phase === "move" ? "Move armies into the province you took first." : "You can't attack now.");
      const { from, to } = a;
      if (!int(from) || !int(to) || G.owner[from] !== me) err("Attack from your own province.");
      if (G.owner[to] === me || !adj(G, from).includes(to)) err("Attack a neighbouring enemy province.");
      if (G.armies[from] < 2) err("You need at least 2 armies to attack.");
      const rolls = [];
      let won = false, dice = 0;
      do {
        const na = Math.min(3, G.armies[from] - 1), nd = Math.min(2, G.armies[to]);
        const A = roll(na), D = roll(nd); let al = 0, dl = 0;
        for (let i = 0; i < Math.min(na, nd); i++) { if (A[i] > D[i]) dl++; else al++; }
        G.armies[from] -= al; G.armies[to] -= dl; dice = na;
        rolls.push({ A, D, al, dl });
        if (G.armies[to] <= 0) { won = true; break; }
      } while (a.blitz && G.armies[from] >= 2);
      const def = G.owner[to];
      G.roll = { from, to, att: me, def, ...rolls.at(-1), count: rolls.length };
      const lost = rolls.reduce((s, r) => s + r.al, 0), killed = rolls.reduce((s, r) => s + r.dl, 0);
      G.last = { n: ++G.n, kind: "battle", pid, from, to, def, won, lost, killed, rolls: rolls.length, blitz: !!a.blitz, A: rolls.at(-1).A, D: rolls.at(-1).D };
      if (won) capture(G, from, to, dice, def);
      break;
    }
    case "move": {
      if (G.phase !== "move" || !G.pending) err("Nothing to move.");
      const p = G.pending, n = a.n === "max" ? p.max : a.n;
      if (!int(n) || n < p.min || n > p.max) err(`Move between ${p.min} and ${p.max} armies.`);
      G.armies[p.from] -= n; G.armies[p.to] += n; G.pending = null; G.phase = "attack";
      G.last = { n: ++G.n, kind: "move", pid, from: p.from, to: p.to, k: n };
      break;
    }
    case "endAttack": {
      if (G.phase !== "attack") err("You're not attacking.");
      G.phase = "fortify"; G.roll = null;
      G.last = { n: ++G.n, kind: "phase", pid, phase: "fortify" };
      break;
    }
    case "fortify": {
      if (G.phase !== "fortify") err("Fortify after your attacks.");
      const { from, to, n } = a;
      if (!int(from) || !int(to) || G.owner[from] !== me || G.owner[to] !== me || from === to) err("Move between two of your provinces.");
      if (!reach(G, from).has(to)) err("Those provinces aren't linked through your own land.");
      if (!int(n) || n < 1 || n > G.armies[from] - 1) err("Leave at least one army behind.");
      G.armies[from] -= n; G.armies[to] += n;
      note(G, `${nm(G, me)} moves ${n} from ${tn(G, from)} to ${tn(G, to)}`);
      G.last = { n: ++G.n, kind: "fortify", pid, from, to, k: n };
      nextTurn(G);
      break;
    }
    case "end": {
      if (G.phase !== "fortify" && G.phase !== "attack") err("Place your armies first.");
      G.last = { n: ++G.n, kind: "end", pid };
      nextTurn(G);
      break;
    }
    case "auto": autoTurn(G, me); break;
    default: err("Unknown action.");
  }
  G.seq++;
  return G;
}
const roll = n => Array.from({ length: n }, () => 1 + Math.floor(Math.random() * 6)).sort((a, b) => b - a);

function capture(G, from, to, dice, def) {
  const me = G.cur;
  G.owner[to] = me; G.armies[to] = 0; G.captured = true;
  note(G, `${nm(G, me)} takes ${tn(G, to)}`);
  if (def >= 0 && !owned(G, def).length && G.status[pidOf(G, def)] === "in") {
    const dp = pidOf(G, def);
    G.status[dp] = "out"; G.out.push(dp);
    G.crates[pidOf(G, me)] += G.crates[dp]; G.crates[dp] = 0;
    note(G, `${nm(G, def)} is wiped out`, def);
    G.last.wiped = dp;
  }
  const max = G.armies[from] - 1, min = Math.min(dice, max);
  if (checkEnd(G)) { G.armies[to] = max; G.armies[from] = 1; return; }
  if (max === min) { G.armies[from] -= max; G.armies[to] = max; G.last.moved = max; return; }
  G.pending = { from, to, min, max }; G.phase = "move";
}
function checkEnd(G) {
  const act = activeIdx(G).filter(i => owned(G, i).length);
  let w = null;
  if (act.length <= 1) w = act[0] ?? null;
  else if (G.goal === "most") w = act.find(i => owned(G, i).length >= mostOf(G.mapId)) ?? null;
  if (w === null && act.length > 1) return false;
  G.phase = "gameOver"; G.pending = null;
  G.winner = w === null ? null : pidOf(G, w);
  const rank = p => {
    const i = idxOf(G, p);
    if (p === G.winner) return [0, 0];
    if (G.status[p] === "in") return [1, -owned(G, i).length];
    if (G.status[p] === "out") return [2, -G.out.indexOf(p)];
    return [3, 0];
  };
  const rows = G.players.map((p, i) => ({ pid: p.id, provinces: owned(G, i).length, armies: owned(G, i).reduce((s, t) => s + G.armies[t], 0), status: G.status[p.id] }))
    .sort((a, b) => { const x = rank(a.pid), y = rank(b.pid); return x[0] - y[0] || x[1] - y[1]; });
  G.result = { rows, winners: G.winner ? [G.winner] : [], goal: G.goal };
  G.last = { ...(G.last || {}), n: ++G.n, over: true, winner: G.winner };
  if (G.winner) note(G, `${nm(G, w)} rules the continent`, w);
  return true;
}

// the host took a disconnected player off the table: their land turns neutral (armies stay), their turn is skipped
export const canRemove = (G, pid) => G.status[pid] === "in" && G.phase !== "gameOver";
export function removeSeat(G, pid) {
  if (!canRemove(G, pid)) err("That player isn't at the table.");
  const i = idxOf(G, pid), theirTurn = G.cur === i;
  if (theirTurn && G.pending) { const p = G.pending; G.armies[p.from] -= p.min; G.armies[p.to] += p.min; G.pending = null; }
  G.status[pid] = "removed";
  for (let t = 0; t < G.owner.length; t++) if (G.owner[t] === i) G.owner[t] = -1;
  G.crates[pid] = 0;
  note(G, `${nm(G, i)} left · their land is neutral now`, i);
  G.last = { n: ++G.n, kind: "removed", pid };
  if (!checkEnd(G) && theirTurn) { G.captured = false; nextTurn(G); }
  G.seq++;
  return G;
}

export function viewFor(G, pid) {
  return {
    game: "shardfront", gameId: G.gameId, seq: G.seq, seed: G.seed, mapId: G.mapId, goal: G.goal, settings: { goal: G.goal, map: G.mapId },
    phase: G.phase, round: G.round, me: idxOf(G, pid), cur: G.cur, turn: pidOf(G, G.cur), waiting: waitingOn(G),
    pool: G.pool, trades: G.trades, nextTrade: tradeValue(G.trades), pending: G.pending ? { ...G.pending } : null,
    owner: G.owner.slice(), armies: G.armies.slice(), roll: G.roll ? structuredClone(G.roll) : null,
    players: G.players.map((p, i) => ({ id: p.id, name: p.name, status: G.status[p.id], crates: G.crates[p.id],
      provinces: owned(G, i).length, armies: owned(G, i).reduce((s, t) => s + G.armies[t], 0), income: G.status[p.id] === "in" ? income(G, i) : 0 })),
    log: G.log.slice(0, 30), last: G.last ? structuredClone(G.last) : null, winner: G.winner, result: G.result ? structuredClone(G.result) : null,
  };
}

// ---------------------------------------------------------------- automatic play
// clock ran out: armies go to the most threatened border, a pending capture moves the minimum in, and the turn ends
function bestBorder(G, i) {
  const own = owned(G, i), borders = own.filter(t => foes(G, t).length);
  if (!borders.length) return own[0];
  const threat = t => foes(G, t).reduce((s, j) => s + G.armies[j], 0) - G.armies[t];
  return borders.reduce((m, t) => (threat(t) > threat(m) ? t : m));
}
function autoTurn(G, i) {
  const pid = pidOf(G, i);
  if (G.phase === "move") { const p = G.pending; G.armies[p.from] -= p.min; G.armies[p.to] += p.min; G.pending = null; G.phase = "attack"; }
  if (G.phase === "reinforce") {
    while (G.crates[pid] >= 3) doTrade(G);
    if (G.pool > 0) { const t = bestBorder(G, i); G.armies[t] += G.pool; G.pool = 0; }
  }
  G.last = { n: ++G.n, kind: "end", pid, auto: true };
  nextTurn(G);
}
export function smartAction(G, pid) { return waitingOn(G).includes(pid) ? { type: "auto" } : null; }
export const autoAction = smartAction;

// a seat played by a bot (its player left, or a test): one sensible step at a time, plays to win
function regionPull(G, t, me) {
  const g = mapOf(G).regions[mapOf(G).terr[t].region], mine = g.terrs.filter(x => G.owner[x] === me).length, o = G.owner[t];
  return mine / g.terrs.length * 3 + (mine === g.terrs.length - 1 ? 4 : 0) + (o !== me && g.terrs.every(x => G.owner[x] === o) ? 2 : 0);
}
export function botAction(G, pid) {
  if (!waitingOn(G).includes(pid)) return null;
  const me = G.cur;
  if (G.phase === "move") { const p = G.pending; return { type: "move", n: foes(G, p.from).length ? Math.max(p.min, Math.ceil(p.max * 0.6)) : p.max }; }
  if (G.phase === "reinforce") {
    if (G.crates[pid] >= 3) return { type: "trade" };
    const own = owned(G, me), borders = own.filter(t => foes(G, t).length);
    if (!borders.length) return { type: "place", t: own[0], n: G.pool };
    let best = borders[0], bs = -1e9;
    for (const t of borders) for (const e of foes(G, t)) { const s = regionPull(G, e, me) - G.armies[e] * 0.5 + G.armies[t] * 0.3 + Math.random(); if (s > bs) { bs = s; best = t; } }
    const danger = bestBorder(G, me);
    const n = danger !== best && G.pool > 1 ? Math.ceil(G.pool * 0.65) : G.pool;
    return { type: "place", t: best, n };
  }
  if (G.phase === "attack") {
    let best = null, bs = -1e9;
    for (const a of owned(G, me)) if (G.armies[a] >= 3) for (const e of foes(G, a)) {
      if (G.armies[a] - 1 <= G.armies[e]) continue;
      const o = G.owner[e], weak = o >= 0 && owned(G, o).length <= 3 ? 2 : 0;
      const s = (G.armies[a] - 1 - G.armies[e]) * 0.6 + regionPull(G, e, me) + weak;
      if (s > bs) { bs = s; best = { type: "attack", from: a, to: e, blitz: true }; }
    }
    return best || { type: "endAttack" };
  }
  if (G.phase === "fortify") {
    const threat = t => foes(G, t).reduce((s, j) => s + G.armies[j], 0) - G.armies[t];
    const inner = owned(G, me).filter(t => G.armies[t] > 1 && !foes(G, t).length).sort((a, b) => G.armies[b] - G.armies[a]);
    for (const src of inner) {
      const c = [...reach(G, src)].filter(t => foes(G, t).length);
      if (c.length) return { type: "fortify", from: src, to: c.reduce((m, t) => (threat(t) > threat(m) ? t : m)), n: G.armies[src] - 1 };
    }
    return { type: "end" };
  }
  return null;
}
