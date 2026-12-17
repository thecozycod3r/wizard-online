// "Add to your home screen" nudge for phones. room.js calls installNudge() the first time a player takes a seat in a
// lobby. It shows once per visit, never mid-game, never when the game is already open from the home screen, and not
// inside Instagram / Facebook etc. (alert.js already tells those people to open the real browser first).
// "Not now" hides it for 3 days on this phone; "Done" for good.
import { inApp } from "./alert.js";

const GAME = location.pathname.split("/").filter(Boolean)[0] || "hub";
const KEY = `tn-install-${GAME}`;
const UA = navigator.userAgent;
const IOS = /iPhone|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 600);
const ANDROID = /Android/.test(UA);

const force = new URLSearchParams(location.search).has("install");   // ?install=1: show it even under test automation
let deferred = null;     // Android/Chrome install prompt, captured as soon as this module loads
addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; });
addEventListener("appinstalled", () => { remember("done"); close(); });

const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const phone = () => matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 600;
function remember(v) { try { localStorage.setItem(KEY, JSON.stringify({ v, at: Date.now() })); } catch { /* storage off */ } }
function snoozed() {
  try {
    const r = JSON.parse(localStorage.getItem(KEY));
    return r && (r.v === "done" || (r.v === "later" && Date.now() - r.at < 3 * 864e5));
  } catch { return false; }
}

let shown = false, box = null;
function close() { box?.classList.remove("on"); setTimeout(() => { box?.remove(); box = null; }, 260); }

async function gameName() {
  try {
    const href = document.querySelector('link[rel="manifest"]')?.href;
    if (href) { const m = await (await fetch(href)).json(); if (m.short_name || m.name) return m.short_name || m.name; }
  } catch { /* fall through */ }
  return (document.title.split("·")[0] || "Table Night").trim();
}

const SHARE = `<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const DOTS = `<b aria-label="menu">⋮</b>`;

const CSS = `
.tn-inst{position:fixed;left:10px;right:10px;bottom:calc(10px + env(safe-area-inset-bottom));z-index:2147483000;max-width:440px;margin:0 auto;
  padding:16px 16px 14px;border-radius:18px;background:rgba(18,18,26,.94);-webkit-backdrop-filter:blur(18px) saturate(160%);backdrop-filter:blur(18px) saturate(160%);
  color:#f4f2ff;font:14px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;box-shadow:0 18px 50px -12px rgba(0,0,0,.7),inset 0 0 0 1px rgba(255,255,255,.1);
  transform:translateY(calc(100% + 30px));opacity:0;transition:transform .32s cubic-bezier(.2,.8,.2,1),opacity .2s}
.tn-inst.on{transform:none;opacity:1}
.tn-inst h3{margin:0 30px 4px 0;font-size:16px;font-weight:700;letter-spacing:-.01em}
.tn-inst p{margin:0 0 10px;color:#bdb9d6;font-size:13.5px}
.tn-inst ol{margin:0 0 12px;padding-left:20px}.tn-inst li{margin:3px 0}.tn-inst li svg{vertical-align:-3px;margin:0 2px}
.tn-inst .x{position:absolute;top:8px;right:8px;width:34px;height:34px;border:0;border-radius:50%;background:rgba(255,255,255,.08);color:#f4f2ff;font-size:18px;line-height:1;cursor:pointer}
.tn-inst .row{display:flex;gap:8px}
.tn-inst .row button{flex:1;height:42px;border:0;border-radius:11px;font:600 14.5px/1 inherit;cursor:pointer}
.tn-inst .go{background:#f4f2ff;color:#14121f}.tn-inst .later{background:rgba(255,255,255,.1);color:#f4f2ff}
@media (prefers-reduced-motion:reduce){.tn-inst{transition:opacity .2s}}`;

// Called by room.js when this phone first gets a seat. inLobby = the game hasn't started.
export async function installNudge(inLobby) {
  if (navigator.webdriver && !force) return;                            // keep it off the automated phone tests
  if (shown || !inLobby || !phone() || standalone() || inApp || (snoozed() && !force)) return;
  if (document.querySelector(".desktop-notice")) return;     // Power Grid / Risk / Azul: computer only
  shown = true;
  const name = await gameName();
  await new Promise(r => setTimeout(r, 1500));      // let the lobby settle first
  if (standalone()) return;
  if (!document.getElementById("tn-inst-css")) {
    const s = document.createElement("style"); s.id = "tn-inst-css"; s.textContent = CSS; document.head.append(s);
  }
  const why = `It opens full screen like an app, with no browser bars, and it's one tap to get back into a game.`;
  let body, go = "";
  if (IOS) {
    body = `<ol><li>Tap ${SHARE} <b>Share</b> (bottom of Safari, or next to the address bar).</li><li>Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol>`;
  } else if (deferred) {
    body = ""; go = `<button class="go" type="button">Add to home screen</button>`;
  } else {
    body = `<ol><li>Tap ${DOTS} at the top right of ${ANDROID ? "Chrome" : "your browser"}.</li><li>Tap <b>Add to Home screen</b> (or <b>Install app</b>).</li></ol>`;
  }
  box = document.createElement("div");
  box.className = "tn-inst"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", `Add ${name} to your home screen`);
  box.innerHTML = `<button class="x" type="button" aria-label="Close">×</button><h3>Add ${name} to your home screen</h3><p>${why}</p>${body}
    <div class="row"><button class="later" type="button">Not now</button>${go || `<button class="go" type="button">Got it</button>`}</div>`;
  document.body.append(box);
  requestAnimationFrame(() => requestAnimationFrame(() => box?.classList.add("on")));
  box.querySelector(".x").onclick = () => { remember("later"); close(); };
  box.querySelector(".later").onclick = () => { remember("later"); close(); };
  box.querySelector(".go").onclick = async () => {
    if (deferred) {
      const d = deferred; deferred = null;
      d.prompt();
      const r = await d.userChoice.catch(() => null);
      remember(r?.outcome === "accepted" ? "done" : "later");
    } else remember("done");
    close();
  };
}
