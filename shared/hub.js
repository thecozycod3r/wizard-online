// Home page extras: "Back to your table", recently played, your scores, and "What should we play?".
import { GAMES } from "./games.js";
import { loadHome } from "./home.js";
import { recent } from "./recent.js";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = id => document.getElementById(id), game = path => GAMES.find(g => g.path === path);
const list = (a, max = 3) => (a.length <= max ? a : [...a.slice(0, max), `${a.length - max} more`]).map(esc).join(", ");
const s = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

// ---------------------------------------------------------------- a dialog
function sheet(title, html) {
  const d = document.createElement("dialog"); d.className = "tnsheet"; d.setAttribute("aria-label", title);
  d.innerHTML = `<div class="sh"><h2>${esc(title)}</h2><button type="button" data-x aria-label="Close">×</button></div><div class="sb">${html}</div>`;
  d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-x]")) d.close(); });
  d.addEventListener("close", () => d.remove());
  document.body.append(d); d.showModal();
  return d;
}

// ---------------------------------------------------------------- recently played
function drawRecent() {
  const r = recent().map(game).filter(Boolean).slice(0, 4), el = $("recent");
  el.hidden = !r.length;
  el.innerHTML = r.length ? `<span class="flabel">Recently played</span>${r.map(g => `<a class="fchip" href="${g.path}/">${esc(g.name)}</a>`).join("")}` : "";
}

// ---------------------------------------------------------------- your table + your scores
let home = null;
async function refresh() {
  home = await loadHome() || home;
  const t = home?.tables?.find(t => game(t.game)), back = $("back");
  back.hidden = !t;
  if (t) {
    const g = game(t.game), who = t.here.length ? `${list(t.here)} ${t.here.length === 1 ? "is" : "are"} there now` : t.players.length ? `With ${list(t.players)}` : "Just you so far";
    const what = t.playing ? (t.away ? "A bot has your seat" : "Game in progress") : t.over ? "Game finished" : "Waiting in the lobby";
    back.innerHTML = `<div><b>${esc(g.name)}</b><span>${what} · ${who}</span></div><a href="${g.path}/?g=${encodeURIComponent(t.code)}">Back to your table</a>`;
    // the room page only rejoins by itself when it knows the name you used
    back.querySelector("a").onclick = () => { try { const k = Object.keys(localStorage).some(k => k.endsWith(`me-${t.code}`)); if (!k) { const n = JSON.parse(localStorage.getItem("g4f-name")); if (n) back.querySelector("a").href += `&n=${encodeURIComponent(n)}`; } } catch { /* they type it */ } };
  }
  const st = home?.stats, el = $("mystats");
  el.hidden = !st?.played;
  if (st?.played) {
    const n = st.tonight, top = n?.rows[0], lead = top && top.won > (n.rows[1]?.won ?? 0) ? ` · tonight ${esc(top.name)} leads with ${s(top.won, "win")}` : "";
    el.innerHTML = `<span><b>${s(st.won, "win")}</b> from ${s(st.played, "game")}${lead}</span><button type="button">See scores</button>`;
    el.querySelector("button").onclick = scores;
  }
}
function ago(at) { const h = (Date.now() - at) / 36e5; return h < 1 ? "just now" : h < 24 ? `${Math.floor(h)} h ago` : new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" }); }
function scores() {
  const st = home.stats, row = (a, b, c) => `<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td></tr>`;
  const table = (cap, h, rows) => (rows.length ? `<h3>${cap}</h3><table><thead><tr>${h.map(x => `<th scope="col">${x}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table>` : "");
  const tie = st.tonight && st.tonight.rows[0].won > (st.tonight.rows[1]?.won ?? 0);
  sheet("Your scores", [
    st.tonight ? table("Tonight", ["Player", "Wins", "Games"], st.tonight.rows.map((r, i) => row(`${i === 0 && tie ? "👑 " : ""}${esc(r.name)}`, r.won, r.played))) : "",
    table("You against", ["Player", "You won", "They won"], st.vs.map(r => row(esc(r.name), r.me, r.them))),
    table("By game", ["Game", "Wins", "Games"], Object.entries(st.games).sort((a, b) => b[1].played - a[1].played).map(([p, r]) => row(esc(game(p)?.name || p), r.won, r.played))),
    st.recent.length ? `<h3>Last games</h3><ul>${st.recent.map(r => `<li><b>${esc(game(r.game)?.name || r.game)}</b> <span>${r.winners.length ? `${list(r.winners)} won` : "No winner"} · ${ago(r.at)}</span></li>`).join("")}</ul>` : "",
    `<p class="fine">Counts games finished since 25 December 2026 with at least two people still playing at the end.</p>`,
  ].join(""));
}

// ---------------------------------------------------------------- what should we play?
const TIMES = [[20, "20 min or less"], [45, "Up to 45 min"], [999, "All night"]];
const MOODS = [["any", "Anything"], ["laugh", "Make us laugh"], ["think", "Make us think"], ["lie", "Let us lie"], ["cards", "Just cards"], ["drink", "Drinks (18+)"]];
const FIT = {
  any: g => !g.tags.includes("drinking"), laugh: g => g.tags.includes("party") && !g.tags.includes("drinking"), think: g => g.tags.some(t => ["strategy", "tricks"].includes(t)),
  lie: g => g.tags.some(t => ["bluff", "roles"].includes(t)), cards: g => g.tags.includes("cards"), drink: g => g.tags.includes("drinking"),
};
const phone = matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 700;
export function suggest({ n, mins, mood }, skip = [], played = [], rnd = Math.random) {
  const ok = GAMES.filter(g => n >= g.min && n <= g.max && g.mins <= mins && FIT[mood](g) && !(phone && g.desktopOnly));
  // a table that's nearly full or nearly empty plays worse; games not played lately go first
  const score = g => (n === g.min && g.min > 2 ? -1 : 0) + (n === g.max && g.max > 4 ? -.5 : 0) + (played.includes(g.path) ? -1.5 : 0) + (skip.includes(g.path) ? -5 : 0) + rnd() * 2;
  return { total: ok.length, picks: ok.map(g => [score(g), g]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(x => x[1]) };
}
function picker() {
  const w = { n: +sessionStorage.getItem("tn-n") || 4, mins: 45, mood: "any" }; let shown = [];
  const chips = (k, opts) => `<div class="chipsrow wrapit" role="group">${opts.map(([v, l]) => `<button type="button" class="fchip" data-k="${k}" data-v="${v}" aria-pressed="${String(w[k]) === String(v)}">${l}</button>`).join("")}</div>`;
  const d = sheet("What should we play?", "");
  const draw = () => {
    const r = suggest(w, shown, recent()); shown = r.picks.map(g => g.path);
    d.querySelector(".sb").innerHTML = `<h3>How many of you?</h3><div class="stepper"><button type="button" data-n="-1" aria-label="Fewer players">−</button><output>${w.n}</output><button type="button" data-n="1" aria-label="More players">+</button></div>
      <h3>How long have you got?</h3>${chips("mins", TIMES)}<h3>What mood?</h3>${chips("mood", MOODS)}
      <h3 role="status">${r.picks.length ? "Try one of these" : "Nothing fits all three"}</h3>
      ${r.picks.length ? r.picks.map(g => `<a class="pick" href="${g.path}/"><b>${esc(g.name)}</b><span>${g.min}–${g.max} players · about ${g.mins} min${g.desktopOnly ? " · computer only" : ""}</span></a>`).join("") : `<p>Try more time or another mood.</p>`}
      ${r.total > 3 ? `<button type="button" class="again" data-again>Show me others</button>` : ""}`;
  };
  d.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.n) { w.n = Math.max(2, Math.min(20, w.n + +b.dataset.n)); try { sessionStorage.setItem("tn-n", w.n); } catch { /* off */ } shown = []; draw(); }
    else if (b.dataset.k) { w[b.dataset.k] = b.dataset.k === "mins" ? +b.dataset.v : b.dataset.v; shown = []; draw(); }
    else if ("again" in b.dataset) draw();
  });
  draw();
}

$("whatplay").addEventListener("click", picker);
drawRecent(); refresh();
// coming back to this page (or the app) later: the table may have moved on
let at = Date.now();
const again = () => { if (document.visibilityState === "visible" && Date.now() - at > 4000) { at = Date.now(); drawRecent(); refresh(); } };
document.addEventListener("visibilitychange", again);
addEventListener("pageshow", e => { if (e.persisted) { at = 0; again(); } });
