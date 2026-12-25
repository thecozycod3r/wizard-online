// Someone left or lost their connection mid-game: a bar for everyone still at the table to vote on playing without them.
// More than half of the players still here decides it (the server counts). It lives outside the game's own screen, so games
// don't have to draw anything and their re-renders can't touch it. Also draws the card the voted-out player sees.
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const SNOOZE = 180000, ARMED = 5000;
const WHAT = {
  remove: "The game carries on without them.",
  freeze: "Their pieces stay on the board and their turns pass.",
  restart: "This game can't lose a player, so it starts again without them.",
  end: "That leaves too few players, so you go back to the lobby.",
};
const CSS = `
#awaybar{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 60px);transform:translateX(-50%);z-index:55;width:min(calc(100vw - 20px),460px);display:flex;flex-direction:column;gap:6px}
#awaybar:empty{display:none}
#awaybar .ab{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 10px 10px 14px;border-radius:14px;background:rgba(10,10,16,.95);border:1px solid rgba(255,255,255,.2);color:#fff;font:600 14px/1.3 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.55)}
#awaybar .ab span{flex:1 1 100%;min-width:0;overflow-wrap:anywhere}
#awaybar .ab small{display:block;font-weight:500;font-size:13px;color:#c3c3d0}
#awaybar button{all:unset;box-sizing:border-box;flex:1 1 0;cursor:pointer;touch-action:manipulation;padding:11px 12px;min-height:44px;border-radius:10px;font:700 14px/20px system-ui,sans-serif;text-align:center;background:rgba(255,255,255,.12);color:#fff}
#awaybar button.go{background:#c21d4a}
#awaybar button.armed{background:#ff3d6e;color:#1a0008;box-shadow:0 0 0 2px #fff}
#awaybar button.done{background:rgba(94,230,176,.2)}
#awaybar button:focus-visible,#outcard a:focus-visible{outline:2px solid #fff;outline-offset:2px}
#outcard{position:fixed;inset:0;z-index:80;display:grid;place-items:center;padding:20px;background:#08091a;color:#f5f0e3;font:16px/1.5 system-ui,sans-serif;text-align:center}
#outcard div{max-width:360px}#outcard h2{margin:0 0 10px;font-size:26px;line-height:1.15}#outcard p{margin:0 0 20px;color:#c3c3d0}
#outcard button{all:unset;cursor:pointer;display:inline-block;padding:13px 22px;border-radius:12px;background:rgba(255,255,255,.14);font-weight:800;margin:0 6px 10px}
#outcard a{display:inline-block;padding:13px 22px;border-radius:12px;background:#f1c75b;color:#1c1606;font-weight:800;text-decoration:none}`;

export function awayBar(room) {
  const snoozed = new Map(); let armed = null, armedAt = 0, el = null, drawn = "", card = null;
  const css = () => { if (!document.getElementById("away-css")) { const st = document.createElement("style"); st.id = "away-css"; st.textContent = CSS; document.head.append(st); } };
  function draw() {
    const S = room.S, now = Date.now();
    if (armed && now - armedAt > ARMED) armed = null;
    outCard(S.out && !S.watching);
    // "Wait" hides it for three minutes, unless someone else votes in the meantime
    const rows = S.mode !== "game" || S.watching ? [] : S.away.filter(p => { const z = snoozed.get(p.id); return !z || z.until < now || p.yes.length > z.votes; });
    const html = rows.map(p => {
      const mine = p.yes.includes(S.me), votes = p.need > 1 ? ` · ${p.yes.length} of ${p.need} votes` : "";
      return `<div class="ab" role="status"><span><b>${esc(p.name)}</b> ${p.left ? "left the game. A bot has their seat." : "lost connection."}<small>${WHAT[p.kind] || ""}</small></span>
      ${mine ? `<button class="done" data-away="undo" data-pid="${esc(p.id)}">You voted${votes}</button>`
        : `<button class="go ${armed === p.id ? "armed" : ""}" data-away="vote" data-pid="${esc(p.id)}">${armed === p.id ? "Tap again to confirm" : `Vote out${votes}`}</button><button data-away="wait" data-pid="${esc(p.id)}">${p.left ? "Keep the bot" : "Wait for them"}</button>`}</div>`;
    }).join("");
    if (html === drawn) return;
    if (!el) {
      css(); el = document.createElement("div"); el.id = "awaybar"; document.body.append(el);
      el.addEventListener("click", e => {
        const b = e.target.closest("[data-away]"); if (!b) return;
        const pid = b.dataset.pid, p = room.S.away.find(x => x.id === pid); if (!p) return;
        if (b.dataset.away === "wait") { snoozed.set(pid, { until: Date.now() + SNOOZE, votes: p.yes.length }); armed = null; }
        else if (b.dataset.away === "undo") room.voteOut(pid, false);
        else if (p.yes.length + 1 >= p.need && !(armed === pid && Date.now() - armedAt <= ARMED)) { armed = pid; armedAt = Date.now(); }   // the deciding vote asks twice
        else { armed = null; room.voteOut(pid); }
        draw();
      });
    }
    el.innerHTML = html; drawn = html;
  }
  function outCard(on) {
    if (!on) { card?.remove(); card = null; return; }
    if (card) return;
    css(); card = document.createElement("div"); card.id = "outcard"; card.setAttribute("role", "dialog");
    card.innerHTML = `<div><h2>The table is playing on without you</h2><p>You were away, so the others voted to finish this game. Keep this page open and you'll be back in for the next one.</p><button type="button">Watch the game</button> <a href="../">All games</a></div>`;
    card.querySelector("button").onclick = () => { const p = room.S.lobby?.players.find(p => p.id !== room.S.me && room.S.online[p.id]) || room.S.lobby?.players[0]; if (p) room.watch(p.id); };
    document.body.append(card);
  }
  setInterval(draw, 500);
}
