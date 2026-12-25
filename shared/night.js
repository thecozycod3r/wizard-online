// The session score: wins for the people at this table, carried from game to game until the host ends the session, when
// everyone gets the full tally. The server keeps the score (server/results.js). Between games there's a small tab on the
// right edge that opens it; after each game a bar shows it for a few seconds.
import { GAMES } from "./games.js";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nameOf = path => GAMES.find(g => g.path === path)?.name || path, ones = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const and = a => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);
const leaders = n => (n.rows[0]?.won ? n.rows.filter(r => r.won === n.rows[0].won).map(r => r.name) : []);
const time = m => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`);

// standings + every game in order; also used by the home page
export function tallyHtml(n) {
  const top = leaders(n);
  return `<table><thead><tr><th scope="col">Player</th><th scope="col">Wins</th><th scope="col">Games</th></tr></thead><tbody>${n.rows.map(r => `<tr><th scope="row">${top.includes(r.name) ? "👑 " : ""}${esc(r.name)}</th><td>${r.won}</td><td>${r.played}</td></tr>`).join("")}</tbody></table>
    <h3>${ones(n.games.length, "game")}${n.mins ? ` in ${time(n.mins)}` : ""}</h3><ol>${n.games.map(g => `<li><b>${esc(nameOf(g.game))}</b> <span>${g.winners.length ? `${esc(and(g.winners))} won` : "No winner"}</span></li>`).join("")}</ol>`;
}
const CSS = `
#nightbar{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 8px);transform:translate(-50%,-140%);visibility:hidden;z-index:75;box-sizing:border-box;width:max-content;max-width:min(calc(100vw - 16px),560px);display:flex;align-items:center;gap:10px;padding:8px 8px 8px 14px;border-radius:14px;
  background:rgba(16,17,34,.97);border:1px solid rgba(241,199,91,.45);color:#f5f0e3;font:600 14px/1.35 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.5);transition:transform .35s cubic-bezier(.2,.8,.2,1),visibility .35s}
#nightbar.on{transform:translate(-50%,0);visibility:visible}
#nightbar b{color:#f1c75b}#nightbar span{min-width:0;overflow-wrap:anywhere}
#nightbar button,#nighttab,#nightsheet button{all:unset;box-sizing:border-box;cursor:pointer;touch-action:manipulation;text-align:center}
#nightbar button{flex:none;min-width:40px;min-height:40px;border-radius:10px;font-size:18px;background:rgba(255,255,255,.1)}
#nighttab{position:fixed;right:0;top:42%;z-index:54;padding:12px 4px 12px 5px;min-height:44px;border-radius:12px 0 0 12px;background:rgba(16,17,34,.95);border:1px solid rgba(241,199,91,.5);border-right:0;color:#f1c75b;font:700 12px/1.2 system-ui,sans-serif;writing-mode:vertical-rl}
#nighttab[hidden]{display:none}
body:not(.tn-night) [data-endnight]{display:none!important}
#nightsheet{position:fixed;inset:0;z-index:85;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(5,6,14,.8);color:#f5f0e3;font:16px/1.45 system-ui,sans-serif;text-align:left}
#nightsheet .c{box-sizing:border-box;width:100%;max-width:440px;max-height:88vh;max-height:88dvh;display:flex;flex-direction:column;border-radius:22px;background:#171a34;border:1px solid rgba(255,255,255,.14);box-shadow:0 24px 60px rgba(0,0,0,.55)}
#nightsheet .b{overflow:auto;padding:20px 20px 4px}#nightsheet .f{display:flex;gap:10px;padding:14px 20px 18px}
#nightsheet h2{margin:0 0 12px;font:800 25px/1.15 system-ui,sans-serif;color:#f1c75b;letter-spacing:-.01em;overflow-wrap:anywhere;text-transform:none}#nightsheet p{margin:-6px 0 12px;color:#c3c3d0}
#nightsheet h3{margin:18px 0 6px;font:700 15px/1.3 system-ui,sans-serif;color:#f1c75b}
#nightsheet table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}#nightsheet th,#nightsheet td{background:none;color:#f5f0e3;font:400 16px/1.45 system-ui,sans-serif;letter-spacing:0;text-transform:none;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.12);text-align:right;width:20%}
#nightsheet tbody th{font-weight:700}#nightsheet th:first-child{text-align:left;width:auto;overflow-wrap:anywhere}#nightsheet thead th{font-size:13px;font-weight:500;color:#b9b6c8}
#nightsheet ol{margin:0;padding:0 0 0 24px}#nightsheet li{padding:5px 0}#nightsheet li span{color:#c3c3d0}
#nightsheet .f button{flex:1;padding:13px 12px;min-height:48px;border-radius:12px;font-weight:700;background:rgba(255,255,255,.12)}
#nightsheet .f .go{background:#f1c75b;color:#1c1606}#nightsheet .f .end{background:#c21d4a}#nightsheet .f .end.armed{background:#ff3d6e;color:#1a0008;box-shadow:0 0 0 2px #fff}
#nightbar button:focus-visible,#nighttab:focus-visible,#nightsheet button:focus-visible{outline:2px solid #fff;outline-offset:2px}
@media (prefers-reduced-motion:reduce){#nightbar{transition:none}}`;

export function nightBar(room) {
  let bar = null, tab = null, sheet = null, showing = "", barKey = null, timer = null, armed = 0, closedTally = null;
  try { closedTally = sessionStorage.getItem("tn-tally"); } catch { /* storage off */ }
  const hide = () => { clearTimeout(timer); bar?.classList.remove("on"); };
  function setup() {
    const st = document.createElement("style"); st.textContent = CSS; document.head.append(st);
    bar = document.createElement("div"); bar.id = "nightbar"; bar.setAttribute("role", "status");
    bar.addEventListener("click", e => { if (e.target.closest("button")) hide(); });
    tab = document.createElement("button"); tab.id = "nighttab"; tab.type = "button"; tab.textContent = "Session score"; tab.hidden = true;
    tab.addEventListener("click", () => { hide(); open(); });
    document.body.append(bar, tab);
    // "End session" on any game's results screen opens the score with the End button at the bottom
    document.addEventListener("click", e => { if (e.target.closest("[data-endnight]")) { e.stopPropagation(); hide(); open(); } }, true);
    document.addEventListener("keydown", e => { if (e.key === "Escape" && sheet) close(); });
  }
  const current = () => room.S.tally || room.S.night;
  function open() { if (!current()) return; if (!sheet) { sheet = document.createElement("div"); sheet.id = "nightsheet"; sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true"); document.body.append(sheet); sheet.addEventListener("click", tap); } armed = 0; showing = ""; draw(); }
  function close() { if (room.S.tally) { closedTally = room.S.tally.id; try { sessionStorage.setItem("tn-tally", closedTally); } catch { /* storage off */ } } sheet?.remove(); sheet = null; showing = ""; }
  function tap(e) {
    if (e.target === sheet || e.target.closest("[data-x]")) return close();
    if (!e.target.closest(".end")) return;
    if (Date.now() - armed < 5000) { armed = 0; room.endNight(); } else armed = Date.now();     // ending is for everyone, so it asks twice
    draw();
  }
  function draw() {
    const S = room.S, n = current(); if (!sheet) return; if (!n) return close();
    const done = !!S.tally, top = leaders(n), hot = Date.now() - armed < 5000;
    const title = !done ? "Score so far" : !top.length ? "That's the session" : top.length > 1 ? `${and(top)} tie` : `${top[0]} wins the session`;
    const html = `<div class="c"><div class="b"><h2>${esc(title)}</h2>${done ? "<p>Final tally. The next game starts a new score.</p>" : ""}${tallyHtml(n)}</div><div class="f"><button type="button" class="${done ? "go" : ""}" data-x>${done ? "Done" : "Close"}</button>${!done && S.isHost ? `<button type="button" class="end ${hot ? "armed" : ""}">${hot ? "Tap again to end" : "End session"}</button>` : ""}</div></div>`;
    if (html !== showing) { const y = sheet.querySelector(".b")?.scrollTop || 0; sheet.innerHTML = html; sheet.setAttribute("aria-label", title); sheet.querySelector(".b").scrollTop = y; showing = html; }
  }
  setInterval(() => {
    const S = room.S, between = S.mode === "lobby" || (S.mode === "game" && S.view?.phase === "gameOver"), n = between ? S.night : null;
    if ((n || S.tally) && !bar) setup();
    if (!bar) return;
    document.body.classList.toggle("tn-night", !!n && !!S.isHost); tab.hidden = !n;
    if (between && S.tally && closedTally !== S.tally.id && !sheet) { hide(); open(); }      // the host ended it: everyone sees the tally
    if (!between && sheet) { sheet.remove(); sheet = null; }
    if (sheet) draw();
    if (S.mode !== "game" || !n || n.games.length < 2) { if (barKey) { hide(); barKey = null; } return; }
    const k = `${n.id}.${n.games.length}`; if (k === barKey) return; barKey = k;
    bar.innerHTML = `<span><b>Score after ${n.games.length} games:</b> ${n.rows.slice(0, 5).map(r => `${leaders(n).includes(r.name) ? "👑 " : ""}${esc(r.name)} ${r.won}`).join(" · ")}</span><button type="button" aria-label="Close">×</button>`;
    clearTimeout(timer); timer = setTimeout(() => { if (!sheet) bar.classList.add("on"); timer = setTimeout(hide, 12000); }, 2500);
  }, 500);
}
