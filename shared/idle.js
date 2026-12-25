// No longer loaded: shared/away.js (the whole table votes) replaced this in December 2026.
// Removing a disconnected player mid-game, for every Table Night game. The device running the table sees a bar for anyone
// who has been disconnected for a full minute: Remove (asks for a second tap) or Wait (asks again a minute later).
// It lives outside the game's own screen, so games don't have to draw anything and their re-renders can't touch it.
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const SNOOZE = 60000, ARMED = 4000;
const CSS = `
#idlebar{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 60px);transform:translateX(-50%);z-index:55;width:min(calc(100vw - 20px),460px);display:flex;flex-direction:column;gap:6px}
#idlebar:empty{display:none}
#idlebar .ib{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:9px 10px 9px 13px;border-radius:14px;background:rgba(10,10,16,.95);border:1px solid rgba(255,255,255,.2);color:#fff;font:600 14px/1.25 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.55)}
#idlebar .ib span{flex:1 1 150px;min-width:0;overflow-wrap:anywhere}
#idlebar button{all:unset;cursor:pointer;touch-action:manipulation;padding:8px 13px;min-height:20px;border-radius:10px;font:700 14px/20px system-ui,sans-serif;text-align:center;background:rgba(255,255,255,.12);color:#fff}
#idlebar button.rm{background:#c21d4a}
#idlebar button.rm.armed{background:#ff3d6e;box-shadow:0 0 0 2px #fff}
#idlebar button:focus-visible{outline:2px solid #fff;outline-offset:2px}`;

export function idleBar(room) {
  const snoozed = new Map(); let armed = null, armedAt = 0, el = null, drawn = null;
  function draw() {
    const now = Date.now();
    if (armed && now - armedAt > ARMED) armed = null;
    const rows = room.S.mode === "game" ? room.idleSeats().filter(p => !(snoozed.get(p.id) > now)) : [];
    const html = rows.map(p => `<div class="ib" role="status"><span><b>${esc(p.name)}</b> has been disconnected for over a minute.</span>
      <button class="rm ${armed === p.id ? "armed" : ""}" data-idle="remove" data-pid="${esc(p.id)}">${armed === p.id ? "Tap again to remove" : "Remove"}</button>
      <button data-idle="wait" data-pid="${esc(p.id)}">Wait</button></div>`).join("");
    if (html === drawn) return;
    if (!el) {
      const st = document.createElement("style"); st.textContent = CSS; document.head.append(st);
      el = document.createElement("div"); el.id = "idlebar"; document.body.append(el);
      el.addEventListener("click", e => {
        const b = e.target.closest("[data-idle]"); if (!b) return;
        const pid = b.dataset.pid;
        if (b.dataset.idle === "wait") { snoozed.set(pid, Date.now() + SNOOZE); armed = null; }
        else if (armed === pid && Date.now() - armedAt <= ARMED) { armed = null; room.removeIdle(pid); }
        else { armed = pid; armedAt = Date.now(); }
        draw();
      });
    }
    el.innerHTML = html; drawn = html;
  }
  setInterval(draw, 1000);
}
