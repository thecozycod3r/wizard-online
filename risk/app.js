// Risk table: the generated continent on top (tap provinces), players below, and the step you're on in the dock.
import * as E from "./engine.js";
import { boardOf, terrainURL } from "./terrain.js";
import { startTable, esc } from "../shared/kit.js";
import { RULES } from "./rules.js";

const V_ART = "?v=1";
const NEUTRAL = "#7d858c";
const pick = { cards: [], dice: 3, sel: null, target: null, amt: 1, to: null, n: null, seqKey: null, turnSeen: null, opened: null, rollSeen: null, focusKey: null };
const WIDE = () => innerWidth >= 1000;

const T = startTable({
  path: "risk", letter: "H", engine: E, hook: "__risk", title: "Risk", prefix: "shard-" /* Keep saved seats and live-room channels compatible. */, min: E.MIN_PLAYERS, max: E.MAX_PLAYERS,
  rules: RULES, tutorial: false, defaults: { timer: 60, goal: "all", map: "world" }, timers: [[30, "30 s"], [60, "1 min"], [120, "2 min"]], eyebrow: "Table Night · War game",
  blurb: `World domination on ${E.sizeOf("world")} territories. Build armies, trade cards and choose your battles. ${E.MIN_PLAYERS}–${E.MAX_PLAYERS} players. Inspired by Risk.`,
  confetti: ["#f3d48a", "#7fb0ff", "#5fd39a", "#ff8a73", "#c6a2ff", "#fff"],
  hscroll: ".tabs,.tbl,.mapbox,.riskcards,.cmdrs", afterRender,
  hero: () => `<div class="herocard"><img src="art/risk-hero@2x.webp${V_ART}" alt="" draggable="false"></div>`,
  welcomeFan: () => Array.from({ length: 5 }, (_, i) => `<div class="wlhex" style="--h:${i * 72}"><img src="art/risk-icon.webp${V_ART}" alt=""></div>`),
  preload: [`art/risk-hero@2x.webp${V_ART}`, `art/risk-icon.webp${V_ART}`],
  lobby: (L, host, ctx) => {
    const n = Math.min(6, Math.max(L.players.length, 2));
    return `<p>World map · ${E.sizeOf("world")} territories · ${n} players · <b>${E.startArmies("world", n)}</b> starting armies each.</p><p class="muted">${n === 2 ? "Two players and a 40-army neutral force. Eliminate your opponent to win." : "Take turns claiming territories, then deploy your remaining armies. Conquer every territory to win."}</p>`;
  },
  game, scores, podium, effect, onAct,
  onView: (v, prev, ctx) => {
    const sk = `${v.gameId}:${v.seq}`;
    if (pick.seqKey !== sk) {
      pick.seqKey = sk; pick.cards = [];
      const mine = v.turn === ctx.S.me;
      if (!mine || (v.phase !== "attack" && v.phase !== "fortify")) { pick.sel = pick.target = pick.to = null; pick.n = null; }
      // keep an attack lined up after a roll while it still makes sense
      if (pick.sel != null && (v.owner[pick.sel] !== v.me || v.armies[pick.sel] < 2)) { pick.sel = pick.target = null; }
      if (pick.target != null && (v.owner[pick.target] === v.me || v.phase !== "attack")) pick.target = null;
      if (v.phase === "attack" && v.last?.kind === "move" && mine) { pick.sel = v.armies[v.last.to] >= 2 ? v.last.to : null; pick.target = null; }
      if (v.phase === "move" && v.pending) pick.n = v.pending.max;
    }
    if (v.waiting.includes(ctx.S.me) && v.last?.kind === "turn" && pick.turnSeen !== v.gameId + ":" + v.last.n) {
      pick.turnSeen = v.gameId + ":" + v.last.n; pick.handOpen = null;
      setTimeout(() => ctx.showFx(`<div class="t">Your turn</div><div class="l">${v.pool} armies to place${v.last.traded?.length ? ` · crates traded for +${v.last.traded.reduce((a, b) => a + b, 0)}` : ""}</div>`, 1300, "turnfx"), prev ? 250 : 900);
    }
  },
});

const colorOf = (ctx, o) => (o < 0 ? NEUTRAL : ctx.SEAT[o]);
const PH = { reinforce: "Reinforce", attack: "Attack", move: "Attack", fortify: "Fortify", claim: "Claim territory", setup: "Deploy armies", neutral: "Deploy neutral army", defend: "Defend", interrupt: "Trade and deploy" };

function leaderOf(v) {
  const act = v.players.filter(p => p.status === "in");
  const max = Math.max(...act.map(p => p.provinces)), top = act.filter(p => p.provinces === max);
  return top.length === 1 ? top[0].id : null;
}
const onlineOf = (ctx, pid) => ctx.S.lobby?.players.find(p => p.id === pid)?.online !== false;

const mix = (hex, to, k) => "#" + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + parseInt(to.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");
function mapHtml(v, ctx) {
  const B = boardOf(v), { map, geo } = B, mine = ctx.myTurn(), me = v.me, url = terrainURL(B, () => ctx.render());
  const dash = new Set();
  if (mine && v.phase === "attack" && pick.sel != null) for (const j of map.terr[pick.sel].adj) if (v.owner[j] !== me && j !== pick.target) dash.add(j);
  if (mine && v.phase === "fortify" && pick.sel != null && pick.to == null) for (const j of reachV(v, map, pick.sel)) dash.add(j);
  const placing = mine && ["reinforce","interrupt","setup"].includes(v.phase);
  const tint = `<svg class="tint" viewBox="${geo.vb}" aria-hidden="true">${map.terr.map(t => `<path d="${geo.tpath[t.id]}" fill="${colorOf(ctx, v.owner[t.id])}"/>`).join("")}</svg>`;
  const owners = [...new Set(v.owner)];
  let s = `<svg class="live" viewBox="${geo.vb}" role="img" aria-label="Map"><defs>`;
  s += `<filter id="tsh" x="-40%" y="-40%" width="180%" height="190%"><feDropShadow dx="0" dy="1.4" stdDeviation="1.3" flood-color="#000" flood-opacity=".65"/></filter>`;
  for (const o of owners) { const c = colorOf(ctx, o); s += `<radialGradient id="tk${o + 1}" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="${mix(c, "#ffffff", .55)}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${mix(c, "#000000", .35)}"/></radialGradient>`; }
  for (const t of map.terr) s += `<clipPath id="cp${t.id}"><path d="${geo.tpath[t.id]}"/></clipPath>`;
  s += `</defs>`;
  for (const t of map.terr) {
    const c = colorOf(ctx, v.owner[t.id]), glow = placing && v.owner[t.id] === me;
    s += `<g class="pv" data-act="terr" data-t="${t.id}"><title>${esc(t.name)} · ${esc(map.regions[t.region].name)} · ${v.armies[t.id]}</title><path class="hit" d="${geo.tpath[t.id]}" fill="${c}" fill-opacity="0" stroke="${mix(c, "#ffffff", glow ? .25 : 0)}" stroke-width="${glow ? 5.5 : 3.2}" clip-path="url(#cp${t.id})"/></g>`;
  }
  for (const j of dash) s += `<path class="dash" d="${geo.outline[j]}" stroke="#fff" stroke-width="1.9" stroke-dasharray="4 3" fill="none" pointer-events="none"/>`;
  if (pick.sel != null) s += `<path d="${geo.outline[pick.sel]}" stroke="#fff" stroke-width="2.8" fill="none" pointer-events="none"/>`;
  for (const j of [pick.target, pick.to]) if (j != null) s += `<path class="pulse" d="${geo.outline[j]}" stroke="#fff" stroke-width="2.8" fill="none" pointer-events="none"/>`;
  const fight = v.roll ? [v.roll.from, v.roll.to] : null;
  const arrow = mine && pick.sel != null && (pick.target ?? pick.to) != null ? [pick.sel, pick.target ?? pick.to] : v.pending ? [v.pending.from, v.pending.to] : fight;
  if (arrow) { const a = map.terr[arrow[0]], b = map.terr[arrow[1]]; s += `<line class="march" x1="${a.tx ?? a.lx}" y1="${a.ty ?? a.ly}" x2="${b.tx ?? b.lx}" y2="${b.ty ?? b.ly}" stroke="#fff" stroke-width="2.4" stroke-dasharray="6 4" stroke-linecap="round" pointer-events="none"/>`; }
  for (const t of map.terr) {
    const x = t.tx ?? t.lx, y = t.ty ?? t.ly, ny = t.tx === undefined ? y + 21 : t.ny;
    // hex map: a name that would sit under a neighbour's token is left to the hover card
    const hidden = t.tx === undefined && map.terr.some(o => o !== t && Math.abs(o.lx - x) < t.name.length * 2.2 + 11 && Math.abs(o.ly - (y + 18)) < 14);
    if (ny !== undefined && !hidden) s += `<text class="plab" x="${x}" y="${ny}" text-anchor="middle">${esc(t.name)}</text>`;
  }
  for (const t of map.terr) {
    const o = v.owner[t.id], k = v.armies[t.id], r = k >= 100 ? 11.5 : 10.5, x = t.tx ?? t.lx, y = t.ty ?? t.ly;
    s += `<g class="pv tok" data-act="terr" data-t="${t.id}" id="pv${t.id}"><circle cx="${x}" cy="${y}" r="${r}" fill="url(#tk${o + 1})" stroke="#1d140a" stroke-width="1.4" filter="url(#tsh)"/><circle cx="${x}" cy="${y}" r="${r - 2.5}" fill="none" stroke="rgba(255,255,255,.5)" stroke-width=".7" pointer-events="none"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-family="Bricolage Grotesque, system-ui, sans-serif" font-weight="800" font-size="${k >= 100 ? 9.5 : 11.5}" fill="#160e05" pointer-events="none">${k}</text></g>`;
  }
  s += `</svg>`;
  return `<div class="mapart ${url ? "" : "raw"}" style="--ar:${(geo.w / geo.h).toFixed(4)}">${url ? `<img class="terrain" src="${url}" alt="" draggable="false">` : ""}${tint}${s}</div>`;
}
function reachV(v, map, src) {
  if(v.v === 2) return new Set(map.terr[src].adj.filter(t=>v.owner[t]===v.owner[src]));
  const own = v.owner[src], seen = new Set([src]), q = [src];
  while (q.length) { const x = q.pop(); for (const j of map.terr[x].adj) if (!seen.has(j) && v.owner[j] === own) { seen.add(j); q.push(j); } }
  seen.delete(src); return seen;
}
// a die is a real die: pips on a 3×3 grid
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const dieHtml = (x, c, lost, i) => `<i class="die ${lost ? "lost" : ""}" style="--c:${c};--i:${i}" aria-label="${x}">${Array.from({ length: 9 }, (_, k) => `<b class="${PIPS[x]?.includes(k) ? "p" : ""}"></b>`).join("")}</i>`;
const rollFresh = v => v.last?.kind === "battle" && pick.rollSeen !== `${v.gameId}:${v.last.n}`;
function diceTray(v, ctx) {
  const r = v.roll; if (!r || v.phase === "reinforce" || v.phase === "gameOver") return "";
  const { map } = boardOf(v), ca = colorOf(ctx, r.att), cd = colorOf(ctx, r.def), cmp = Math.min(r.A.length, r.D.length);
  let la = 0, ld = 0; for (let i = 0; i < cmp; i++) r.A[i] > r.D[i] ? ld++ : la++;
  const nm = o => (o < 0 ? "Neutral" : esc(v.players[o]?.name || ""));
  return `<div class="tray ${rollFresh(v) ? "roll" : ""}" id="tray">
    <div class="tside" style="--c:${ca}"><small>${nm(r.att)} · ${esc(map.terr[r.from].name)}</small><span class="set">${r.A.map((x, i) => dieHtml(x, ca, i >= cmp || x <= r.D[i], i)).join("")}</span>${la ? `<em>−${la}</em>` : `<em class="ok">no loss</em>`}</div>
    <span class="vs" aria-hidden="true">⚔</span>
    <div class="tside def" style="--c:${cd}"><small>${nm(r.def)} · ${esc(map.terr[r.to].name)}</small><span class="set">${r.D.map((x, i) => dieHtml(x, cd, i >= cmp || r.A[i] > x, i + 3)).join("")}</span>${ld ? `<em>−${ld}</em>` : `<em class="ok">holds</em>`}</div>
    ${r.count > 1 ? `<span class="cnt">${r.count} rolls</span>` : ""}</div>`;
}
const DOING = { reinforce: "deploying", interrupt: "trading cards", attack: "attacking", move: "moving in", fortify: "fortifying", claim: "claiming", setup: "deploying", neutral: "placing neutral", defend: "defending" };
function chipsHtml(v, ctx) {
  const lead = leaderOf(v), S = ctx.S;
  return v.players.map((p, i) => {
    const gone = p.status !== "in", st = p.status === "out" ? "OUT" : p.status === "removed" ? "LEFT" : "", turn = v.waiting.includes(p.id);
    return `<div class="chip cmdr ${turn ? "turn" : ""} ${p.id === S.me ? "me" : ""} ${gone ? "gone" : ""}" data-pid="${p.id}" style="--c:${ctx.SEAT[i]}">${p.id === lead ? ctx.CROWN : ""}
      <span class="av">${esc(p.name[0]?.toUpperCase())}<span class="dot ${onlineOf(ctx, p.id) ? "" : "off"}"></span></span>
      <span class="nm">${esc(p.name)}${p.id === S.me ? " <span class='you'>you</span>" : ""}<span class="sub">${st || (turn ? DOING[v.phase] || "" : `${p.armies} armies · +${p.income}`)}</span></span>
      <span class="val" title="Territories held · armies">${p.provinces}<small> land · ${p.armies} troops</small></span>${S.bots?.includes(p.id) ? `<span class="badge bot">BOT</span>` : ""}<span class="tmr" data-tmr="${p.id}"></span></div>`;
  }).join("");
}
function regionsHtml(v, ctx) {
  const { map } = boardOf(v);
  return `<div class="regs">${map.regions.map(g => {
    const o = v.owner[g.terrs[0]], full = o >= 0 && g.terrs.every(t => v.owner[t] === o), mine = g.terrs.filter(t => v.owner[t] === v.me).length;
    return `<div class="reg ${full ? "held" : ""}" style="${full ? `--c:${ctx.SEAT[o]}` : ""}"><b title="${esc(g.name)}">${esc(innerWidth < 600 ? g.name.replace(/^(North|South) America$/, (m, w) => w[0] + ". Am.") : g.name)}</b><span>${v.me >= 0 ? `${mine}/` : ""}${g.terrs.length}</span><em>+${g.bonus}</em></div>`;
  }).join("")}</div>`;
}
function game(ctx) {
  const v = ctx.V(), info = `<span class="rnd"><small>ROUND</small>${v.round}</span><span class="rnd"><small>${v.goal === "most" ? "WIN AT" : "GOAL"}</small>${v.goal === "most" ? E.mostOf(v.mapId) : (v.v >= 2 && v.players.length === 2 ? "Rival" : `All ${v.owner.length}`)}</span>`;
  const wide = WIDE(), side = `${regionsHtml(v, ctx)}<div class="chips">${chipsHtml(v, ctx)}</div>${logHtml(v, ctx)}`;
  const top = wide ? "" : `<div class="cmdrs">${chipsHtml(v, ctx)}</div>`;
  return `<div id="table" class="warroom">${ctx.topBar(info)}<div class="scroll">${top}<div class="mapwrap" style="--ar:${(boardOf(v).geo.w / boardOf(v).geo.h).toFixed(4)}"><div class="mapbox">${mapHtml(v, ctx)}</div>${diceTray(v, ctx)}</div>${wide ? "" : regionsHtml(v, ctx) + logHtml(v, ctx)}</div>${dock(v, ctx, wide ? side : "")}</div>`;
}
// phones: the map is wider than the screen, so slide it to whatever the table is looking at
function focusOf(v, mine) {
  if (mine && pick.sel != null) return null;   // you tapped it, so it is already on screen
  if (v.phase === "defend" && v.battle) return [v.battle.from, v.battle.to];
  if (v.pending) return [v.pending.from, v.pending.to];
  if (v.roll && rollFresh(v)) return [v.roll.from, v.roll.to];
  return null;
}
function afterRender(ctx) {
  const v = ctx.V(); if (!v) return;
  const box = document.querySelector(".mapbox"), f = focusOf(v, ctx.myTurn());
  if (box && f && box.scrollWidth > box.clientWidth + 4) {
    const key = `${v.gameId}:${v.phase}:${f.join("-")}`;
    if (key !== pick.focusKey) {
      pick.focusKey = key;
      const xs = f.map(t => document.querySelector(`#pv${t} circle`)?.getBoundingClientRect()).filter(Boolean), b = box.getBoundingClientRect();
      if (xs.length) {
        const cx = xs.reduce((s, r) => s + r.left + r.width / 2, 0) / xs.length;
        const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
        box.scrollTo({ left: box.scrollLeft + cx - b.left - box.clientWidth / 2, behavior: smooth ? "smooth" : "auto" });
      }
    }
  }
  if (v.last?.kind === "battle") pick.rollSeen = `${v.gameId}:${v.last.n}`;
}
function logHtml(v, ctx) {
  return `<details class="log" ${WIDE() ? "open" : ""}><summary>Dispatches</summary>${v.log.slice(0, 14).map(l => `<div><i style="background:${colorOf(ctx, l.p)}"></i>${esc(l.msg)}</div>`).join("")}</details>`;
}
function dock(v, ctx, side = "") {
  const S = ctx.S, mine = ctx.myTurn(), meP = v.players[v.me], { map } = boardOf(v);
  const tn = t => `<b class="tn">${esc(map.terr[t].name)}</b>`, seatOf = id => ctx.SEAT[v.players.findIndex(p => p.id === id)];
  const amtSeg = () => `<span class="seg amt" role="group" aria-label="Armies per tap"><small>per tap</small>${[1, 3, "all"].map(x => `<button aria-pressed="${pick.amt === x}" data-act="amt" data-v="${x}">${x === "all" ? "All" : "+" + x}</button>`).join("")}</span>`;
  let status, actions = "", kind = "";
  if (v.phase === "gameOver") { kind = "over"; status = v.winner ? `${ctx.CROWN}<span>${esc(ctx.nameOf(v.winner))} ${v.winner === S.me ? "rule" : "rules"} the world!</span>` : "Game over"; actions = `<button class="btn big" data-act="over">See the final standings</button>`; }
  else if (meP && meP.status !== "in") status = meP.status === "out" ? "You were knocked out · watching the rest" : "You left · watching";
  else if (!mine) {
    const who = v.phase === "defend" ? v.players[v.battle.defender]?.id ?? v.turn : v.turn;
    status = `<i class="flag" style="--c:${seatOf(who) || "#999"}"></i><span>${esc(ctx.nameOf(who))} is ${DOING[v.phase] || "playing"}${v.phase === "reinforce" ? ` · ${v.pool} to place` : ""}${v.phase === "defend" && v.battle ? ` ${tn(v.battle.to)}` : ""}</span>`;
  }
  else if (v.v === 2 && ["claim", "setup", "neutral"].includes(v.phase)) {
    status = v.phase === "claim" ? "Claim a territory · tap any unclaimed land" : v.phase === "neutral" ? "Place one neutral army · tap grey land" : `Deploy one army · tap your land <span class="pill">${v.setupLeft[v.cur]} left</span>`;
  } else if (v.v === 2 && v.phase === "defend") {
    kind = "alarm";
    status = `<span>${esc(ctx.nameOf(v.players[v.cur].id))} attacks ${tn(v.battle.to)} <span class="pill">${v.armies[v.battle.to]}</span> from ${tn(v.battle.from)} <span class="pill">${v.armies[v.battle.from]}</span> with ${v.battle.na} ${v.battle.na === 1 ? "die" : "dice"}</span>`;
    const k = Math.min(2, v.armies[v.battle.to]);
    actions = Array.from({ length: k }, (_, i) => k - i).map((d, i) => `<button class="btn ${i ? "ghost" : "big shield"}" data-act="defend" data-dice="${d}">${i ? `${d} die` : `🛡 Defend with ${d} ${d === 1 ? "die" : "dice"}`}</button>`).join("");
  } else if (v.v === 2 && ["reinforce", "interrupt"].includes(v.phase)) {
    status = v.mustTrade ? "Trade a set of cards before you place armies" : `Place <span class="big-n">${v.pool}</span> ${v.pool === 1 ? "army" : "armies"} · tap your land`;
    actions = amtSeg();
  } else if (v.phase === "reinforce") {
    status = `Place <span class="big-n">${v.pool}</span> ${v.pool === 1 ? "army" : "armies"} · tap your land`;
    actions = amtSeg() + (meP.crates >= 3 ? `<button class="btn" data-act="trade">Trade 3 crates · +${v.nextTrade}</button>` : `<span class="muted crt">Crates ${meP.crates}/3 · next trade +${v.nextTrade}</span>`);
  } else if (v.phase === "move") {
    const p = v.pending, n = pick.n ?? p.max;
    kind = "win"; status = `<span>Taken! March from ${tn(p.from)} into ${tn(p.to)}</span>`;
    actions = `<div class="mv"><input type="range" id="mvn" min="${p.min}" max="${p.max}" value="${n}" aria-label="Armies to move"><b id="mvv">${n}</b></div><button class="btn big" data-act="move">Move ${n === p.max ? "all but 1" : n}</button>`;
  } else if (v.phase === "attack") {
    const a = pick.sel, d = pick.target;
    status = a == null ? "Tap one of your territories with 2+ armies to attack from" : d == null ? `<span>From ${tn(a)} <span class="pill">${v.armies[a]}</span> · tap a dashed enemy neighbour</span>` : `<span class="duel">${tn(a)} <span class="pill">${v.armies[a]}</span> <i>⚔</i> ${tn(d)} <span class="pill">${v.armies[d]}</span></span>`;
    if (a != null && d != null) {
      if (v.v === 2) { const k = Math.min(3, v.armies[a] - 1); actions = Array.from({ length: k }, (_, i) => k - i).map((n, i) => `<button class="btn ${i ? "ghost" : "big atk"}" data-act="roll" data-dice="${n}">${i ? `${n} ${n === 1 ? "die" : "dice"}` : `🎲 Attack with ${n} ${n === 1 ? "die" : "dice"}`}</button>`).join(""); }
      else actions = `<button class="btn big atk" data-act="roll">🎲 Roll</button><button class="btn blitz" data-act="blitz">Blitz</button>`;
    }
    actions += `<button class="btn ghost" data-act="endAttack">Done attacking</button>`;
  } else if (v.phase === "fortify") {
    const a = pick.sel, b = pick.to;
    if (a != null && b != null) {
      const max = v.armies[a] - 1, n = Math.min(pick.n ?? max, max);
      status = `<span>Fortify ${tn(a)} → ${tn(b)}</span>`;
      actions = `<div class="mv"><input type="range" id="mvn" min="1" max="${max}" value="${n}" aria-label="Armies to move"><b id="mvv">${n}</b></div><button class="btn big" data-act="fortify">Move ${n} &amp; end turn</button><button class="btn ghost" data-act="clear">Cancel</button>`;
    } else {
      status = a == null ? "Fortify (optional) · tap a territory with 2+ armies" : `<span>Move from ${tn(a)} · tap a dashed territory</span>`;
      actions = `<button class="btn big" data-act="end">End turn</button>`;
    }
  }
  const stage = { reinforce: 0, interrupt: 0, attack: 1, move: 1, fortify: 2 }[v.phase];
  const track = mine && stage !== undefined ? `<span class="steps">${["Deploy", "Attack", "Fortify"].map((l, i) => `<i class="${i === stage ? "on" : i < stage ? "done" : ""}">${l}</i>`).join("")}</span>` : "";
  const bar = mine ? `<div class="tbar"><i id="tbar"></i></div>` : "";
  return `<div class="dock ${mine ? "mine" : ""} ${kind}">${bar}${track ? `<div class="trackrow">${track}</div>` : ""}<div class="dockhead"><span class="status ${mine ? "you" : ""}">${status}</span></div>${actions ? `<div class="actions">${actions}</div>` : ""}${v.v === 2 ? handHtml(v, ctx) : ""}${side ? `<div class="side">${side}</div>` : ""}</div>`;
}

const UNIT = { drone: "Drone", mech: "Mech", railgun: "Railgun", wild: "Wild" };
const REGION_INK = ["#2f7f8f", "#5d8a2f", "#a33f55", "#b9792a", "#6a4f9a", "#1f8f78"];
const bboxCache = new Map();
function bbox(t) {
  if (!bboxCache.has(t.id)) {
    const n = t.d.match(/-?\d+(?:\.\d+)?/g).map(Number); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i + 1 < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); }
    const pad = Math.max(x1 - x0, y1 - y0) * .08; bboxCache.set(t.id, `${x0 - pad} ${y0 - pad} ${x1 - x0 + 2 * pad} ${y1 - y0 + 2 * pad}`);
  }
  return bboxCache.get(t.id);
}
// Card face: unit art behind, the territory's own outline in its region ink, name and unit underneath.
function cardFace(map, c) {
  const t = c.t === null ? null : map.terr[c.t], ink = t ? REGION_INK[t.region] : "#f3d48a";
  return `<span class="sc-art" style="background-image:url(art/cards/${c.symbol}.webp${V_ART})"></span>`
    + (t ? `<svg class="sc-shape" viewBox="${bbox(t)}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><path d="${t.d}" fill="${ink}" stroke="#f3d48a" stroke-width="${(parseFloat(bbox(t).split(" ")[2]) / 60).toFixed(2)}" fill-rule="evenodd"/></svg>` : "")
    + `<span class="sc-txt" style="--ink:${ink}"><b>${t ? esc(t.name) : "Wild"}</b><small>${t ? esc(map.regions[t.region].name) + " · " + UNIT[c.symbol] : "Counts as any unit"}</small></span>`;
}

function handHtml(v,ctx) {
  if(v.me < 0 || v.phase === "gameOver") return "";
  const {map}=boardOf(v), can=!v.placementStarted && ctx.myTurn() && (v.phase === "reinforce" || (v.phase === "interrupt" && v.hand.length >= 5)), legal=E.validSet(pick.cards);
  if(!v.hand.length && !can) return "";
  const bonus=v.bonusUsed?[]:pick.cards.map(id=>v.hand.find(c=>c.id===id)?.t).filter(t=>t!=null&&v.owner[t]===v.me);
  return `<details class="riskhand" ${(pick.handOpen ?? (can&&(v.mustTrade||v.hand.length>=5||WIDE()&&v.hand.length>=3)))?"open":""}><summary><span class="cardicon" aria-hidden="true"></span>Your cards <b>${v.hand.length}</b><span class="muted"> · next set +${v.nextTrade}</span></summary><div class="riskcards">${v.hand.map((c,i)=>`<button class="scard" style="--i:${i};--n:${v.hand.length}" data-act="card" data-card="${c.id}" aria-pressed="${pick.cards.includes(c.id)}" ${can?"":"disabled"}>${cardFace(map,c)}</button>`).join("") || "Conquer a territory to earn one card at the end of your attacks."}</div>${can ? `<p class="muted">Select three of a kind, one of each, or any two plus a wild.</p>${bonus.length?`<label>Place the +2 territory bonus <select id="cardbonus">${bonus.map(t=>`<option value="${t}">${esc(map.terr[t].name)}</option>`).join("")}</select></label>`:""}<button class="btn big" data-act="trade" ${legal?"":"disabled"}>Trade selected set · +${v.nextTrade}</button>`:""}</details>`;
}

function onAct(a, el, ctx) {
  const v = ctx.V(); if (!v) return undefined;
  const mine = ctx.myTurn(), { map } = boardOf(v);
  if (a === "terr") {
    if (!mine) return true;
    const t = +el.dataset.t, own = v.owner[t] === v.me;
    if(v.v === 2 && v.phase === "claim") { ctx.room.act({type:"claim",t}); return true; }
    if(v.v === 2 && ["setup","neutral"].includes(v.phase)) { ctx.room.act({type:"place",t,n:1}); return true; }
    if (["reinforce","interrupt"].includes(v.phase)) { if (own) ctx.room.act({ type: "place", t, n: pick.amt === "all" ? v.pool : Math.min(+pick.amt, v.pool) }); return true; }
    if (v.phase === "attack") {
      if (own) { pick.sel = v.armies[t] >= 2 ? t : null; pick.target = null; if (v.armies[t] < 2) ctx.toast("Pick a province with 2+ armies"); }
      else if (pick.sel != null && map.terr[pick.sel].adj.includes(t)) { if (pick.target === t && v.v !== 2) { ctx.room.act({ type: "attack", from: pick.sel, to: t }); return true; } pick.target = t; }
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
  if(a === "card") { const id=+el.dataset.card; pick.cards=pick.cards.includes(id)?pick.cards.filter(c=>c!==id):pick.cards.length<3?[...pick.cards,id]:pick.cards; ctx.render(); return true; }
  if(a === "defend") { ctx.room.act({type:"defend",dice:+el.dataset.dice}); return true; }
  if (a === "trade") { ctx.room.act(v.v === 2 ? {type:"trade",cards:pick.cards,bonus:document.getElementById("cardbonus") ? +document.getElementById("cardbonus").value : undefined} : { type: "trade" }); return true; }
  if (a === "roll" || a === "blitz") { if (pick.sel != null && pick.target != null) ctx.room.act({ type: "attack", from: pick.sel, to: pick.target, blitz: a === "blitz", dice: +el.dataset.dice }); return true; }
  if (a === "endAttack") { pick.sel = pick.target = null; ctx.room.act({ type: "endAttack" }); return true; }
  if (a === "move") { const n = +(document.getElementById("mvn")?.value ?? v.pending?.max); ctx.room.act({ type: "move", n }); return true; }
  if (a === "fortify") { const n = +(document.getElementById("mvn")?.value ?? 1); ctx.room.act({ type: "fortify", from: pick.sel, to: pick.to, n }); pick.sel = pick.to = null; return true; }
  if (a === "end") { pick.sel = pick.to = null; ctx.room.act({ type: "end" }); return true; }
  if (a === "clear") { pick.sel = pick.target = pick.to = null; ctx.render(); return true; }
  return undefined;
}
document.addEventListener("toggle", e => { if (e.target.classList?.contains("riskhand")) pick.handOpen = e.target.open; }, true);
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
  const who = p => esc(ctx.nameOf(p)), { map } = boardOf(v);
  if (last.kind === "place") { ctx.flash(`#pv${last.t}`, "pop", 30); ctx.tag(pvR(ctx, last.t), `+${last.k}`, "good", 60); }
  if (last.kind === "trade") ctx.showFx(`<div class="t">+${last.v} armies</div><div class="l">${who(last.pid)} traded a set of cards</div>`, 1500, "good");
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
  const v = ctx.V(), { map } = boardOf(v);
  return `<div class="tbl"><table><tr><th>Player</th><th>Provinces</th><th>Armies</th><th>Per turn</th><th>Cards</th></tr>
    ${v.players.map(p => `<tr><td>${esc(ctx.nameOf(p.id))}${p.status !== "in" ? ` <span class="badge off">${p.status === "out" ? "OUT" : "LEFT"}</span>` : ""}</td><td><b>${p.provinces}</b></td><td>${p.armies}</td><td>+${p.income}</td><td>${p.crates}</td></tr>`).join("")}</table></div>
    <h3 style="margin:16px 0 6px">Regions</h3><div class="tbl"><table><tr><th>Region</th><th>Provinces</th><th>Bonus</th><th>Held by</th></tr>
    ${map.regions.map(g => { const o = v.owner[g.terrs[0]], full = o >= 0 && g.terrs.every(t => v.owner[t] === o); return `<tr><td>${esc(g.name)}</td><td>${g.terrs.length}</td><td>+${g.bonus}</td><td>${full ? esc(ctx.nameOf(v.players[o].id)) : "–"}</td></tr>`; }).join("")}</table></div>
    <p class="muted" style="font-size:13px">Next card trade pays +${v.nextTrade}.</p>`;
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
// desktop: a name card follows the pointer over the map (crowded provinces have no printed name)
const tip = document.createElement("div"); tip.className = "pvtip"; tip.hidden = true; document.body.append(tip);
document.addEventListener("pointermove", e => {
  const el = e.pointerType === "mouse" && !matchMedia("(hover: none)").matches ? e.target.closest?.(".live [data-t]") : null, v = T.V();
  if (!el || !v) { tip.hidden = true; return; }
  const { map } = boardOf(v), t = map.terr[+el.dataset.t], o = v.owner[t.id];
  tip.innerHTML = `<b>${esc(t.name)}</b><span>${esc(map.regions[t.region].name)} · ${v.armies[t.id]} ${v.armies[t.id] === 1 ? "army" : "armies"} · ${o < 0 ? "Neutral" : esc(T.nameOf(v.players[o].id))}</span>`;
  tip.hidden = false; tip.style.left = `${Math.min(e.clientX + 16, innerWidth - 240)}px`; tip.style.top = `${e.clientY + 16}px`;
});
window.__riskT = T;
