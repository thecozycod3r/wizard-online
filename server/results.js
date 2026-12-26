// What was played: every game's start, finish or early stop, one JSON line each in DATA_DIR/games.jsonl. From it come the
// scores on the home page (each player sees only games they were in) and server/report.js (which games get finished).
import fs from "node:fs";
import path from "node:path";

const QUIET_MS = 12 * 36e5;      // a session nobody ended is over after 12 hours without a finished game
const NO_WINNER = new Set(["kingscup"]);   // its "winner" is whoever drinks the cup

// { winners:[pid], points:{pid:n} } for any engine's finished game
export function outcome(game, G) {
  const R = G.result || {}, ids = G.players.map(p => p.id);
  if (game === "wizard") {
    const top = Math.max(...ids.map(p => G.total[p]));
    return { winners: ids.filter(p => G.total[p] === top), points: { ...G.total } };
  }
  if (game === "avalon") {
    const evil = ["assassin", "morgana", "mordred", "oberon", "minion"], roles = R.roles || G.roles || {};
    return { winners: ids.filter(p => (evil.includes(roles[p]) ? "evil" : "good") === R.winner), points: {} };
  }
  if (game === "powergrid") return { winners: G.winners || [], points: Object.fromEntries(G.players.map(p => [p.id, p.powered])) };
  const points = {};
  for (const r of R.rows || []) if (Number.isFinite(r.points)) points[r.pid] = r.points;
  return { winners: NO_WINNER.has(game) ? [] : R.winners || (R.winner ? [R.winner] : []), points };
}

export function openResults(dir, log = () => {}) {
  const file = path.join(dir, "games.jsonl");
  const ends = [], seen = new Set(), sessions = new Map();
  const keep = r => {
    if (r.t === "over") { const x = sessions.get(r.s); if (x) x.ended = r.at; return true; }
    if (r.t !== "end" || seen.has(r.id)) return false;
    seen.add(r.id); ends.push(r);
    if (r.s) {
      const x = sessions.get(r.s) || { id: r.s, from: r.at - (r.mins || 0) * 6e4, last: 0, ended: 0, games: [], uids: new Set() };
      x.games.push(r); x.last = r.at; for (const p of r.players) if (!p.left) x.uids.add(p.uid); sessions.set(r.s, x);
    }
    return true;
  };
  try { for (const line of fs.readFileSync(file, "utf8").split("\n")) if (line) try { keep(JSON.parse(line)); } catch { /* half-written line */ } } catch { /* first start */ }
  function write(r) {
    if ((r.t === "end" || r.t === "over") && !keep(r)) return;
    try { fs.mkdirSync(dir, { recursive: true }); fs.appendFileSync(file, JSON.stringify(r) + "\n"); } catch (e) { log("results not saved", e.message); }
  }
  // a game counts for the scores when at least two real people finished it
  const counts = r => r.players.filter(p => !p.left).length > 1;
  const mine = uid => ends.filter(r => counts(r) && r.players.some(p => p.uid === uid && !p.left));

  // ---- sessions: the same people playing on, whatever the game. A finished game joins the session that at least two of its
  // players are already in; it runs until the host ends it, or nobody finishes a game for 12 hours.
  const live = (x, now) => !x.ended && now - x.last <= QUIET_MS;
  function sessionOf(uids, now = Date.now()) {
    let best = null, most = 1;
    for (const x of sessions.values()) {
      if (!live(x, now)) continue;
      const n = uids.filter(u => x.uids.has(u)).length;
      if (n > most || (n === most && n > 1 && x.last > best.last)) { best = x; most = n; }
    }
    return best;
  }
  function tally(x) {
    const t = new Map();
    for (const r of x.games) for (const p of r.players) {
      if (p.left) continue;
      const row = t.get(p.uid) || { name: p.name, played: 0, won: 0 }; row.name = p.name; row.played++; if (p.won) row.won++; t.set(p.uid, row);
    }
    return {
      id: x.id, ended: !!x.ended, mins: Math.round((x.last - x.from) / 6e4),
      rows: [...t.values()].sort((a, b) => b.won - a.won || a.played - b.played),
      games: x.games.map(r => ({ game: r.game, winners: r.players.filter(p => p.won).map(p => p.name) })),
    };
  }
  const night = uids => { const x = sessionOf(uids); return x ? tally(x) : null; };
  function finish(rec) {      // a game ended: into the group's session, or the start of a new one
    const uids = rec.players.filter(p => !p.left).map(p => p.uid);
    if (uids.length > 1) rec.s = (sessionOf(uids, rec.at) || { id: rec.id }).id;
    write(rec);
  }
  function endNight(uids) {
    const x = sessionOf(uids); if (!x) return null;
    write({ t: "over", s: x.id, at: Date.now() });
    return tally(x);
  }

  // everything the home page shows one player. Other people appear by table name only, never by account id.
  function statsFor(uid, now = Date.now()) {
    const list = mine(uid), by = {}, vs = new Map(); let won = 0;
    for (const r of list) {
      const me = r.players.find(p => p.uid === uid), g = (by[r.game] ||= { played: 0, won: 0 });
      g.played++; if (me.won) { g.won++; won++; }
      for (const p of r.players) {
        if (p.uid === uid || p.left) continue;
        const x = vs.get(p.uid) || { name: p.name, played: 0, me: 0, them: 0 };
        x.name = p.name; x.played++; if (me.won && !p.won) x.me++; if (p.won && !me.won) x.them++; vs.set(p.uid, x);
      }
    }
    let last = null; for (const x of sessions.values()) if (x.uids.has(uid) && (!last || x.last > last.last)) last = x;
    return {
      played: list.length, won, games: by, session: last ? { ...tally(last), ended: !live(last, now) } : null,
      vs: [...vs.values()].sort((a, b) => b.played - a.played).slice(0, 12),
      recent: list.slice(-10).reverse().map(r => ({ game: r.game, at: r.at, won: !!r.players.find(p => p.uid === uid).won, winners: r.players.filter(p => p.won).map(p => p.name), players: r.players.length })),
    };
  }
  // everyone this account finished a game with → the name they used, oldest first (for "people you've played with")
  function metWith(uid) {
    const m = new Map();
    for (const r of ends) if (r.players.some(p => p.uid === uid)) for (const p of r.players) if (p.uid !== uid) { m.delete(p.uid); m.set(p.uid, p.name); }
    return m;
  }
  return { write, finish, night, endNight, statsFor, metWith };
}
