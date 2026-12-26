// Friends, groups and invites against a real referee process.   node shared/test/friends.mjs   (starts its own on port 8799)
import { spawn } from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { createRequire } from "node:module";
const WS = createRequire(new URL("../../server/index.js", import.meta.url))("ws"), ROOT = new URL("../../", import.meta.url).pathname, dir = fs.mkdtempSync(path.join(os.tmpdir(), "tnfr-")), PORT = 8799;
const sleep = ms => new Promise(r => setTimeout(r, ms)); let bad = 0, srv; const ok = (n, c, d) => { console.log(c ? "PASS" : "FAIL", n, c ? "" : JSON.stringify(d)?.slice(0, 300)); if (!c) bad++; };
const boot = async () => { srv = spawn("node", ["server/index.js"], { cwd: ROOT, env: { ...process.env, ALLOW_TEST: "1", DATA_DIR: dir, PORT }, stdio: ["ignore", "pipe", "inherit"] }); await new Promise(r => srv.stdout.on("data", b => String(b).includes("referee on") && r())); };
const until = async (f, ms = 5000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (f()) return true; } catch { /* not yet */ } await sleep(40); } return false; };
function dev(uid) {
  const c = { uid, raw: [], msgs: [] }; c.ws = new WS(`ws://localhost:${PORT}/ws`); c.send = m => c.ws.send(JSON.stringify(m)); c.op = (op, m) => c.send({ t: "soc", op, ...m });
  c.ws.on("message", b => { c.raw.push(String(b)); const m = JSON.parse(b); if (m.t === "social") { c.D = m; c.n = (c.n || 0) + 1; } if (m.t === "state") c.st = m.st; if (m.t === "socmsg") c.msgs.push(m); if (m.t === "socpeek") c.peek = m; });
  return new Promise(r => c.ws.on("open", () => r(c)));
}
const home = async (uid, name) => { const c = await dev(uid); c.send({ t: "social", jwt: "test:" + uid, name }); await until(() => c.D); return c; };
const sit = async (uid, name, game, room, create, cfg = { min: 2, max: 6, defaults: { timer: 90 } }) => { const c = await dev(uid); c.send({ t: "hello", jwt: "test:" + uid, name, game, room, create, cfg }); await until(() => c.st); return c; };
const F = (c, n) => c.D.friends.find(f => f.name === n);
try {
  await boot();
  const an = await home("uid-secret-ann", "Ann"), bo = await home("uid-secret-bob", "Bob"), cy = await home("uid-secret-cyd", "Cyd");
  ok("starts empty", !an.D.friends.length && !an.D.met.length && an.D.me.name === "Ann", an.D);
  bo.op("peek", { code: an.D.me.link }); ok("link shows whose it is", await until(() => bo.peek?.name === "Ann"), bo.peek);
  bo.op("useLink", { code: an.D.me.link }); ok("friend link makes friends both ways", await until(() => F(an, "Bob") && F(bo, "Ann")), an.D);
  ok("friend shows online", F(an, "Bob").on);
  cy.op("useLink", { code: "nope" }); ok("dead link refused", await until(() => cy.msgs.some(m => m.bad)));
  for (const code of [undefined, null, {}, ["x"]]) cy.op("useLink", { code }); await sleep(150); ok("junk link codes match nobody", !cy.D.friends.length);
  cy.op("add", { k: F(an, "Bob").k }); await until(() => cy.msgs.length > 5); ok("can't add someone you never met", !bo.D.asks.length, bo.D.asks);
  // a table: Ann hosts, Cyd sits down too
  let a = await sit("uid-secret-ann", "Annie", "wizard", "WAAA", true); const c1 = await sit("uid-secret-cyd", "Cyd", "wizard", "WAAA");
  ok("people at my table can be added", await until(() => a.D?.met.some(p => p.name === "Cyd")), a.D?.met);
  a.op("add", { k: a.D.met[0].k }); ok("request arrives", await until(() => cy.D.asks[0]?.name === "Ann"), cy.D.asks);
  cy.op("accept", { k: cy.D.asks[0].k }); ok("accept", await until(() => F(cy, "Ann") && F(a, "Cyd")?.here), a.D.friends);
  ok("friend sees where I am, with a way in", await until(() => F(bo, "Ann").at?.code === "WAAA" && F(bo, "Ann").at.how === "join"), F(bo, "Ann"));
  a.op("invite", { ks: a.D.friends.map(f => f.k) }); ok("invite arrives, only to who isn't here", await until(() => bo.D.invites[0]?.from === "Ann" && bo.D.invites[0].game === "wizard" && !cy.D.invites.length), [bo.D.invites, cy.D.invites]);
  ok("inviter sees it's sent", await until(() => F(a, "Bob").asked));
  a.op("invite", { ks: [F(a, "Bob").k] }); await sleep(200); ok("no doubles", bo.D.invites.length === 1);
  bo.op("no", { id: bo.D.invites[0].id }); ok("not now", await until(() => !bo.D.invites.length));
  a.op("invite", { ks: [F(a, "Bob").k] }); await sleep(300); ok("same friend can't ask again to the same table", !bo.D.invites.length);
  // in a game: silence, then it's there afterwards
  const b2 = await sit("uid-secret-bob", "Bob", "incan", "IBBB", true, { min: 1, max: 8, defaults: { timer: 90 } }), dd = await sit("uid-secret-dee", "Dee", "incan", "IBBB"), ee = await sit("uid-secret-eve", "Eve", "incan", "IBBB"); b2.send({ t: "start" }); ok("game on", await until(() => b2.st.G), b2.raw.at(-1));
  bo.ws.close(); await sleep(2300); const a2 = await sit("uid-secret-ann", "Ann", "show", "SCCC", true); await until(() => a2.D); const n = b2.n;
  a2.op("invite", { ks: [F(a2, "Bob").k] }); ok("inviter sees they're playing", await until(() => F(a2, "Bob").at?.playing && F(a2, "Bob").asked), F(a2, "Bob")); await sleep(2500); ok("nothing at all is sent to a phone mid-game", b2.n === n, [n, b2.n]);
  const watcher = await home("uid-secret-bob", "Bob"); ok("home page warns about the running game", watcher.D.busy?.game === "incan", watcher.D.busy); watcher.ws.close();
  b2.send({ t: "leave" }); ok("it's there once they're out of the game", await until(() => b2.D.invites.some(i => i.code === "SCCC")), b2.D.invites);
  // the group moves on: the invite follows
  a2.send({ t: "move", path: "coup", code: "CDDD" }); a2.ws.close(); const a3 = await sit("uid-secret-ann", "Ann", "coup", "CDDD", true, { min: 2, max: 2, defaults: { timer: 90 } });
  ok("invite follows to the next game", await until(() => b2.D.invites.some(i => i.code === "CDDD" && i.game === "coup")), b2.D.invites);
  const full = await sit("uid-secret-dee", "Dee", "coup", "CDDD"); ok("gone when the table is full", await until(() => !b2.D.invites.length), b2.D.invites);
  // groups, hiding, names
  a3.op("group", { name: "Regulars", ks: a3.D.friends.map(f => f.k) }); ok("group shows for everyone in it", await until(() => cy.D.groups[0]?.size === 3 && cy.D.groups[0].ks.length === 1), cy.D.groups);
  cy.op("hide", { on: true }); ok("hidden looks offline", await until(() => F(a3, "Cyd").on === false && !F(a3, "Cyd").at), F(a3, "Cyd"));
  cy.op("name", { name: "  Cyd   <b>  " }); ok("name change shows", await until(() => F(a3, "Cyd <b>")), a3.D.friends);
  ok("no account id is ever sent", ![an, bo, cy, a, a2, a3, b2].some(c => c.raw.filter(r => r.startsWith('{"t":"soc')).some(r => r.includes("uid-secret"))));
  srv.kill("SIGTERM"); await sleep(500); await boot(); const an2 = await home("uid-secret-ann", "X"); ok("all kept over a restart", an2.D.friends.length === 2 && an2.D.groups.length === 1 && an2.D.me.name === "Ann", an2.D);
  const cy2 = await home("uid-secret-cyd"); cy2.op("block", { k: cy2.D.friends[0].k }); ok("block ends it for both", await until(() => !cy2.D.friends.length && an2.D.friends.length === 1 && cy2.D.blocked.length === 1), an2.D.friends);
  cy2.op("useLink", { code: an2.D.me.link }); await sleep(200); ok("blocked can't come back by link", !cy2.D.friends.length); const old = an2.D.me.link; an2.op("newLink"); ok("new link", await until(() => an2.D.me.link !== old));
  an2.op("ungroup", { id: an2.D.groups[0].id }); ok("leave group", await until(() => !an2.D.groups.length)); an2.op("constructor", {}); an2.op("remove", { k: an2.D.friends[0].k }); ok("remove", await until(() => !an2.D.friends.length));
} finally { srv?.kill(); await sleep(400); fs.rmSync(dir, { recursive: true, force: true }); }
console.log(bad ? `${bad} FAILED` : "ALL PASS"); process.exit(bad ? 1 : 0);
