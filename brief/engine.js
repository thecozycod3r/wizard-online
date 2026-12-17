// Pictionary — pure engine (DAM office Pictionary). No DOM, no network.
// newGame(players, {timer, rounds, allEvery}) · act(G, pid, a) · viewFor · waitingOn · smartAction · botAction · timerKey · pause
//
// Up to six teams (Sales, Analytics, Meta Ads, Google Ads, Social Media AMs, Creative). Players pick a team at the table;
// every team that plays needs two people. Teams take turns; inside a team the drawer rotates. The drawer picks a deck,
// sees a secret card and draws on the shared board; their team types guesses (checked automatically, typos forgiven) or
// the drawer taps "They said it". Out of time → the other teams get a short steal window for half the points. Every Nth
// turn is All play: every team guesses and the first right answer scores.
// Actions: {type:"team", team} · {type:"begin"} · {type:"deck", deck, turf?} · {type:"ink", id, c, w, p} · {type:"undo"}
//          {type:"clear"} · {type:"guess", text} · {type:"said", team?} · {type:"skip"} · {type:"timeup"}
//          {type:"stealEnd"} · {type:"next"}
import { TEAMS, DECKS, CLIENTS, JARGON, LIFE, TURF } from "./decks.js";

export const MIN_PLAYERS = 4, MAX_PLAYERS = 20;
export const STEAL_MS = 20000, REVEAL_MS = 7000;
export const INK = ["#14121f", "#E90A79", "#5B4CF0", "#0A84FF", "#00B894", "#F2A007", "#ffffff"];   // last = eraser
export const SIZES = [4, 10, 22];
const MAX_POINTS = 9000;
const TEAM_IDS = TEAMS.map(t => t.id);
const rand = n => Math.floor(Math.random() * n);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const bump = (G, e) => { G.seq++; if (e) G.last = { n: ++G.n, ...e }; };
const teamName = id => TEAMS.find(t => t.id === id)?.name || id;
export const members = (G, t) => G.players.filter(p => G.team[p.id] === t).map(p => p.id);
const deckCards = (deck, turf) => (deck === "clients" ? CLIENTS : deck === "jargon" ? JARGON : deck === "life" ? LIFE : TURF[turf] || []);

export function newGame(players, settings = {}) {
  const n = players.length;
  if (n < MIN_PLAYERS || n > MAX_PLAYERS) throw new Error(`Pictionary needs ${MIN_PLAYERS} to ${MAX_PLAYERS} players.`);
  const k = Math.max(2, Math.min(6, Math.floor(n / 2)));
  const team = {}; players.forEach((p, i) => { team[p.id] = TEAM_IDS[i % k]; });
  return {
    v: 1, game: "brief", gameId: Math.random().toString(36).slice(2, 10), seq: 0, n: 0,
    players: players.map(p => ({ id: p.id, name: p.name })),
    settings: { timer: [60, 90, 120].includes(+settings.timer) ? +settings.timer : 90, rounds: Math.max(1, Math.min(4, +settings.rounds || 2)), allEvery: [0, 4, 5].includes(+settings.allEvery) ? +settings.allEvery : 5 },
    team, phase: "setup", order: [], turnNo: 0, total: 0, drawIdx: {}, score: {}, used: {}, cur: null, strokes: [], feed: [],
    stats: {}, history: [], last: { n: 1, kind: "start" }, result: null, stealEnds: 0, revealEnds: 0,
  };
}
const playing = G => TEAM_IDS.filter(t => members(G, t).length);
export const ready = G => { const p = playing(G); return p.length >= 2 && p.every(t => members(G, t).length >= 2); };

export function waitingOn(G) {
  if ((G.phase === "pick" || G.phase === "draw") && G.cur) return [G.cur.drawer];
  return [];
}
export const timerKey = G => `${G.turnNo}.${G.phase}`;
// server-side waits: the steal window and the reveal pause end on their own
export function pause(G) {
  if (G.phase === "steal") return { ms: Math.max(50, G.stealEnds - Date.now()), action: { type: "stealEnd" } };
  if (G.phase === "reveal") return { ms: Math.max(50, G.revealEnds - Date.now()), action: { type: "next" } };
  return null;
}

// ------------------------------------------------------------ answers
export const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/&/g, "and").replace(/^the\s+/, "").replace(/[^a-z0-9]/g, "");
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 3) return 9;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
export function answersFor(word, alts = []) {
  const out = new Set([norm(word), ...alts.map(norm)]);
  if (word.includes(",")) out.add(norm(word.split(",")[0]));
  const first = word.replace(/^the\s+/i, "").split(/[\s,]+/)[0];
  if (first.length >= 6) out.add(norm(first));
  return [...out].filter(Boolean);
}
// "right", "close" or null
export function check(text, answers) {
  const g = norm(text); if (!g) return null;
  let close = false;
  for (const a of answers) {
    if (g === a) return "right";
    const d = lev(g, a);
    if ((a.length >= 5 && d <= 1) || (a.length >= 10 && d <= 2)) return "right";
    if (d <= 3 || (g.length >= 4 && (a.includes(g) || g.includes(a)))) close = true;
  }
  return close ? "close" : null;
}

// ------------------------------------------------------------ turns
function startTurn(G) {
  while (G.turnNo < G.total && !members(G, G.order[G.turnNo % G.order.length]).length) G.turnNo++;   // a team that emptied out is skipped
  if (G.turnNo >= G.total) return finish(G);
  const t = G.order[G.turnNo % G.order.length], m = members(G, t);
  const drawer = m[(G.drawIdx[t] || 0) % m.length]; G.drawIdx[t] = (G.drawIdx[t] || 0) + 1;
  const all = G.settings.allEvery > 0 && (G.turnNo + 1) % G.settings.allEvery === 0;
  G.cur = { team: t, drawer, all, deck: null, deckName: "", pts: 0, word: "", hint: "", answers: [], result: null, scorer: null };
  G.strokes = []; G.feed = []; G.phase = "pick";
  bump(G, { kind: "turn", team: t, drawer, all });
}
function deal(G, deck, turf, bonus) {
  const d = DECKS.find(x => x.id === deck);
  const t = G.cur.team;
  let pts = d.pts + bonus, name = d.name;
  if (deck === "turf") { pts += turf === t ? -1 : 1; name = `Team turf · ${teamName(turf)}`; }
  const key = deck === "turf" ? `turf:${turf}` : deck, cards = deckCards(deck, turf);
  let used = G.used[key] || []; if (used.length >= cards.length) used = [];
  const free = cards.map((_, i) => i).filter(i => !used.includes(i)), i = free[rand(free.length)];
  G.used[key] = [...used, i];
  const [word, hint, alts = []] = cards[i];
  Object.assign(G.cur, { deck, turf: turf || null, deckName: name, pts, word, hint, answers: answersFor(word, alts) });
  G.strokes = []; G.feed = []; G.phase = "draw";
  bump(G, { kind: "deal", team: t, drawer: G.cur.drawer, deckName: name, pts, all: G.cur.all });
}
const stat = (G, pid) => (G.stats[pid] ||= { drew: 0, drawn: 0, got: 0 });
function score(G, team, pts, how, pid) {
  const c = G.cur;
  G.score[team] = (G.score[team] || 0) + pts;
  if (pid) stat(G, pid).got++;
  stat(G, c.drawer).drew++; stat(G, c.drawer).drawn++;
  c.result = { team, pts, how, pid: pid || null };
  G.history.push({ turn: G.turnNo, word: c.word, drawer: c.drawer, team: c.team, scorer: team, pts, how });
  toReveal(G, { kind: "right", team, pts, how, pid: pid || null, word: c.word, drawer: c.drawer });
}
function miss(G) {
  const c = G.cur; stat(G, c.drawer).drew++;
  c.result = { team: null, pts: 0, how: "miss" };
  G.history.push({ turn: G.turnNo, word: c.word, drawer: c.drawer, team: c.team, scorer: null, pts: 0, how: "miss" });
  toReveal(G, { kind: "miss", word: c.word, team: c.team });
}
function toReveal(G, e) { G.phase = "reveal"; G.revealEnds = Date.now() + REVEAL_MS; bump(G, e); }
function giveUp(G, why) {
  const c = G.cur;
  if (c.all) return miss(G);
  if (!playing(G).some(t => t !== c.team)) return miss(G);
  G.phase = "steal"; G.stealEnds = Date.now() + STEAL_MS;
  bump(G, { kind: "steal", team: c.team, why, pts: Math.ceil(c.pts / 2) });
}
function finish(G) {
  G.phase = "gameOver"; G.cur = null;
  const rows = playing(G).map(t => ({ team: t, name: teamName(t), points: G.score[t] || 0, members: members(G, t) })).sort((a, b) => b.points - a.points);
  const top = rows[0]?.points ?? 0;
  const winners = rows.filter(r => r.points === top).map(r => r.team);
  // rows: one per player (shared podium/test shape); teams: the team table
  const prows = G.players.map(p => ({ pid: p.id, team: G.team[p.id], points: G.score[G.team[p.id]] || 0 })).sort((a, b) => b.points - a.points);
  G.result = { rows: prows, teams: rows, winners };
  bump(G, { kind: "gameOver", winners: G.result.winners });
}
// who may type a guess right now
export function canGuess(G, pid) {
  const c = G.cur; if (!c || !(pid in G.team) || pid === c.drawer) return false;
  if (G.phase === "draw") return c.all || G.team[pid] === c.team;
  if (G.phase === "steal") return G.team[pid] !== c.team;
  return false;
}

export function act(G, pid, a) {
  if (!a || typeof a !== "object") throw new Error("Unknown action.");
  if (G.phase === "gameOver") throw new Error("The game is over.");
  if (!(pid in G.team)) throw new Error("You're not in this game.");
  const c = G.cur;
  if (G.phase === "setup") {
    if (a.type === "team") {
      if (!TEAM_IDS.includes(a.team)) throw new Error("Pick a team.");
      if (G.team[pid] === a.team) return G;
      G.team[pid] = a.team; bump(G, { kind: "team", pid, team: a.team }); return G;
    }
    if (a.type === "begin") {
      if (!ready(G)) throw new Error("Every team that plays needs at least two people, and you need two teams.");
      G.order = shuffle(playing(G)); G.total = G.order.length * G.settings.rounds; G.turnNo = 0;
      for (const t of G.order) G.score[t] = 0;
      bump(G, { kind: "begin", order: G.order.slice() });
      startTurn(G); return G;
    }
    throw new Error("Pick your team first.");
  }
  if (a.type === "timeup") {
    if (G.phase === "pick") return act(G, c.drawer, { type: "deck", deck: "random" });
    if (G.phase !== "draw") throw new Error("Not now.");
    giveUp(G, "time"); return G;
  }
  if (a.type === "stealEnd") {
    if (G.phase !== "steal" || Date.now() < G.stealEnds - 500) throw new Error("Not yet.");
    miss(G); return G;
  }
  if (a.type === "next") {
    if (G.phase !== "reveal") throw new Error("Not now.");
    if (pid !== c.drawer && Date.now() < G.revealEnds - 500) throw new Error("Not yet.");
    G.turnNo++; startTurn(G); return G;
  }
  if (a.type === "guess") {
    if (!canGuess(G, pid)) throw new Error(G.phase === "draw" ? "It's not your team's turn to guess." : "You can't guess right now.");
    const text = String(a.text || "").replace(/\s+/g, " ").trim().slice(0, 40);
    if (!text) throw new Error("Type a guess.");
    const r = check(text, c.answers), t = G.team[pid];
    if (r === "right") {
      if (G.phase === "steal") return score(G, t, Math.ceil(c.pts / 2), "steal", pid), G;
      return score(G, t, c.pts, c.all ? "all" : "guess", pid), G;
    }
    G.feed.push({ k: G.feed.length ? G.feed[G.feed.length - 1].k + 1 : 1, pid, text, close: r === "close" });
    if (G.feed.length > 40) G.feed.shift();
    bump(G, r === "close" ? { kind: "close", pid } : null); return G;
  }
  // everything else is the drawer's
  if (!c || pid !== c.drawer) throw new Error("Only the drawer can do that.");
  if (G.phase === "pick") {
    if (a.type !== "deck") throw new Error("Pick a deck.");
    let deck = a.deck, turf = a.turf, bonus = 0;
    if (deck === "random") { deck = DECKS[rand(DECKS.length)].id; bonus = 1; if (deck === "turf") turf = TEAM_IDS[rand(TEAM_IDS.length)]; }
    if (!DECKS.some(d => d.id === deck)) throw new Error("Pick a deck.");
    if (deck === "turf" && !TEAM_IDS.includes(turf)) throw new Error("Pick whose turf.");
    deal(G, deck, turf, bonus); return G;
  }
  if (G.phase === "draw") {
    if (a.type === "ink") {
      const id = +a.id, col = +a.c, w = +a.w, p = Array.isArray(a.p) ? a.p : [];
      if (!(Number.isInteger(id) && id >= 0) || !(col >= 0 && col < INK.length) || !(w >= 0 && w < SIZES.length)) throw new Error("Bad stroke.");
      if (p.length > 600 || p.length % 2 || !p.every(x => Number.isInteger(x) && x >= 0 && x <= 1000)) throw new Error("Bad stroke.");
      const used = G.strokes.reduce((s, k) => s + k.p.length / 2, 0);
      if (used + p.length / 2 > MAX_POINTS) throw new Error("The board is full — clear some space.");
      let s = G.strokes.find(k => k.id === id);
      if (!s) { s = { id, c: col, w, p: [] }; G.strokes.push(s); }
      s.p.push(...p); bump(G); return G;
    }
    if (a.type === "undo") { G.strokes.pop(); bump(G); return G; }
    if (a.type === "clear") { G.strokes = []; bump(G); return G; }
    if (a.type === "skip") { giveUp(G, "skip"); return G; }
  }
  if (a.type === "said" && (G.phase === "draw" || G.phase === "steal")) {
    if (G.phase === "draw" && !c.all) return score(G, c.team, c.pts, "said"), G;
    const t = a.team;
    if (!playing(G).includes(t)) throw new Error("Which team said it?");
    if (G.phase === "steal") { if (t === c.team) throw new Error("Your team had its chance."); return score(G, t, Math.ceil(c.pts / 2), "steal"), G; }
    return score(G, t, c.pts, "all"), G;
  }
  throw new Error("Not now.");
}

export function viewFor(G, pid) {
  const c = G.cur, open = G.phase === "reveal" || G.phase === "gameOver";
  const isDrawer = !!c && c.drawer === pid;
  const mask = c?.word ? c.word.replace(/[A-Za-z0-9]/g, "_") : "";
  const now = Date.now();
  return {
    game: "brief", gameId: G.gameId, seq: G.seq, phase: G.phase, me: G.players.findIndex(p => p.id === pid), waiting: waitingOn(G),
    players: G.players.map(p => ({ id: p.id, name: p.name, team: G.team[p.id] })),
    teams: TEAMS.map(t => ({ ...t, size: members(G, t.id).length })), order: G.order.slice(), score: { ...G.score },
    turnNo: G.turnNo, total: G.total, settings: { ...G.settings }, ready: ready(G),
    cur: c ? { team: c.team, drawer: c.drawer, all: c.all, deck: c.deck, deckName: c.deckName, pts: c.pts, mask,
      word: isDrawer || open ? c.word : null, hint: isDrawer ? c.hint : null, result: c.result ? { ...c.result } : null } : null,
    canGuess: canGuess(G, pid), strokes: G.strokes, feed: G.feed.slice(-14),
    stealLeft: G.phase === "steal" ? Math.max(0, G.stealEnds - now) : 0, revealLeft: G.phase === "reveal" ? Math.max(0, G.revealEnds - now) : 0,
    stats: structuredClone(G.stats), history: G.history.slice(-40),
    last: structuredClone(G.last), result: G.result ? structuredClone(G.result) : null,
  };
}

// the turn clock ran out: an undecided drawer gets a random deck; a drawing that wasn't guessed goes to the steal
export function smartAction(G, pid) {
  if (!G.cur || pid !== G.cur.drawer) return null;
  if (G.phase === "pick") return { type: "deck", deck: "random" };
  if (G.phase === "draw") return { type: "timeup" };
  return null;
}
export const autoAction = smartAction;
// a bot can't draw: it deals a random card and passes it straight to the steal
export function botAction(G, pid) {
  if (!G.cur || pid !== G.cur.drawer) return null;
  if (G.phase === "pick") return { type: "deck", deck: "random" };
  if (G.phase === "draw") return { type: "skip" };
  return null;
}
export const canRemove = () => true;
export function removeSeat(G, pid) {
  const wasDrawer = G.cur?.drawer === pid;
  delete G.team[pid];
  G.players = G.players.filter(p => p.id !== pid);
  if (G.phase === "setup") { bump(G); return G; }
  if (wasDrawer && (G.phase === "pick" || G.phase === "draw")) {
    if (G.phase === "pick") { G.turnNo++; startTurn(G); return G; }
    miss(G); return G;
  }
  if (G.phase !== "gameOver" && playing(G).length < 2) finish(G); else bump(G);
  return G;
}
