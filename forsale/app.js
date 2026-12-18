// For Sale table: the houses (or cheques) on offer across the top, the players and their bids in the middle, your cash and
// houses in the dock. Auctions go round the table one bidder at a time; sales are picked by everyone at once.
import * as E from "./engine.js";
import { startTable, esc } from "../shared/kit.js";
import { RULES } from "./rules.js";

const ART = n => `art/fs-${n}@2x.webp?v=1`;
const tier = n => Math.min(6, Math.ceil(n / 5));
const money = k => (k === 0 ? "$0" : `$${k},000`);
const house = (n, cls = "", attrs = "") => `<div class="house t${tier(n)} ${cls}" data-card="${n}" ${attrs}><img src="${ART("t" + tier(n))}" alt=""><b>${n}</b></div>`;
const cheque = (k, cls = "") => `<div class="cheque ${cls} ${k >= 12 ? "rich" : k === 0 ? "zero" : ""}"><small>Pay to the bearer</small><b>${money(k)}</b></div>`;
const ui = { bid: 0, key: "", sel: null };

const T = startTable({
  path: "forsale", letter: "Q", engine: E, hook: "__fs", title: "For Sale", prefix: "fs-", min: E.MIN_PLAYERS, max: E.MAX_PLAYERS,
  defaults: { timer: 30 }, rules: RULES, cardsTab: "The cards", tutorial: false,
  eyebrow: "Table Night · Buy low, sell high · 3–6 players",
  blurb: "Bid for houses from a shed to a space station, then sell them for cheques. Pass early and you get half your money back. Most money at the end wins.",
  confetti: ["#7fd1b9", "#ff7a59", "#f2b134", "#fbf3e4", "#1d2a4d"],
  hero: () => `<div class="fan">${[3, 30, 17].map((n, i) => `<div class="c" style="--r:${(i - 1) * 12}deg;--y:${Math.abs(i - 1) * 10}px;--d:${i * .1}s">${house(n)}</div>`).join("")}</div>`,
  welcomeFan: () => [2, 9, 15, 22, 28].map(n => house(n)),
  preload: ["t1", "t2", "t3", "t4", "t5", "t6", "hero"].map(ART),
  game, scores, podium, effect, onAct,
  onView: v => {
    const key = `${v.phase}.${v.round}`;
    if (key !== ui.key) { ui.key = key; ui.sel = null; }
    const min = v.high + 1, max = v.myCash + (v.players[v.me]?.stake || 0);
    if (ui.bid < min || ui.bid > max) ui.bid = Math.min(min, max);
    if (v.myPick != null) ui.sel = null;
  },
});

function seat(p, v, ctx, mine) {
  const i = v.players.indexOf(p), turn = v.waiting.includes(p.id), bot = ctx.S.bots?.includes(p.id);
  let sub = "";
  if (v.phase === "buy") sub = p.got ? `took ${p.got.card}${p.got.paid ? ` · paid ${money(p.got.paid)}` : " free"}` : p.stake ? `bid ${money(p.stake)}` : turn ? "deciding…" : "in";
  else if (v.phase === "sell") sub = p.picked ? "chosen ✓" : "choosing…";
  else sub = p.wealth != null ? money(p.wealth) : "";
  return `<div class="chip seat ${turn ? "turn" : ""} ${mine ? "me" : ""} ${v.phase === "buy" && !p.active && p.got ? "out" : ""} ${p.stake && p.stake === v.high && v.phase === "buy" ? "top" : ""}" data-pid="${p.id}">
    <span class="av" style="background:${ctx.SEAT[i]}">${esc(p.name[0]?.toUpperCase())}</span>
    <span class="nm">${mine ? "You" : esc(p.name)}<span class="sub">${sub}</span></span>
    <span class="val" title="Houses owned">🏠${p.owned}</span>${bot ? `<span class="badge bot">BOT</span>` : ""}<span class="tmr" data-tmr="${p.id}"></span></div>`;
}

function game(ctx) {
  const v = ctx.V(), { S } = ctx;
  const info = v.phase === "buy" ? `<span class="rnd"><small>BUYING</small>Auction ${v.round}/${v.rounds}</span>` : v.phase === "sell" ? `<span class="rnd"><small>SELLING</small>Sale ${v.round}/${v.rounds}</span>` : `<span class="rnd">Final count</span>`;
  let market = "";
  if (v.phase === "buy") market = `<div class="mk">${v.market.map((n, k) => house(n, k === 0 ? "low" : k === v.market.length - 1 ? "best" : "")).join("")}</div>
      <p class="hint">Pass and you get <b>${v.market[0]}</b>. Last bidder standing gets <b>${v.market[v.market.length - 1]}</b>.${v.high ? ` High bid <b>${money(v.high)}</b>.` : ""}</p>`;
  else if (v.phase === "sell") market = `<div class="mk cheques">${v.market.map(k => cheque(k)).join("")}</div><p class="hint">Highest house takes the biggest cheque.</p>`;
  else market = `<div class="sold"><b>Sold out</b><span>Every house has a new owner.</span></div>`;
  const others = v.players.filter(p => p.id !== S.me).map(p => seat(p, v, ctx, false)).join("");
  return `<div id="table" class="ph-${v.phase}">${ctx.topBar(info)}
    <div class="scroll"><div class="board">${market}<div class="chips crew n${v.players.length}">${others}</div></div></div>${dock(v, ctx)}</div>`;
}

function dock(v, ctx) {
  const mine = ctx.myTurn(), me = v.players[v.me], timer = mine ? ` <span class="tmr big" data-tmr="${ctx.S.me}"></span>` : "";
  let status = "", actions = "";
  if (v.phase === "buy") {
    if (mine) {
      const max = v.myCash + me.stake, min = v.high + 1, can = max >= min, cost = me.stake - E.refundOf(me.stake);
      status = `Your bid${timer}`;
      actions = `${can ? `<div class="stepper"><button class="btn ghost" data-act="step" data-d="-1" aria-label="Lower" ${ui.bid <= min ? "disabled" : ""}>−</button><output>${money(ui.bid)}</output><button class="btn ghost" data-act="step" data-d="1" aria-label="Raise" ${ui.bid >= max ? "disabled" : ""}>+</button></div>` : ""}
        <div class="actions">${can ? `<button class="btn big" data-act="bid">Bid ${money(ui.bid)}</button>` : ""}<button class="btn big ghost" data-act="pass">Pass: take ${v.market[0]}${cost ? `, pay ${money(cost)}` : " free"}</button></div>`;
    } else status = v.turn ? `${esc(ctx.nameOf(v.turn))} is bidding` : "Next auction…";
  } else if (v.phase === "sell") {
    if (v.myPick != null) status = `You're selling ${v.myPick} · waiting for ${v.waiting.length} more`;
    else { status = ui.sel != null ? `Sell house ${ui.sel}?${timer}` : `Pick a house to sell${timer}`; if (ui.sel != null) actions = `<div class="actions"><button class="btn big" data-act="sell">Sell ${ui.sel}</button></div>`; }
  } else { const w = v.result.winners; status = w.includes(ctx.S.me) ? "You win!" : `${esc(w.map(ctx.plainName).join(" & "))} win${w.length === 1 ? "s" : ""}`; actions = `<div class="actions"><button class="btn big" data-act="over">Results</button></div>`; }
  const pickable = v.phase === "sell" && v.myPick == null;
  const hand = v.myOwned.map(n => house(n, `${n === (v.myPick ?? ui.sel) ? "chosen" : ""} ${pickable ? "ok" : ""}`, pickable ? `data-act="choose" data-n="${n}" role="button" aria-label="House ${n}"` : "")).join("");
  const cq = v.myCheques.reduce((s, x) => s + x, 0);
  return `<div class="dock ${mine ? "mine" : ""}"><div class="dockhead">${seat(me, v, ctx, true)}<span class="status ${mine ? "you" : ""}">${status}</span></div>
    <div class="wallet"><span><small>Cash</small><b>${money(v.myCash)}</b></span>${v.myCheques.length ? `<span><small>Cheques (${v.myCheques.length})</small><b>${money(cq)}</b></span>` : ""}</div>
    ${actions}<div class="hand">${hand || `<span class="muted">${v.phase === "buy" ? "No houses yet" : ""}</span>`}</div></div>`;
}

function onAct(a, el, ctx) {
  const v = ctx.V();
  if (a === "step") { const max = v.myCash + v.players[v.me].stake; ui.bid = Math.max(v.high + 1, Math.min(max, ui.bid + +el.dataset.d)); ctx.render(); return true; }
  if (a === "bid") { ctx.room.act({ type: "bid", total: ui.bid }); return true; }
  if (a === "pass") { ctx.room.act({ type: "pass" }); return true; }
  if (a === "choose") { if (v.myPick == null) { ui.sel = +el.dataset.n; ctx.render(); } return true; }
  if (a === "sell") { if (ui.sel != null) ctx.room.act({ type: "sell", card: ui.sel }); return true; }
  return undefined;
}

function effect(last, v, prev, ctx) {
  const who = pid => esc(ctx.nameOf(pid));
  if (last.kind === "bid") { ctx.tag(ctx.rectOf(`.chip[data-pid="${last.pid}"]`), money(last.total), "", 0); ctx.flash(`.chip[data-pid="${last.pid}"]`, "pop"); }
  if (last.kind === "pass") {
    ctx.tag(ctx.rectOf(`.chip[data-pid="${last.pid}"]`), `took ${last.card}`, "", 0);
    if (last.win) ctx.showFx(`<div class="t">${who(last.win.pid)} ${last.win.pid === ctx.S.me ? "win" : "wins"} house ${last.win.card}</div><div class="l">${last.win.paid ? `for ${money(last.win.paid)}` : "for nothing!"}</div><div class="reveal">${house(last.win.card)}</div>`, 2000);
    if (last.toSell) ctx.showFx(`<div class="t">Time to sell</div><div class="l">Every house is bought. Cheques are on the table.</div>`, 2200);
  }
  if (last.kind === "sale") {
    ctx.showFx(`<div class="t">Sold!</div><div class="sale">${last.plays.map(p => `<div class="sp ${p.pid === ctx.S.me ? "mine" : ""}">${house(p.card)}<span>${who(p.pid)}</span>${cheque(p.cheque, "mini")}</div>`).join("")}</div>`, 3200);
    if (last.plays.find(p => p.pid === ctx.S.me)?.cheque >= 13) setTimeout(() => ctx.burst(), ctx.fxHold);
  }
}

function scores(ctx) {
  const v = ctx.V();
  const buys = v.log.filter(l => l.kind === "auction"), sales = v.log.filter(l => l.kind === "sale");
  return `<div class="tbl"><table><tr><th>Player</th><th>Houses</th><th>Cheques</th>${v.phase === "gameOver" ? "<th>Money</th>" : ""}</tr>${v.players.map(p => `<tr><td>${esc(ctx.nameOf(p.id))}</td><td>${p.owned}</td><td>${p.cheques}</td>${p.wealth != null ? `<td><b>${money(p.wealth)}</b></td>` : ""}</tr>`).join("")}</table></div>
    ${buys.length ? `<h4>Who bought what</h4><div class="tbl"><table><tr><th>#</th>${v.players.map(p => `<th>${esc(ctx.nameOf(p.id))}</th>`).join("")}</tr>${buys.map(b => `<tr><td>${b.round}</td>${v.players.map(p => `<td>${b.got[p.id] ? `${b.got[p.id].card}<small> · ${money(b.got[p.id].paid)}</small>` : ""}</td>`).join("")}</tr>`).join("")}</table></div>` : ""}
    ${sales.length ? `<h4>Sales</h4><div class="tbl"><table><tr><th>#</th>${v.players.map(p => `<th>${esc(ctx.nameOf(p.id))}</th>`).join("")}</tr>${sales.map(s => `<tr><td>${s.round}</td>${v.players.map(p => { const x = s.plays.find(q => q.pid === p.id); return `<td>${x.card} → ${money(x.cheque)}</td>`; }).join("")}</tr>`).join("")}</table></div>` : ""}
    <p class="muted" style="font-size:13px">Other players' cash stays hidden until the end.</p>`;
}
function podium(ctx) {
  const v = ctx.V(), r = v.result;
  return `<div class="hist">${r.rows.map((row, i) => { const p = v.players.find(x => x.id === row.pid), win = r.winners.includes(row.pid); return `<div class="h prow ${win ? "win" : ""}">
    <span class="av" style="background:${ctx.SEAT[v.players.indexOf(p)]}">${i + 1}</span><b style="flex:1">${esc(ctx.nameOf(row.pid))}${win ? ctx.CROWN : ""}</b>
    <span class="muted">${money(row.cheques)} cheques + ${money(row.cash)} cash</span><b style="font-size:20px">${money(row.total)}</b></div>`; }).join("")}</div>`;
}
window.__fsT = T;
