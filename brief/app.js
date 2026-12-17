// Pictionary table: pick a team, then turns of draw-and-guess on a shared live board. The canvas and the guess box are
// persistent elements laid over slots in the kit's rendered screen, so a re-render never breaks a stroke or closes the keyboard.
import * as E from "./engine.js";
import { TEAMS, DECKS } from "./decks.js";
import { startTable, esc, CROWN } from "../shared/kit.js";
import { RULES } from "./rules.js";

const IC = {
  sales: '<path d="M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  analytics: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  meta: '<path d="M2 15c0-5 3-9 6-9 4 0 6 9 8 9 2 0 3-2 3-5s-1-4-3-4c-3 0-5 9-8 9-3 0-6-1-6 0z"/>',
  google: '<circle cx="10" cy="10" r="6"/><path d="M15 15l6 6"/>',
  social: '<path d="M4 5h16v11H9l-5 4z"/><path d="M12 13s-3-2-3-4a1.5 1.5 0 0 1 3-1 1.5 1.5 0 0 1 3 1c0 2-3 4-3 4z"/>',
  creative: '<path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="M14 6l4 4"/>',
};
const icon = (id, c = "#fff") => `<svg viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[id] || ""}</svg>`;
const TM = Object.fromEntries(TEAMS.map(t => [t.id, t]));
const chip = id => `<span class="ti" style="background:${TM[id]?.color}">${icon(id)}</span>`;
const PX = [6, 14, 32];                 // brush widths per 1000 units of board width
const EASEL = `<svg viewBox="0 0 400 260" fill="none" stroke="#14121f" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="A doodled bar chart going up">
  <rect x="6" y="6" width="388" height="248" rx="18" fill="#fff" stroke="none"/>
  <path d="M40 30v190h330"/>
  <rect x="70" y="170" width="30" height="40" fill="#FFC969"/><rect x="130" y="140" width="30" height="70" fill="#FFC969"/><rect x="190" y="110" width="30" height="100" fill="#FFC969"/><rect x="250" y="125" width="30" height="85" fill="#FFC969"/><rect x="310" y="70" width="30" height="140" fill="#FFC969"/>
  <path d="M40 200 Q60 120 120 150 T200 90 T280 120 T360 40" stroke="#E90A79" stroke-width="7"/><path d="M330 40h30v30" stroke="#E90A79" stroke-width="7"/>
  <text x="60" y="58" font-family="Gaegu,cursive" font-size="34" fill="#5B4CF0" stroke="none" font-weight="700">ROAS?? CPL?? LEADS??</text></svg>`;
const ui = { col: 0, size: 1, key: null, local: new Map(), text: "", turfOpen: false };

const cv = document.createElement("canvas"); cv.id = "ink"; cv.setAttribute("aria-label", "Drawing board"); document.body.append(cv);
const g = cv.getContext("2d");
const form = document.createElement("form"); form.id = "gform"; form.autocomplete = "off";
form.innerHTML = `<input id="guess" type="text" maxlength="40" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="send" placeholder="Type a guess" aria-label="Your guess"><button class="btn" type="submit">Guess</button>`;
document.body.append(form);
const gi = form.querySelector("input");
form.addEventListener("submit", e => { e.preventDefault(); const t = gi.value.trim(); if (!t) return; T?.room.act({ type: "guess", text: t }); gi.value = ""; gi.focus(); });

let T = null;
T = startTable({
  path: "brief", letter: "G", engine: E, hook: "__br", title: "Pictionary", prefix: "br-", min: E.MIN_PLAYERS, max: E.MAX_PLAYERS,
  defaults: { timer: 90, rounds: 2, allEvery: 5 }, timers: [[60, "1 min"], [90, "1½ min"], [120, "2 min"]],
  rules: RULES, eyebrow: "Table Night · DAM office Pictionary · 4–20 players", tutorial: false,
  blurb: "Six teams, one marker each turn. Draw our clients, our jargon and our daily chaos while your team types guesses on their phones. Freeze up and the other teams steal your points.",
  confetti: ["#E90A79", "#5B4CF0", "#FFC969", "#00B894", "#0A84FF"],
  hero: () => `<div class="easel">${EASEL}</div>`,
  welcomeFan: () => TEAMS.map(t => `<div class="wcard" style="background:${t.color}">${icon(t.id)}<b>${esc(t.name)}</b></div>`),
  lobby: (L, host, ctx) => `<div class="row" style="justify-content:space-between"><span>Turns per team</span>${ctx.seg("rounds", [[1, "1"], [2, "2"], [3, "3"], [4, "4"]], L.settings.rounds ?? 2, host)}</div>
    <div class="row" style="justify-content:space-between"><span>All play</span>${ctx.seg("allEvery", [[5, "Every 5th"], [4, "Every 4th"], [0, "Off"]], L.settings.allEvery ?? 5, host)}</div>
    <p class="muted" style="margin:0;font-size:14px">Teams are picked at the table. The timer below is the drawing time.</p>`,
  game, scores, podium, effect, onAct, scoresTitle: "Scoreboard",
  onView: (v, prev) => { const k = v.cur ? `${v.gameId}.${v.turnNo}.${v.cur.deck}` : null; if (k !== ui.key) { ui.key = k; ui.local.clear(); ui.turfOpen = false; } paint(); },
  afterRender: () => place(),
});

// ---------------------------------------------------------------- screens
const V = () => T?.V();
const myTeam = v => v.players.find(p => p.id === T.S.me)?.team;
const nm = pid => esc(T.nameOf(pid));
function scoreChips(v) {
  const rows = v.order.map(t => ({ t, s: v.score[t] || 0 })), top = Math.max(...rows.map(r => r.s), 0);
  const lead = rows.filter(r => r.s === top).length === 1 && top > 0 ? rows.find(r => r.s === top).t : null;
  return `<div class="chips">${rows.map(r => `<span class="sc ${v.cur?.team === r.t ? "on" : ""}" style="--c:${TM[r.t].color}">${chip(r.t)}<b>${r.s}</b>${lead === r.t ? CROWN : ""}</span>`).join("")}</div>`;
}
function setup(v) {
  const me = myTeam(v);
  return `<div class="setup"><h2>Pick your team</h2><p class="muted">Every team that plays needs two people. Teams with nobody in them sit this one out.</p>
    <div class="tgrid">${TEAMS.map(t => { const ps = v.players.filter(p => p.team === t.id);
      return `<div class="tcol ${me === t.id ? "mine" : ""} ${ps.length === 1 ? "short" : ""}" style="--c:${t.color}"><div class="th">${chip(t.id)}<b>${esc(t.name)}</b><small>${ps.length}</small></div>
        <ul>${ps.map(p => `<li>${esc(p.name)}${p.id === T.S.me ? " <span class='muted'>(you)</span>" : ""}</li>`).join("") || `<li class="muted">Empty</li>`}</ul>
        ${me === t.id ? `<span class="here">You're here</span>` : `<button class="btn ghost small" data-act="team" data-t="${t.id}">Join</button>`}</div>`; }).join("")}</div></div>`;
}
function head(v) {
  const c = v.cur; if (!c) return "";
  const t = TM[c.team], drawer = c.drawer === T.S.me;
  const who = drawer ? "You're drawing" : `${nm(c.drawer)} is drawing`;
  const tmr = v.phase === "steal" ? `<span class="tmr big" id="stealT"></span>` : `<span class="tmr big" data-tmr="${c.drawer}"></span>`;
  const mine = drawer && c.word && (v.phase === "draw" || v.phase === "steal");
  const tt = mine ? `<small>Draw this · ${esc(c.deckName)} · ${c.pts} pts</small><b class="word">${esc(c.word)}</b>${c.hint ? `<i>${esc(c.hint)}</i>` : ""}`
    : `<b>${c.all ? "All play" : esc(t.name)}</b><small>${who}${c.deckName ? ` · ${esc(c.deckName)} · ${c.pts} pts` : ""}</small>`;
  return `<div class="turnhead ${mine ? "cardhead" : ""}" style="--c:${c.all ? "#E90A79" : t.color}">${mine ? "" : chip(c.team)}<div class="tt">${tt}</div>${tmr}</div>`;
}
function cardFor(v) {
  const c = v.cur;
  if (c.drawer === T.S.me) return "";
  if (v.phase === "draw" || v.phase === "steal") return `<div class="mask" aria-label="${c.mask.replace(/[^_]/g, "").length} letters">${esc(c.mask).replace(/_/g, "<u></u>").replace(/ /g, "<em></em>")}</div>`;
  return "";
}
function feed(v) {
  if (!v.feed.length) return v.phase === "draw" ? `<p class="muted fe">${v.canGuess ? "Type your guesses below. Typos are forgiven." : v.cur.drawer === T.S.me ? "Your team's guesses show up here." : "Watch and wait. Your turn to steal may come."}</p>` : "";
  return `<ul class="feed">${v.feed.slice().reverse().map(f => `<li class="${f.close ? "close" : ""}">${chip(v.players.find(p => p.id === f.pid)?.team)}<b>${nm(f.pid)}</b><span class="tx">${esc(f.text)}</span>${f.close ? `<em>so close</em>` : ""}</li>`).join("")}</ul>`;
}
function pick(v) {
  const c = v.cur;
  if (c.drawer !== T.S.me) return `<div class="wait"><div class="big">${chip(c.team)}</div><h2>${nm(c.drawer)} is picking a deck</h2><p class="muted">${c.all ? "All play: every team guesses this one." : `${esc(TM[c.team].name)} guess this one. Everyone else, get ready to steal.`}</p></div>`;
  if (ui.turfOpen) return `<div class="pick"><h2>Whose turf?</h2><p class="muted">Your own team's deck: 1 point. Another team's: 3 points.</p>
    <div class="decks">${TEAMS.map(t => `<button class="deck" data-act="turf" data-t="${t.id}" style="--c:${t.color}">${chip(t.id)}<b>${esc(t.name)}</b><span>${t.id === c.team ? "Home turf · 1 pt" : "Away · 3 pts"}</span></button>`).join("")}</div>
    <button class="btn ghost small" data-act="turfback">Back</button></div>`;
  return `<div class="pick"><h2>${c.all ? "All play! " : ""}Pick a deck</h2><p class="muted">Only you will see the card. Others: eyes on your own screens.</p>
    <div class="decks">${DECKS.map(d => `<button class="deck" data-act="deck" data-d="${d.id}"><b>${d.name}</b><span>${d.blurb}${d.id === "turf" ? "" : ` · ${d.pts} pts`}</span></button>`).join("")}
    <button class="deck dash" data-act="deck" data-d="random"><b>Surprise me</b><span>Random deck · +1 pt</span></button></div></div>`;
}
function reveal(v) {
  const c = v.cur, r = c.result;
  const line = !r || !r.team ? "Nobody got it" : r.how === "steal" ? `${esc(TM[r.team].name)} stole it${r.pid ? ` · ${nm(r.pid)}` : ""}` : r.how === "said" ? `${esc(TM[r.team].name)} said it` : `${r.pid ? nm(r.pid) : esc(TM[r.team].name)} got it`;
  return `<div class="reveal"><small>${esc(c.deckName)}</small><b>${esc(c.word)}</b><p>${line}${r?.pts ? ` <span class="pts" style="--c:${TM[r.team].color}">+${r.pts}</span>` : ""}</p>
    ${c.drawer === T.S.me ? `<button class="btn" data-act="next">Next team</button>` : `<p class="muted">Next team in a moment…</p>`}</div>`;
}
function game(ctx) {
  const v = ctx.V();
  const info = v.phase === "setup" ? `<span class="rnd">Teams</span>` : `<span class="rnd">Turn ${Math.min(v.turnNo + 1, v.total)}/${v.total}</span>`;
  const board = ["draw", "steal", "reveal"].includes(v.phase);
  let body = "";
  if (v.phase === "setup") body = setup(v);
  else if (v.phase === "pick") body = pick(v);
  else if (v.phase === "gameOver") body = `<div class="wait"><h2>Game over</h2><button class="btn" data-act="over">See the podium</button></div>`;
  else body = (v.phase === "reveal" ? reveal(v) : cardFor(v)) + feed(v);
  const drawing = v.cur && v.cur.drawer === ctx.S.me && (v.phase === "draw" || v.phase === "steal");
  return `<div id="table" class="ph-${v.phase} ${drawing ? "drawing" : ""}">${ctx.topBar(info)}${v.phase === "setup" ? "" : scoreChips(v)}${head(v)}
    ${board ? `<div class="bslot" id="bslot"></div>` : ""}<div class="scroll">${body}</div>${dock(v, ctx)}</div>`;
}
function dock(v, ctx) {
  const c = v.cur, me = T.S.me, drawer = c && c.drawer === me;
  let status = "", actions = "";
  if (v.phase === "setup") { status = v.ready ? "Teams are set: anyone can start" : "Two teams of two or more to start"; actions = `<button class="btn big" data-act="begin" ${v.ready ? "" : "disabled"}>Start the game</button>`; }
  else if (v.phase === "pick") status = drawer ? "Pick a deck to see your card" : `${esc(TM[c.team].name)} are up`;
  else if (v.phase === "draw" && drawer) {
    status = "";
    actions = `<div class="tools">${E.INK.map((col, i) => `<button class="inkc ${i === E.INK.length - 1 ? "er" : ""}" style="--k:${col}" aria-label="${i === E.INK.length - 1 ? "Eraser" : "Colour"}" aria-pressed="${ui.col === i}" data-act="col" data-i="${i}"></button>`).join("")}
      <span class="sizes">${PX.map((s, i) => `<button aria-label="Brush ${i + 1}" aria-pressed="${ui.size === i}" data-act="size" data-i="${i}"><i style="width:${4 + i * 6}px;height:${4 + i * 6}px"></i></button>`).join("")}</span>
      </div>
      <div class="opts"><button class="btn ghost small" data-act="undo">Undo</button><button class="btn ghost small" data-act="clear">Clear</button>${c.all ? "" : `<button class="btn small" data-act="said">Got it ✓</button>`}<button class="btn ghost small" data-act="skip">Give up</button></div>
      ${c.all ? `<div class="opts"><span class="muted said">Who said it?</span>${v.order.map(t => `<button class="tbtn" data-act="said" data-t="${t}" style="--c:${TM[t].color}" aria-label="${esc(TM[t].name)}">${chip(t)}</button>`).join("")}</div>` : ""}`;
  }
  else if (v.phase === "steal" && drawer) { status = "Steal! Tap the team that shouted it first"; actions = `<div class="opts">${v.order.filter(t => t !== c.team).map(t => `<button class="tbtn wide" data-act="said" data-t="${t}" style="--c:${TM[t].color}">${chip(t)}<span>${esc(TM[t].name)}</span></button>`).join("")}</div>`; }
  else if (v.phase === "draw" || v.phase === "steal") {
    status = v.canGuess ? (v.phase === "steal" ? "Steal! Half points if you get it" : "Guess it!") : v.phase === "steal" ? `${esc(TM[c.team].name)} sit this one out` : `${esc(TM[c.team].name)} are guessing`;
    if (v.canGuess) actions = `<div class="gslot" id="gslot"></div>`;
  }
  else if (v.phase === "reveal") status = "Answer";
  else if (v.phase === "gameOver") { status = "That's a wrap"; actions = `<button class="btn big" data-act="over">Results</button>`; }
  const mt = myTeam(v);
  if (!status) return `<div class="dock mine draw"><div class="actions">${actions}</div></div>`;
  return `<div class="dock ${ctx.myTurn() ? "mine" : ""}"><div class="dockhead"><span class="status">${status}</span>${mt ? `<span class="myteam" style="--c:${TM[mt].color}">${chip(mt)}${esc(TM[mt].name)}</span>` : ""}</div>${actions ? `<div class="actions">${actions}</div>` : ""}</div>`;
}
function onAct(a, el, ctx) {
  const act = x => ctx.room.act(x);
  if (a === "team") return act({ type: "team", team: el.dataset.t }), true;
  if (a === "begin") return act({ type: "begin" }), true;
  if (a === "deck") { if (el.dataset.d === "turf") { ui.turfOpen = true; ctx.render(); } else act({ type: "deck", deck: el.dataset.d }); return true; }
  if (a === "turf") return act({ type: "deck", deck: "turf", turf: el.dataset.t }), true;
  if (a === "turfback") { ui.turfOpen = false; ctx.render(); return true; }
  if (a === "col") { ui.col = +el.dataset.i; ctx.render(); return true; }
  if (a === "size") { ui.size = +el.dataset.i; ctx.render(); return true; }
  if (a === "undo") { flush(); const s = (V().strokes.at(-1)); if (s) ui.local.delete(s.id); act({ type: "undo" }); return true; }
  if (a === "clear") { flush(); ui.local.clear(); act({ type: "clear" }); return true; }
  if (a === "said") return act(el.dataset.t ? { type: "said", team: el.dataset.t } : { type: "said" }), true;
  if (a === "skip") return act({ type: "skip" }), true;
  if (a === "next") return act({ type: "next" }), true;
  return undefined;
}

// ---------------------------------------------------------------- the board (persistent canvas)
const slotRO = new ResizeObserver(() => requestAnimationFrame(place));
function place() {
  if (!T) return;
  const v = V(), slot = document.getElementById("bslot"), gs = document.getElementById("gslot");
  const live = T.S.mode === "game" && v;
  if (live && slot) {
    const R = slot.getBoundingClientRect(), bw = Math.min(R.width, R.height * 4 / 3), bh = bw * 3 / 4;
    const r = { left: R.left + (R.width - bw) / 2, top: R.top + (R.height - bh) / 2, width: bw, height: bh };
    Object.assign(cv.style, { display: "block", left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
    if (slotRO.el !== slot) { slotRO.disconnect(); slotRO.observe(slot); slotRO.el = slot; }
    const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(r.width * d), h = Math.round(r.height * d);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    cv.classList.toggle("drawer", v.phase === "draw" && v.cur?.drawer === T.S.me);
    paint();
  } else cv.style.display = "none";
  if (live && gs) {
    const r = gs.getBoundingClientRect();
    Object.assign(form.style, { display: "flex", left: r.left + "px", top: r.top + "px", width: r.width + "px" });
  } else { if (document.activeElement === gi) gi.blur(); form.style.display = "none"; }
}
addEventListener("resize", () => requestAnimationFrame(place));
document.addEventListener("scroll", () => requestAnimationFrame(place), true);
window.visualViewport?.addEventListener("resize", () => requestAnimationFrame(place));

let painting = false;
function paint() { if (painting) return; painting = true; requestAnimationFrame(() => { painting = false; draw(); }); }
function strokes() {
  const v = V(); if (!v) return [];
  const list = v.strokes.map(s => { const l = ui.local.get(s.id); return l && l.p.length > s.p.length ? l : s; });
  for (const l of ui.local.values()) if (!v.strokes.some(s => s.id === l.id) && !l.sent) list.push(l);
  return list;
}
function draw() {
  const W = cv.width, H = cv.height;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H);
  g.lineCap = "round"; g.lineJoin = "round";
  for (const s of strokes()) {
    const p = s.p; if (p.length < 2) continue;
    g.strokeStyle = E.INK[s.c] || "#000"; g.lineWidth = PX[s.w] / 1000 * W;
    g.beginPath(); g.moveTo(p[0] / 1000 * W, p[1] / 1000 * H);
    if (p.length === 2) g.lineTo(p[0] / 1000 * W + .5, p[1] / 1000 * H);
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i] / 1000 * W, p[i + 1] / 1000 * H);
    g.stroke();
  }
}
// drawing: points are kept locally (shown at once) and sent in small chunks
let cur = null, buf = [], flushT = null, sid = Date.now() % 1e8;
const canDraw = () => { const v = V(); return v && v.phase === "draw" && v.cur?.drawer === T.S.me; };
const pt = e => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(1000, Math.round((e.clientX - r.left) / r.width * 1000))), Math.max(0, Math.min(1000, Math.round((e.clientY - r.top) / r.height * 1000)))]; };
function flush() {
  clearTimeout(flushT); flushT = null;
  if (!cur || !buf.length) return;
  for (let i = 0; i < buf.length; i += 600) T.room.act({ type: "ink", id: cur.id, c: cur.c, w: cur.w, p: buf.slice(i, i + 600) });
  buf = [];
}
cv.addEventListener("pointerdown", e => {
  if (!canDraw()) return;
  e.preventDefault(); cv.setPointerCapture(e.pointerId);
  cur = { id: ++sid, c: ui.col, w: ui.size, p: pt(e) }; buf = cur.p.slice(); ui.local.set(cur.id, cur); paint();
  flushT = setTimeout(flush, 150);
});
cv.addEventListener("pointermove", e => {
  if (!cur) return;
  for (const ev of e.getCoalescedEvents ? e.getCoalescedEvents() : [e]) {
    const [x, y] = pt(ev), n = cur.p.length;
    if (Math.hypot(x - cur.p[n - 2], y - cur.p[n - 1]) < 4) continue;
    cur.p.push(x, y); buf.push(x, y);
  }
  paint();
  if (!flushT) flushT = setTimeout(flush, 150);
});
const up = () => { if (!cur) return; flush(); cur = null; };
cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
cv.addEventListener("contextmenu", e => e.preventDefault());

// steal countdown (the server says how long was left when it sent the view)
let stealAt = 0, stealSeq = -1;
setInterval(() => {
  const v = V(), el = document.getElementById("stealT");
  if (!v || v.phase !== "steal" || !el) return;
  if (stealSeq !== v.seq) { stealSeq = v.seq; stealAt = Date.now() + v.stealLeft; }
  const s = Math.max(0, Math.ceil((stealAt - Date.now()) / 1000)); el.textContent = s + "s"; el.classList.toggle("low", s <= 5);
}, 250);

// ---------------------------------------------------------------- effects, scores, podium
function effect(last, v, prev, ctx) {
  const tn = id => esc(TM[id]?.name || "");
  if (last.kind === "turn") ctx.showFx(`<div class="img">${chipBig(last.all ? null : last.team)}</div><div class="t">${last.all ? "All play!" : `${tn(last.team)} up`}</div><div class="l">${last.drawer === T.S.me ? "You're drawing" : `${nm(last.drawer)} draws`}</div>`, 1500);
  if (last.kind === "steal") ctx.showFx(`<div class="t">Steal!</div><div class="l">${last.why === "time" ? "Time's up." : "They gave up."} Other teams: ${last.pts} pts up for grabs</div>`, 1600, "boom");
  if (last.kind === "right") {
    ctx.showFx(`<div class="t">${esc(last.word)}</div><div class="l">${tn(last.team)} +${last.pts}${last.how === "steal" ? " · stolen!" : ""}</div>`, 2000, "good");
    if (myTeam(v) === last.team) ctx.burst();
  }
  if (last.kind === "miss") ctx.showFx(`<div class="t">${esc(last.word)}</div><div class="l">Nobody got it</div>`, 1700, "bad");
  if (last.kind === "close" && last.pid === T.S.me) ctx.toast("So close! 🔥");
}
const chipBig = id => id ? `<span class="ti xl" style="background:${TM[id].color}">${icon(id)}</span>` : `<span class="ti xl" style="background:#E90A79">${icon("creative")}</span>`;
function scores(ctx) {
  const v = ctx.V();
  const rows = (v.order.length ? v.order : []).map(t => ({ t, s: v.score[t] || 0 })).sort((a, b) => b.s - a.s);
  return `<div class="tbl"><table><tr><th>Team</th><th>Players</th><th>Pts</th></tr>${rows.map(r => `<tr><td>${chip(r.t)} ${esc(TM[r.t].name)}</td><td>${v.players.filter(p => p.team === r.t).map(p => esc(p.name)).join(", ")}</td><td><b>${r.s}</b></td></tr>`).join("") || `<tr><td colspan="3" class="muted">Teams not picked yet</td></tr>`}</table></div>
    <h3 style="margin:16px 0 6px">So far</h3><div class="tbl"><table><tr><th>Word</th><th>Drew</th><th>Result</th></tr>${v.history.slice().reverse().map(h => `<tr><td>${esc(h.word)}</td><td>${nm(h.drawer)}</td><td>${h.scorer ? `${esc(TM[h.scorer].name)} +${h.pts}${h.how === "steal" ? " (steal)" : ""}` : "–"}</td></tr>`).join("") || `<tr><td colspan="3" class="muted">No drawings yet</td></tr>`}</table></div>`;
}
function podium(ctx) {
  const v = ctx.V(), r = v.result; if (!r) return "";
  const top = r.teams.slice(0, 3), ord = [top[1], top[0], top[2]].filter(Boolean), H = [150, 200, 120];
  const st = Object.entries(v.stats);
  const best = (k) => st.sort((a, b) => b[1][k] - a[1][k])[0];
  const drew = best("drawn"), got = best("got");
  const steals = {}; for (const h of v.history) if (h.how === "steal") steals[h.scorer] = (steals[h.scorer] || 0) + 1;
  const thief = Object.entries(steals).sort((a, b) => b[1] - a[1])[0];
  const aw = [["Picasso of the floor", drew && drew[1].drawn ? `${nm(drew[0])} · ${drew[1].drawn} guessed` : "Nobody, sadly"], ["Sharpest guesser", got && got[1].got ? `${nm(got[0])} · ${got[1].got} right` : "Nobody, sadly"], ["Best thieves", thief ? `${esc(TM[thief[0]].name)} · ${thief[1]} steals` : "No steals. Too polite."]];
  return `<h3 class="wtitle">${r.winners.length > 1 ? "It's a tie!" : `${esc(TM[r.winners[0]].name)} win!`}</h3>
    <div class="pod">${ord.map(x => { const i = r.teams.indexOf(x); return `<div style="--c:${TM[x.team].color};height:${H[[1, 0, 2][i]]}px">${icon(x.team)}<b>${esc(x.name)}</b><span>${x.points}</span>${i === 0 && r.winners.length === 1 ? CROWN : ""}</div>`; }).join("")}</div>
    <div class="awards">${aw.map(a => `<div><small>${a[0]}</small><b>${a[1]}</b></div>`).join("")}</div>${scores(ctx)}`;
}

window.__brT = T;
