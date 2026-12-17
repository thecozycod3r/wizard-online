// One table on the referee server. The server is the only place a table runs: it applies every move with the game's
// own engine, plays the turn timer and the bots, and sends each device only what that player may see
// (engine.viewFor). Seats belong to a Google account (uid), checked when the device connects.

const IDLE_MS = 60000;           // a disconnected player can be removed by the host after a minute
const HOST_GRACE_MS = 4000;      // a host who drops for a moment (reload) keeps the host role
const rid = () => Math.random().toString(36).slice(2, 8);
const NOT_YOURS = "That seat belongs to another player's Google account. Pick your own seat.";

export function createTable({ code, game, engine, cfg, timers, onDirty = () => {} }) {
  const T = {
    code, game, cfg, players: [], hostPid: null, settings: structuredClone(cfg.defaults || {}), G: null, bots: [],
    note: null, n: 0, clock: null, conns: new Set(), offlineSince: new Map(), hostGone: 0, touched: Date.now(),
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
    const next = T.players.find(p => online(p.id) && !T.bots.includes(p.id)) || T.players[0];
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
    return T.players.filter(p => p.id !== T.hostPid && !T.bots.includes(p.id) && now - (T.offlineSince.get(p.id) ?? now) >= IDLE_MS
      && (!engine.canRemove || engine.canRemove(T.G, p.id))).map(p => ({ id: p.id, name: p.name }));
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
  function stateFor(c) {
    let view = null;
    if (c.pid && T.G) { try { view = engine.viewFor(T.G, c.pid); } catch (e) { view = null; } }
    if (c.lite) trimStrokes(c, view);
    return {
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
    fixHost();
    if (T.bots.length && T.G) { clearTimeout(botTimer); botTimer = setTimeout(botTick, 1100); }
    updateClock();
    for (const c of T.conns) send(c, { t: "state", st: stateFor(c) });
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
      try { a = engine.botAction ? engine.botAction(T.G, pid, T.bots) : (engine.smartAction || engine.autoAction)(T.G, pid); } catch { a = null; }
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
    try { engine.act(T.G, pid, a); } catch (e) { if (c) err(c, e.message); return; }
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
      const seat = seatOf(c.uid);
      if (seat) {
        if (c.left) { c.pid = null; return broadcast(false); }
        c.pid = seat.id;
        if (!T.G) seat.name = name;
        else if (T.bots.includes(seat.id)) { T.bots = T.bots.filter(x => x !== seat.id); T.note = { n: T.n + 1, msg: `${seat.name} is back.` }; }
        return broadcast();
      }
      if (T.G) { c.pid = null; return broadcast(false); }       // mid-game, no seat: they watch the "Which player are you?" screen
      if (T.players.length >= cfg.max) return err(c, `The table is full (${cfg.max} players).`);
      const p = { id: "p" + rid(), name, uid: c.uid };
      T.players.push(p); c.pid = p.id;
      if (!T.hostPid) T.hostPid = p.id;
      broadcast();
    },
    claim(c, pid) {
      const p = T.players.find(x => x.id === pid);
      if (!p) return;
      if (p.uid !== c.uid) return err(c, NOT_YOURS);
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
      try { T.G = engine.newGame(T.players.map(p => ({ id: p.id, name: p.name })), T.settings); } catch (e) { return err(c, e.message); }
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
      T.note = { n: T.n + 1, msg: `${p.name} was disconnected and has been removed.` };
      schedule(); broadcast();
    },
    playFor(c, pid) {
      if (!isHost(c) || !T.G) return;
      let a = null; try { a = engine.autoAction(T.G, pid); } catch { a = null; }
      if (a) applyAct(pid, a, c, true);
    },
    back(c) { if (isHost(c) && T.G) { T.G = null; T.bots = []; T.clock = null; clearTimeout(timer); broadcast(); } },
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
      if (seat && T.G) return api.claim(c, seat.id);
      api.hello(c, name);
    },
    // every second: turn clock, idle tracking, host hand-over, and a state refresh every few seconds for countdowns
    tick(now, k) {
      trackIdle(now);
      const before = T.hostPid; fixHost(now);
      if (T.G && T.clock && now >= T.clock.deadline) expire();
      if (before !== T.hostPid || k % 5 === 0) broadcast(false);
    },
    // saving across restarts
    save: () => ({ code: T.code, game: T.game, cfg: T.cfg, players: T.players, hostPid: T.hostPid, settings: T.settings, G: T.G, bots: T.bots, note: T.note, n: T.n, touched: T.touched }),
    restore(s) {
      Object.assign(T, { players: s.players, hostPid: s.hostPid, settings: s.settings, G: s.G, bots: s.bots, note: s.note, n: s.n, touched: s.touched });
      if (T.G) schedule();
    },
    stop() { clearTimeout(timer); clearTimeout(botTimer); },
  };
  return api;
}
