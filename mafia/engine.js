// Mafia — pure engine. No DOM, no network (clocks use Date.now(); the table runner sends {type:"timeup"} when one runs out).
// newGame(players, settings) · act(G, pid, a) · viewFor · waitingOn · botMovers · botAction · pause
//
// deal → night → dawn → day → vote → verdict → night … until the Mafia are gone (town wins) or at least match everyone else (Mafia win).
// waitingOn() is always empty: it is sent to every phone, so at night it would show who is busy. Each phone learns only about
// itself (view.waiting), plus a count of how many are done. The phases run on this engine's own clock.
// Actions: ready · pick {target|null} · silence {target|null} · callvote · vote {target|"skip"} · timeup
import { ROLES, isMafia, lineup } from "./roles.js";

export const MIN_PLAYERS = 5, MAX_PLAYERS = 20;
const DEAL_MS = 45000, DAWN_MS = 11000, VERDICT_MS = 10000;
const rnd = n => Math.floor(Math.random() * n), any = a => a[rnd(a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const P = (G, id) => G.players.find(p => p.id === id);
const alive = G => G.players.filter(p => p.alive);
const oneOf = (v, list, def) => (list.includes(+v) ? +v : def);
const bump = (G, e) => { G.seq++; G.last = { n: ++G.n, ...e }; };
const quiet = G => { G.seq++; };                       // a secret move: screens refresh, nothing is announced
const enter = (G, phase, ms) => { G.phase = phase; G.deadline = Date.now() + ms; G.ready = []; };

export function newGame(players, settings = {}) {
  const n = players.length;
  if (n < MIN_PLAYERS || n > MAX_PLAYERS) throw new Error(`Mafia needs ${MIN_PLAYERS} to ${MAX_PLAYERS} players.`);
  const roles = shuffle(lineup(n, settings));
  const G = {
    v: 1, game: "mafia", gameId: Math.random().toString(36).slice(2, 10), seq: 0, n: 0,
    settings: { night: oneOf(settings.night, [30, 45, 60, 90], 45), day: oneOf(settings.day, [2, 3, 5, 8], 3), ballot: oneOf(settings.ballot, [30, 45, 60], 45), reveal: +(settings.reveal ?? 1) ? 1 : 0 },
    players: players.map((p, i) => ({ id: p.id, name: p.name, role: roles[i], alive: true, out: null })),
    day: 0, phase: "deal", deadline: 0, ready: [], N: null, votes: {}, silenced: null, shots: {}, lastSaved: {}, checks: {}, hunches: {},
    dawn: null, verdict: null, jesterWon: [], log: [], last: { n: 1, kind: "start" }, result: null,
  };
  enter(G, "deal", DEAL_MS);
  return G;
}

// ------------------------------------------------------------ night
// what a living player does tonight; a Sniper with no bullet left just notes a hunch like everyone else
const duty = (G, p) => { const d = ROLES[p.role].night; return d === "shoot" && G.shots[p.id] ? "hunch" : d; };
const mates = G => alive(G).filter(p => isMafia(p.role));
function allowed(G, p) {
  const d = duty(G, p), list = alive(G);
  if (d === "kill") return list.filter(x => !isMafia(x.role)).map(x => x.id);
  if (d === "protect") return list.filter(x => x.id !== G.lastSaved[p.id]).map(x => x.id);
  return list.filter(x => x.id !== p.id).map(x => x.id);
}
const agreed = G => { const picks = mates(G).map(p => G.N.picks[p.id]); return picks.every(x => x !== undefined) && new Set(picks).size === 1; };
function doneTonight(G, p) {
  const N = G.N;
  if (!(p.id in N.picks)) return false;
  if (p.role === "silencer" && !(p.id in N.silence)) return false;
  return duty(G, p) !== "kill" || agreed(G);
}
function startNight(G) { G.day++; G.N = { picks: {}, silence: {} }; G.silenced = null; enter(G, "night", G.settings.night * 1000); bump(G, { kind: "night", day: G.day }); return G; }
// the name with the most picks; a split vote is settled by chance among the leaders
function top(list) {
  const c = {}; for (const x of list) c[x] = (c[x] || 0) + 1;
  const hi = Math.max(0, ...Object.values(c)), lead = Object.keys(c).filter(k => c[k] === hi);
  return lead.length ? any(lead) : null;
}
function endNight(G) {
  const N = G.N, living = alive(G), ids = new Set(living.map(p => p.id)), by = d => living.filter(p => duty(G, p) === d);
  const hit = top(mates(G).map(p => N.picks[p.id]).filter(x => ids.has(x)));
  const guarded = by("protect").map(p => N.picks[p.id]).filter(Boolean);
  const shots = by("shoot").filter(p => N.picks[p.id]).map(p => [p.id, N.picks[p.id]]);
  const saved = !!hit && guarded.includes(hit), deaths = [];
  if (hit && !saved) deaths.push({ pid: hit, by: "mafia" });
  for (const [s, t] of shots) { G.shots[s] = { day: G.day, target: t }; if (!deaths.some(d => d.pid === t)) deaths.push({ pid: t, by: "sniper" }); }
  // a Sniper who shoots anyone outside the Mafia dies too, and the Doctor can't prevent it
  for (const [s, t] of shots) if (!isMafia(P(G, t).role) && !deaths.some(d => d.pid === s)) deaths.push({ pid: s, by: "guilt" });
  for (const p of by("protect")) G.lastSaved[p.id] = N.picks[p.id] || null;
  for (const p of by("hunch")) if (N.picks[p.id]) (G.hunches[p.id] ||= []).push(isMafia(P(G, N.picks[p.id]).role));
  for (const d of deaths) Object.assign(P(G, d.pid), { alive: false, out: { day: G.day, how: "night", by: d.by } });
  const hush = living.filter(p => p.role === "silencer").map(p => N.silence[p.id]).find(Boolean);
  G.silenced = hush && P(G, hush).alive ? hush : null;
  G.dawn = { day: G.day, deaths: shuffle(deaths.map(d => d.pid)), saved, silenced: G.silenced, line: rnd(1000) };
  G.log.push({ day: G.day, t: "night", hit, saved, guarded, shots: shots.map(([by, target]) => ({ by, target })), silenced: hush || null, deaths });
  G.N = null;
  enter(G, "dawn", DAWN_MS);
  bump(G, { kind: "dawn", ...structuredClone(G.dawn) });
  return G;
}

// ------------------------------------------------------------ day
const voters = G => alive(G).filter(p => p.id !== G.silenced);
const needToCall = G => Math.floor(voters(G).length / 2) + 1;
function startVote(G) { G.votes = {}; enter(G, "vote", G.settings.ballot * 1000); bump(G, { kind: "vote" }); return G; }
function endVote(G) {
  const c = { skip: 0 };
  for (const p of voters(G)) { const t = G.votes[p.id] ?? "skip"; c[t] = (c[t] || 0) + (p.role === "mayor" ? 2 : 1); }
  const hi = Math.max(...Object.values(c)), lead = Object.keys(c).filter(k => c[k] === hi);
  const out = lead.length === 1 && lead[0] !== "skip" ? lead[0] : null, p = out && P(G, out);
  if (p) { Object.assign(p, { alive: false, out: { day: G.day, how: "vote", by: "town" } }); if (p.role === "jester") G.jesterWon.push(p.id); }
  G.verdict = { day: G.day, out, tie: !out && lead.length > 1, counts: c, votes: { ...G.votes }, jester: p?.role === "jester" };
  G.log.push({ day: G.day, t: "vote", out, tie: G.verdict.tie });
  G.silenced = null;
  enter(G, "verdict", VERDICT_MS);
  bump(G, { kind: "verdict", out, tie: G.verdict.tie, jester: G.verdict.jester });
  return G;
}
function winner(G) {
  const a = alive(G), m = a.filter(p => isMafia(p.role)).length;
  return m === 0 ? "town" : m >= a.length - m ? "mafia" : null;
}
function finish(G, side) {
  G.phase = "gameOver"; G.deadline = 0;
  const won = p => p.out?.how !== "left" && (ROLES[p.role].side === side || G.jesterWon.includes(p.id));
  const rows = G.players.map(p => ({ pid: p.id, points: won(p) ? 1 : 0, role: p.role })).sort((a, b) => b.points - a.points);
  G.result = { side, rows, winners: rows.filter(r => r.points).map(r => r.pid) };
  bump(G, { kind: "gameOver", side });
  return G;
}
function advance(G) {       // on from an announcement screen
  const w = winner(G); if (w) return finish(G, w);
  if (G.phase === "verdict") return startNight(G);
  enter(G, "day", G.settings.day * 60000); bump(G, { kind: "day", day: G.day });
  return G;
}

// ------------------------------------------------------------ moves
export const waitingOn = () => [];
export const timerKey = G => `${G.day}.${G.phase}`;
export const pause = G => (G.phase === "gameOver" ? null : { ms: Math.max(0, G.deadline - Date.now()), action: { type: "timeup" } });

export function act(G, pid, a) {
  if (!a || typeof a !== "object") throw new Error("Unknown action.");
  if (G.phase === "gameOver") throw new Error("The game is over.");
  const me = P(G, pid);
  if (!me) throw new Error("You're not in this game.");
  if (a.type === "timeup") {
    if (Date.now() < G.deadline - 250) throw new Error("There's still time.");
    if (G.phase === "deal") return startNight(G);
    if (G.phase === "night") { for (const p of alive(G)) fill(G, p); return endNight(G); }
    if (G.phase === "day") return startVote(G);
    if (G.phase === "vote") return endVote(G);
    return advance(G);
  }
  if (a.type === "ready") {
    if (G.phase !== "deal") throw new Error("The game has started.");
    if (!G.ready.includes(pid)) G.ready.push(pid);
    if (G.ready.length >= alive(G).length) return startNight(G);
    quiet(G); return G;
  }
  if (!me.alive) throw new Error("You're out of the game. Watch quietly!");
  if (a.type === "pick") {
    if (G.phase !== "night") throw new Error("It isn't night.");
    const d = duty(G, me), t = a.target ?? null;
    if (d !== "kill" && pid in G.N.picks) throw new Error("You've already chosen tonight.");
    if (t === null ? d === "kill" || d === "check" || d === "protect" : !allowed(G, me).includes(t)) throw new Error(t && t === G.lastSaved[pid] && d === "protect" ? "You protected them last night. Pick someone else." : "Pick another player.");
    G.N.picks[pid] = t;
    if (d === "check") (G.checks[pid] ||= []).push({ day: G.day, target: t, mafia: isMafia(P(G, t).role) && P(G, t).role !== "godfather" });
    return settleNight(G);
  }
  if (a.type === "silence") {
    if (G.phase !== "night" || me.role !== "silencer") throw new Error("Not now.");
    if (pid in G.N.silence) throw new Error("You've already chosen tonight.");
    const t = a.target ?? null;
    if (t !== null && !allowed(G, me).includes(t)) throw new Error("Pick another player.");
    G.N.silence[pid] = t;
    return settleNight(G);
  }
  if (a.type === "callvote") {
    if (G.phase !== "day") throw new Error("Not now.");
    if (pid === G.silenced) throw new Error("You've been silenced today.");
    if (!G.ready.includes(pid)) G.ready.push(pid);
    if (G.ready.length >= needToCall(G)) return startVote(G);
    bump(G, { kind: "callvote" }); return G;
  }
  if (a.type === "vote") {
    if (G.phase !== "vote") throw new Error("There's no vote right now.");
    if (pid === G.silenced) throw new Error("You've been silenced. No vote today.");
    if (a.target !== "skip" && (a.target === pid || !P(G, a.target)?.alive)) throw new Error("Vote for another player, or skip.");
    G.votes[pid] = a.target;
    if (voters(G).every(p => p.id in G.votes)) return endVote(G);
    bump(G, { kind: "ballot" }); return G;
  }
  throw new Error("Unknown action.");
}
function settleNight(G) { if (alive(G).every(p => doneTonight(G, p))) return endNight(G); quiet(G); return G; }
// time ran out: the quiet ones still act, so the night can't be stalled. Nobody shoots or silences by accident.
function fill(G, p) {
  const N = G.N, d = duty(G, p);
  if (p.id in N.picks) return;
  if (d === "kill") { if (!mates(G).some(m => N.picks[m.id])) N.picks[p.id] = any(allowed(G, p)); return; }
  if (d === "protect") N.picks[p.id] = any(allowed(G, p));
  else if (d === "check") { const t = any(allowed(G, p)); N.picks[p.id] = t; (G.checks[p.id] ||= []).push({ day: G.day, target: t, mafia: isMafia(P(G, t).role) && P(G, t).role !== "godfather" }); }
  else N.picks[p.id] = null;
}

// ------------------------------------------------------------ what one phone may know
export function viewFor(G, pid) {
  const me = P(G, pid), over = G.phase === "gameOver", ghost = me && !me.alive, all = over || ghost, bad = me && isMafia(me.role);
  const sees = p => all || p.id === pid || (bad && isMafia(p.role)) || (!p.alive && (G.settings.reveal || G.jesterWon.includes(p.id)));
  const N = G.N, v = {
    game: "mafia", gameId: G.gameId, seq: G.seq, phase: G.phase, me: G.players.findIndex(p => p.id === pid), day: G.day, settings: { ...G.settings },
    left: Math.max(0, G.deadline - Date.now()), waiting: [], silenced: G.silenced,
    players: G.players.map(p => ({ id: p.id, name: p.name, alive: p.alive, out: p.out ? { day: p.out.day, how: p.out.how } : null, role: sees(p) ? p.role : null })),
    lineup: Object.entries(G.players.reduce((c, p) => (c[p.role] = (c[p.role] || 0) + 1, c), {})).sort((a, b) => Object.keys(ROLES).indexOf(a[0]) - Object.keys(ROLES).indexOf(b[0])),
    dawn: G.phase === "night" || G.phase === "deal" ? null : structuredClone(G.dawn), verdict: G.phase === "verdict" || over ? structuredClone(G.verdict) : null,
    you: me ? { role: me.role, alive: me.alive, shot: G.shots[pid] || null, checks: structuredClone(G.checks[pid] || []) } : null,
    count: null, night: null, votes: null, last: structuredClone(G.last), result: over ? structuredClone(G.result) : null,
    log: over ? structuredClone(G.log) : null, hunches: over ? structuredClone(G.hunches) : null,
  };
  const living = alive(G);
  if (G.phase === "deal") { v.count = [G.ready.length, G.players.length]; if (me && !G.ready.includes(pid)) v.waiting = [pid]; }
  if (G.phase === "night") {
    v.count = [living.filter(p => p.id in N.picks).length, living.length];
    if (me?.alive) {
      const d = duty(G, me);
      v.night = { duty: d, can: allowed(G, me), pick: N.picks[pid], done: doneTonight(G, me), lastSaved: d === "protect" ? G.lastSaved[pid] || null : null };
      if (d === "kill") v.night.team = Object.fromEntries(mates(G).map(p => [p.id, N.picks[p.id] ?? null]));
      if (me.role === "silencer") v.night.silence = pid in N.silence ? { target: N.silence[pid] } : null;
      if (!(pid in N.picks) || (me.role === "silencer" && !(pid in N.silence))) v.waiting = [pid];
    }
  }
  if (G.phase === "day") v.count = [G.ready.length, needToCall(G)], v.called = G.ready.includes(pid);
  if (G.phase === "vote") {
    v.votes = { ...G.votes }; v.count = [Object.keys(G.votes).length, voters(G).length];
    if (me?.alive && pid !== G.silenced && !(pid in G.votes)) v.waiting = [pid];
  }
  return v;
}

// ------------------------------------------------------------ bots (a player who left or was removed)
export function botAction(G, pid) {
  const p = P(G, pid); if (!p) return null;
  if (G.phase === "deal") return G.ready.includes(pid) ? null : { type: "ready" };
  if (!p.alive) return null;
  if (G.phase === "night") {
    const d = duty(G, p), can = allowed(G, p);
    if (d === "kill") {     // follow the humans on the team; never hold the night up by disagreeing
      const others = mates(G).filter(m => m.id !== pid).map(m => G.N.picks[m.id]).filter(Boolean), want = others.length ? others[others.length - 1] : G.N.picks[pid] || any(can);
      if (G.N.picks[pid] !== want && !(others.includes(G.N.picks[pid]))) return { type: "pick", target: want };
      return p.role === "silencer" && !(pid in G.N.silence) ? { type: "silence", target: null } : null;
    }
    return pid in G.N.picks ? null : { type: "pick", target: d === "shoot" ? null : any(can) };
  }
  if (pid === G.silenced) return null;
  if (G.phase === "day") return G.ready.includes(pid) ? null : { type: "callvote" };
  if (G.phase === "vote" && !(pid in G.votes)) {
    const cast = Object.values(G.votes).filter(t => t !== "skip" && t !== pid && !(isMafia(p.role) && isMafia(P(G, t).role)));
    return { type: "vote", target: cast.length && Math.random() < .5 ? any(cast) : "skip" };
  }
  return null;
}
export const smartAction = botAction, autoAction = botAction;
export const botMovers = (G, bots) => bots.filter(b => { try { return !!botAction(G, b); } catch { return false; } });

// ---------------------------------------------------------------- the table voted a player who left out of the game
export const canRemove = (G, pid) => !!P(G, pid)?.alive && G.phase !== "gameOver";
export function removeSeat(G, pid) {
  Object.assign(P(G, pid), { alive: false, out: { day: Math.max(1, G.day), how: "left", by: "table" } });
  G.ready = G.ready.filter(p => p !== pid);
  if (G.silenced === pid) G.silenced = null;
  bump(G, { kind: "removed" });
  const w = winner(G); if (w) return finish(G, w);
  if (G.phase === "deal" && G.ready.length >= alive(G).length) return startNight(G);
  if (G.phase === "night") {
    for (const m of [G.N.picks, G.N.silence]) { delete m[pid]; for (const [p, t] of Object.entries(m)) if (t === pid && duty(G, P(G, p)) !== "check") delete m[p]; }
    return settleNight(G);
  }
  if (G.phase === "day" && G.ready.length >= needToCall(G)) return startVote(G);
  if (G.phase === "vote") {
    delete G.votes[pid]; for (const [p, t] of Object.entries(G.votes)) if (t === pid) delete G.votes[p];
    if (voters(G).every(p => p.id in G.votes)) return endVote(G);
  }
  return G;
}
