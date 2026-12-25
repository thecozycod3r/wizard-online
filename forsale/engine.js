// For Sale (Stefan Dorra; Eagle-Gryphon 2017 rules) — pure rules engine. No DOM, no network. Money is in $1,000s.
// newGame(players) · act(G, pid, a) · viewFor · waitingOn · autoAction · smartAction · timerKey
// Phase 1 "buy": one property per player is revealed; in turn, bid (a total above the high bid) or pass. Passing takes the
//   lowest property left and refunds half your bid, rounded down. The last player in takes the top property and pays in full.
// Phase 2 "sell": one cheque per player is revealed; everyone secretly plays a property; highest property takes highest cheque.
// Actions: {type:"bid", total} · {type:"pass"} · {type:"sell", card}.

export const MIN_PLAYERS = 3, MAX_PLAYERS = 6;
export const SETUP = { 3: { cash: 18, remove: 6 }, 4: { cash: 18, remove: 2 }, 5: { cash: 14, remove: 0 }, 6: { cash: 14, remove: 0 } };
export const CHEQUES = [0, 0, ...[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].flatMap(v => [v, v])];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function newGame(players) {
  const n = players.length;
  if (n < MIN_PLAYERS || n > MAX_PLAYERS) throw new Error("For Sale needs 3 to 6 players.");
  const { cash, remove } = SETUP[n];
  const props = shuffle(Array.from({ length: 30 }, (_, i) => i + 1)).slice(remove);
  const cheques = shuffle(CHEQUES.slice()).slice(remove);
  const G = {
    v: 1, game: "forsale", gameId: Math.random().toString(36).slice(2, 10), seq: 0, n: 0,
    players: players.map(p => ({ id: p.id, name: p.name })), startCash: cash,
    cash: Object.fromEntries(players.map(p => [p.id, cash])), owned: Object.fromEntries(players.map(p => [p.id, []])),
    cheques: Object.fromEntries(players.map(p => [p.id, []])), spent: 0,
    propDeck: props, chequeDeck: cheques, rounds: props.length / n, round: 0,
    phase: "buy", market: [], stake: {}, active: [], high: 0, turn: null, starter: players[Math.floor(Math.random() * n)].id, bids: 0,
    picks: {}, log: [], result: null, last: null,
  };
  openAuction(G);
  return G;
}

const order = (G, from) => { const ids = G.players.map(p => p.id), i = ids.indexOf(from); return [...ids.slice(i), ...ids.slice(0, i)]; };
function openAuction(G) {
  G.round++; G.bids = 0;
  G.market = G.propDeck.splice(0, G.players.length).sort((a, b) => a - b);
  G.stake = Object.fromEntries(G.players.map(p => [p.id, 0]));
  G.active = order(G, G.starter); G.high = 0; G.turn = G.starter;
  G.got = {};
  G.seq++;
}
function openSale(G) {
  G.round++; G.picks = {};
  G.market = G.chequeDeck.splice(0, G.players.length).sort((a, b) => b - a);
  G.seq++;
}

export function waitingOn(G) {
  if (G.phase === "buy") return G.turn ? [G.turn] : [];
  if (G.phase === "sell") return G.players.map(p => p.id).filter(id => !(id in G.picks));
  return [];
}
export const timerKey = G => (G.phase === "buy" ? `b${G.round}.${G.bids}.${G.turn}` : `s${G.round}`);
export const refundOf = b => Math.floor(b / 2);

function nextActive(G, pid) {
  const ids = G.players.map(p => p.id);
  for (let k = 1; k <= ids.length; k++) { const q = ids[(ids.indexOf(pid) + k) % ids.length]; if (G.active.includes(q)) return q; }
  return null;
}

export function act(G, pid, a) {
  if (!a || typeof a !== "object") throw new Error("Unknown action.");
  if (G.phase === "gameOver") throw new Error("The game is over.");
  if (!G.cash[pid] && G.cash[pid] !== 0) throw new Error("You're not in this game.");
  if (a.type === "bid" || a.type === "pass") {
    if (G.phase !== "buy") throw new Error("The auctions are over.");
    if (G.turn !== pid) throw new Error("It's not your turn to bid.");
    if (a.type === "bid") {
      const total = Math.floor(+a.total);
      if (!(total > G.high)) throw new Error(`Bid more than $${G.high},000.`);
      const extra = total - G.stake[pid];
      if (extra > G.cash[pid]) throw new Error("You don't have that much cash.");
      G.cash[pid] -= extra; G.stake[pid] = total; G.high = total; G.bids++;
      G.last = { n: ++G.n, kind: "bid", pid, total };
      G.turn = nextActive(G, pid); G.seq++;
      return G;
    }
    // pass: lowest property, half back (rounded down)
    const card = G.market.shift(), b = G.stake[pid], back = refundOf(b);
    G.cash[pid] += back; G.spent += b - back; G.owned[pid].push(card); G.got[pid] = { card, paid: b - back };
    G.stake[pid] = 0; G.active = G.active.filter(x => x !== pid);
    const ev = { n: ++G.n, kind: "pass", pid, card, paid: b - back, refund: back };
    G.high = Math.max(0, ...G.active.map(x => G.stake[x]));
    if (G.active.length === 1) lastBidder(G, ev);
    else { G.turn = nextActive(G, pid); G.bids++; G.seq++; }
    G.last = ev;
    return G;
  }
  if (a.type === "sell") {
    if (G.phase !== "sell") throw new Error("Selling hasn't started.");
    if (pid in G.picks) throw new Error("You've already chosen.");
    if (!G.owned[pid].includes(+a.card)) throw new Error("You don't own that property.");
    G.picks[pid] = +a.card; G.seq++;
    if (Object.keys(G.picks).length === G.players.length) sell(G);
    return G;
  }
  throw new Error("Unknown action.");
}

// everyone else has passed: the last bidder takes the top property and pays in full
function lastBidder(G, ev) {
  const w = G.active[0], top = G.market.shift(), pay = G.stake[w];
  G.spent += pay; G.owned[w].push(top); G.got[w] = { card: top, paid: pay }; G.stake[w] = 0;
  ev.win = { pid: w, card: top, paid: pay };
  G.log.push({ kind: "auction", round: G.round, got: structuredClone(G.got) });
  G.starter = w; G.active = []; G.turn = null;
  if (G.propDeck.length) openAuction(G);
  else { G.phase = "sell"; G.round = 0; ev.toSell = true; openSale(G); }
}

function sell(G) {
  const plays = Object.entries(G.picks).map(([pid, card]) => ({ pid, card })).sort((a, b) => b.card - a.card);
  plays.forEach((p, i) => { p.cheque = G.market[i]; G.cheques[p.pid].push(p.cheque); G.owned[p.pid].splice(G.owned[p.pid].indexOf(p.card), 1); });
  G.log.push({ kind: "sale", round: G.round, cheques: G.market.slice(), plays: plays.map(p => ({ ...p })) });
  const ev = { n: ++G.n, kind: "sale", plays, cheques: G.market.slice() };
  if (G.chequeDeck.length) openSale(G);
  else { finish(G); ev.over = true; G.market = []; G.picks = {}; G.seq++; }
  G.last = ev;
}
export const chequeTotal = (G, pid) => G.cheques[pid].reduce((s, x) => s + x, 0);
function finish(G) {
  G.phase = "gameOver";
  const rows = G.players.map(p => ({ pid: p.id, cheques: chequeTotal(G, p.id), cash: G.cash[p.id], total: chequeTotal(G, p.id) + G.cash[p.id], points: chequeTotal(G, p.id) + G.cash[p.id] }))
    .sort((a, b) => b.total - a.total || b.cash - a.cash);
  G.result = { rows, winners: rows.filter(r => r.total === rows[0].total && r.cash === rows[0].cash).map(r => r.pid) };
}

export function viewFor(G, pid) {
  const over = G.phase === "gameOver";
  return {
    game: "forsale", gameId: G.gameId, seq: G.seq, phase: G.phase, round: G.round, rounds: G.rounds, me: G.players.findIndex(p => p.id === pid),
    waiting: waitingOn(G), turn: G.turn, market: G.market.slice(), high: G.high, startCash: G.startCash,
    myCash: G.cash[pid] ?? 0, myOwned: (G.owned[pid] || []).slice().sort((a, b) => a - b), myCheques: (G.cheques[pid] || []).slice(), myPick: G.picks[pid] ?? null,
    left: { props: G.propDeck.length, cheques: G.chequeDeck.length },
    players: G.players.map(p => ({ id: p.id, name: p.name, stake: G.stake[p.id] || 0, active: G.active.includes(p.id), owned: G.owned[p.id].length,
      cheques: G.cheques[p.id].length, picked: p.id in G.picks, got: G.got?.[p.id] || null,
      cash: over || p.id === pid ? G.cash[p.id] : null, wealth: over ? chequeTotal(G, p.id) + G.cash[p.id] : null })),
    log: G.log.map(l => structuredClone(l)), last: G.last ? structuredClone(G.last) : null, result: G.result ? structuredClone(G.result) : null,
  };
}

// ---------------------------------------------------------------- automatic play
export function autoAction(G, pid) {
  if (!waitingOn(G).includes(pid)) return null;
  if (G.phase === "buy") return { type: "pass" };
  const o = G.owned[pid]; return { type: "sell", card: o[Math.floor(Math.random() * o.length)] };
}
export function smartAction(G, pid) {
  if (!waitingOn(G).includes(pid)) return null;
  if (G.phase === "buy") {
    // worth staying in while the card you'd get by winning beats what passing gets you by more than the bid costs
    const lo = G.market[0], hi = G.market[G.market.length - 1], gap = hi - lo, auctionsLeft = G.propDeck.length / G.players.length + 1;
    const budget = Math.floor(G.cash[pid] / Math.max(1, auctionsLeft * 0.6)) + G.stake[pid];
    const cap = Math.min(budget, Math.round(gap / 3.2), G.cash[pid] + G.stake[pid]);
    if (gap >= 4 && G.high + 1 <= cap) return { type: "bid", total: G.high + 1 };
    return { type: "pass" };
  }
  const mine = G.owned[pid].slice().sort((a, b) => a - b), m = G.market, spread = m[0] - m[m.length - 1];
  // a wide spread is worth a strong card; a flat one gets your weakest
  const frac = spread >= 10 ? 1 : spread >= 6 ? 0.66 : spread >= 3 ? 0.33 : 0;
  return { type: "sell", card: mine[Math.min(mine.length - 1, Math.round(frac * (mine.length - 1)))] };
}

// ---------------------------------------------------------------- the table voted a player who left out of the game
// One property and one cheque a round go with them, so the rounds left still come out even for everybody.
export function removeSeat(G, pid) {
  const n = G.players.length, was = nextActive(G, pid), ids = G.players.map(p => p.id), after = ids[(ids.indexOf(pid) + 1) % n];
  const trim = deck => deck.splice(0, deck.length / n);
  trim(G.propDeck); trim(G.chequeDeck);
  G.players = G.players.filter(p => p.id !== pid);
  for (const k of ["cash", "owned", "cheques", "stake", "picks"]) delete G[k][pid];
  if (G.got) delete G.got[pid];
  if (G.starter === pid) G.starter = after;
  const ev = { n: ++G.n, kind: "removed" }; G.last = ev; G.seq++;
  if (G.phase === "buy" && G.active.includes(pid)) {
    G.market.shift(); G.active = G.active.filter(x => x !== pid);
    G.high = Math.max(0, ...G.active.map(x => G.stake[x])); G.bids++;
    if (G.turn === pid) G.turn = was;
    if (G.active.length === 1) lastBidder(G, ev);
  } else if (G.phase === "sell") {
    G.market.pop();
    if (Object.keys(G.picks).length === G.players.length) sell(G);
  }
}
