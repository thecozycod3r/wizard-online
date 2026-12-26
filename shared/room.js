// Table Night table logic shared by every game: lobby, share link, join by name, seat from any device, host tools.
// Since 7 Dec 2026 every table runs on the referee server (server/ in this repo): phones send moves, the server checks
// who sent them (Google sign-in), applies them with the game's engine and sends each phone only its own view.
// Same API as before, so the games didn't change:
//
//   const room = createRoom({ prefix, letter, engine, defaults, minPlayers, maxPlayers, hostOnly, onUpdate, toast })
//   room.create(name) · room.join(name) · room.claim(pid) · room.act(action) · room.start()
//   room.settings(patch) · room.kick(pid) · room.playFor(pid) · room.backToLobby() · room.leave() · room.rejoin()
//   room.voteOut(pid, yes) · room.moveTo(path, letter) · room.clock()
//   room.S — { mode, code, me, lobby, view, online, status, error, net, isHost, bots, left, away, out, night }
//     away = players who left or dropped, with the votes to play on without them; out = the table voted me out of this game
//
// "Host" is the player who started the table (or, if they drop, the next player online): they start the game, change
// the settings, remove players. The game itself runs on the server, so nobody's phone has to stay awake for it.
// (The old peer-to-peer version is in git history, before this date.)

import { newCode, normCode } from "./net.js";
import { refereeWs } from "./config.js";
import { debugShow } from "./debug.js";
import { awayBar } from "./away.js";
import { nightBar } from "./night.js";
import { waitCard } from "./waiting.js";
import { roomFriends } from "./friends.js";
import { firstGuide } from "./guide.js";
import { notePlayed } from "./recent.js";
import { requireUser, idToken, logJoin } from "./auth.js";
import { installNudge } from "./install.js";

const LS = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage off */ } },
};
const URL_WS = refereeWs();
const GAME = location.pathname.split("/").filter(Boolean)[0] || "";

export function createRoom(cfg) {
  const { prefix, defaults = {}, minPlayers = 2, maxPlayers = 6, hostOnly = [], onUpdate = () => {}, toast = () => {} } = cfg;
  const userP = requireUser();
  const Q = new URLSearchParams(location.search);
  const arrive = { name: Q.get("n"), create: normCode(Q.get("new")) };
  const S = { bots: [], left: false, away: [], out: false, night: null, tally: null, wait: null, watching: null, canWatch: false, watchers: [], mode: "landing", code: normCode(Q.get("g")), me: null, lobby: null, view: null, online: {}, status: "", error: "", net: true, isHost: false };
  let ws = null, ME = null, last = null, lastAt = 0, wasSeated = false, creating = false, lastNote = null;
  let clockSeen = null, clockAt = 0, backoff = 500, reconnectT = null, helloT = null, joined = false, triedAt = 0;
  const meKey = () => `${prefix}me-${S.code}`;

  // ------------------------------------------------ connection
  function send(m) { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); }
  async function hello() {
    let jwt; try { jwt = await idToken(); } catch { jwt = null; }
    send({ t: "hello", lite: 1, jwt, room: S.code, game: GAME, name: ME.name, left: S.left, create: creating,
      cfg: creating ? { min: minPlayers, max: maxPlayers, hostOnly, defaults } : undefined });
  }
  function connect() {
    clearTimeout(reconnectT);
    if (ws && (ws.readyState === 0 || ws.readyState === 1)) return;
    triedAt = Date.now();
    try { ws = new WebSocket(URL_WS); } catch (e) { return retry(); }
    const me = ws;
    me.onopen = () => { backoff = 500; lastAt = Date.now(); hello(); };
    me.onmessage = ev => { if (me === ws) { lastAt = Date.now(); onMessage(ev.data); } };
    me.onclose = () => { if (me !== ws) return; ws = null; setNet(false); retry(); };
    me.onerror = () => { try { me.close(); } catch { /* closed */ } };
  }
  function retry() {
    clearTimeout(reconnectT);
    reconnectT = setTimeout(connect, backoff);
    backoff = Math.min(backoff * 2, 8000);
  }
  function setNet(ok) { if (S.net !== ok) { S.net = ok; onUpdate(S.view); } }
  // phones close sockets in the background: when the page wakes, reconnect at once instead of waiting
  const wake = () => {
    if (!ME) return;
    if (!ws || ws.readyState > 1 || Date.now() - lastAt > 12000) { const old = ws; ws = null; try { old?.close(); } catch { /* */ } backoff = 300; connect(); }
  };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") wake(); });
  addEventListener("pageshow", e => { if (e.persisted) wake(); });
  addEventListener("online", wake);
  addEventListener("offline", () => { setNet(false); const old = ws; ws = null; try { old?.close(); } catch { /* */ } });   // reconnects on "online"
  // safety net, whatever the browser did or didn't tell us: the server talks every few seconds, so a silent connection, an
  // attempt that hangs, or no connection at all (some phones never fire "online" after losing signal) means try again
  setInterval(() => {
    if (!ME) return;
    const now = Date.now(), st = ws ? ws.readyState : 3;
    if (st === 1 ? now - lastAt > 15000 : now - triedAt > 9000) { if (st === 0) { const old = ws; ws = null; try { old.close(); } catch { /* */ } } wake(); }
  }, 3000);

  function onMessage(raw) {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === "state") { setNet(true); return apply(m.st); }
    if (m.t === "social") { S.social = m; return friendsUi.update(); }
    if (m.t === "socmsg") return friendsUi.say(m);
    if (m.t === "err") {
      toast(m.msg);
      if (S.mode === "connecting") { S.mode = "join"; S.error = m.msg; S.status = ""; onUpdate(null); }
      else if (S.mode === "claim") { S.status = ""; S.error = m.msg; onUpdate(S.view); }
      return;
    }
    if (m.t === "notable") {     // no such table yet: after "play again" the host's new table opens a moment later
      setNet(true);
      S.status = "Waiting for the table… ask a player to open the game."; onUpdate(null);
      clearTimeout(helloT); helloT = setTimeout(hello, 2500);
      return;
    }
    if (m.t === "autherr") { S.mode = "join"; S.error = m.msg; onUpdate(null); return; }
    if (m.t === "move" && ME && m.path && m.code) {    // "Play again, same group": follow the host to the new table
      setTimeout(() => { location.href = `../${m.path}/?g=${m.code}&n=${encodeURIComponent(ME.name)}`; }, 1200);
    }
  }

  // ------------------------------------------------ what the server says
  // a shared drawing arrives as "what's new since last time" (server/table.js trimStrokes); put the whole board back together
  let board = [];
  function fillInk(view) {
    const d = view?.ink; if (!d) return;
    const b = (d.full ? [] : board).slice(0, d.len);
    for (const [i, from, s] of d.up) b[i] = from ? { ...s, p: b[i].p.concat(s.p) } : s;
    view.strokes = board = b; delete view.ink;
  }
  function apply(st) {
    if (!st || st.code !== S.code) return;
    fillInk(st.view);
    creating = false;
    last = st; S.status = "";
    clockSeen = st.clock; clockAt = Date.now();
    if (lastNote === null) lastNote = st.note?.n ?? 0;
    else if (st.note && st.note.n > lastNote) { lastNote = st.note.n; (S.notes ||= []).push(st.note.msg); toast(st.note.msg); }
    S.away = st.away || []; S.out = !!st.out; S.night = st.night || null; S.tally = st.tally || null; S.wait = st.wait || null; S.canWatch = !!st.canWatch; S.watchers = st.watchers || [];
    const wasWatching = S.watching; S.watching = st.watch || null;
    S.me = st.me || null; S.bots = st.bots || [];
    S.isHost = !!st.me && st.me === st.hostPid;
    if (S.me) { S.left = false; wasSeated = true; if (!joined) { joined = true; logJoin(prefix, S.code, ME?.name); notePlayed(GAME); }
      if (st.G) firstGuide(GAME, false); else if (!st.soon) firstGuide(GAME, true).then(() => installNudge(S.mode === "lobby")); }
    S.lobby = { code: st.code, hostId: st.hostPid, settings: st.settings, players: st.players.map(p => ({ id: p.id, name: p.name, online: p.online })) };
    S.online = Object.fromEntries(st.players.map(p => [p.id, p.online]));
    const prev = S.view;
    if (S.watching && st.view) {          // drawn exactly as that player sees it; nothing can be played (the server refuses it too)
      S.me = S.watching; S.isHost = false; S.view = st.view; S.mode = "game"; S.error = ""; firstGuide(GAME, false);
      return onUpdate(wasWatching === S.watching ? prev : st.view);
    }
    if (!S.me) {
      const keepErr = S.mode === "claim" && S.error;
      S.view = null;
      if (S.left) { S.mode = "left"; return onUpdate(prev); }
      if (st.G) { S.mode = "claim"; S.error = keepErr || (wasSeated ? "You're now playing on another device. Pick your seat to move back here." : ""); }
      else if (wasSeated) { S.mode = "join"; S.error = "The host removed you from the table."; }
      else S.mode = "connecting";
      return onUpdate(prev);
    }
    try {
      if (st.G) { S.view = st.view; S.mode = S.view ? "game" : "claim"; }
      else { S.view = null; S.mode = "lobby"; }
      S.error = "";
      onUpdate(prev);
    } catch (e) { debugShow("apply: " + (e.stack || e)); throw e; }
  }

  async function begin(name) {
    await userP;
    ME = { name }; LS.set(meKey(), ME); LS.set("g4f-name", name);
    connect();
  }

  // ------------------------------------------------ public API
  const api = {
    S,
    get isHost() { return S.isHost; },
    get hostSettings() { return S.isHost ? S.lobby?.settings : undefined; },
    async create(name, code) {
      S.code = normCode(code) || newCode(cfg.letter);
      creating = true;
      history.replaceState(null, "", `?g=${S.code}`);
      S.mode = "connecting"; S.status = "Opening the table…"; onUpdate(null);
      await begin(name);
    },
    async join(name) {
      S.mode = "connecting"; S.error = ""; S.status = "Connecting…"; onUpdate(null);
      await begin(name);
      setTimeout(() => { if (!last && S.mode === "connecting" && !S.status.startsWith("Waiting")) { S.status = "Still connecting… check your internet."; onUpdate(null); } }, 8000);
    },
    savedName: () => LS.get(meKey())?.name || null,
    lastName: () => LS.get("g4f-name") || "",
    claim(pid) { S.status = "Taking your seat…"; S.error = ""; onUpdate(S.view); send({ t: "claim", pid }); },
    watch(pid) { send({ t: "watch", pid }); },
    act(a) { if (S.watching) return toast("You're watching this game."); if (!S.net) toast("Reconnecting… try again in a moment."); send({ t: "act", a }); },
    start() {
      if (!S.isHost) return;
      if ((S.lobby?.players.length || 0) < minPlayers) return toast(`You need at least ${minPlayers} players.`);
      send({ t: "start" });
    },
    settings(patch) { if (S.isHost) send({ t: "settings", patch }); },
    kick(pid) { if (S.isHost) send({ t: "kick", pid }); },
    endNight() { send({ t: "endNight" }); },
    voteOut(pid, yes = true) { send({ t: "voteOut", pid, yes }); },
    playFor(pid) { send({ t: "playFor", pid }); },
    rematch() { send({ t: "rematch" }); },
    backToLobby() { send({ t: "back" }); },
    // host only: take everyone at this table to a new table of another game
    moveTo(path, letter) {
      if (!S.isHost || !ME) return;
      const code = newCode(letter);
      send({ t: "move", path, code });
      setTimeout(() => { location.href = `../${path}/?new=${code}&n=${encodeURIComponent(ME.name)}`; }, 300);
    },
    leave() {
      if (S.watching) return api.watch(null);
      if (!S.me) return;
      S.left = true; send({ t: "leave" });
      S.mode = "left"; S.view = null; onUpdate(null);
    },
    rejoin() {
      S.left = false; S.mode = "connecting"; S.status = "Joining…"; onUpdate(null);
      send({ t: "rejoin", name: ME?.name });
    },
    linkFor: code => `${location.origin}${location.pathname}?g=${code}`,
    soc(op, more) { send({ t: "soc", op, ...more }); },
    get name() { return ME?.name || ""; },
    clock() {
      const c = clockSeen && { ...clockSeen, left: clockSeen.left - (Date.now() - clockAt) };
      return c ? { ...c, left: Math.max(0, c.left) } : null;
    },
  };
  awayBar(api); nightBar(api); waitCard(api, GAME); const friendsUi = roomFriends(api, GAME);
  window.__tnRoom = api;
  // arriving from "play again": a guest joins with the name they had; the host opens the new table
  if (arrive.name) {
    LS.set("g4f-name", arrive.name);
    if (arrive.create) setTimeout(() => api.create(arrive.name, arrive.create), 0);
    else if (S.code) { if (!LS.get(meKey())) LS.set(meKey(), { name: arrive.name }); history.replaceState(null, "", `?g=${S.code}`); }
  }
  return api;
}
