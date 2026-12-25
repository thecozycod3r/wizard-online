// After a game: tonight's wins for the people at this table, across every game. The server keeps the scores.
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const CSS = `
#nightbar{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 8px);transform:translate(-50%,-140%);z-index:75;box-sizing:border-box;width:max-content;max-width:min(calc(100vw - 16px),560px);display:flex;align-items:center;gap:10px;padding:8px 8px 8px 14px;border-radius:14px;
  background:rgba(16,17,34,.96);border:1px solid rgba(241,199,91,.45);color:#f5f0e3;font:600 14px/1.35 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.5);transition:transform .35s cubic-bezier(.2,.8,.2,1)}
#nightbar.on{transform:translate(-50%,0)}
#nightbar b{color:#f1c75b}#nightbar span{min-width:0;overflow-wrap:anywhere}
#nightbar button{all:unset;cursor:pointer;flex:none;width:36px;height:36px;border-radius:10px;text-align:center;font-size:18px;line-height:36px;background:rgba(255,255,255,.1)}
#nightbar button:focus-visible{outline:2px solid #fff}
@media (prefers-reduced-motion:reduce){#nightbar{transition:none}}`;
export const nightLine = n => n.rows.slice(0, 5).map((r, i) => `${i === 0 && r.won > (n.rows[1]?.won ?? 0) ? "👑 " : ""}${esc(r.name)} ${r.won}`).join(" · ");

export function nightBar(room) {
  let el = null, key = null, timer = null;
  const hide = () => { clearTimeout(timer); el?.classList.remove("on"); };
  setInterval(() => {
    const S = room.S, n = S.mode === "game" && S.view?.phase === "gameOver" ? S.night : null;
    if (!n || n.games < 2) { if (key) { hide(); key = null; } return; }       // one game isn't a night yet
    const k = JSON.stringify(n); if (k === key) return; key = k;
    if (!el) {
      const st = document.createElement("style"); st.textContent = CSS; document.head.append(st);
      el = document.createElement("div"); el.id = "nightbar"; el.setAttribute("role", "status"); document.body.append(el);
      el.addEventListener("click", e => { if (e.target.closest("button")) hide(); });
    }
    el.innerHTML = `<span><b>Wins tonight</b> (${n.games} games): ${nightLine(n)}</span><button type="button" aria-label="Close">×</button>`;
    timer = setTimeout(() => { el.classList.add("on"); timer = setTimeout(hide, 12000); }, 2500);
  }, 700);
}
