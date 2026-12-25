// Wine Cellar (Andrew Stiles; 25th Century Games 2025 rules) — pure rules engine. No DOM, no network.
// newGame(players) · act(G, pid, a) · viewFor · waitingOn · autoAction · smartAction · timerKey
// Setup: bottles 1..9N, eight in each hand, the rest are the first prizes; everyone keeps one of two clients.
// A round: everyone bids a bottle from their hand at once; highest bid picks a prize first, and so on down; each prize goes on
// the top or the bottom of your cellar; this round's bids are next round's prizes. Eight rounds, then score.
// Actions: {type:"client", id} · {type:"bid", card} · {type:"take", card, end:"top"|"bottom"}.
import { bottle, client, band, BOTTLES, CLIENTS } from "./cards.js";

export const MIN_PLAYERS = 2, MAX_PLAYERS = 8, ROUNDS = 8;
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function newGame(players) {
  const n = players.length;
  if (n < MIN_PLAYERS || n > MAX_PLAYERS) throw new Error("Wine Cellar needs 2 to 8 players.");
  const deck = shuffle(BOTTLES.slice(0, 9 * n).map(b => b.id)), cl = shuffle(CLIENTS.map(c => c.id));
  const G = {
    v: 1, game: "winecellar", gameId: Math.random().toString(36).slice(2, 10), seq: 0, n: 0,
    players: players.map(p => ({ id: p.id, name: p.name })), band: band(n),
    hands: Object.fromEntries(players.map(p => [p.id, deck.splice(0, 8).sort((a, b) => a - b)])),
    offers: Object.fromEntries(players.map(p => [p.id, cl.splice(0, 2)])), client: {}, cellar: Object.fromEntries(players.map(p => [p.id, []])),
    prizes: deck.sort((a, b) => a - b), bids: {}, order: [], round: 0, phase: "client", log: [], result: null, last: null,
  };
  return G;
}

export function waitingOn(G) {
  if (G.phase === "client") return G.players.map(p => p.id).filter(id => !G.client[id]);
  if (G.phase === "bid") return G.players.map(p => p.id).filter(id => !(id in G.bids));
  if (G.phase === "take") return G.order.length ? [G.order[0]] : [];
  return [];
}
export const timerKey = G => `${G.phase}.${G.round}.${G.order.length}`;

export function act(G, pid, a) {
  if (!a || typeof a !== "object") throw new Error("Unknown action.");
  if (G.phase === "gameOver") throw new Error("The game is over.");
  if (!G.hands[pid]) throw new Error("You're not in this game.");
  if (a.type === "client") {
    if (G.phase !== "client") throw new Error("Clients are already chosen.");
    if (G.client[pid]) throw new Error("You've already chosen.");
    if (!G.offers[pid].includes(+a.id)) throw new Error("That client wasn't offered to you.");
    G.client[pid] = +a.id; G.seq++;
    if (!waitingOn(G).length) { G.phase = "bid"; G.round = 1; G.last = { n: ++G.n, kind: "clients" }; }
    return G;
  }
  if (a.type === "bid") {
    if (G.phase !== "bid") throw new Error("It's not time to bid.");
    if (pid in G.bids) throw new Error("You've already bid.");
    if (!G.hands[pid].includes(+a.card)) throw new Error("That bottle isn't in your hand.");
    G.bids[pid] = +a.card; G.seq++;
    if (!waitingOn(G).length) showBids(G);
    return G;
  }
  if (a.type === "take") {
    if (G.phase !== "take" || G.order[0] !== pid) throw new Error("It's not your pick.");
    const c = +a.card;
    if (!G.prizes.includes(c)) throw new Error("That bottle isn't on offer.");
    const cel = G.cellar[pid], end = cel.length === 0 ? "top" : a.end;
    if (end !== "top" && end !== "bottom") throw new Error("Top or bottom of your cellar?");
    G.prizes.splice(G.prizes.indexOf(c), 1);
    if (end === "top") cel.unshift(c); else cel.push(c);
    G.order.shift(); G.seq++;
    G.last = { n: ++G.n, kind: "take", pid, card: c, end };
    if (!G.order.length) endRound(G);
    return G;
  }
  throw new Error("Unknown action.");
}

function showBids(G) {
  for (const [p, c] of Object.entries(G.bids)) G.hands[p].splice(G.hands[p].indexOf(c), 1);
  G.order = Object.keys(G.bids).sort((x, y) => G.bids[y] - G.bids[x]);
  G.phase = "take";
  G.last = { n: ++G.n, kind: "bids", bids: { ...G.bids }, order: G.order.slice() };
}
function endRound(G) {
  G.log.push({ round: G.round, bids: { ...G.bids } });
  if (G.round === ROUNDS) { G.leftover = Object.values(G.bids); finish(G); G.last.over = true; }
  else { G.prizes = Object.values(G.bids).sort((x, y) => x - y); G.bids = {}; G.round++; G.phase = "bid"; G.last.next = true; }
}

// a cellar's score, bottle by bottle: age at its final position, plus every client bonus it earns
export function scoreCellar(cel, clientId, bandN) {
  const cl = client(clientId), countries = cl.countries.slice(0, bandN);
  const rows = cel.map((id, i) => {
    const b = bottle(id), age = b.age[i] ?? 0;
    const t1 = b.type === cl.t1 ? cl.b1 : 0, t2 = b.type === cl.t2 ? cl.b2 : 0, co = countries.includes(b.country) ? cl.cb : 0;
    return { id, pos: i + 1, age, t1, t2, co, total: age + t1 + t2 + co };
  });
  const sum = k => rows.reduce((s, r) => s + r[k], 0);
  return { rows, age: sum("age"), t1: sum("t1"), t2: sum("t2"), co: sum("co"), total: sum("total") };
}
function finish(G) {
  G.phase = "gameOver"; G.bids = {}; G.prizes = [];
  const rows = G.players.map(p => { const s = scoreCellar(G.cellar[p.id], G.client[p.id], G.band); return { pid: p.id, ...s, points: s.total }; }).sort((a, b) => b.total - a.total);
  G.result = { rows, winners: rows.filter(r => r.total === rows[0].total).map(r => r.pid) };
}

export function viewFor(G, pid) {
  const showBids = G.phase === "take" || G.phase === "gameOver";
  return {
    game: "winecellar", gameId: G.gameId, seq: G.seq, phase: G.phase, round: G.round, rounds: ROUNDS, band: G.band, me: G.players.findIndex(p => p.id === pid),
    waiting: waitingOn(G), order: G.order.slice(), prizes: G.prizes.slice(), hand: (G.hands[pid] || []).slice(), offers: G.client[pid] ? [] : (G.offers[pid] || []).slice(),
    myBid: G.bids[pid] ?? null,
    players: G.players.map(p => ({ id: p.id, name: p.name, client: G.client[p.id] || null, chose: !!G.client[p.id], cellar: G.cellar[p.id].slice(), bid: p.id in G.bids ? (showBids || p.id === pid ? G.bids[p.id] : 0) : null,
      score: G.client[p.id] ? scoreCellar(G.cellar[p.id], G.client[p.id], G.band).total : 0, left: G.hands[p.id].length })),
    last: G.last ? structuredClone(G.last) : null, result: G.result ? structuredClone(G.result) : null, log: G.log.map(l => structuredClone(l)),
  };
}

// ---------------------------------------------------------------- automatic play
export function autoAction(G, pid) {
  if (!waitingOn(G).includes(pid)) return null;
  if (G.phase === "client") return { type: "client", id: G.offers[pid][0] };
  if (G.phase === "bid") { const h = G.hands[pid]; return { type: "bid", card: h[Math.floor(Math.random() * h.length)] }; }
  return { type: "take", card: G.prizes[0], end: Math.random() < .5 ? "top" : "bottom" };
}
// value of putting a bottle at one end now: its bonus plus its age where it's likely to finish (later tops push it down)
function placeValue(G, pid, id, end) {
  const cel = G.cellar[pid], left = ROUNDS - cel.length - 1, cl = client(G.client[pid]), b = bottle(id);
  const bonus = (b.type === cl.t1 ? cl.b1 : 0) + (b.type === cl.t2 ? cl.b2 : 0) + (cl.countries.slice(0, G.band).includes(b.country) ? cl.cb : 0);
  const pos = end === "top" ? Math.round(left / 2) : cel.length + Math.round(left / 2);
  // existing bottles shift down by one on a top placement: count how that changes them
  const shift = end === "top" ? cel.reduce((s, x, i) => s + (bottle(x).age[Math.min(7, i + 1 + Math.round(left / 2))] - bottle(x).age[Math.min(7, i + Math.round(left / 2))]), 0) * .5 : 0;
  return bonus + b.age[Math.min(7, pos)] + shift;
}
export function smartAction(G, pid) {
  if (!waitingOn(G).includes(pid)) return null;
  if (G.phase === "client") {
    const fit = id => { const c = client(id); return G.hands[pid].reduce((s, x) => { const b = bottle(x); return s + (b.type === c.t1 ? c.b1 : 0) + (b.type === c.t2 ? c.b2 : 0) + (c.countries.slice(0, G.band).includes(b.country) ? c.cb : 0); }, 0); };
    return { type: "client", id: G.offers[pid].slice().sort((a, b) => fit(b) - fit(a))[0] };
  }
  if (G.phase === "bid") {
    // how much the best prize beats the worst decides how hard to bid
    const vals = G.prizes.map(c => Math.max(placeValue(G, pid, c, "top"), placeValue(G, pid, c, "bottom"))), spread = Math.max(...vals) - Math.min(...vals);
    const h = G.hands[pid].slice().sort((a, b) => a - b), f = spread >= 6 ? .85 : spread >= 3 ? .5 : 0;
    return { type: "bid", card: h[Math.min(h.length - 1, Math.round(f * (h.length - 1)))] };
  }
  let best = null;
  for (const c of G.prizes) for (const end of G.cellar[pid].length ? ["top", "bottom"] : ["top"]) { const v = placeValue(G, pid, c, end); if (!best || v > best.v) best = { v, c, end }; }
  return { type: "take", card: best.c, end: best.end };
}

// ---------------------------------------------------------------- the table voted a player who left out of the game
export function removeSeat(G, pid) {
  const owed = G.phase === "client" || G.phase === "bid" || (G.phase === "take" && G.order.includes(pid));
  G.players = G.players.filter(p => p.id !== pid);
  for (const k of ["hands", "offers", "client", "cellar", "bids"]) delete G[k][pid];
  if (owed) G.prizes.shift();                 // one prize each: theirs, the lowest bottle, goes too
  G.order = G.order.filter(p => p !== pid);
  G.seq++; G.last = { n: ++G.n, kind: "removed" };
  if (G.phase === "client" && !waitingOn(G).length) { G.phase = "bid"; G.round = 1; }
  else if (G.phase === "bid" && !waitingOn(G).length) showBids(G);
  else if (G.phase === "take" && !G.order.length) endRound(G);
}
