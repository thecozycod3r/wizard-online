// Someone who opens a table while a game is on (or when it's full). They can watch it through any player's eyes, and the server
// seats them by itself: at once or next round in games that can take a new player, otherwise in the next game.
import { GAMES } from "./games.js";
import { showGuide } from "./guide.js";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const and = a => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);
const BAR = 58;
const CSS = `
#waitcard{position:fixed;inset:0;z-index:80;display:grid;place-items:center;overflow:auto;padding:20px;background:#08091a;color:#f5f0e3;font:17px/1.5 system-ui,sans-serif;text-align:center}
#waitcard .w{max-width:380px}#waitcard h2{margin:0 0 12px;font:800 28px/1.15 system-ui,sans-serif;letter-spacing:-.01em;color:#f1c75b;text-transform:none}
#waitcard p{margin:0 0 14px;color:#d9d5e6;overflow-wrap:anywhere}#waitcard .s{font-size:14px;color:#b9b6c8}
#waitcard .r{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin:22px 0}
#waitcard button,#waitcard a{all:unset;box-sizing:border-box;cursor:pointer;min-height:48px;padding:13px 20px;border-radius:12px;font-weight:700;background:rgba(255,255,255,.12);color:#f5f0e3}
#waitcard button.go{flex:1 1 100%;background:#f1c75b;color:#1c1606}
#watchbar{position:fixed;inset:0 0 auto 0;box-sizing:border-box;height:calc(${BAR}px + env(safe-area-inset-top,0px));padding:calc(7px + env(safe-area-inset-top,0px)) 8px 7px 12px;z-index:200;display:flex;align-items:center;gap:8px;background:#171a34;border-bottom:1px solid rgba(241,199,91,.5);color:#f5f0e3;font:600 14px/1.2 system-ui,sans-serif}
#watchbar .p{display:flex;gap:6px;flex:1;min-width:0;overflow-x:auto;scrollbar-width:none}#watchbar .p::-webkit-scrollbar{display:none}
#watchbar button{all:unset;box-sizing:border-box;flex:none;cursor:pointer;touch-action:manipulation;min-height:44px;max-width:150px;padding:0 14px;border-radius:10px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:rgba(255,255,255,.1)}
#watchbar button[aria-pressed=true]{background:#f1c75b;color:#1c1606;font-weight:800}#watchbar .x{background:#c21d4a}
#waitcard button:focus-visible,#waitcard a:focus-visible,#watchbar button:focus-visible{outline:2px solid #fff;outline-offset:2px}
/* the whole table, a little smaller, under the bar: every game keeps its own layout and its fixed parts stay inside it */
#watchtab{position:fixed;left:0;top:42%;z-index:54;pointer-events:none;padding:10px 4px;max-height:40vh;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border-radius:0 12px 12px 0;background:rgba(16,17,34,.95);border:1px solid rgba(255,255,255,.3);border-left:0;color:#f5f0e3;font:700 12px/1.2 system-ui,sans-serif;writing-mode:vertical-rl}
html.tn-watching{background:#08091a;overflow:hidden}
html.tn-watching body{transform:translateY(calc(${BAR}px + env(safe-area-inset-top,0px))) scale(var(--tn-watch,.93));transform-origin:50% 0;height:100vh;height:100dvh;overflow:auto}`;

export function waitCard(room, path) {
  if (path === "splendor") path = "lodestone";
  let el = null, bar = null, drawn = "", bdrawn = "";
  const css = () => { if (!document.getElementById("wait-css")) { const st = document.createElement("style"); st.id = "wait-css"; st.textContent = CSS; document.head.append(st); } };
  const firstSeat = () => (room.S.lobby?.players.find(p => room.S.online[p.id]) || room.S.lobby?.players[0])?.id;
  const fit = () => document.documentElement.style.setProperty("--tn-watch", ((innerHeight - (bar?.offsetHeight || BAR)) / innerHeight).toFixed(4));
  addEventListener("resize", () => bar && fit());

  // players always see who's watching: that person can see every card
  let tab = null;
  function drawTab(S) {
    const w = !S.watching && S.mode === "game" ? S.watchers || [] : [];
    if (!w.length) { tab?.remove(); tab = null; return; }
    if (!tab) { css(); tab = document.createElement("div"); tab.id = "watchtab"; document.body.append(tab); }
    const t = `${and(w)} watching`; if (tab.textContent !== t) tab.textContent = t;
  }
  function drawBar(S) {
    document.documentElement.classList.toggle("tn-watching", !!S.watching);
    if (!S.watching) { bar?.remove(); bar = null; bdrawn = ""; return; }
    const html = `<span>Watching</span><div class="p">${S.view.players.map(p => `<button type="button" data-p="${esc(p.id)}" aria-pressed="${p.id === S.watching}">${esc(p.name)}</button>`).join("")}</div><button type="button" class="x">Stop</button>`;
    if (html === bdrawn) return;
    if (!bar) {
      css(); bar = document.createElement("div"); bar.id = "watchbar"; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "Whose cards you see");
      bar.addEventListener("click", e => { const b = e.target.closest("button"); if (b) room.watch(b.dataset.p || null); });
      document.documentElement.append(bar);            // outside <body>, which is scaled down to make room
    }
    const x = bar.querySelector(".p")?.scrollLeft || 0; bar.innerHTML = bdrawn = html; bar.querySelector(".p").scrollLeft = x; fit();
  }
  setInterval(() => {
    const S = room.S, w = S.watching || S.me ? null : S.wait;
    drawBar(S); drawTab(S);
    if (!w) { el?.remove(); el = null; drawn = ""; return; }
    const name = GAMES.find(g => g.path === path)?.name || "a game", who = (S.lobby?.players || []).map(p => p.name);
    const title = w.full ? "This table is full" : w.join ? "You'll join in a moment" : "You're in the next game";
    const text = w.full ? `It seats ${w.max}. Keep this page open and you'll get a seat if someone leaves.`
      : w.over ? `The game just ended. Keep this page open: you're in when the host starts the next one.`
        : `${esc(and(who))} ${who.length === 1 ? "is" : "are"} playing ${esc(name)} right now. ${w.join ? "You'll be dealt in at the next round, level with whoever is last." : "Nobody can join this one halfway, so you'll be dealt in when it ends."}`;
    const html = `<div class="w" role="status"><h2>${title}</h2><p>${text}</p>${w.others.length ? `<p>Also waiting: ${esc(and(w.others))}</p>` : ""}
      <div class="r">${S.canWatch ? `<button type="button" class="go" data-watch>Watch this game</button>` : ""}<button type="button" data-how>How to play</button><a href="../">All games</a></div>
      ${S.canWatch ? `<p class="s">You'll see everyone's cards, and the table is told you're watching.</p>` : ""}
      ${S.canWatch ? `<p class="s">Already playing in this game? Sign in with the Google account you started with.</p>` : ""}</div>`;
    if (html === drawn) return;
    if (!el) {
      css(); el = document.createElement("div"); el.id = "waitcard"; document.body.append(el);
      el.addEventListener("click", e => { if (e.target.closest("[data-how]")) showGuide(path); else if (e.target.closest("[data-watch]")) room.watch(firstSeat()); });
    }
    el.innerHTML = drawn = html;
  }, 400);
}
