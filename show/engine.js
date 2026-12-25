// Show — 5-card "least count". Pure engine: no DOM, no network.
// Each round: everyone gets 5 cards, one card is flipped to set the round's joker rank (worth 0), another starts the open pile.
// On your turn you drop one card or a set of the same rank, then draw one card: the stock's top, or the top card of the previous
// player's drop. If what you drop matches the rank on top of the pile, you skip the draw. Or, instead, you call Show:
// lowest total (ties included) scores 0, everyone else adds the difference; a wrong Show is a flat +20 for the caller only.
// Reach the target total and you're out. Last player standing wins.
// Match anytime: while it isn't your turn, you may drop card(s) of the rank on top of the pile, with no draw. Only the first match on
// each drop goes through (the turn player's own match included); you always keep at least one card. Anyone who tried to match the
// same drop but was too slow keeps their cards and takes a penalty card from the stock; the turn order never changes.
// Both are table settings: settings.snap "on"|"off", settings.slow "penalty"|"none" (default on / penalty).
// Actions: {type:"turn", cards:[ids], draw:"stock"|"pile"} · {type:"snap", cards:[ids], drop:n} (out of turn; drop = the drop number it aims at) · {type:"show"} · {type:"deal"} (between rounds, anyone; host's button / 20 s auto)
// Card ids: "7H", "12S", "JK" (Joker); copies from a second deck get ".2" ("7H.2", "JK.2").
import { fullDeck } from "../drinks/cards.js";

export const MIN_PLAYERS = 2, MAX_PLAYERS = 8, HAND = 5, WRONG_SHOW = 20, MAX_MISSES = 2, DEAL_WAIT = 20000;
export const TARGETS = [50, 100, 150, 200];
export const targetOf = (s = {}) => { const t = Math.round(+s.target); return t >= 20 && t <= 1000 ? t : 100; };
export const decksFor = n => (n <= 3 ? 1 : 2);
export const base = id => String(id).split(".")[0];
export const isJoker = id => base(id) === "JK";
export const rankKey = id => (isJoker(id) ? "JK" : String(parseInt(id, 10)));
export const rankNum = id => (isJoker(id) ? 0 : parseInt(id, 10));
export function cardValue(id, jokerRank) {
  if (isJoker(id)) return 0;
  const r = parseInt(id, 10);
  if (jokerRank && r === jokerRank) return 0;
  return r >= 10 ? 10 : r;
}
export const handTotal = (h, jokerRank) => h.reduce((s, c) => s + cardValue(c, jokerRank), 0);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export function buildDeck(n) {
  const d = decksFor(n);
  return Array.from({ length: d }, (_, k) => [...fullDeck(), "JK"].map(c => (k ? `${c}.${k + 1}` : c))).flat();
}
const err = m => { throw new Error(m); };

export function newGame(players, settings = {}) {
  const n = players.length;
  if (n < MIN_PLAYERS || n > MAX_PLAYERS) err(`Show needs ${MIN_PLAYERS} to ${MAX_PLAYERS} players.`);
  const G = {
    v: 1, game: "show", gameId: Math.random().toString(36).slice(2, 10), seq: 0, n: 0,
    target: targetOf(settings), decks: decksFor(n), total: buildDeck(n).length,
    players: players.map(p => ({ id: p.id, name: p.name })),
    score: Object.fromEntries(players.map(p => [p.id, 0])),
    status: Object.fromEntries(players.map(p => [p.id, "in"])),   // in · out (hit the target) · removed (missed turns)
    misses: Object.fromEntries(players.map(p => [p.id, 0])),
    hands: Object.fromEntries(players.map(p => [p.id, []])),
    round: 0, starter: Math.floor(Math.random() * n), turn: 0, stock: [], pile: [], jokerCard: null, jokerRank: null,
    phase: "play", result: null, history: [], last: null, winner: null,
    drop: 0, dropBy: null, matched: -1, snaps: 0,   // the drop that can be matched, who made it, the last drop already matched, off-turn moves so far
    matchLog: {},   // drop number -> { pid, rank, pen: [pids given a penalty] } for drops someone has matched
    rules: { snap: settings.snap !== "off", penalty: settings.slow !== "none" },
  };
  deal(G, true);
  return G;
}
const idxOf = (G, pid) => G.players.findIndex(p => p.id === pid);
const cur = G => G.players[G.turn].id;
export const activeIds = G => G.players.filter(p => G.status[p.id] === "in").map(p => p.id);
export const waitingOn = G => (G.phase === "play" ? [cur(G)] : []);
// an out-of-turn match doesn't restart the turn player's clock
export const timerKey = G => `${G.round}:${G.seq - (G.snaps || 0)}`;
const matchOpen = G => G.matched !== (G.drop || 0);
export const topCard = G => G.pile.at(-1)?.cards.at(-1) ?? null;
// between rounds the table runner deals by itself if nobody has pressed "Deal next round" in 20 s
export const pause = G => (G.phase === "roundEnd" ? { ms: DEAL_WAIT, action: { type: "deal" } } : null);

function nextActive(G, from) {
  for (let k = 1; k <= G.players.length; k++) { const i = (from + k) % G.players.length; if (G.status[G.players[i].id] === "in") return i; }
  return from;
}
function deal(G, first = false) {
  const act = activeIds(G);
  const cards = shuffle(buildDeck(G.players.length));
  for (const p of G.players) G.hands[p.id] = [];
  for (let k = 0; k < HAND; k++) for (const pid of act) G.hands[pid].push(cards.pop());
  // the joker card: a Joker flipped here would make no rank special, so it goes under the stock and the next card is flipped
  let jc = cards.pop(); while (isJoker(jc)) { cards.unshift(jc); jc = cards.pop(); }
  G.jokerCard = jc; G.jokerRank = parseInt(jc, 10);
  G.pile = [{ pid: null, cards: [cards.pop()] }];
  G.drop = (G.drop || 0) + 1; G.dropBy = null; G.matchLog = {};
  G.stock = cards;
  G.round++;
  if (!first) G.starter = nextActive(G, G.starter);
  else if (G.status[G.players[G.starter].id] !== "in") G.starter = nextActive(G, G.starter);
  G.turn = G.starter; G.phase = "play"; G.result = null;
  G.last = { n: ++G.n, kind: "deal", round: G.round, first, players: act.length, decks: G.decks };
}
function refillStock(G) {
  if (G.stock.length || G.pile.length < 2) return;
  const top = G.pile.pop();
  G.stock = shuffle(G.pile.flatMap(d => d.cards)); G.pile = [top];
  G.last = { ...G.last, reshuffled: G.stock.length };
}

export function act(G, pid, a) {
  if (!a || typeof a !== "object") err("Unknown action.");
  if (G.phase === "gameOver") err("The game is over.");
  if (!G.hands[pid]) err("You're not in this game.");
  if (a.type === "deal") {
    if (G.phase !== "roundEnd") err("The round isn't over yet.");
    deal(G); G.seq++; return G;
  }
  if (G.phase !== "play") err("Wait for the next round.");
  if (a.type === "snap") return snap(G, pid, a.cards, a.drop);
  if (cur(G) !== pid) err("It's not your turn.");
  const h = G.hands[pid];
  if (a.type === "turn") {
    const cards = a.cards;
    if (!Array.isArray(cards) || !cards.length || cards.length > h.length) err("Pick cards to drop.");
    if (new Set(cards).size !== cards.length || cards.some(c => typeof c !== "string" || !h.includes(c))) err("Drop cards from your own hand.");
    if (new Set(cards.map(rankKey)).size !== 1) err("Drop one card, or several of the same rank.");
    // a match skips the draw, unless it would empty your hand: then you draw as usual
    const top = topCard(G), match = !!top && rankKey(top) === rankKey(cards[0]) && cards.length < h.length && matchOpen(G);
    const draw = match ? null : a.draw === "pile" ? "pile" : a.draw === "stock" ? "stock" : err("Draw from the stock or the pile.");
    if (draw === "pile" && !top) err("The pile is empty.");
    if (!a.auto) G.misses[pid] = 0;
    for (const c of cards) h.splice(h.indexOf(c), 1);
    let got = null;
    if (draw === "pile") { const d = G.pile.at(-1); got = d.cards.pop(); if (!d.cards.length) G.pile.pop(); }
    G.pile.push({ pid, cards: cards.slice() });
    if (match) logMatch(G, G.drop || 0, pid, cards[0]);
    G.drop = (G.drop || 0) + 1; G.dropBy = pid;
    if (match) G.matched = G.drop;   // a match can't itself be matched
    G.last = { n: ++G.n, kind: "turn", pid, cards: cards.slice(), match, draw, took: draw === "pile" ? got : null, auto: !!a.auto };
    if (draw === "stock") { refillStock(G); got = G.stock.pop() ?? null; if (!got) G.last.draw = null; }
    if (got) h.push(got);
    if (a.auto && ++G.misses[pid] >= MAX_MISSES) return removePlayer(G, pid);
    G.turn = nextActive(G, G.turn);
  } else if (a.type === "show") {
    if (a.auto) err("Show is never called for you.");
    G.misses[pid] = 0;
    callShow(G, pid);
  } else err("Unknown action.");
  G.seq++;
  return G;
}

const rulesOf = G => ({ snap: G.rules?.snap !== false, penalty: G.rules?.penalty !== false });
function logMatch(G, d, pid, card) {
  G.matchLog ||= {};
  G.matchLog[d] = { pid, rank: rankKey(card), pen: [] };
  for (const k of Object.keys(G.matchLog)) if (+k < d - 6) delete G.matchLog[k];
}
// out of turn: drop card(s) matching the top of the pile. The first match on a drop wins; anyone after who aimed at the same
// drop keeps their cards and draws a penalty card (once per drop). The turn never moves.
function snap(G, pid, cards, aim) {
  const h = G.hands[pid], R = rulesOf(G);
  if (!R.snap) err("Matching out of turn is off at this table.");
  if (G.status[pid] !== "in") err("You're not in this round.");
  if (cur(G) === pid) err("It's your turn: drop it as a match.");
  if (!Array.isArray(cards) || !cards.length) err("Pick cards to match.");
  if (new Set(cards).size !== cards.length || cards.some(c => typeof c !== "string" || !h.includes(c))) err("Match with cards from your own hand.");
  if (new Set(cards.map(rankKey)).size !== 1) err("Match with cards of one rank.");
  const d = Number.isInteger(aim) ? aim : G.drop || 0, won = G.matchLog?.[d];
  if (won && won.pid !== pid && won.rank === rankKey(cards[0])) {
    // too slow: someone already matched the drop this player went for
    const who = G.players.find(p => p.id === won.pid)?.name || "someone";
    if (!R.penalty) err(`Too slow: ${who} matched first.`);
    if (won.pen.includes(pid)) err(`Too slow: ${who} matched first.`);
    won.pen.push(pid);
    refillStock(G); const got = G.stock.pop() ?? null;
    if (got) h.push(got);
    G.snaps = (G.snaps || 0) + 1;
    G.last = { n: ++G.n, kind: "penalty", pid, by: won.pid, got: !!got };
    G.seq++;
    return G;
  }
  if (d !== (G.drop || 0)) err("The pile has moved on.");
  const top = topCard(G);
  if (!top || rankKey(cards[0]) !== rankKey(top)) err("Those cards don't match the pile.");
  if (!matchOpen(G)) err("A match can't be matched.");
  if (G.dropBy === pid) err("You can't match your own drop.");
  if (cards.length >= h.length) err("Keep at least one card.");
  for (const c of cards) h.splice(h.indexOf(c), 1);
  G.pile.push({ pid, cards: cards.slice(), snap: true });
  logMatch(G, d, pid, cards[0]);
  G.matched = d; G.snaps = (G.snaps || 0) + 1; G.misses[pid] = 0;
  G.last = { n: ++G.n, kind: "snap", pid, cards: cards.slice() };
  G.seq++;
  return G;
}

function callShow(G, caller) {
  const act = activeIds(G);
  const totals = Object.fromEntries(act.map(p => [p, handTotal(G.hands[p], G.jokerRank)]));
  const low = Math.min(...act.map(p => totals[p])), mine = totals[caller];
  const valid = mine === low;
  const delta = Object.fromEntries(act.map(p => [p, valid ? totals[p] - low : p === caller ? WRONG_SHOW : 0]));
  for (const p of act) G.score[p] += delta[p];
  const knocked = act.filter(p => G.score[p] >= G.target);
  for (const p of knocked) G.status[p] = "out";
  const hands = Object.fromEntries(act.map(p => [p, G.hands[p].slice()]));
  G.result = { round: G.round, caller, valid, low, totals, delta, hands, knocked, jokerRank: G.jokerRank };
  G.history.push({ round: G.round, caller, valid, delta: { ...delta } });
  G.last = { n: ++G.n, kind: "show", caller, valid, knocked };
  G.phase = "roundEnd";
  checkEnd(G);
}
// two missed turns in a row: off the table, cards shuffled back into the stock
function removePlayer(G, pid) {
  G.status[pid] = "removed";
  G.stock.push(...G.hands[pid]); G.hands[pid] = []; shuffle(G.stock);
  G.last = { ...G.last, removed: pid };
  if (!checkEnd(G)) G.turn = nextActive(G, G.turn);
  G.seq++;
  return G;
}
// the host took a player off the table after a minute disconnected: same as missing turns, but it can happen on anyone's turn
export const canRemove = (G, pid) => G.status[pid] === "in" && G.phase !== "gameOver";
export function removeSeat(G, pid) {
  if (!canRemove(G, pid)) err("That player isn't at the table.");
  const theirTurn = G.phase === "play" && cur(G) === pid;
  G.status[pid] = "removed";
  G.stock.push(...G.hands[pid]); G.hands[pid] = []; shuffle(G.stock);
  G.last = { n: ++G.n, kind: "removed", pid };
  if (!checkEnd(G) && theirTurn) G.turn = nextActive(G, G.turn);
  G.seq++;
  return G;
}
function checkEnd(G) {
  const act = activeIds(G);
  if (act.length >= 2) return false;
  G.winner = act[0] ?? null;
  G.phase = "gameOver";
  const rank = p => (p === G.winner ? 0 : G.status[p] === "removed" ? 2 : 1);
  G.result = { ...(G.result || {}), rows: G.players.map(p => ({ pid: p.id, points: G.score[p.id], status: G.status[p.id] })).sort((a, b) => rank(a.pid) - rank(b.pid) || a.points - b.points), winners: G.winner ? [G.winner] : [] };
  G.last = { ...(G.last || {}), n: ++G.n, over: true, winner: G.winner };
  return true;
}

export function viewFor(G, pid) {
  const reveal = G.phase !== "play";
  return {
    game: "show", gameId: G.gameId, seq: G.seq, phase: G.phase, round: G.round, target: G.target, decks: G.decks,
    settings: { target: G.target, snap: rulesOf(G).snap ? "on" : "off", slow: rulesOf(G).penalty ? "penalty" : "none" }, me: idxOf(G, pid), waiting: waitingOn(G), turn: cur(G),
    jokerCard: G.jokerCard, jokerRank: G.jokerRank, stock: G.stock.length,
    pile: G.pile.map(d => ({ pid: d.pid, cards: d.cards.slice(), snap: !!d.snap })).slice(-3), top: topCard(G),
    canMatch: matchOpen(G), dropBy: G.dropBy ?? null, drop: G.drop || 0, rules: rulesOf(G),
    hand: (G.hands[pid] || []).slice(), total: handTotal(G.hands[pid] || [], G.jokerRank),
    players: G.players.map(p => ({ id: p.id, name: p.name, score: G.score[p.id], status: G.status[p.id], cards: G.hands[p.id].length, misses: G.misses[p.id] })),
    history: G.history.map(h => ({ ...h, delta: { ...h.delta } })),
    result: reveal && G.result ? structuredClone(G.result) : null,
    last: G.last ? structuredClone(G.last) : null, winner: G.winner,
  };
}

// ---------------------------------------------------------------- automatic play
// on the clock: drop matching cards if you have any (no draw), otherwise your highest card and draw from the stock. Never Show.
export function smartAction(G, pid) {
  if (!waitingOn(G).includes(pid)) return null;
  const h = G.hands[pid], top = topCard(G);
  const m = top ? h.filter(c => rankKey(c) === rankKey(top)) : [];
  if (m.length && m.length < h.length && matchOpen(G)) return { type: "turn", cards: m, draw: "stock", auto: true };   // no draw happens on a match
  if (m.length) return { type: "turn", cards: m, draw: "stock", auto: true };
  const hi = h.slice().sort((a, b) => cardValue(b, G.jokerRank) - cardValue(a, G.jokerRank) || rankNum(b) - rankNum(a))[0];
  return { type: "turn", cards: [hi], draw: "stock", auto: true };
}
export const autoAction = smartAction;
// a seat played by a bot (its player left): plays to win — shows on a low hand, sheds high sets, picks up cheap pile cards
export function botAction(G, pid) {
  if (!waitingOn(G).includes(pid)) return null;
  const h = G.hands[pid], jr = G.jokerRank, tot = handTotal(h, jr), top = topCard(G);
  if (tot <= 3 || (tot <= 6 && Math.random() < 0.5)) return { type: "show" };
  const m = top ? h.filter(c => rankKey(c) === rankKey(top)) : [];
  if (m.length && cardValue(m[0], jr) > 0) return { type: "turn", cards: m, draw: "stock" };
  const groups = {};
  for (const c of h) (groups[rankKey(c)] ||= []).push(c);
  const best = Object.values(groups).sort((a, b) => cardValue(b[0], jr) * b.length - cardValue(a[0], jr) * a.length)[0] || [h[0]];
  const cheap = top && cardValue(top, jr) <= 2 && cardValue(best[0], jr) > cardValue(top, jr);
  return { type: "turn", cards: best, draw: cheap ? "pile" : "stock" };
}

// ---------------------------------------------------------------- someone joins while the game is on (server/table.js)
// JOIN: "now" = straight in; otherwise the phase between rounds, just before the next deal. They start on the lowest score.
export const JOIN = "roundEnd", canAdd = G => G.players.length < MAX_PLAYERS;
export function addSeat(G, p) {
  G.score[p.id] = Math.max(0, ...activeIds(G).map(x => G.score[x]));      // points are bad: level with whoever has most
  G.players.push({ id: p.id, name: p.name }); G.status[p.id] = "in"; G.misses[p.id] = 0; G.hands[p.id] = [];
  G.decks = decksFor(G.players.length); G.total = buildDeck(G.players.length).length;
}
