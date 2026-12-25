// What was played: every game's start, finish or early stop, one JSON line each in DATA_DIR/games.jsonl. From it come the
// scores on the home page (each player sees only games they were in) and server/report.js (which games get finished).
import fs from "node:fs";
import path from "node:path";

const NIGHT_MS = 12 * 36e5;      // "tonight" = the last 12 hours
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
  const ends = [], seen = new Set();
  const keep = r => { if (r.t !== "end" || seen.has(r.id)) return false; seen.add(r.id); ends.push(r); return true; };
  try { for (const line of fs.readFileSync(file, "utf8").split("\n")) if (line) try { keep(JSON.parse(line)); } catch { /* half-written line */ } } catch { /* first start */ }
  function write(r) {
    if (r.t === "end" && !keep(r)) return;
    try { fs.mkdirSync(dir, { recursive: true }); fs.appendFileSync(file, JSON.stringify(r) + "\n"); } catch (e) { log("results not saved", e.message); }
  }
  // a game counts for the scores when at least two real people finished it
  const counts = r => r.players.filter(p => !p.left).length > 1;
  const mine = uid => ends.filter(r => counts(r) && r.players.some(p => p.uid === uid && !p.left));

  // wins among this group tonight, best first (only games with at least two of them in it)
  function night(uids, now = Date.now()) {
    const set = new Set(uids), t = new Map(); let games = 0;
    for (const r of ends) {
      if (now - r.at > NIGHT_MS || !counts(r)) continue;
      const here = r.players.filter(p => set.has(p.uid) && !p.left); if (here.length < 2) continue;
      games++;
      for (const p of here) { const x = t.get(p.uid) || { name: p.name, played: 0, won: 0 }; x.name = p.name; x.played++; if (p.won) x.won++; t.set(p.uid, x); }
    }
    return games ? { games, rows: [...t.values()].sort((a, b) => b.won - a.won || a.played - b.played) } : null;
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
    const tonightUids = new Set(list.filter(r => now - r.at <= NIGHT_MS).flatMap(r => r.players.filter(p => !p.left).map(p => p.uid)));
    return {
      played: list.length, won, games: by, tonight: night(tonightUids, now),
      vs: [...vs.values()].sort((a, b) => b.played - a.played).slice(0, 12),
      recent: list.slice(-10).reverse().map(r => ({ game: r.game, at: r.at, won: !!r.players.find(p => p.uid === uid).won, winners: r.players.filter(p => p.won).map(p => p.name), players: r.players.length })),
    };
  }
  return { write, night, statsFor };
}
