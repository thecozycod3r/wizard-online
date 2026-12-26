// Table Night referee server. Phones connect over WebSocket (/ws), prove who they are with their Supabase sign-in
// token, and the server runs every table (server/table.js). Tables are saved to disk, so a restart doesn't end games.
//
//   PORT=8787 SITE_DIR=.. DATA_DIR=./data node index.js
//   ALLOW_TEST=1 → also accept "test:<uid>" tokens (local test suites only; never set in production)

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { WebSocketServer } from "ws";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { createTable } from "./table.js";
import { openResults } from "./results.js";
import { openFriends } from "./friends.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PORT = +process.env.PORT || 8787;
const SITE = path.resolve(HERE, process.env.SITE_DIR || "..");
const DATA = path.resolve(HERE, process.env.DATA_DIR || "./data");
const ALLOW_TEST = process.env.ALLOW_TEST === "1";
const SUPABASE = process.env.SUPABASE_URL || "https://unbfxlwruokzidaisqdl.supabase.co";
const JWKS = createRemoteJWKSet(new URL(`${SUPABASE}/auth/v1/.well-known/jwks.json`));
const ORIGINS = (process.env.ORIGINS || "https://table-night-games.vercel.app,https://games-4-free.vercel.app,https://wizard30.vercel.app").split(",");
const log = (...a) => console.log(new Date().toISOString(), ...a);

// ------------------------------------------------------------------ who is this
async function verify(jwt) {
  if (typeof jwt !== "string") throw new Error("not signed in");
  if (ALLOW_TEST && jwt.startsWith("test:")) return { uid: jwt.slice(5, 60), email: "" };
  const { payload } = await jwtVerify(jwt, JWKS, { issuer: `${SUPABASE}/auth/v1`, audience: "authenticated" });
  if (!payload.sub) throw new Error("no user");
  return { uid: payload.sub, email: payload.email || "" };
}

// ------------------------------------------------------------------ games
const engines = new Map();
const FOLDER = { unoflip: "uno", nomercy: "uno" };     // these share one engine
async function engineFor(game) {
  if (!/^[a-z0-9-]{2,20}$/.test(game)) throw new Error("unknown game");
  if (!engines.has(game)) {
    const file = path.join(SITE, FOLDER[game] || game, "engine.js");
    if (!fs.existsSync(file)) throw new Error("unknown game");
    engines.set(game, import(pathToFileURL(file).href).then(async E => {
      // games whose cards live in a catalog the page fetches (Cards Against Humanity): load it here too
      const cat = path.join(path.dirname(file), "catalog.json");
      if (E.setCatalog && fs.existsSync(cat)) {
        const data = JSON.parse(fs.readFileSync(cat, "utf8"));
        const tidy = path.join(path.dirname(file), "tidy.js");
        if (fs.existsSync(tidy)) (await import(pathToFileURL(tidy).href)).tidy(data.cards);
        E.setCatalog(data);
      }
      return E;
    }));
  }
  return engines.get(game);
}
function timersFor(game, E) {
  if (game === "wizard") return G => (G.phase === "trickShow" ? { ms: 1600, action: { type: "resolve" } } : G.phase === "roundEnd" ? { ms: 15000, action: { type: "nextRound" } } : null);
  return E.pause ? G => E.pause(G) : () => null;
}
function cleanCfg(c, E) {
  c = c && typeof c === "object" ? c : {};
  const hi = Math.min(+c.max || E.MAX_PLAYERS || 12, 20), lo = Math.max(+c.min || E.MIN_PLAYERS || 2, 1);
  return { min: lo, max: Math.max(hi, lo), hostOnly: Array.isArray(c.hostOnly) ? c.hostOnly.map(String).slice(0, 10) : [], defaults: c.defaults && typeof c.defaults === "object" ? JSON.parse(JSON.stringify(c.defaults)) : {} };
}

// ------------------------------------------------------------------ tables
const results = openResults(DATA, log);
const tables = new Map(), people = new Set();      // people: every open connection
const friends = openFriends(DATA, { tables, conns: () => people, met: results.metWith, log });
let dirty = false;
const codeOk = c => typeof c === "string" && /^[A-Za-z0-9]{4,8}$/.test(c);
async function getTable(code, game, cfg, create) {
  let t = tables.get(code);
  if (t) return t.T.game === game ? t : null;
  if (!create) return null;
  const E = await engineFor(game);
  t = createTable({ code, game, engine: E, cfg: cleanCfg(cfg, E), timers: timersFor(game, E), onDirty: () => { dirty = true; }, results });
  tables.set(code, t); log("table", code, game);
  return t;
}
function save() {
  if (!dirty) return; dirty = false;
  const out = [...tables.values()].map(t => t.save());
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(path.join(DATA, "tables.tmp"), JSON.stringify(out));
  fs.renameSync(path.join(DATA, "tables.tmp"), path.join(DATA, "tables.json"));
}
async function load() {
  try {
    const list = JSON.parse(fs.readFileSync(path.join(DATA, "tables.json"), "utf8"));
    for (const s of list) {
      try { const t = await getTable(s.code, s.game, s.cfg, true); t.restore(s); } catch (e) { log("restore failed", s.code, e.message); }
    }
    log("restored", tables.size, "tables");
  } catch { /* first start */ }
}

// ------------------------------------------------------------------ connections
const server = http.createServer((req, res) => {
  if (req.url === "/health") { res.writeHead(200, { "content-type": "text/plain" }); return res.end(`ok ${tables.size} tables`); }
  res.writeHead(404); res.end();
});
const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 64 * 1024 });
wss.on("connection", (ws, req) => {
  const origin = req.headers.origin || "";
  if (!ALLOW_TEST && !ORIGINS.includes(origin)) { ws.close(1008, "origin"); return; }
  const c = { ws, uid: null, pid: null, table: null, left: false, budget: 40, alive: true, home: false, soc: "" };
  people.add(c);
  ws.on("pong", () => { c.alive = true; });
  ws.on("message", async raw => {
    if (--c.budget < 0) return;                       // flood guard: refilled every second
    let m; try { m = JSON.parse(raw); } catch { return; }
    try {
      if (m.t === "hello") {
        const who = await verify(m.jwt);
        if (c.uid && c.uid !== who.uid) return;        // one account per connection
        c.uid = who.uid;
        const game = String(m.game || "");
        if (!codeOk(m.room)) return ws.send(JSON.stringify({ t: "err", msg: "That table code doesn't look right." }));
        const t = await getTable(String(m.room).toUpperCase(), game, m.cfg, !!m.create);
        if (!t) return ws.send(JSON.stringify({ t: "notable" }));
        if (c.table !== t) { c.table?.detach(c); c.table = t; t.attach(c); }
        c.left = !!m.left; c.lite = !!m.lite; c.ink = null;      // a fresh hello gets the whole drawing once
        friends.seen(c.uid, m.name); c.soc = "";
        t.hello(c, m.name); return friends.push();
      }
      if (m.t === "home") {                             // the home page: my scores and the tables I'm sitting at
        const { uid } = await verify(m.jwt), now = Date.now();
        const mine = [...tables.values()].map(t => t.seatFor(uid)).filter(t => t && now - t.seen < 12 * 36e5).sort((a, b) => b.seen - a.seen).slice(0, 3);
        return ws.send(JSON.stringify({ t: "home", tables: mine.map(({ seen, ...t }) => ({ ...t, ago: now - seen })), stats: results.statsFor(uid, now) }));
      }
      if (m.t === "social") {                           // the home page stays connected for friends and invites
        const { uid } = await verify(m.jwt); if (c.uid && c.uid !== uid) return;
        c.uid = uid; c.home = true; c.soc = ""; friends.seen(uid, m.name); return friends.push();
      }
      if (m.t === "soc") { if (c.uid) friends.op(c, m); return; }
      const t = c.table; if (!t || !c.uid) return;
      switch (m.t) {
        case "act": return t.act(c, m.a);
        case "claim": return t.claim(c, String(m.pid || ""));
        case "start": return t.start(c);
        case "settings": return t.settings(c, m.patch);
        case "kick": return t.kick(c, String(m.pid || ""));
        case "removeIdle": return t.removeIdle(c, String(m.pid || ""));
        case "voteOut": return t.voteOut(c, String(m.pid || ""), m.yes);
        case "playFor": return t.playFor(c, String(m.pid || ""));
        case "back": return t.back(c);
        case "rematch": return t.rematch(c);
        case "watch": return t.watch(c, m.pid ? String(m.pid) : null);
        case "endNight": return t.endNight(c);
        case "move": if (c.pid && c.pid === t.T.hostPid && codeOk(m.code)) friends.moved(t.T.code, String(m.path || ""), String(m.code).toUpperCase()); return t.move(c, m);
        case "leave": return t.leave(c);
        case "rejoin": return t.rejoin(c, m.name);
        case "ping": return ws.send('{"t":"pong"}');
      }
    } catch (e) {
      if (["hello", "home", "social"].includes(m?.t)) { ws.send(JSON.stringify({ t: "autherr", msg: "Please sign in again." })); }
      else log("error", m?.t, e.stack || e);
    }
  });
  ws.on("close", () => { people.delete(c); c.table?.detach(c); });
});

let k = 0;
setInterval(() => {
  k++; const now = Date.now();
  for (const t of tables.values()) {
    try { t.tick(now, k); } catch (e) { log("tick", t.T.code, e.message); }
    if (!t.T.conns.size && now - t.T.seen > 2 * 864e5) { t.stop(); tables.delete(t.T.code); dirty = true; }   // quiet for 2 days
  }
  if (k % 2 === 0) try { friends.push(); } catch (e) { log("friends", e.stack || e); }
  if (k % 60 === 0) friends.tidy();
  if (k % 5 === 0) save();
}, 1000);
// connection upkeep: refill each device's message budget, drop dead sockets
setInterval(() => {
  for (const c of people) c.budget = 40;
}, 1000);
setInterval(() => {
  for (const ws of wss.clients) { if (ws._dead) { ws.terminate(); continue; } ws._dead = true; ws.ping(); }
}, 5000);   // a phone that vanished without closing (signal lost) is dropped within ~10 s
wss.on("connection", ws => ws.on("pong", () => { ws._dead = false; }));
process.on("SIGTERM", () => { dirty = true; save(); process.exit(0); });
process.on("SIGINT", () => { dirty = true; save(); process.exit(0); });

await load();
server.listen(PORT, () => log(`referee on :${PORT} (site ${SITE}${ALLOW_TEST ? ", TEST tokens allowed" : ""})`));
