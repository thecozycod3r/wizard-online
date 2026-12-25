// Century: Spice Road (Emerson Matsuuchi; Plan B / Next Move 2024 rules) — pure rules engine. No DOM, no network.
// newGame(players) · act(G, pid, a) · viewFor · waitingOn · autoAction · smartAction · timerKey
// One action a turn: play a merchant card, acquire one from the row (one spice on each card you skip), rest (take back played
// cards) or claim a point card. Caravans hold 10 spices at the end of a turn. Someone's 6th point card (2–3 players) or 5th
// (4–5) ends the game when the round finishes. Score: points + 3/gold + 1/silver + 1 per spice that isn't turmeric.
// Actions: {type:"play", card, ups?:[colour,...], times?} · {type:"acquire", idx, pay?:[colour,...]} · {type:"rest"} · {type:"claim", idx}
//          · {type:"discard", drop:{Y,R,G,B}} (only when over 10).
import { C, WORTH, MERCHANTS, POINTS, START, byId, size } from "./cards.js";

export const MIN_PLAYERS = 2, MAX_PLAYERS = 5, CAP = 10;
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const STARTING = [[3, 0, 0, 0], [4, 0, 0, 0], [4, 0, 0, 0], [3, 1, 0, 0], [3, 1, 0, 0]];
const empty = () => ({ Y: 0, R: 0, G: 0, B: 0 });
const NEXT = { Y: "R", R: "G", G: "B" };

export function newGame(players) {
  const n = players.length;
  if (n < MIN_PLAYERS || n > MAX_PLAYERS) throw new Error("Spice Road needs 2 to 5 players.");
  const order = shuffle(players.map(p => ({ id: p.id, name: p.name })));
  const mdeck = shuffle(MERCHANTS.map(m => m.id)), pdeck = shuffle(POINTS.map(p => p.id));
  const G = {
    v: 1, game: "spiceroad", gameId: Math.random().toString(36).slice(2, 10), seq: 0, n: 0,
    players: order, turnIdx: 0, round: 1, phase: "turn", endAt: n <= 3 ? 6 : 5, ending: false,
    caravan: Object.fromEntries(order.map((p, i) => [p.id, { Y: STARTING[i][0], R: STARTING[i][1], G: 0, B: 0 }])),
    hand: Object.fromEntries(order.map(p => [p.id, START.map(s => s.id)])), played: Object.fromEntries(order.map(p => [p.id, []])),
    won: Object.fromEntries(order.map(p => [p.id, []])), gold: Object.fromEntries(order.map(p => [p.id, 0])), silver: Object.fromEntries(order.map(p => [p.id, 0])),
    market: mdeck.splice(0, 6).map(id => ({ id, cubes: empty() })), mdeck, prow: pdeck.splice(0, 5), pdeck,
    goldLeft: 2 * n, silverLeft: 2 * n, result: null, last: null, log: [],
  };
  return G;
}
const cur = G => G.players[G.turnIdx].id;
export function waitingOn(G) { return G.phase === "turn" || G.phase === "discard" ? [cur(G)] : []; }
export const timerKey = G => `${G.round}.${G.turnIdx}.${G.phase}`;
export const coinAt = (G, i) => (i === 0 ? (G.goldLeft ? "gold" : G.silverLeft ? "silver" : null) : i === 1 && G.goldLeft && G.silverLeft ? "silver" : null);
export const canAfford = (car, need) => C.every(c => car[c] >= need[c]);
export const timesMax = (car, give) => Math.min(...C.filter(c => give[c]).map(c => Math.floor(car[c] / give[c])));

function endTurn(G, ev) {
  const pid = cur(G);
  if (size(G.caravan[pid]) > CAP) { G.phase = "discard"; G.last = ev; G.seq++; return; }
  if (G.won[pid].length >= G.endAt && !G.ending) { G.ending = true; ev.ending = true; }
  G.phase = "turn"; G.turnIdx = (G.turnIdx + 1) % G.players.length;
  if (G.turnIdx === 0) { if (G.ending) { finish(G); ev.over = true; } else G.round++; }
  G.last = ev; G.seq++;
}

export function act(G, pid, a) {
  if (!a || typeof a !== "object") throw new Error("Unknown action.");
  if (G.phase === "gameOver") throw new Error("The game is over.");
  if (!G.caravan[pid]) throw new Error("You're not in this game.");
  if (cur(G) !== pid) throw new Error("It's not your turn.");
  const car = G.caravan[pid];
  if (G.phase === "discard") {
    if (a.type !== "discard") throw new Error("Put spices back until you have 10.");
    const d = a.drop || {}, over = size(car) - CAP;
    if (C.reduce((s, c) => s + (+d[c] || 0), 0) !== over) throw new Error(`Put back exactly ${over}.`);
    for (const c of C) { const k = +d[c] || 0; if (k < 0 || k > car[c]) throw new Error("You don't have those."); }
    for (const c of C) car[c] -= +d[c] || 0;
    G.phase = "turn"; endTurn(G, { n: ++G.n, kind: "discard", pid, drop: { ...d } });
    return G;
  }
  if (a.type === "play") {
    const i = G.hand[pid].indexOf(a.card); if (i < 0) throw new Error("That card isn't in your hand.");
    const card = byId[a.card], ev = { n: ++G.n, kind: "play", pid, card: a.card, before: { ...car } };
    if (card.kind === "spice") for (const c of C) car[c] += card.get[c];
    else if (card.kind === "up") {
      const ups = Array.isArray(a.ups) ? a.ups : [];
      if (!ups.length || ups.length > card.n) throw new Error(`Upgrade 1 to ${card.n} times.`);
      const t = { ...car };
      for (const c of ups) { if (!NEXT[c] || t[c] < 1) throw new Error("Can't upgrade that."); t[c]--; t[NEXT[c]]++; }
      Object.assign(car, t);
    } else {
      const k = Math.floor(+a.times || 1), mx = timesMax(car, card.give);
      if (k < 1 || k > mx) throw new Error(mx ? `Trade 1 to ${mx} times.` : "You don't have the spices for this trade.");
      for (const c of C) car[c] += k * (card.get[c] - card.give[c]);
      ev.times = k;
    }
    G.hand[pid].splice(i, 1); G.played[pid].push(a.card); ev.after = { ...car };
    endTurn(G, ev); return G;
  }
  if (a.type === "acquire") {
    const idx = +a.idx; if (!(idx >= 0 && idx < G.market.length)) throw new Error("Pick a card from the row.");
    if (size(car) < idx) throw new Error(`You need ${idx} spice${idx === 1 ? "" : "s"} to pay for that.`);
    // pay one spice onto each card to the left: the ones named, else cheapest first
    const pay = Array.isArray(a.pay) && a.pay.length === idx ? a.pay.slice() : autoPay(car, idx), t = { ...car };
    for (const c of pay) { if (!(c in t) || t[c] < 1) throw new Error("You can't pay with that."); t[c]--; }
    Object.assign(car, t);
    pay.forEach((c, k) => G.market[k].cubes[c]++);
    const [got] = G.market.splice(idx, 1);
    for (const c of C) car[c] += got.cubes[c];
    G.hand[pid].push(got.id);
    if (G.mdeck.length) G.market.push({ id: G.mdeck.shift(), cubes: empty() });
    endTurn(G, { n: ++G.n, kind: "acquire", pid, card: got.id, idx, pay, bonus: { ...got.cubes } }); return G;
  }
  if (a.type === "rest") {
    if (!G.played[pid].length) throw new Error("You have no played cards to take back.");
    const k = G.played[pid].length; G.hand[pid].push(...G.played[pid]); G.played[pid] = [];
    endTurn(G, { n: ++G.n, kind: "rest", pid, k }); return G;
  }
  if (a.type === "claim") {
    const idx = +a.idx, id = G.prow[idx]; if (!id) throw new Error("Pick a point card.");
    const need = byId[id].need; if (!canAfford(car, need)) throw new Error("You don't have the spices for that order.");
    for (const c of C) car[c] -= need[c];
    const coin = coinAt(G, idx);
    if (coin === "gold") { G.goldLeft--; G.gold[pid]++; } else if (coin === "silver") { G.silverLeft--; G.silver[pid]++; }
    G.won[pid].push(id); G.prow.splice(idx, 1); if (G.pdeck.length) G.prow.push(G.pdeck.shift());
    endTurn(G, { n: ++G.n, kind: "claim", pid, card: id, coin, pts: byId[id].pts }); return G;
  }
  throw new Error("Unknown action.");
}
export function autoPay(car, k) { const out = [], t = { ...car }; for (const c of C) while (out.length < k && t[c] > 0) { t[c]--; out.push(c); } return out; }

export const scoreOf = (G, pid) => G.won[pid].reduce((s, id) => s + byId[id].pts, 0) + 3 * G.gold[pid] + G.silver[pid] + G.caravan[pid].R + G.caravan[pid].G + G.caravan[pid].B;
function finish(G) {
  G.phase = "gameOver";
  const rows = G.players.map((p, i) => ({ pid: p.id, seat: i, cards: G.won[p.id].reduce((s, id) => s + byId[id].pts, 0), gold: G.gold[p.id], silver: G.silver[p.id],
    spices: G.caravan[p.id].R + G.caravan[p.id].G + G.caravan[p.id].B, points: scoreOf(G, p.id) }));
  // ties go to the player later in turn order
  rows.sort((a, b) => b.points - a.points || b.seat - a.seat);
  G.result = { rows, winners: [rows[0].pid] };
}

export function viewFor(G, pid) {
  const over = G.phase === "gameOver";
  return {
    game: "spiceroad", gameId: G.gameId, seq: G.seq, phase: G.phase, round: G.round, endAt: G.endAt, ending: G.ending, me: G.players.findIndex(p => p.id === pid),
    waiting: waitingOn(G), turn: cur(G), market: G.market.map(m => ({ id: m.id, cubes: { ...m.cubes } })), mleft: G.mdeck.length,
    prow: G.prow.slice(), coins: G.prow.map((_, i) => coinAt(G, i)), goldLeft: G.goldLeft, silverLeft: G.silverLeft,
    hand: (G.hand[pid] || []).slice(), played: (G.played[pid] || []).slice(),
    players: G.players.map(p => ({ id: p.id, name: p.name, caravan: { ...G.caravan[p.id] }, hand: G.hand[p.id].length, played: G.played[p.id].slice(), cards: G.won[p.id].length,
      gold: G.gold[p.id], silver: G.silver[p.id], won: over || p.id === pid ? G.won[p.id].slice() : null, score: over || p.id === pid ? scoreOf(G, p.id) : null })),
    last: G.last ? structuredClone(G.last) : null, result: G.result ? structuredClone(G.result) : null,
  };
}

// ---------------------------------------------------------------- automatic play
const deficit = (car, need) => C.reduce((s, c) => s + Math.max(0, need[c] - car[c]) * WORTH[c], 0);
function bestTarget(G, car) { return G.prow.map((id, i) => ({ i, id, d: deficit(car, byId[id].need), pts: byId[id].pts + (coinAt(G, i) === "gold" ? 3 : coinAt(G, i) === "silver" ? 1 : 0) })).sort((a, b) => a.d - b.d || b.pts - a.pts)[0]; }
// put back what the target order doesn't need first (cheapest first), then the rest
function dropFor(car, need = { Y: 0, R: 0, G: 0, B: 0 }) {
  const d = { Y: 0, R: 0, G: 0, B: 0 }, t = { ...car }; let k = size(car) - CAP;
  for (const c of C) while (k > 0 && t[c] > need[c]) { t[c]--; d[c]++; k--; }
  for (const c of C) while (k > 0 && t[c] > 0) { t[c]--; d[c]++; k--; }
  return d;
}
function upsFor(car, n, need) {
  const t = { ...car }, ups = [];
  const LOWER = { R: ["Y"], G: ["R", "Y"], B: ["G", "R", "Y"] };
  for (let k = 0; k < n; k++) {
    let pick = null;
    if (need) {
      // the dearest spice the order still lacks, fed from the nearest cheaper spice it has to spare
      for (const x of ["B", "G", "R"]) { if (t[x] >= need[x]) continue; pick = LOWER[x].find(c => t[c] > need[c]) || null; if (pick) break; }
    } else pick = ["Y", "R", "G"].find(c => t[c] > 0) || null;
    if (!pick) break;
    t[pick]--; t[NEXT[pick]]++; ups.push(pick);
  }
  return ups;
}
function legalPlays(G, pid) {
  const car = G.caravan[pid];
  return G.hand[pid].map(id => byId[id]).filter(c => c.kind === "spice" || (c.kind === "up" ? car.Y + car.R + car.G > 0 : timesMax(car, c.give) > 0));
}
// something legal is always possible: the starting spice card is in hand or can be rested back
function fallback(G, pid) {
  const sp = G.hand[pid].find(id => byId[id].kind === "spice");
  if (sp) return { type: "play", card: sp };
  if (G.played[pid].length) return { type: "rest" };
  if (G.market.length) return { type: "acquire", idx: 0 };
  const c = legalPlays(G, pid)[0]; return c ? { type: "play", card: c.id, ups: c.kind === "up" ? upsFor(G.caravan[pid], 1) : undefined, times: 1 } : null;
}
export function autoAction(G, pid) {
  if (!waitingOn(G).includes(pid)) return null;
  const car = G.caravan[pid];
  if (G.phase === "discard") return { type: "discard", drop: dropFor(car) };
  if (Math.random() < .6) return smartAction(G, pid);
  const can = G.prow.findIndex(id => canAfford(car, byId[id].need)); if (can >= 0) return { type: "claim", idx: can };
  const plays = legalPlays(G, pid);
  if (plays.length) { const c = plays[Math.floor(Math.random() * plays.length)]; return { type: "play", card: c.id, ups: c.kind === "up" ? upsFor(car, c.n) : undefined, times: c.kind === "trade" ? 1 : undefined }; }
  if (G.played[pid].length) return { type: "rest" };
  return fallback(G, pid);
}
export function smartAction(G, pid) {
  if (!waitingOn(G).includes(pid)) return null;
  const car = G.caravan[pid];
  if (G.phase === "discard") return { type: "discard", drop: dropFor(car, byId[bestTarget(G, car).id].need) };
  // claim the best order you can afford
  const afford = G.prow.map((id, i) => ({ i, pts: byId[id].pts + (coinAt(G, i) === "gold" ? 3 : coinAt(G, i) === "silver" ? 1 : 0) })).filter(o => canAfford(car, byId[G.prow[o.i]].need)).sort((a, b) => b.pts - a.pts);
  if (afford.length) return { type: "claim", idx: afford[0].i };
  // early on, pick up a cheap good card (trades and spice cards beat a third upgrade)
  const nCards = G.hand[pid].length + G.played[pid].length;
  if (nCards < 7 && G.round <= 8) {
    const buy = G.market.map((m, i) => ({ i, c: byId[m.id], bonus: m.cubes })).filter(o => o.i <= size(car) && o.i <= 2 && o.c.kind !== "up").sort((a, b) => a.i - b.i)[0];
    if (buy && (buy.i === 0 || G.round <= 4)) return { type: "acquire", idx: buy.i };
  }
  const tgt = bestTarget(G, car), need = byId[tgt.id].need;
  let best = null;
  for (const c of legalPlays(G, pid)) {
    const t = { ...car }; let a;
    if (c.kind === "spice") { for (const k of C) t[k] += c.get[k]; a = { type: "play", card: c.id }; }
    else if (c.kind === "up") { const ups = upsFor(car, c.n, need); if (!ups.length) continue; for (const k of ups) { t[k]--; t[NEXT[k]]++; } a = { type: "play", card: c.id, ups }; }
    else { const k = timesMax(car, c.give), times = Math.max(1, Math.min(k, 3)); for (const x of C) t[x] += times * (c.get[x] - c.give[x]); a = { type: "play", card: c.id, times }; }
    const gain = deficit(car, need) - deficit(t, need) + (C.reduce((s, x) => s + t[x] * WORTH[x], 0) - C.reduce((s, x) => s + car[x] * WORTH[x], 0)) * .3;
    const spill = Math.max(0, size(t) - CAP);
    const g2 = gain - spill * 1.5;
    if (!best || g2 > best.gain) best = { gain: g2, a };
  }
  if (best && best.gain > 0) return best.a;
  // nothing in hand helps: buy a card that would (a trade that turns what you have into what the order needs)
  let buy = null;
  G.market.forEach((m, i) => {
    const c = byId[m.id]; if (i > size(car) || c.kind !== "trade") return;
    const k = timesMax(car, c.give); if (!k) return;
    const t = { ...car }; for (const x of C) t[x] += Math.min(k, 3) * (c.get[x] - c.give[x]);
    const g = deficit(car, need) - deficit(t, need) - i;
    if (g > 0 && (!buy || g > buy.g)) buy = { g, i };
  });
  if (buy && (!G.played[pid].length || buy.g > 2)) return { type: "acquire", idx: buy.i };
  if (G.played[pid].length) return { type: "rest" };
  if (best) return best.a;
  return fallback(G, pid);
}

// ---------------------------------------------------------------- the table voted a player who left out of the game
export function removeSeat(G, pid) {
  const i = G.players.findIndex(p => p.id === pid);
  G.players.splice(i, 1);
  for (const k of ["caravan", "hand", "played", "won", "gold", "silver"]) delete G[k][pid];
  G.seq++; G.last = { n: ++G.n, kind: "removed" };
  if (i < G.turnIdx) G.turnIdx--;
  else if (i === G.turnIdx) {
    G.phase = "turn";
    if (G.turnIdx >= G.players.length) { G.turnIdx = 0; if (G.ending) finish(G); else G.round++; }
  }
}
