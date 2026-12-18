// Spice Road table: the orders (point cards) and the merchant row across the top, the other caravans under them, your caravan,
// hand and played cards in the dock. Tap a card to see what it does, then confirm. One action a turn.
import * as E from "./engine.js";
import { startTable, esc } from "../shared/kit.js";
import { RULES } from "./rules.js";
import { C, NAME, byId, size } from "./cards.js";

const ART = n => `art/sr-${n}@2x.webp?v=1`;
const cube = (c, cls = "") => `<i class="cu ${c} ${cls}" title="${NAME[c]}"></i>`;
const cubes = b => C.flatMap(c => Array(b[c]).fill(cube(c))).join("");
const ui = { sel: null, ups: [], times: 1, drop: { Y: 0, R: 0, G: 0, B: 0 }, key: "" };

function merchant(id, cls = "", attrs = "") {
  const c = byId[id];
  const face = c.kind === "spice" ? `<div class="mf">${cubes(c.get)}</div>` : c.kind === "up" ? `<div class="mf up"><b>↑</b>${Array(c.n).fill(`<i class="cu U"></i>`).join("")}</div>`
    : `<div class="mf tr"><span>${cubes(c.give)}</span><b>↓</b><span>${cubes(c.get)}</span></div>`;
  return `<div class="mc ${c.kind} ${cls}" data-card="${id}" ${attrs}>${face}</div>`;
}
const order = (id, cls = "", attrs = "", coin = null) => { const c = byId[id]; return `<div class="pc ${cls}" ${attrs}>${coin ? `<span class="coin ${coin}"></span>` : ""}<b>${c.pts}</b><div class="need">${cubes(c.need)}</div></div>`; };
const caravanHtml = (car, big) => `<div class="car ${big ? "big" : ""}">${C.map(c => `<span class="cc">${cube(c)}<b>${car[c]}</b></span>`).join("")}<span class="tot ${size(car) > 10 ? "over" : ""}">${size(car)}/10</span></div>`;

const T = startTable({
  path: "spiceroad", letter: "G", engine: E, hook: "__sr", title: "Spice Road", prefix: "sr-", min: E.MIN_PLAYERS, max: E.MAX_PLAYERS,
  defaults: { timer: 60 }, timers: [[30, "30 s"], [60, "1 min"], [120, "2 min"]], rules: RULES, cardsTab: "The cards", tutorial: false,
  eyebrow: "Table Night · Trade spices, fill orders · 2–5 players",
  blurb: "Lead a spice caravan. Play merchant cards to grow, upgrade and trade spices, then cash them in for point cards. One action a turn; the richest trader wins.",
  confetti: ["#e9b31c", "#c8382f", "#5c8f3e", "#7a4a26", "#2a9d8f"],
  hero: () => `<div class="fan">${["p30", "p12", "p5"].map((id, i) => `<div class="c" style="--r:${(i - 1) * 12}deg;--y:${Math.abs(i - 1) * 10}px;--d:${i * .1}s">${order(id)}</div>`).join("")}</div>`,
  welcomeFan: () => ["m1", "m12", "p20", "m26", "m9"].map(id => (id[0] === "p" ? order(id) : merchant(id))),
  preload: ["hero", "back", "pback"].map(ART),
  game, scores, podium, effect, onAct,
  onView: v => { const key = `${v.round}.${v.turn}.${v.phase}`; if (key !== ui.key) { ui.key = key; ui.sel = null; ui.ups = []; ui.times = 1; ui.drop = { Y: 0, R: 0, G: 0, B: 0 }; } },
});

function seat(p, v, ctx, mine) {
  const i = v.players.indexOf(p), turn = v.waiting.includes(p.id), bot = ctx.S.bots?.includes(p.id);
  return `<div class="chip seat ${turn ? "turn" : ""} ${mine ? "me" : ""}" data-pid="${p.id}"><span class="av" style="background:${ctx.SEAT[i]}">${esc(p.name[0]?.toUpperCase())}</span>
    <span class="nm">${mine ? "You" : esc(p.name)}<span class="sub">${p.cards}/${v.endAt} orders${p.gold ? ` · ${p.gold}🟡` : ""}${p.silver ? ` · ${p.silver}⚪` : ""}</span></span>
    ${mine ? "" : `<span class="mini">${C.map(c => p.caravan[c] ? `<span>${cube(c)}${p.caravan[c]}</span>` : "").join("")}</span>`}${bot ? `<span class="badge bot">BOT</span>` : ""}<span class="tmr" data-tmr="${p.id}"></span></div>`;
}

function game(ctx) {
  const v = ctx.V(), { S } = ctx, myTurn = v.turn === S.me && v.phase === "turn";
  const info = `<span class="rnd"><small>ROUND</small>${v.round}${v.ending ? " · last" : ""}</span>`;
  const sel = ui.sel || {};
  const prow = v.prow.map((id, i) => order(id, `${sel.src === "prow" && sel.idx === i ? "chosen" : ""} ${E.canAfford(v.players[v.me].caravan, byId[id].need) ? "can" : ""}`, `data-act="selp" data-i="${i}" role="button"`, v.coins[i])).join("");
  const market = v.market.map((m, i) => `<div class="slot">${merchant(m.id, sel.src === "market" && sel.idx === i ? "chosen" : "", `data-act="selm" data-i="${i}" role="button"`)}<span class="cost">${i ? `${i}${cube("Y", "s")}` : "free"}</span>${size(m.cubes) ? `<span class="bonus">+${cubes(m.cubes)}</span>` : ""}</div>`).join("");
  const others = v.players.filter(p => p.id !== S.me).map(p => seat(p, v, ctx, false)).join("");
  return `<div id="table" class="ph-${v.phase} ${myTurn ? "myturn" : ""}">${ctx.topBar(info)}<div class="scroll"><div class="board">
    <div class="lbl">Orders <small>${v.goldLeft} gold · ${v.silverLeft} silver left</small></div><div class="prow">${prow}</div>
    <div class="lbl">Merchants <small>pay one spice for each card you skip</small></div><div class="mrow">${market}</div>
    <div class="chips crew">${others}</div></div></div>${dock(v, ctx)}</div>`;
}

function preview(v, me) {
  const s = ui.sel; if (!s) return null;
  const car = me.caravan;
  if (s.src === "hand") {
    const c = byId[s.id];
    if (c.kind === "spice") return { text: `Play: gain ${cubes(c.get)}`, btn: `<button class="btn big" data-act="go">Play it</button>` };
    if (c.kind === "up") {
      const t = { ...car }; for (const x of ui.ups) { t[x]--; t[{ Y: "R", R: "G", G: "B" }[x]]++; }
      const opts = ["Y", "R", "G"].map(x => `<button class="btn ghost upb" data-act="up" data-c="${x}" ${t[x] < 1 || ui.ups.length >= c.n ? "disabled" : ""}>${cube(x)}→${cube({ Y: "R", R: "G", G: "B" }[x])}</button>`).join("");
      return { text: `Upgrade up to ${c.n} steps (${ui.ups.length}/${c.n})`, extra: `<div class="ups">${opts}${ui.ups.length ? `<button class="btn ghost small" data-act="upclear">Reset</button>` : ""}</div>`, btn: `<button class="btn big" data-act="go" ${ui.ups.length ? "" : "disabled"}>Upgrade</button>` };
    }
    const mx = E.timesMax(car, c.give);
    if (!mx) return { text: `Trade needs ${cubes(c.give)}. You don't have it.` };
    const k = Math.min(ui.times, mx);
    return { text: `Trade ${cubes(c.give)} → ${cubes(c.get)}`, extra: mx > 1 ? `<div class="stepper"><button class="btn ghost" data-act="times" data-d="-1" ${k <= 1 ? "disabled" : ""}>−</button><output>× ${k}</output><button class="btn ghost" data-act="times" data-d="1" ${k >= mx ? "disabled" : ""}>+</button></div>` : "", btn: `<button class="btn big" data-act="go">Trade ×${k}</button>` };
  }
  if (s.src === "market") {
    const m = v.market[s.idx], pay = E.autoPay(car, s.idx);
    if (size(car) < s.idx) return { text: `This card costs ${s.idx} spices. You have ${size(car)}.` };
    return { text: `Take this card${s.idx ? `, paying ${pay.map(c => cube(c)).join("")}` : " for free"}${size(m.cubes) ? `, and collect ${cubes(m.cubes)}` : ""}`, btn: `<button class="btn big" data-act="go">Take it</button>` };
  }
  const id = v.prow[s.idx], c = byId[id], coin = v.coins[s.idx];
  if (!E.canAfford(car, c.need)) return { text: `This order needs ${cubes(c.need)}.` };
  return { text: `Fill this order: ${c.pts} points${coin ? ` + a ${coin} coin` : ""}`, btn: `<button class="btn big" data-act="go">Fill order</button>` };
}

function dock(v, ctx) {
  const mine = ctx.myTurn(), me = v.players[v.me], timer = mine ? ` <span class="tmr big" data-tmr="${ctx.S.me}"></span>` : "";
  let status = "", body = "";
  if (v.phase === "discard" && mine) {
    const over = size(me.caravan) - 10, n = C.reduce((s, c) => s + ui.drop[c], 0);
    status = `Too many spices: put back ${over}${timer}`;
    body = `<div class="ups">${C.map(c => `<button class="btn ghost upb" data-act="drop" data-c="${c}" ${me.caravan[c] - ui.drop[c] < 1 || n >= over ? "disabled" : ""}>${cube(c)} ${ui.drop[c] ? `−${ui.drop[c]}` : ""}</button>`).join("")}<button class="btn ghost small" data-act="dropclear">Reset</button></div>
      <div class="actions"><button class="btn big" data-act="dropgo" ${n === over ? "" : "disabled"}>Put back ${n}/${over}</button></div>`;
  } else if (v.phase === "gameOver") { const w = v.result.winners; status = w.includes(ctx.S.me) ? "You win!" : `${esc(ctx.plainName(w[0]))} wins`; body = `<div class="actions"><button class="btn big" data-act="over">Results</button></div>`; }
  else if (mine) {
    const p = preview(v, me);
    status = p ? `${p.text}${timer}` : `Your turn: tap a card${timer}`;
    body = `${p?.extra || ""}<div class="actions">${p?.btn || ""}${v.played.length ? `<button class="btn big ghost" data-act="rest">Rest: take back ${v.played.length}</button>` : ""}</div>`;
  } else status = `${esc(ctx.nameOf(v.turn))}'s turn${v.ending ? " · last round" : ""}`;
  const hand = v.hand.map(id => merchant(id, ui.sel?.src === "hand" && ui.sel.id === id ? "chosen" : "", `data-act="selh" data-id="${id}" role="button"`)).join("");
  return `<div class="dock ${mine ? "mine" : ""}"><div class="dockhead">${seat(me, v, ctx, true)}<span class="status ${mine ? "you" : ""}">${status}</span></div>
    ${caravanHtml(me.caravan, true)}${body}<div class="hand">${hand || `<span class="muted">All cards played: rest to take them back</span>`}</div>
    ${v.played.length ? `<div class="played"><small>Played</small>${v.played.map(id => merchant(id, "used")).join("")}</div>` : ""}</div>`;
}

function onAct(a, el, ctx) {
  const v = ctx.V(); if (!v) return undefined;
  const mine = v.turn === ctx.S.me && v.phase === "turn";
  const pick = s => { ui.sel = s; ui.ups = []; ui.times = 1; ctx.render(); };
  if (a === "selh") { if (mine) pick({ src: "hand", id: el.dataset.id }); return true; }
  if (a === "selm") { if (mine) pick({ src: "market", idx: +el.dataset.i }); return true; }
  if (a === "selp") { if (mine) pick({ src: "prow", idx: +el.dataset.i }); return true; }
  if (a === "up") { ui.ups.push(el.dataset.c); ctx.render(); return true; }
  if (a === "upclear") { ui.ups = []; ctx.render(); return true; }
  if (a === "times") { ui.times = Math.max(1, ui.times + +el.dataset.d); ctx.render(); return true; }
  if (a === "rest") { ctx.room.act({ type: "rest" }); return true; }
  if (a === "drop") { ui.drop[el.dataset.c]++; ctx.render(); return true; }
  if (a === "dropclear") { ui.drop = { Y: 0, R: 0, G: 0, B: 0 }; ctx.render(); return true; }
  if (a === "dropgo") { ctx.room.act({ type: "discard", drop: { ...ui.drop } }); return true; }
  if (a === "go") {
    const s = ui.sel; if (!s) return true;
    if (s.src === "hand") { const c = byId[s.id]; ctx.room.act({ type: "play", card: s.id, ups: c.kind === "up" ? ui.ups.slice() : undefined, times: c.kind === "trade" ? Math.min(ui.times, E.timesMax(v.players[v.me].caravan, c.give)) : undefined }); }
    else if (s.src === "market") ctx.room.act({ type: "acquire", idx: s.idx });
    else ctx.room.act({ type: "claim", idx: s.idx });
    return true;
  }
  return undefined;
}

function effect(last, v, prev, ctx) {
  const who = esc(ctx.nameOf(last.pid)), r = ctx.rectOf(`.chip[data-pid="${last.pid}"]`);
  if (last.kind === "claim") {
    ctx.showFx(`<div class="t">${who} filled an order</div><div class="l">${last.pts} points${last.coin ? ` + ${last.coin} coin` : ""}</div><div class="reveal">${order(last.card)}</div>`, 1900);
    if (last.pid === ctx.S.me) setTimeout(() => ctx.burst(), ctx.fxHold);
  } else if (last.kind === "acquire") ctx.tag(r, "new card", "", 0);
  else if (last.kind === "rest") ctx.tag(r, `rested (${last.k})`, "", 0);
  else if (last.kind === "play") ctx.tag(r, byId[last.card].kind === "trade" ? `traded${last.times > 1 ? ` ×${last.times}` : ""}` : byId[last.card].kind === "up" ? "upgraded" : "spices!", "", 0);
  if (last.ending) ctx.showFx(`<div class="t">Last round!</div><div class="l">${who} has ${v.endAt} orders. The round finishes, then it's over.</div>`, 2400);
}

function scores(ctx) {
  const v = ctx.V();
  return `<div class="tbl"><table><tr><th>Player</th><th>Orders</th><th>Gold</th><th>Silver</th><th>Cards</th></tr>${v.players.map(p => `<tr><td>${esc(ctx.nameOf(p.id))}</td><td>${p.cards}</td><td>${p.gold}</td><td>${p.silver}</td><td>${p.hand + p.played.length}</td></tr>`).join("")}</table></div>
    <p class="muted" style="font-size:13px">Order cards are kept face down, so point totals stay hidden until the end. The game ends after the round in which someone fills their ${v.endAt}th order.</p>`;
}
function podium(ctx) {
  const v = ctx.V(), r = v.result;
  return `<div class="hist">${r.rows.map((row, i) => { const p = v.players.find(x => x.id === row.pid), win = r.winners.includes(row.pid); return `<div class="h prow2 ${win ? "win" : ""}">
    <span class="av" style="background:${ctx.SEAT[v.players.indexOf(p)]}">${i + 1}</span><b style="flex:1">${esc(ctx.nameOf(row.pid))}${win ? ctx.CROWN : ""}</b><b style="font-size:20px">${row.points}</b>
    <span class="muted">Orders ${row.cards} · gold ${row.gold}×3 · silver ${row.silver} · spices ${row.spices}</span></div>`; }).join("")}</div>`;
}
window.__srT = T; window.__srCards = byId;
