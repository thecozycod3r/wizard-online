// One table on the referee server. The server is the only place a table runs: it applies every move with the game's
// own engine, plays the turn timer and the bots, and sends each device only what that player may see
// (engine.viewFor). Seats belong to a Google account (uid), checked when the device connects.

import { outcome } from "./results.js";

const IDLE_MS = 60000;           // a disconnected player can be removed by the host after a minute
const AWAY_MS = 20000;           // the table can start voting a disconnected player out after this long (someone who tapped Leave: at once)
const HOST_GRACE_MS = 4000;      // a host who drops for a moment (reload) keeps the host role
const rid = () => Math.random().toString(36).slice(2, 8);
const NOT_YOURS = "That seat belongs to another player's Google account. Pick your own seat.";

export function createTable({ code, game, engine, cfg, timers, onDirty = () => {}, results = null }) {
  const T = {
    code, game, cfg, players: [], hostPid: null, settings: structuredClone(cfg.defaults || {}), G: null, bots: [],
    note: null, n: 0, clock: null, conns: new Set(), offlineSince: new Map(), hostGone: 0, touched: Date.now(),
    out: [], votes: {}, seen: Date.now(), startedAt: 0, done: null, tally: null, soon: false,   // tally = the session the host just ended; out = voted out of this game; votes = { pid: [voters] }
  };
  let timer = null, botTimer = null;

  // ------------------------------------------------------------ who is here
  const online = pid => [...T.conns].some(c => c.pid === pid);
  const seatOf = uid => T.players.find(p => p.uid === uid);
  const nameOf = pid => T.players.find(p => p.id === pid)?.name || "a player";
  function fixHost(now = Date.now()) {
    if (T.hostPid && T.players.some(p => p.id === T.hostPid) && online(T.hostPid)) { T.hostGone = 0; return; }
    if (T.hostPid && T.players.some(p => p.id === T.hostPid)) {           // host just dropped: give them a moment
      if (!T.hostGone) T.hostGone = now;
      if (now - T.hostGone < HOST_GRACE_MS) return;
    }
    const next = T.players.find(p => online(p.id) && !T.bots.includes(p.id)) || T.players.find(p => !T.out.includes(p.id)) || T.players[0];
    T.hostPid = next?.id || null; T.hostGone = 0;
  }
  const isHost = c => !!c.pid && c.pid === T.hostPid;
  function trackIdle(now) {
    for (const p of T.players) {
      if (online(p.id)) T.offlineSince.delete(p.id);
      else if (!T.offlineSince.has(p.id)) T.offlineSince.set(p.id, now);
    }
  }
  function idleSeats() {
    if (!T.G || T.G.phase === "gameOver") return [];
    const now = Date.now();
    return T.players.filter(p => p.id !== T.hostPid && !T.bots.includes(p.id) && !T.out.includes(p.id) && now - (T.offlineSince.get(p.id) ?? now) >= IDLE_MS
      && (!engine.canRemove || engine.canRemove(T.G, p.id))).map(p => ({ id: p.id, name: p.name }));
  }

  // ------------------------------------------------------------ voting out a player who left
  // Anyone still here can vote; more than half of them decides it. Only players who left or lost connection can be voted out.
  const playing = () => !!T.G && T.G.phase !== "gameOver";
  const awaySeats = (now = Date.now()) => (!playing() ? [] : T.players.filter(p => !T.out.includes(p.id) && !online(p.id)
    && (T.bots.includes(p.id) || now - (T.offlineSince.get(p.id) ?? now) >= AWAY_MS)));
  const voters = pid => T.players.filter(p => p.id !== pid && online(p.id) && !T.bots.includes(p.id) && !T.out.includes(p.id)).map(p => p.id);
  // what happens to this game: the seat goes, or stays on the board and passes, or the game restarts, or ends (too few left)
  function outKind(pid) {
    const left = T.players.filter(p => p.id !== pid && !T.out.includes(p.id)).length;
    if (left < (engine.MIN_LEFT || 2)) return "end";
    if (engine.removeSeat && (!engine.canRemove || engine.canRemove(T.G, pid))) return "remove";
    if (engine.idleAction) return "freeze";
    return left >= cfg.min ? "restart" : "end";
  }
  const tally = pid => { const v = voters(pid); return { yes: (T.votes[pid] || []).filter(x => v.includes(x)), need: Math.floor(v.length / 2) + 1 }; };
  const awayList = c => (!c.pid ? [] : awaySeats().map(p => ({ id: p.id, name: p.name, left: T.bots.includes(p.id), kind: outKind(p.id), ...tally(p.id) })));
  function countVotes() {
    const away = awaySeats().map(p => p.id);
    for (const pid of Object.keys(T.votes)) if (!away.includes(pid)) delete T.votes[pid];     // they came back: forget it
    for (const pid of Object.keys(T.votes)) { const t = tally(pid); if (t.yes.length && t.yes.length >= t.need) { delete T.votes[pid]; voteOut(pid); return true; } }
    return false;
  }
  function voteOut(pid) {
    const name = nameOf(pid), kind = outKind(pid);
    const say = msg => { T.note = { n: T.n + 1, msg }; };
    if (T.hostPid === pid) T.hostPid = null;       // fixHost picks the next player online
    if (kind === "remove") {
      const next = structuredClone(T.G);
      try { engine.removeSeat(next, pid); } catch (e) { say(`${name} can't be taken out right now. Try again in a moment.`); return; }
      T.G = next; T.out.push(pid); T.bots = T.bots.filter(x => x !== pid);
      say(`${name} is out. The game goes on without them.`); schedule();
    } else if (kind === "freeze") {
      T.out.push(pid); T.bots = [...new Set([...T.bots, pid])];
      say(`${name} is out. Their pieces stay, and their turns pass by themselves.`);
    } else {
      quit(kind === "restart" ? "restarted without a player" : "too few players left");
      T.players = T.players.filter(p => p.id !== pid && !T.out.includes(p.id));
      for (const x of T.conns) if (x.pid && !T.players.some(p => p.id === x.pid)) x.pid = null;
      if (kind === "restart") {
        T.bots = T.bots.filter(b => T.players.some(p => p.id === b)); T.out = [];
        try { T.G = newGame(); say(`${name} is out. This game can't lose a player, so it starts again without them.`); schedule(); }
        catch (e) { toLobby(); say(`${name} is out. Back to the lobby.`); }
      } else { toLobby(); say(`${name} is out, and that leaves too few players. Back to the lobby.`); }
    }
  }

  // ------------------------------------------------------------ remembering what was played (server/results.js)
  const gameKey = () => `${T.code}.${T.G?.gameId || T.startedAt}`;
  function newGame() {
    const G = engine.newGame(T.players.map(p => ({ id: p.id, name: p.name })), T.settings);
    T.G = G; T.startedAt = Date.now(); T.done = null; T.tally = null; T.votes = {}; T.greeted = []; T.soon = false;
    results?.write({ t: "start", id: gameKey(), game: T.game, at: T.startedAt, n: T.players.length });
    return G;
  }
  const minutes = () => (T.startedAt ? Math.round((Date.now() - T.startedAt) / 6000) / 10 : null);
  function quit(why) { if (playing()) results?.write({ t: "quit", id: gameKey(), game: T.game, at: Date.now(), why, phase: T.G.phase, mins: minutes() }); }
  function checkOver() {
    if (!T.G || T.G.phase !== "gameOver" || T.done === gameKey()) return;
    T.done = gameKey();
    if (!results) return;
    try {
      const o = outcome(T.game, T.G);
      const gone = pid => T.bots.includes(pid) || T.out.includes(pid);
      results.finish({ t: "end", id: T.done, game: T.game, at: Date.now(), mins: minutes(),
        players: T.players.map(p => ({ uid: p.uid, name: p.name, won: !gone(p.id) && o.winners.includes(p.id), points: o.points[p.id] ?? null, ...(gone(p.id) ? { left: true } : {}) })) });
    } catch { /* a score that can't be read never stops a game */ }
  }
  // ------------------------------------------------------------ people who arrive during a game (or at a full table)
  // They wait on the page and take a seat, in the order they came, as soon as there's a lobby with room.
  const waiting = () => { const seen = new Set(); return [...T.conns].filter(c => c.name && !c.pid && !c.left && !c.kicked && !seatOf(c.uid) && !seen.has(c.uid) && seen.add(c.uid)); };
  function seatWaiting() {
    if (T.G) return;
    for (const c of waiting()) {
      if (T.players.length >= cfg.max) return;
      const p = { id: "p" + rid(), name: c.name, uid: c.uid };
      T.players.push(p); for (const x of T.conns) if (x.uid === c.uid && !x.left) { x.pid = p.id; x.watch = null; }
      if (!T.hostPid) T.hostPid = p.id;
    }
  }
  // Some games can take a new player while they're on (engine.JOIN): at once, or as the next round is dealt.
  const canJoin = G => T.players.length < cfg.max && engine.canAdd(G);
  function addTo(G) {
    const added = [];
    for (const c of waiting()) { if (T.players.length + added.length >= cfg.max || !engine.canAdd(G)) break; const p = { id: "p" + rid(), name: c.name, uid: c.uid }; engine.addSeat(G, p); added.push(p); }
    return added;
  }
  function seated(added) {
    if (!added.length) return;
    T.players.push(...added);
    for (const p of added) for (const x of T.conns) if (x.uid === p.uid && !x.left) { x.pid = p.id; x.watch = null; }
    T.note = { n: T.n + 1, msg: `${added.map(p => p.name).join(" and ")} joined the game.` };
  }
  function joinNow() {
    if (!playing() || engine.JOIN !== "now" || !waiting().length || !canJoin(T.G)) return;
    const next = structuredClone(T.G);
    try { const added = addTo(next); T.G = next; seated(added); schedule(); } catch { /* they stay in line */ }
  }
  // the next round is about to be dealt: people in line first. Only kept if it really leads to another round.
  function joinRound(pid, a) {
    if (engine.JOIN !== T.G.phase || !waiting().length || !canJoin(T.G)) return false;
    const next = structuredClone(T.G);
    try { const added = addTo(next); engine.act(next, pid, a); if (next.phase === "gameOver" || next.phase === T.G.phase) return false; T.G = next; seated(added); return true; } catch { return false; }
  }

  // ------------------------------------------------------------ watching
  // Anyone waiting without a seat in this game can watch it through any player's eyes, cards included. The table is told.
  const mayWatch = c => !!T.G && !c.pid && !c.left && !c.kicked && !!c.name && (!seatOf(c.uid) || T.out.includes(seatOf(c.uid).id));
  const watched = c => (!c.watch || !mayWatch(c) ? null : (T.G.players.find(p => p.id === c.watch) || T.G.players[0])?.id || null);

  // the group's running score, between games only
  const nightNow = () => (results && !playing() && !T.tally ? results.night(T.players.filter(p => !T.bots.includes(p.id) && !T.out.includes(p.id)).map(p => p.uid)) : null);
  function toLobby() {
    T.G = null; T.clock = null; T.votes = {}; clearTimeout(timer);
    // whoever left during the game isn't in the next one, unless they're back on the page
    const back = new Set(); for (const x of T.conns) if (!x.left) { const p = seatOf(x.uid); if (p) { back.add(p.id); x.pid = p.id; } }
    T.players = T.players.filter(p => back.has(p.id) || !(T.bots.includes(p.id) || T.out.includes(p.id)));
    T.bots = []; T.out = [];
    if (!T.players.some(p => p.id === T.hostPid)) T.hostPid = null;
  }

  // ------------------------------------------------------------ sending
  // A shared drawing (Draw the Brief) only ever grows, so a device that says it can (hello.lite) is sent just the ink it
  // doesn't have yet instead of the whole board several times a second. c.ink = what this device holds: [stroke, points].
  function trimStrokes(c, view) {
    if (!Array.isArray(view?.strokes)) { c.ink = null; return; }
    const had = c.ink || [], now = view.strokes, up = [];
    now.forEach((s, i) => {
      const from = had[i]?.[0] === s ? had[i][1] : 0;
      if (from === s.p.length && from) return;
      up.push([i, from, { ...s, p: s.p.slice(from) }]);
    });
    view.ink = { full: !c.ink, len: now.length, up };
    delete view.strokes;
    c.ink = now.map(s => [s, s.p.length]);
  }
  function stateFor(c, night) {
    let view = null;
    if (c.pid && T.G) { try { view = engine.viewFor(T.G, c.pid); } catch (e) { view = null; } }
    const watch = watched(c);
    if (watch) { try { view = engine.viewFor(T.G, watch); } catch { view = null; } }
    if (c.lite) trimStrokes(c, view);
    return {
      away: awayList(c), out: !!T.G && T.players.some(p => p.uid === c.uid && T.out.includes(p.id)), night, tally: T.tally, soon: T.soon, watch, canWatch: mayWatch(c),
      watchers: [...new Set([...T.conns].filter(watched).map(x => x.name))],
      wait: !c.pid && waiting().some(x => x.uid === c.uid) ? { full: !T.G || (T.players.length >= cfg.max && playing()), over: T.G?.phase === "gameOver", join: T.G && engine.JOIN && T.players.length < cfg.max && engine.canAdd(T.G) ? "round" : null, max: cfg.max, others: waiting().filter(x => x.uid !== c.uid).map(x => x.name) } : null,
      code: T.code, game: T.game, n: T.n, hostPid: T.hostPid, settings: T.settings, me: c.pid || null, left: !!c.left,
      players: T.players.map(p => ({ id: p.id, name: p.name, online: online(p.id), mine: p.uid === c.uid })),
      bots: T.bots, G: T.G ? 1 : null, view, note: T.note,
      clock: T.clock ? { key: T.clock.key, left: Math.max(0, T.clock.deadline - Date.now()), total: (T.settings.timer || 60) * 1000, waiting: T.clock.waiting } : null,
      idle: isHost(c) ? idleSeats() : [],
    };
  }
  const send = (c, msg) => { try { if (c.ws.readyState === 1) c.ws.send(JSON.stringify(msg)); } catch { /* gone */ } };
  function broadcast(bump = true) {
    if (bump) T.n += 1;
    trackIdle(Date.now());      // a player who reconnects and drops again within a second must not keep the old "offline since"
    countVotes(); seatWaiting(); joinNow(); fixHost(); checkOver();
    if (T.conns.size) T.seen = Date.now();
    if (T.bots.length && T.G) { clearTimeout(botTimer); botTimer = setTimeout(botTick, T.out.length && T.bots.some(b => T.out.includes(b) && engine.waitingOn(T.G).includes(b)) ? 250 : 1100); }
    updateClock();
    const night = nightNow();
    for (const c of T.conns) send(c, { t: "state", st: stateFor(c, night) });
    T.touched = Date.now(); onDirty();
  }
  const err = (c, msg) => send(c, { t: "err", msg });

  // ------------------------------------------------------------ running the game (same rules as the old shared/room.js runner)
  const timerKey = G => (engine.timerKey ? engine.timerKey(G) : String(G.seq));
  function updateClock() {
    const G = T.G;
    const w = G && G.phase !== "gameOver" ? engine.waitingOn(G) : [];
    if (!w.length) { T.clock = null; return; }
    const key = timerKey(G);
    if (!T.clock || T.clock.key !== key) T.clock = { key, deadline: Date.now() + (T.settings.timer || 60) * 1000, waiting: w };
    else T.clock.waiting = w;
  }
  function expire() {
    const G = T.G, who = engine.waitingOn(G), names = [];
    for (const pid of who) {
      let a = null;
      try { a = (engine.smartAction || engine.autoAction)(G, pid); } catch { a = null; }
      if (!a) continue;
      const before = G.seq;
      applyAct(pid, a, null, true);
      if (T.G.seq !== before) names.push(nameOf(pid));
    }
    if (names.length) { T.note = { n: T.n + 1, msg: `Time's up: a move was made for ${names.join(", ")}.` }; broadcast(); }
    else if (T.clock) T.clock.deadline = Date.now() + 5000;
  }
  function botTick() {
    if (!T.G || !T.bots.length || T.G.phase === "gameOver") return;
    const free = engine.botMovers ? engine.botMovers(T.G, T.bots) : [];
    for (const pid of [...new Set([...engine.waitingOn(T.G), ...free])].filter(p => T.bots.includes(p))) {
      let a = null;
      try { a = T.out.includes(pid) ? engine.idleAction(T.G, pid) : engine.botAction ? engine.botAction(T.G, pid, T.bots) : (engine.smartAction || engine.autoAction)(T.G, pid); } catch { a = null; }
      if (a) { applyAct(pid, a, null, true); return; }
    }
    if (free.length) { clearTimeout(botTimer); botTimer = setTimeout(botTick, 1500); }
  }
  function schedule() {
    clearTimeout(timer);
    const t = T.G ? timers(T.G) : null;
    if (!t) return;
    const seq = T.G.seq;
    timer = setTimeout(() => { if (T.G && T.G.seq === seq) applyAct(t.pid || T.hostPid, t.action, null, true); }, t.ms);
  }
  function applyAct(pid, a, c, internal) {
    if (!T.G) return;
    if ((cfg.hostOnly || []).includes(a?.type) && !internal && pid !== T.hostPid) return;
    try { if (!joinRound(pid, a)) engine.act(T.G, pid, a); } catch (e) { if (c) err(c, e.message); return; }
    schedule(); broadcast();
  }
  function botSeat(pid, msg) {
    T.bots = [...new Set([...T.bots, pid])];
    T.note = { n: T.n + 1, msg };
  }

  // ------------------------------------------------------------ messages from a device
  const api = {
    T,
    attach(c) { T.conns.add(c); },
    detach(c) { T.conns.delete(c); trackIdle(Date.now()); broadcast(false); },
    // a device arrives (or comes back) with its verified account
    hello(c, name) {
      name = String(name || "").replace(/\s+/g, " ").trim().slice(0, 18) || "Player";
      c.name = name;
      const seat = seatOf(c.uid);
      if (seat && T.G && T.out.includes(seat.id)) { c.pid = null; return broadcast(false); }     // voted out: next game
      if (seat) {
        if (c.left) { c.pid = null; return broadcast(false); }
        c.pid = seat.id;
        if (!T.G) seat.name = name;
        else if (T.bots.includes(seat.id)) { T.bots = T.bots.filter(x => x !== seat.id); T.note = { n: T.n + 1, msg: `${seat.name} is back.` }; }
        return broadcast();
      }
      if (T.G) {                                                 // mid-game, no seat: they wait for the next game
        c.pid = null;
        if (!T.greeted?.includes(c.uid) && !c.left) { T.greeted = [...(T.greeted || []), c.uid]; T.note = { n: T.n + 1, msg: `${name} is here and will join ${engine.JOIN ? "as soon as they can" : "the next game"}.` }; return broadcast(); }
        return broadcast(false);
      }
      if (T.players.length >= cfg.max) { err(c, `The table is full (${cfg.max} players).`); return broadcast(false); }
      const p = { id: "p" + rid(), name, uid: c.uid };
      T.players.push(p); c.pid = p.id;
      if (!T.hostPid) T.hostPid = p.id;
      broadcast();
    },
    claim(c, pid) {
      const p = T.players.find(x => x.id === pid);
      if (!p) return;
      if (p.uid !== c.uid) return err(c, NOT_YOURS);
      if (T.G && T.out.includes(pid)) return err(c, "The table voted to play on without you. You can join the next game.");
      c.pid = p.id; c.left = false;
      T.bots = T.bots.filter(x => x !== p.id);
      broadcast();
    },
    act(c, a) {
      if (!c.pid || !a || typeof a !== "object") return;
      applyAct(c.pid, a, c, false);
    },
    start(c) {
      if (!isHost(c) || T.G) return;
      if (T.players.length < cfg.min) return err(c, `You need at least ${cfg.min} players.`);
      T.out = [];
      try { newGame(); } catch (e) { return err(c, e.message); }
      T.bots = []; T.note = null; schedule(); broadcast();
    },
    settings(c, patch) {
      if (!isHost(c) || T.G || !patch || typeof patch !== "object") return;
      Object.assign(T.settings, JSON.parse(JSON.stringify(patch))); broadcast();
    },
    kick(c, pid) {
      if (!isHost(c) || T.G || pid === c.pid) return;
      T.players = T.players.filter(p => p.id !== pid);
      for (const x of T.conns) if (x.pid === pid) { x.pid = null; x.kicked = true; }
      broadcast();
    },
    removeIdle(c, pid) {
      if (!isHost(c)) return;
      const p = idleSeats().find(x => x.id === pid); if (!p) return;
      T.offlineSince.delete(pid);
      if (!engine.removeSeat) { botSeat(pid, `${p.name} was disconnected and has been removed. A bot is playing their seat.`); return broadcast(); }
      try { engine.removeSeat(T.G, pid); } catch (e) { return err(c, e.message); }
      T.out.push(pid);
      T.note = { n: T.n + 1, msg: `${p.name} was disconnected and has been removed.` };
      schedule(); broadcast();
    },
    playFor(c, pid) {
      if (!isHost(c) || !T.G) return;
      let a = null; try { a = engine.autoAction(T.G, pid); } catch { a = null; }
      if (a) applyAct(pid, a, c, true);
    },
    // one player's vote to play on without someone who left (yes: false takes it back)
    voteOut(c, pid, yes) {
      if (!c.pid || !voters(pid).includes(c.pid) || !awaySeats().some(p => p.id === pid)) return;
      const v = (T.votes[pid] || []).filter(x => x !== c.pid);
      T.votes[pid] = yes === false ? v : [...v, c.pid];
      broadcast();
    },
    // "Play again": the same people and settings, plus anyone waiting. It passes through the lobby for a moment, as if the
    // host had gone back and tapped Start, so every phone puts the old game away first.
    rematch(c) {
      if (!isHost(c) || T.G?.phase !== "gameOver") return;
      toLobby(); T.soon = true; T.note = { n: T.n + 1, msg: "Dealing a new game…" }; broadcast();
      setTimeout(() => {
        if (!T.soon) return; T.soon = false; if (T.G) return;
        const no = why => { T.note = { n: T.n + 1, msg: why }; broadcast(); };
        if (T.players.length < cfg.min) return no(`You need at least ${cfg.min} players.`);
        try { newGame(); } catch (e) { return no(e.message); }
        schedule(); broadcast();
      }, 900);
    },
    watch(c, pid) {
      if (!pid) { c.watch = null; return broadcast(false); }
      if (!mayWatch(c) || !T.G.players.some(p => p.id === pid)) return;
      if (!c.watch) T.note = { n: T.n + 1, msg: `${c.name} is watching and can see everyone's cards.` };
      const first = !c.watch; c.watch = pid; c.ink = null; broadcast(first);
    },
    // the host ends the session: everyone gets the full tally, and the next game starts a new score
    endNight(c) {
      if (!isHost(c) || playing() || !results) return;
      const t = results.endNight(T.players.filter(p => !T.bots.includes(p.id) && !T.out.includes(p.id)).map(p => p.uid));
      if (t) { T.tally = t; broadcast(); }
    },
    back(c) { if (isHost(c) && T.G) { quit("host went back to the lobby"); toLobby(); broadcast(); } },
    // for "Back to your table" on the home page
    // for friends: what's on here, and could one more person sit down ("join"), only watch, or neither (null)
    social() {
      const on = playing(), full = T.players.length >= cfg.max;
      return { game: T.game, code: T.code, playing: on, how: full ? (on ? "watch" : null) : on && !engine.JOIN ? "watch" : "join" };
    },
    seatFor(uid) {
      const p = seatOf(uid); if (!p || (T.G && T.out.includes(p.id))) return null;
      return { game: T.game, code: T.code, seen: T.seen, playing: playing(), over: T.G?.phase === "gameOver", away: T.bots.includes(p.id), here: T.players.filter(x => x.id !== p.id && online(x.id)).map(x => x.name), players: T.players.filter(x => x.id !== p.id).map(x => x.name) };
    },
    move(c, m) {
      if (!isHost(c) || !m?.path || !m?.code) return;
      for (const x of T.conns) if (x !== c) send(x, { t: "move", path: String(m.path).slice(0, 30), code: String(m.code).slice(0, 8) });
    },
    leave(c) {
      const pid = c.pid; if (!pid) return;
      c.left = true;
      for (const x of T.conns) if (x.pid === pid) { x.pid = null; x.left = true; }
      if (!T.G) {
        T.players = T.players.filter(p => p.id !== pid);
        if (T.hostPid === pid) T.hostPid = null;
      } else botSeat(pid, `${nameOf(pid)} left the game. A bot is playing their seat.`);
      if (T.hostPid === pid) T.hostGone = 1;       // hand the host role on straight away
      broadcast();
    },
    rejoin(c, name) {
      c.left = false;
      const seat = seatOf(c.uid);
      if (seat && T.G && !T.out.includes(seat.id)) return api.claim(c, seat.id);
      api.hello(c, name);
    },
    // every second: turn clock, idle tracking, host hand-over, and a state refresh every few seconds for countdowns
    tick(now, k) {
      trackIdle(now);
      const before = T.hostPid; fixHost(now);
      if (T.G && T.clock && now >= T.clock.deadline) expire();
      if (Object.keys(T.votes).length && countVotes()) broadcast();     // someone dropped, so fewer votes are needed now
      if (before !== T.hostPid || k % 5 === 0) broadcast(false);
    },
    // saving across restarts
    save: () => ({ code: T.code, game: T.game, cfg: T.cfg, players: T.players, hostPid: T.hostPid, settings: T.settings, G: T.G, bots: T.bots, note: T.note, n: T.n, touched: T.touched,
      out: T.out, seen: T.seen, startedAt: T.startedAt, done: T.done, tally: T.tally }),
    restore(s) {
      Object.assign(T, { players: s.players, hostPid: s.hostPid, settings: s.settings, G: s.G, bots: s.bots, note: s.note, n: s.n, touched: s.touched,
        out: s.out || [], seen: s.seen || Date.now(), startedAt: s.startedAt || 0, done: s.done || (s.G?.phase === "gameOver" ? `${s.code}.${s.G.gameId || 0}` : null), tally: s.tally || null });
      if (T.G) schedule();
    },
    stop() { clearTimeout(timer); clearTimeout(botTimer); },
  };
  return api;
}
