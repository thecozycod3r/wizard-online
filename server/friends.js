// Friends, groups and invites, saved in DATA_DIR/friends.json. A player's account id never leaves the server: other people
// see a name and an opaque key. Only accepted friends see who is online, and only they can invite.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const clean = (s, n = 18) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const rnd = n => crypto.randomBytes(n).toString("base64url");
const MAX_FRIENDS = 200, MAX_PENDING = 50, MAX_GROUPS = 12, INVITE_MS = 12 * 36e5, EMPTY_MS = 10 * 6e4;
const oops = m => { throw Object.assign(new Error(m), { say: true }); };

// tables: Map code → table (server/table.js) · conns: () => every connection with { uid, table, pid, left, home }
export function openFriends(dir, { tables, conns, met = () => new Map(), log = () => {} }) {
  const file = path.join(dir, "friends.json");
  let D = { salt: rnd(18), people: {}, pairs: [], asks: [], groups: [], invites: [] };
  try { D = { ...D, ...JSON.parse(fs.readFileSync(file, "utf8")) }; }
  catch (e) { if (e.code !== "ENOENT") { log("friends.json unreadable, kept aside", e.message); try { fs.copyFileSync(file, `${file}.bad-${Date.now()}`); } catch { /* nothing to keep */ } } }
  function save() {
    try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file + ".tmp", JSON.stringify(D)); fs.renameSync(file + ".tmp", file); } catch (e) { log("friends not saved", e.message); }
  }

  // ---- people
  const byKey = new Map();
  const key = uid => { const k = crypto.createHash("sha256").update(D.salt + uid).digest("base64url").slice(0, 14); byKey.set(k, uid); return k; };
  const person = uid => (D.people[uid] ||= { name: "", hidden: false, link: rnd(8), blocked: [] });
  const nameOf = uid => D.people[uid]?.name || metNames(uid) || "Player";
  let lastNames = new Map();
  const metNames = uid => lastNames.get(uid);
  const friendsOf = uid => D.pairs.flatMap(([a, b]) => (a === uid ? [b] : b === uid ? [a] : []));
  const areFriends = (a, b) => D.pairs.some(p => p.includes(a) && p.includes(b) && a !== b);
  const blocked = (a, b) => !!D.people[a]?.blocked.includes(b) || !!D.people[b]?.blocked.includes(a);
  const target = k => byKey.get(String(k)) || oops("That player isn't here any more.");
  function seen(uid, name) { const p = person(uid); if (!p.name && clean(name)) { p.name = clean(name); save(); } }
  function befriend(a, b) {
    if (a === b || areFriends(a, b)) return;
    if (friendsOf(a).length >= MAX_FRIENDS || friendsOf(b).length >= MAX_FRIENDS) oops("That friends list is full.");
    D.pairs.push([a, b]); D.asks = D.asks.filter(r => !(r.from === a && r.to === b) && !(r.from === b && r.to === a));
  }
  function part(a, b) {
    D.pairs = D.pairs.filter(p => !(p.includes(a) && p.includes(b)));
    D.asks = D.asks.filter(r => !(r.from === a && r.to === b) && !(r.from === b && r.to === a));
    D.invites = D.invites.filter(i => !(i.from === a && i.to === b) && !(i.from === b && i.to === a));
  }

  // ---- who I've shared a table with, newest names first
  const metCache = new Map();
  function metWith(uid) {
    let c = metCache.get(uid); if (!c || Date.now() - c.at > 20000) metCache.set(uid, c = { at: Date.now(), m: met(uid) });     // finished games; tables below are always live
    const m = new Map(c.m);
    for (const t of tables.values()) if (t.T.players.some(p => p.uid === uid)) for (const p of t.T.players) if (p.uid !== uid) m.set(p.uid, p.name);
    for (const [u, n] of m) lastNames.set(u, n);
    return m;
  }

  // ---- where people are
  function whereIs(uid) {
    let on = false, at = null;
    for (const c of conns()) if (c.uid === uid) { on = true; if (c.table && c.pid && !c.left) at = c.table; }
    return { on, at };
  }
  // a game that's running without them would hand their seat to a bot: say so before they join another table
  function busy(uid) {
    for (const t of tables.values()) { const p = t.T.players.find(p => p.uid === uid); if (p && t.social().playing && !t.T.bots.includes(p.id) && !t.T.out.includes(p.id) && Date.now() - t.T.seen < 5 * 6e4) return { game: t.T.game, code: t.T.code }; }
    return null;
  }

  // ---- invites: alive while the table is open and has a seat for them
  function openInvites(uid) {
    const now = Date.now(), out = [];
    for (const i of D.invites) {
      if (i.to !== uid || i.no) continue;
      const t = tables.get(i.code); if (!t || t.T.game !== i.game) continue;
      if (!t.T.conns.size && now - t.T.seen > EMPTY_MS) continue;
      const s = t.social(); if (s.how !== "join" || t.T.players.some(p => p.uid === uid)) continue;
      out.push({ id: i.id, from: nameOf(i.from), game: i.game, code: i.code, at: i.at, players: t.T.players.map(p => p.name), playing: s.playing });
    }
    return out.sort((a, b) => b.at - a.at);
  }
  function tidy() {
    const now = Date.now(), n = D.invites.length;
    D.invites = D.invites.filter(i => now - i.at < INVITE_MS && (tables.has(i.code) || now - i.at < 6e4 || now - (i.moved || 0) < 6e4));
    if (D.invites.length !== n) save();
  }
  // "Play something else together": invites follow the group to its next table
  function moved(from, game, code) { let hit = false; for (const i of D.invites) if (i.code === from && !i.no) { i.code = code; i.game = game; i.moved = Date.now(); hit = true; } if (hit) save(); }

  // ---- everything one device shows
  function view(c) {
    const uid = c.uid, me = person(uid), mates = friendsOf(uid), here = c.table && c.pid && !c.left ? c.table : null;
    const known = new Set([uid, ...mates]); for (const r of D.asks) { if (r.from === uid) known.add(r.to); if (r.to === uid) known.add(r.from); }
    const row = u => {
      const hid = D.people[u]?.hidden, w = hid ? { on: false, at: null } : whereIs(u), s = w.at?.social();
      return {
        k: key(u), name: nameOf(u), on: w.on, here: !!here && here.T.players.some(p => p.uid === u),
        at: s && w.at !== here ? { game: s.game, playing: s.playing, how: s.how, code: s.how ? s.code : null } : null,
        asked: !!here && D.invites.some(i => i.from === uid && i.to === u && i.code === here.T.code),
      };
    };
    const rank = f => (f.here ? 0 : f.at ? 1 : f.on ? 2 : 3);
    return {
      t: "social", me: { name: nameOf(uid), link: me.link, hidden: me.hidden },
      friends: mates.map(row).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)),
      groups: D.groups.filter(g => g.members.includes(uid)).map(g => ({ id: g.id, name: g.name, mine: g.owner === uid, size: g.members.length, ks: g.members.filter(u => mates.includes(u)).map(key) })),
      asks: D.asks.filter(r => r.to === uid).map(r => ({ k: key(r.from), name: nameOf(r.from) })),
      sent: D.asks.filter(r => r.from === uid).map(r => ({ k: key(r.to), name: nameOf(r.to) })),
      met: [...metWith(uid)].filter(([u]) => !known.has(u) && !blocked(uid, u)).slice(-30).reverse().map(([u, n]) => ({ k: key(u), name: n })),
      blocked: me.blocked.map(u => ({ k: key(u), name: nameOf(u) })),
      invites: openInvites(uid), busy: here ? null : busy(uid),
    };
  }

  // ---- what a device asks for. Returns a line to show, or nothing.
  const OPS = {
    add(u, c, m) {
      const to = target(m.k); if (to === u || areFriends(u, to)) return;
      if (blocked(u, to)) oops("You can't add this player.");
      if (D.asks.some(r => r.from === to && r.to === u)) { befriend(u, to); return `You and ${nameOf(to)} are friends.`; }
      if (!metWith(u).has(to)) oops("You can only add people you've played with. Send your friend link instead.");
      if (D.asks.some(r => r.from === u && r.to === to)) return;
      if (D.asks.filter(r => r.from === u).length >= MAX_PENDING) oops("Too many requests are waiting. Cancel some first.");
      D.asks.push({ from: u, to, at: Date.now() }); return `Request sent to ${nameOf(to)}.`;
    },
    accept(u, c, m) { const f = target(m.k); if (!D.asks.some(r => r.from === f && r.to === u)) return; befriend(u, f); return `You and ${nameOf(f)} are friends.`; },
    decline(u, c, m) { const f = target(m.k); D.asks = D.asks.filter(r => !(r.from === f && r.to === u)); },
    cancel(u, c, m) { const f = target(m.k); D.asks = D.asks.filter(r => !(r.from === u && r.to === f)); },
    remove(u, c, m) { const f = target(m.k); part(u, f); return `${nameOf(f)} is no longer a friend.`; },
    block(u, c, m) { const f = target(m.k); if (f === u) return; part(u, f); const p = person(u); if (!p.blocked.includes(f)) p.blocked.push(f); return `${nameOf(f)} is blocked.`; },
    unblock(u, c, m) { const f = target(m.k), p = person(u); p.blocked = p.blocked.filter(x => x !== f); },
    name(u, c, m) { const n = clean(m.name); if (!n) oops("Type a name first."); person(u).name = n; return "Name saved."; },
    hide(u, c, m) { person(u).hidden = !!m.on; },
    newLink(u) { person(u).link = rnd(8); return "Your old link no longer works."; },
    useLink(u, c, m) {
      const f = Object.keys(D.people).find(x => D.people[x].link === m.code); if (!f) oops("This friend link no longer works. Ask for a new one.");
      if (f === u) oops("That's your own link. Send it to a friend."); if (blocked(u, f)) oops("You can't add this player.");
      befriend(u, f); return `You and ${nameOf(f)} are friends.`;
    },
    invite(u, c, m) {
      const t = c.table; if (!t || !c.pid || c.left) oops("Sit down at a table first.");
      if (t.social().how !== "join") oops("This table is full."); let n = 0;
      for (const k of (Array.isArray(m.ks) ? m.ks : []).slice(0, 40)) {
        const to = byKey.get(String(k)); if (!to || !areFriends(u, to) || t.T.players.some(p => p.uid === to)) continue;
        const old = D.invites.filter(i => i.to === to && i.code === t.T.code);       // one per table, and "Not now" to me is final for it
        if (old.some(i => i.from === u || !i.no)) { if (!old.some(i => i.from === u)) D.invites.push({ id: rnd(6), from: u, to, code: t.T.code, game: t.T.game, at: Date.now(), no: true }); n++; continue; }
        D.invites.push({ id: rnd(6), from: u, to, code: t.T.code, game: t.T.game, at: Date.now() }); n++;
      }
      return n > 1 ? `${n} friends invited.` : n ? "Invited." : "Everyone's already here.";
    },
    no(u, c, m) { for (const i of D.invites) if (i.to === u && (i.id === m.id || m.id === "all")) i.no = true; },
    group(u, c, m) {
      const name = clean(m.name, 24); if (!name) oops("Give the group a name.");
      const ids = [...new Set((Array.isArray(m.ks) ? m.ks : []).map(k => byKey.get(String(k))).filter(x => x && areFriends(u, x)))];
      if (!ids.length) oops("Pick at least one friend."); if (D.groups.filter(g => g.owner === u).length >= MAX_GROUPS) oops("That's the most groups you can have.");
      D.groups.push({ id: rnd(6), name, owner: u, members: [u, ...ids] }); return `${name} is ready.`;
    },
    ungroup(u, c, m) {        // leave it; the last one out closes it
      const g = D.groups.find(g => g.id === m.id); if (!g || !g.members.includes(u)) return;
      g.members = g.members.filter(x => x !== u); if (g.owner === u) g.owner = g.members[0]; D.groups = D.groups.filter(g => g.members.length > 1);
      return `You left ${g.name}.`;
    },
  };
  const out = (c, m) => { try { if (c.ws.readyState === 1) c.ws.send(JSON.stringify(m)); } catch { /* gone */ } };
  function op(c, m) {
    if (m.op === "peek") { const f = Object.keys(D.people).find(x => D.people[x].link === m.code && x !== c.uid); return out(c, { t: "socpeek", code: m.code, name: f ? nameOf(f) : null, already: !!f && areFriends(c.uid, f) }); }
    if (!Object.hasOwn(OPS, m.op)) return;
    let msg; try { msg = OPS[m.op](c.uid, c, m); } catch (e) { if (!e.say) throw e; return out(c, { t: "socmsg", bad: true, msg: e.message }); }
    save(); if (msg) out(c, { t: "socmsg", msg }); push();
  }
  // Someone in the middle of a game gets nothing at all; they get the latest when it ends.
  const playingNow = c => c.table && c.pid && !c.left && c.table.social().playing;
  function push() {
    for (const c of conns()) {
      if (!c.uid || (!c.home && !c.table) || playingNow(c)) continue;
      const s = JSON.stringify(view(c)); if (s === c.soc) continue;
      c.soc = s; try { if (c.ws.readyState === 1) c.ws.send(s); } catch { /* gone */ }
    }
  }
  return { op, push, seen, moved, tidy, view, befriend, person, save, data: () => D };
}
