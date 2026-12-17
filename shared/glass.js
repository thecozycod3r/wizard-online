// Table Night — liquid glass lens. One glass pill per option strip (segmented controls .seg, Rules tabs .tabs, hub tag
// chips #tagchips) that rests on the chosen option and springs to a new one: separate springs for x, y, width and height,
// stretched along its travel by speed, squashed while pressed. Works on touch (follows the selection, not hover).
// The kit rebuilds the screen on every update, so the spring state lives here, keyed per strip, and a rebuilt strip gets a
// new lens that carries on from where the old one was. rAF runs only while something moves.
const STRIPS = ".seg, .tabs, #tagchips";
const K = 520, C = 40, STEP = 1 / 240;          // position/size spring (k, c); fixed substeps so it feels the same at 60 and 120 Hz
const PK = 600, PC = 34;                         // press squash
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const state = new Map();                         // strip key -> spring state
let raf = 0, last = 0, queued = false;

const keyOf = el => {
  if (el.id) return "#" + el.id;
  const first = el.querySelector(":scope > button,[role=tab]");
  const tag = el.classList.contains("tabs") ? "tabs" : "seg";
  const same = [...document.querySelectorAll(tag === "tabs" ? ".tabs" : ".seg")].indexOf(el);
  return `${tag}:${first?.dataset.k || first?.textContent.trim().slice(0, 12) || ""}:${same}`;
};
const chosen = el => el.querySelector(':scope > [aria-pressed="true"], :scope > [aria-selected="true"]');
const spring = v => ({ x: v, v: 0, t: v });

function ensure(el, s) {
  let lens = el.querySelector(":scope > .tn-lens");
  if (!lens) {
    lens = document.createElement("i"); lens.className = "tn-lens"; lens.setAttribute("aria-hidden", "true");
    // a rebuilt strip: the new lens starts exactly where the old one was, already visible (no fade, no jump)
    if (s?.show) { s.lens = lens; paint(s); lens.style.opacity = "1"; }
    el.prepend(lens); el.classList.add("lensed");
  }
  return lens;
}
function aim(el) {
  const k = keyOf(el), on = chosen(el);
  let s = state.get(k);
  const lens = ensure(el, s);
  if (!on || !el.isConnected || !el.offsetWidth) { if (s) s.show = false; lens.style.opacity = "0"; return; }
  const p = el.getBoundingClientRect(), r = on.getBoundingClientRect();
  const t = { x: r.left - p.left + el.scrollLeft - el.clientLeft, y: r.top - p.top + el.scrollTop - el.clientTop, w: r.width, h: r.height };
  if (!s) { s = { x: spring(t.x), y: spring(t.y), w: spring(t.w), h: spring(t.h), p: spring(1), show: true }; state.set(k, s); }
  if (!s.show || reduce.matches) for (const a of ["x", "y", "w", "h"]) { s[a].x = t[a]; s[a].v = 0; }   // first placement snaps; no flying in from a corner
  s.show = true; s.x.t = t.x; s.y.t = t.y; s.w.t = t.w; s.h.t = t.h;
  s.lens = lens; s.el = el;
  paint(s); lens.style.opacity = "1";
  kick();
}
function paint(s) {
  const L = s.lens; if (!L) return;
  const st = reduce.matches ? 1 : 1 + Math.min(Math.abs(s.x.v) / 2600, 0.1);        // stretch with speed, area kept (1/st across)
  const sy = reduce.matches ? 1 : 1 + Math.min(Math.abs(s.y.v) / 2600, 0.1);
  const sq = s.p.x;
  L.style.width = s.w.x + "px"; L.style.height = s.h.x + "px";
  L.style.transform = `translate3d(${s.x.x}px,${s.y.x}px,0) scale(${(st / sy) * sq},${(sy / st) * sq})`;
}
function step(sp, k, c, dt) { const a = -k * (sp.x - sp.t) - c * sp.v; sp.v += a * dt; sp.x += sp.v * dt; }
function frame(now) {
  raf = 0;
  let dt = Math.min((now - (last || now)) / 1000, 0.032); last = now;
  let moving = false;
  for (const s of state.values()) {
    if (!s.lens?.isConnected) continue;
    for (let t = dt; t > 0; t -= STEP) {
      const h = Math.min(STEP, t);
      step(s.x, K, C, h); step(s.y, K, C, h); step(s.w, K, 46, h); step(s.h, K, 46, h); step(s.p, PK, PC, h);
    }
    for (const a of [s.x, s.y, s.w, s.h, s.p]) {
      if (Math.abs(a.x - a.t) < 0.1 && Math.abs(a.v) < 0.1) { a.x = a.t; a.v = 0; } else moving = true;
    }
    paint(s);
  }
  if (moving) raf = requestAnimationFrame(frame); else last = 0;
}
function kick() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }

function scan() {
  queued = false;
  for (const el of document.querySelectorAll(STRIPS)) aim(el);
}
const later = () => { if (!queued) { queued = true; requestAnimationFrame(scan); } };

// a press anywhere on a strip squashes its lens a little (feedback on pointer-down, not on release)
addEventListener("pointerdown", e => {
  const el = e.target.closest?.(STRIPS); if (!el || e.button > 0) return;
  const s = state.get(keyOf(el)); if (s) { s.p.t = 0.94; kick(); }
}, true);
const release = () => { for (const s of state.values()) if (s.p.t !== 1) { s.p.t = 1; kick(); } };
addEventListener("pointerup", release, true); addEventListener("pointercancel", release, true); addEventListener("blur", release);

new MutationObserver(() => scan()).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-pressed", "aria-selected", "class"] });
addEventListener("resize", later);
document.addEventListener("scroll", e => { if (e.target?.matches?.(STRIPS)) later(); }, true);
document.fonts?.ready.then(later);
later();
