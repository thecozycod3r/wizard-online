// Shardfront table: the generated continent on top (tap provinces), players below, and the step you're on in the dock.
import * as E from "./engine.js";
import { genMap, geometry } from "./map.js";
import { startTable, esc } from "../shared/kit.js";
import { RULES } from "./rules.js";

const V_ART = "?v=1";
const NEUTRAL = "#7d858c";
const pick = { sel: null, target: null, amt: 1, to: null, n: null, seqKey: null, turnSeen: null, opened: null };
const geoCache = new Map();
const geoOf = seed => { if (!geoCache.has(seed)) geoCache.set(seed, { map: genMap(seed), geo: geometry(genMap(seed)) }); return geoCache.get(seed); };

const T = startTable({
  path: "shardfront", letter: "H", engine: E, hook: "__shard", title: "Shardfront", prefix: "shard-", min: E.MIN_PLAYERS, max: E.MAX_PLAYERS,
  rules: RULES, defaults: { timer: 60, goal: "all" }, timers: [[30, "30 s"], [60, "1 min"], [120, "2 min"]], eyebrow: "Table Night · War game",
  blurb: `A new hex continent every game. Draw armies, roll dice into your neighbours' provinces and hold whole regions for bonus troops. ${E.MIN_PLAYERS}–${E.MAX_PLAYERS} players.`,
  confetti: ["#f3d48a", "#7fb0ff", "#5fd39a", "#ff8a73", "#c6a2ff", "#fff"],
  hscroll: ".tabs,.tbl,.mapbox",
  hero: () => `<div class="herocard"><img src="art/shard-hero@2x.webp${V_ART}" alt="" draggable="false"></div>`,
  welcomeFan: () => Array.from({ length: 5 }, (_, i) => `<div class="wlhex" style="--h:${i * 72}"><img src="art/shard-icon.webp${V_ART}" alt=""></div>`),
  preload: [`art/shard-hero@2x.webp${V_ART}`, `art/shard-icon.webp${V_ART}`],
  lobby: (L, host, ctx) => {
    const g = E.goalOf(L.settings), n = Math.max(L.players.length, 2);
    return `<div class="row" style="justify-content:space-between"><span>Win by</span>${ctx.seg("goal", [["all", "Total conquest"], ["most", `Hold ${E.MOST}/30`]], g, host)}</div>
      <p class="muted" style="margin:0;font-size:14px">${n} players · <b>${E.START[Math.min(6, n)]}</b> armies each · a fresh map is drawn when the game starts</p>`;
  },
  game, scores, podium, effect, onAct,
  onView: (v, prev, ctx) => {
    const sk = `${v.gameId}:${v.seq}`;
    if (pick.seqKey !== sk) {
      pick.seqKey = sk;
      const mine = v.turn === ctx.S.me;
      if (!mine || (v.phase !== "attack" && v.phase !== "fortify")) { pick.sel = pick.target = pick.to = null; pick.n = null; }
      // keep an attack lined up after a roll while it still makes sense
      if (pick.sel != null && (v.owner[pick.sel] !== v.me || v.armies[pick.sel] < 2)) { pick.sel = pick.target = null; }
      if (pick.target != null && (v.owner[pick.target] === v.me || v.phase !== "attack")) pick.target = null;
      if (v.phase === "attack" && v.last?.kind === "move" && mine) { pick.sel = v.armies[v.last.to] >= 2 ? v.last.to : null; pick.target = null; }
      if (v.phase === "move" && v.pending) pick.n = v.pending.max;
    }
    if (v.waiting.includes(ctx.S.me) && v.last?.kind === "turn" && pick.turnSeen !== v.gameId + ":" + v.last.n) {
      pick.turnSeen = v.gameId + ":" + v.last.n;
      setTimeout(() => ctx.showFx(`<div class="t">Your turn</div><div class="l">${v.pool} armies to place${v.last.traded?.length ? ` · crates traded for +${v.last.traded.reduce((a, b) => a + b, 0)}` : ""}</div>`, 1300, "turnfx"), prev ? 250 : 900);
    }
  },
});

const colorOf = (ctx, o) => (o < 0 ? NEUTRAL : ctx.SEAT[o]);
const PH = { reinforce: "Reinforce", attack: "Attack", move: "Attack", fortify: "Fortify" };

function leaderOf(v) {
  const act = v.players.filter(p => p.status === "in");
  const max = Math.max(...act.map(p => p.provinces)), top = act.filter(p => p.provinces === max);
  return top.length === 1 ? top[0].id : null;
}
const onlineOf = (ctx, pid) => ctx.S.lobby?.players.find(p => p.id === pid)?.online !== false;

function mapSvg(v, ctx) {
  const { map, geo } = geoOf(v.seed), mine = ctx.myTurn(), me = v.me;
  const hl = new Set(), dash = new Set();
  if (mine && v.phase === "attack" && pick.sel != null) for (const j of map.terr[pick.sel].adj) if (v.owner[j] !== me && j !== pick.target) dash.add(j);
  if (mine && v.phase === "fortify" && pick.sel != null && pick.to == null) for (const j of reachV(v, map, pick.sel)) dash.add(j);
  if (mine && v.phase === "reinforce") v.owner.forEach((o, t) => o === me && hl.add(t));
  const roll = v.roll, fight = roll ? [roll.from, roll.to] : null;
  let s = `<svg viewBox="${geo.vb}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Map of the continent">`;
  s += `<path d="${geo.base}" fill="#2b3a34" stroke="#2b3a34" stroke-width="1"/>`;
  for (const t of map.terr) {
    const o = v.owner[t.id], c = colorOf(ctx, o), on = pick.sel === t.id || pick.target === t.id || pick.to === t.id || hl.has(t.id);
    s += `<g class="pv" data-act="terr" data-t="${t.id}"><title>${esc(t.name)} · ${esc(map.regions[t.region].name)}</title><path d="${geo.tpath[t.id]}" fill="${c}" stroke="${c}" stroke-width=".8" opacity="${on ? 0.95 : 0.66}"/></g>`;
  }
  s += `<path d="${geo.thin}" stroke="rgba(10,16,14,.45)" stroke-width="1" fill="none" pointer-events="none"/>`;
  s += `<path d="${geo.thick}" stroke="#0b1210" stroke-width="3" stroke-linecap="round" fill="none" pointer-events="none"/>`;
  s += `<path d="${geo.coast}" stroke="#e8dcb8" stroke-width="2.2" stroke-linecap="round" fill="none" opacity=".75" pointer-events="none"/>`;
  for (const j of dash) s += `<path class="dash" d="${geo.outline[j]}" stroke="#fff" stroke-width="2.2" stroke-dasharray="4 3" fill="none" pointer-events="none"/>`;
  if (pick.sel != null) s += `<path d="${geo.outline[pick.sel]}" stroke="#fff" stroke-width="3.6" stroke-linecap="round" fill="none" pointer-events="none"/>`;
  for (const j of [pick.target, pick.to]) if (j != null) s += `<path class="pulse" d="${geo.outline[j]}" stroke="#fff" stroke-width="3.6" stroke-linecap="round" fill="none" pointer-events="none"/>`;
  const arrow = mine && pick.sel != null && (pick.target ?? pick.to) != null ? [pick.sel, pick.target ?? pick.to] : v.pending ? [v.pending.from, v.pending.to] : fight;
  if (arrow) {
    const a = map.terr[arrow[0]], b = map.terr[arrow[1]];
    s += `<line x1="${a.lx}" y1="${a.ly}" x2="${b.lx}" y2="${b.ly}" stroke="#fff" stroke-width="3" stroke-dasharray="6 4" stroke-linecap="round" pointer-events="none" opacity=".9"/>`;
  }
  for (const t of map.terr) {
    const o = v.owner[t.id], c = colorOf(ctx, o), k = v.armies[t.id], r = k >= 10 ? 13.5 : 12.5;
    s += `<g class="pv" data-act="terr" data-t="${t.id}" id="pv${t.id}"><circle cx="${t.lx}" cy="${t.ly}" r="${r}" fill="${c}" stroke="#0b1210" stroke-width="2.2"/>` +
      `<text x="${t.lx}" y="${t.ly + 4.8}" text-anchor="middle" font-family="Bricolage Grotesque, system-ui, sans-serif" font-weight="800" font-size="${k >= 100 ? 11 : 14}" fill="#0b1210">${k}</text></g>`;
  }
  return s + `</svg>`;
}
function reachV(v, map, src) {
  const own = v.owner[src], seen = new Set([src]), q = [src];
  while (q.length) { const x = q.pop(); for (const j of map.terr[x].adj) if (!seen.has(j) && v.owner[j] === own) { seen.add(j); q.push(j); } }
  seen.delete(src); return seen;
}
function diceTray(v, ctx) {
  const r = v.roll; if (!r || v.phase === "reinforce") return "";
  const ca = colorOf(ctx, r.att), cd = colorOf(ctx, r.def), cmp = Math.min(r.A.length, r.D.length);
  const die = (x, c, lost) => `<i class="die ${lost ? "lost" : ""}" style="--c:${c}">${x}</i>`;
  return `<div class="tray" id="tray"><span class="set">${r.A.map((x, i) => die(x, ca, i >= cmp || x <= r.D[i])).join("")}</span><small>vs</small><span class="set">${r.D.map((x, i) => die(x, cd, i >= cmp || r.A[i] > x)).join("")}</span>${r.count > 1 ? `<small>${r.count} rolls</small>` : ""}</div>`;
}
function chipsHtml(v, ctx) {
  const lead = leaderOf(v), S = ctx.S;
  return v.players.map((p, i) => {
    const gone = p.status !== "in", st = p.status === "out" ? "OUT" : p.status === "removed" ? "LEFT" : "";
    return `<div class="chip ${v.waiting.includes(p.id) ? "turn" : ""} ${p.id === S.me ? "me" : ""} ${gone ? "gone" : ""}" data-pid="${p.id}">${p.id === lead ? ctx.CROWN : ""}
      <span class="av" style="background:${ctx.SEAT[i]}">${esc(p.name[0]?.toUpperCase())}<span class="dot ${onlineOf(ctx, p.id) ? "" : "off"}"></span></span>
      <span class="nm">${esc(p.name)}${p.id === S.me ? " <span class='muted'>(you)</span>" : ""}<span class="sub">${st || `${p.armies} armies · +${p.income}${p.crates ? ` · ${"▣".repeat(p.crates)}` : ""}`}</span></span>
      <span class="val" title="Provinces">${p.provinces}</span>${S.bots?.includes(p.id) ? `<span class="badge bot">BOT</span>` : ""}<span class="tmr" data-tmr="${p.id}"></span></div>`;
  }).join("");
}
function regionsHtml(v, ctx) {
  const { map } = geoOf(v.seed);
  return `<div class="regs">${map.regions.map(g => {
    const o = v.owner[g.terrs[0]], full = o >= 0 && g.terrs.every(t => v.owner[t] === o), mine = g.terrs.filter(t => v.owner[t] === v.me).length;
    return `<div class="reg ${full ? "held" : ""}" style="${full ? `--c:${ctx.SEAT[o]}` : ""}"><b>${esc(g.name)}</b><span>${v.me >= 0 ? `${mine}/` : ""}${g.terrs.length}</span><em>+${g.bonus}</em></div>`;
  }).join("")}</div>`;
}
function game(ctx) {
  const v = ctx.V();
  return `<div id="table">${ctx.topBar(`<span class="rnd"><small>ROUND</small>${v.round}</span><span class="rnd"><small>${v.goal === "most" ? "WIN AT" : "GOAL"}</small>${v.goal === "most" ? E.MOST : "All 30"}</span>`)}
    <div class="scroll"><div class="mapwrap"><div class="mapbox">${mapSvg(v, ctx)}</div>${diceTray(v, ctx)}</div>${regionsHtml(v, ctx)}<div class="chips">${chipsHtml(v, ctx)}</div>${logHtml(v, ctx)}</div>${dock(v, ctx)}</div>`;
}
function logHtml(v, ctx) {
  return `<details class="log"><summary>Dispatches</summary>${v.log.slice(0, 14).map(l => `<div><i style="background:${colorOf(ctx, l.p)}"></i>${esc(l.msg)}</div>`).join("")}</details>`;
}
function dock(v, ctx) {
  const S = ctx.S, mine = ctx.myTurn(), meP = v.players[v.me], { map } = geoOf(v.seed);
  const tn = t => esc(map.terr[t].name);
  let status, actions = "";
  if (v.phase === "gameOver") { status = v.winner ? `${esc(ctx.nameOf(v.winner))} ${v.winner === S.me ? "rule" : "rules"} the continent!` : "Game over"; actions = `<button class="btn big" data-act="over">Results</button>`; }
  else if (meP && meP.status !== "in") status = meP.status === "out" ? "You were knocked out · watching the rest" : "You left · watching";
  else if (!mine) status = `${esc(ctx.nameOf(v.turn))} · ${PH[v.phase]}${v.phase === "reinforce" ? ` (${v.pool} to place)` : ""}`;
  else if (v.phase === "reinforce") {
    status = `Place <b>${v.pool}</b> ${v.pool === 1 ? "army" : "armies"} · tap your provinces`;
    actions = `<span class="seg">${[1, 3, "all"].map(x => `<button aria-pressed="${pick.amt === x}" data-act="amt" data-v="${x}">${x === "all" ? "All" : "+" + x}</button>`).join("")}</span>`
      + (meP.crates >= 3 ? `<button class="btn" data-act="trade">Trade 3 crates · +${v.nextTrade}</button>` : `<span class="muted crt">Crates ${meP.crates}/3 · next trade +${v.nextTrade}</span>`);
  } else if (v.phase === "move") {
    const p = v.pending, n = pick.n ?? p.max;
    status = `Taken! Move armies from ${tn(p.from)} into ${tn(p.to)}`;
    actions = `<div class="mv"><input type="range" id="mvn" min="${p.min}" max="${p.max}" value="${n}" aria-label="Armies to move"><b id="mvv">${n}</b></div><button class="btn big" data-act="move">Move ${n === p.max ? "all but 1" : n}</button>`;
  } else if (v.phase === "attack") {
    const a = pick.sel, d = pick.target;
    status = a == null ? "Attack: tap one of your provinces with 2+ armies" : d == null ? `From ${tn(a)} (${v.armies[a]}) · tap a dashed neighbour` : `${tn(a)} <b>${v.armies[a]}</b> → ${tn(d)} <b>${v.armies[d]}</b>`;
    actions = (a != null && d != null ? `<button class="btn" data-act="roll">Roll</button><button class="btn blitz" data-act="blitz">Blitz</button>` : "")
      + `<button class="btn ghost" data-act="endAttack">Done attacking</button>`;
  } else if (v.phase === "fortify") {
    const a = pick.sel, b = pick.to;
    if (a != null && b != null) {
      const max = v.armies[a] - 1, n = Math.min(pick.n ?? max, max);
      status = `Fortify: ${tn(a)} → ${tn(b)}`;
      actions = `<div class="mv"><input type="range" id="mvn" min="1" max="${max}" value="${n}" aria-label="Armies to move"><b id="mvv">${n}</b></div><button class="btn" data-act="fortify">Move ${n} &amp; end turn</button><button class="btn ghost" data-act="clear">Cancel</button>`;
    } else {
      status = a == null ? "Fortify (optional): tap a province with 2+ armies" : `Move from ${tn(a)} · tap a dashed province`;
      actions = `<button class="btn big" data-act="end">End turn</button>`;
    }
  }
  const bar = mine ? `<div class="tbar"><i id="tbar"></i></div>` : "";
  return `<div class="dock ${mine ? "mine" : ""}">${bar}<div class="dockhead"><span class="status ${mine ? "you" : ""}">${status}</span>${mine && v.phase !== "gameOver" ? `<span class="steps">${["reinforce", "attack", "fortify"].map(p => `<i class="${PH[v.phase].toLowerCase() === p ? "on" : ""}">${p[0].toUpperCase()}</i>`).join("")}</span>` : ""}</div>${actions ? `<div class="actions">${actions}</div>` : ""}</div>`;
}

function onAct(a, el, ctx) {
  const v = ctx.V(); if (!v) return undefined;
  const mine = ctx.myTurn(), { map } = geoOf(v.seed);
  if (a === "terr") {
    if (!mine) return true;
    const t = +el.dataset.t, own = v.owner[t] === v.me;
    if (v.phase === "reinforce") { if (own) ctx.room.act({ type: "place", t, n: pick.amt === "all" ? v.pool : Math.min(+pick.amt, v.pool) }); return true; }
    if (v.phase === "attack") {
      if (own) { pick.sel = v.armies[t] >= 2 ? t : null; pick.target = null; if (v.armies[t] < 2) ctx.toast("Pick a province with 2+ armies"); }
      else if (pick.sel != null && map.terr[pick.sel].adj.includes(t)) { if (pick.target === t) { ctx.room.act({ type: "attack", from: pick.sel, to: t }); return true; } pick.target = t; }
      else if (pick.sel != null) ctx.toast("That province isn't next to yours");
      ctx.render(); return true;
    }
    if (v.phase === "fortify") {
      if (!own) return true;
      if (pick.sel != null && pick.to == null && t !== pick.sel && reachV(v, map, pick.sel).has(t)) { pick.to = t; pick.n = v.armies[pick.sel] - 1; }
      else { pick.sel = v.armies[t] >= 2 ? t : null; pick.to = null; }
      ctx.render(); return true;
    }
    return true;
  }
  if (a === "amt") { pick.amt = el.dataset.v === "all" ? "all" : +el.dataset.v; ctx.render(); return true; }
  if (a === "trade") { ctx.room.act({ type: "trade" }); return true; }
  if (a === "roll" || a === "blitz") { if (pick.sel != null && pick.target != null) ctx.room.act({ type: "attack", from: pick.sel, to: pick.target, blitz: a === "blitz" }); return true; }
  if (a === "endAttack") { pick.sel = pick.target = null; ctx.room.act({ type: "endAttack" }); return true; }
  if (a === "move") { const n = +(document.getElementById("mvn")?.value ?? v.pending?.max); ctx.room.act({ type: "move", n }); return true; }
  if (a === "fortify") { const n = +(document.getElementById("mvn")?.value ?? 1); ctx.room.act({ type: "fortify", from: pick.sel, to: pick.to, n }); pick.sel = pick.to = null; return true; }
  if (a === "end") { pick.sel = pick.to = null; ctx.room.act({ type: "end" }); return true; }
  if (a === "clear") { pick.sel = pick.target = pick.to = null; ctx.render(); return true; }
  return undefined;
}
document.addEventListener("input", e => {
  if (e.target.id !== "mvn") return;
  pick.n = +e.target.value;
  const b = document.getElementById("mvv"); if (b) b.textContent = e.target.value;
  const btn = document.querySelector('[data-act="move"],[data-act="fortify"]');
  const v = T.V();
  if (btn && v) btn.innerHTML = btn.dataset.act === "move" ? `Move ${pick.n === v.pending?.max ? "all but 1" : pick.n}` : `Move ${pick.n} &amp; end turn`;
});

// ---------------------------------------------------------------- effects
const pvR = (ctx, t) => ctx.rectOf(`#pv${t} circle`);
function effect(last, v, prev, ctx) {
  const who = p => esc(ctx.nameOf(p)), { map } = geoOf(v.seed);
  if (last.kind === "place") { ctx.flash(`#pv${last.t}`, "pop", 30); ctx.tag(pvR(ctx, last.t), `+${last.k}`, "good", 60); }
  if (last.kind === "trade") ctx.showFx(`<div class="t">+${last.v} armies</div><div class="l">${who(last.pid)} traded 3 supply crates</div>`, 1500, "good");
  if (last.kind === "battle") {
    ctx.flash("#tray", "pop", 20);
    if (last.lost) ctx.tag(pvR(ctx, last.from), `−${last.lost}`, "bad", 120);
    if (last.killed && !last.won) ctx.tag(pvR(ctx, last.to), `−${last.killed}`, "bad", 260);
    if (last.won) {
      ctx.tag(pvR(ctx, last.to), "Taken!", "good", 200); ctx.flash(`#pv${last.to}`, "pop", 220);
      if (last.pid === ctx.S.me) ctx.burst(undefined, (pvR(ctx, last.to)?.left ?? innerWidth / 2) + 10, pvR(ctx, last.to)?.top ?? innerHeight / 3, 40);
    }
    if (last.wiped) ctx.showFx(`<div class="t">${who(last.wiped)} ${last.wiped === ctx.S.me ? "are" : "is"} out</div><div class="l">${who(last.pid)} took ${esc(map.terr[last.to].name)}, their last province</div>`, 2200, last.wiped === ctx.S.me ? "bad boom" : "boom");
    else if (last.won) {
      const g = map.regions[map.terr[last.to].region];
      if (g.terrs.every(t => v.owner[t] === v.owner[last.to])) ctx.showFx(`<div class="t">${esc(g.name)} held</div><div class="l">${who(last.pid)} ${last.pid === ctx.S.me ? "hold" : "holds"} the whole region · +${g.bonus} a turn</div>`, 1700, "good");
    }
  }
  if (last.kind === "fortify") { ctx.fly(`<span class="flytok"></span>`, pvR(ctx, last.from), pvR(ctx, last.to), { w: 26 }); ctx.tag(pvR(ctx, last.to), `+${last.k}`, "", 520); }
  if (last.kind === "move") ctx.fly(`<span class="flytok"></span>`, pvR(ctx, last.from), pvR(ctx, last.to), { w: 26 });
  if (last.kind === "end" && last.auto) ctx.tag(ctx.rectOf(`.chip[data-pid="${last.pid}"]`), "Time's up", "bad", 100);
  if (last.kind === "removed") ctx.showFx(`<div class="t">${who(last.pid)} removed</div><div class="l">Disconnected for over a minute · their land is neutral now</div>`, 2200, "bad");
}

function scores(ctx) {
  const v = ctx.V(), { map } = geoOf(v.seed);
  return `<div class="tbl"><table><tr><th>Player</th><th>Provinces</th><th>Armies</th><th>Per turn</th><th>Crates</th></tr>
    ${v.players.map(p => `<tr><td>${esc(ctx.nameOf(p.id))}${p.status !== "in" ? ` <span class="badge off">${p.status === "out" ? "OUT" : "LEFT"}</span>` : ""}</td><td><b>${p.provinces}</b></td><td>${p.armies}</td><td>+${p.income}</td><td>${p.crates}</td></tr>`).join("")}</table></div>
    <h3 style="margin:16px 0 6px">Regions</h3><div class="tbl"><table><tr><th>Region</th><th>Provinces</th><th>Bonus</th><th>Held by</th></tr>
    ${map.regions.map(g => { const o = v.owner[g.terrs[0]], full = o >= 0 && g.terrs.every(t => v.owner[t] === o); return `<tr><td>${esc(g.name)}</td><td>${g.terrs.length}</td><td>+${g.bonus}</td><td>${full ? esc(ctx.nameOf(v.players[o].id)) : "–"}</td></tr>`; }).join("")}</table></div>
    <p class="muted" style="font-size:13px">Next crate trade pays +${v.nextTrade}.</p>`;
}
function podium(ctx) {
  const v = ctx.V(), r = v.result;
  return `<p style="margin-top:0">🏆 <b>${esc(ctx.nameOf(v.winner))}</b> ${v.winner === ctx.S.me ? "rule" : "rules"} the continent after ${v.round} round${v.round === 1 ? "" : "s"}.</p>
    <div class="hist">${r.rows.map((row, i) => `<div class="h"><b class="pl">${i + 1}</b><span class="av" style="background:${ctx.SEAT[v.players.findIndex(p => p.id === row.pid)]}">${esc(ctx.plainName(row.pid)[0])}</span><b style="flex:1">${esc(ctx.nameOf(row.pid))}${row.status !== "in" ? ` <span class="muted" style="font-size:13px">${row.status === "out" ? "knocked out" : "left"}</span>` : ""}</b><b style="font-size:16px">${row.provinces} prov</b></div>`).join("")}</div>`;
}
function tickBar() {
  const c = T.room.clock(), bar = document.getElementById("tbar");
  if (!bar) return;
  const k = c && c.total ? Math.max(0, Math.min(1, c.left / c.total)) : 0, sec = c ? Math.ceil(c.left / 1000) : 0;
  bar.style.width = `${k * 100}%`; bar.classList.toggle("low", sec <= 10);
}
setInterval(tickBar, 250);
window.__shardT = T;
