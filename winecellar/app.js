// Wine Cellar table: the prize bottles across the top, the other sommeliers under them, your client, cellar and hand in the dock.
// Bids are secret and simultaneous; then players pick prizes one at a time, highest bid first, and choose top or bottom.
import * as E from "./engine.js";
import { startTable, esc } from "../shared/kit.js";
import { RULES } from "./rules.js";
import { bottle, client, FLAG } from "./cards.js";

const ART = n => `art/wc-${n}@2x.webp?v=1`;
const TK = { White: "white", Red: "red", "Rosé": "rose", Sparkling: "sparkling" };
const ui = { sel: null, prize: null, key: "", cellar: false };
const ageRow = (b, hi) => `<span class="ages">${b.age.map((x, i) => `<i class="${i === hi ? "on" : ""}">${x}</i>`).join("")}</span>`;
function btl(id, cls = "", attrs = "", hi = -1) {
  const b = bottle(id);
  return `<div class="btl ${TK[b.type]} ${cls}" data-card="${id}" ${attrs}><span class="num">${id}</span><img src="${ART(TK[b.type])}" alt=""><span class="nm">${esc(b.name)}</span>
    <span class="meta">${FLAG[b.country]} ${esc(b.type)}</span>${ageRow(b, hi)}</div>`;
}
function clientCard(id, band, cls = "", attrs = "") {
  const c = client(id);
  return `<div class="client ${cls}" ${attrs}><b>${esc(c.name)}</b><span>${esc(c.t1)} <em>+${c.b1}</em> · ${esc(c.t2)} <em>+${c.b2}</em></span>
    <span>${c.countries.slice(0, band).map(x => `${FLAG[x]} ${esc(x)}`).join(", ")} <em>+${c.cb}</em></span></div>`;
}

const T = startTable({
  path: "winecellar", letter: "X", engine: E, hook: "__wc", title: "Wine Cellar", prefix: "wc-", min: E.MIN_PLAYERS, max: E.MAX_PLAYERS,
  defaults: { timer: 30 }, rules: RULES, cardsTab: "Bottles & clients", tutorial: false,
  eyebrow: "Table Night · Bid, cellar, age · 2–8 players",
  blurb: "Bid bottles to win bottles, then stack them top or bottom of your cellar. Each one scores for the spot it ends up in, plus your client's favourite types and countries.",
  confetti: ["#6e1424", "#c9a24a", "#f3ead7", "#20402e", "#e7a3b4"],
  hero: () => `<div class="fan">${[3, 18, 1].map((n, i) => `<div class="c" style="--r:${(i - 1) * 12}deg;--y:${Math.abs(i - 1) * 10}px;--d:${i * .1}s">${btl(n)}</div>`).join("")}</div>`,
  welcomeFan: () => [13, 1, 18, 11, 8].map(n => btl(n)),
  preload: ["red", "white", "rose", "sparkling", "hero"].map(ART),
  game, scores, podium, effect, onAct,
  onView: v => { const key = `${v.phase}.${v.round}.${v.order.length}`; if (key !== ui.key) { ui.key = key; ui.sel = null; ui.prize = null; } },
});

function seat(p, v, ctx, mine) {
  const i = v.players.indexOf(p), turn = v.waiting.includes(p.id), bot = ctx.S.bots?.includes(p.id);
  let sub = "";
  if (v.phase === "client") sub = p.chose ? "client chosen ✓" : "choosing…";
  else if (v.phase === "bid") sub = p.bid !== null ? "bid ✓" : "bidding…";
  else if (v.phase === "take") { const k = v.order.indexOf(p.id); sub = `bid ${p.bid}${k === 0 ? " · picking" : k > 0 ? ` · ${k + 1}th` : " · done"}`; }
  else sub = `${p.score} pts`;
  return `<div class="chip seat ${turn ? "turn" : ""} ${mine ? "me" : ""}" data-pid="${p.id}"><span class="av" style="background:${ctx.SEAT[i]}">${esc(p.name[0]?.toUpperCase())}</span>
    <span class="nm">${mine ? "You" : esc(p.name)}<span class="sub">${sub}</span></span><span class="val" title="Bottles in cellar">🍷${p.cellar.length}</span>${bot ? `<span class="badge bot">BOT</span>` : ""}<span class="tmr" data-tmr="${p.id}"></span></div>`;
}

function game(ctx) {
  const v = ctx.V(), { S } = ctx, me = v.players[v.me];
  const info = v.phase === "client" ? `<span class="rnd">Choose a client</span>` : v.phase === "gameOver" ? `<span class="rnd">Final score</span>` : `<span class="rnd"><small>ROUND</small>${v.round}/${v.rounds}</span>`;
  let mid = "";
  if (v.phase === "client") mid = `<div class="pickc"><h2>Who are you buying for?</h2><p class="hint">Keep one client. Their bonuses decide what's worth chasing.</p>
    <div class="offers">${v.offers.map(id => clientCard(id, v.band, ui.sel === id ? "chosen" : "", `data-act="client" data-id="${id}" role="button"`)).join("") || `<p class="hint">Waiting for the others…</p>`}</div></div>`;
  else if (v.phase !== "gameOver") {
    const myPick = v.phase === "take" && v.order[0] === S.me;
    mid = `<div class="prizes ${myPick ? "can" : ""}">${v.prizes.map(id => btl(id, ui.prize === id ? "chosen" : "", myPick ? `data-act="prize" data-n="${id}" role="button"` : "")).join("")}</div>
      <p class="hint">${v.phase === "bid" ? "These are the prizes. Bid a bottle from your hand: highest number picks first." : `Pick order: ${v.order.map(id => esc(ctx.nameOf(id))).join(" → ") || "…"}`}</p>`;
  } else mid = `<div class="sold"><b>Cellars closed</b><span>Bottles are scored where they ended up.</span></div>`;
  const others = v.players.filter(p => p.id !== S.me).map(p => seat(p, v, ctx, false)).join("");
  return `<div id="table" class="ph-${v.phase}">${ctx.topBar(info)}<div class="scroll"><div class="board">${mid}<div class="chips crew">${others}</div>
    ${me.client ? `<div class="mine">${clientCard(me.client, v.band, "small")}${cellarHtml(me.cellar)}</div>` : ""}</div></div>${dock(v, ctx)}</div>`;
}
function cellarHtml(cel, ghost) {
  if (!cel.length && !ghost) return `<div class="cellar empty">Your cellar is empty</div>`;
  return `<div class="cellar"><small>Top · opened first</small><ol>${cel.map((id, i) => { const b = bottle(id); return `<li class="${TK[b.type]}"><span class="pos">${i + 1}</span><b>${esc(b.name)}</b><span class="fl">${FLAG[b.country]}</span><span class="ag">${b.age[i]}</span></li>`; }).join("")}</ol><small>Bottom · opened last</small></div>`;
}
function dock(v, ctx) {
  const mine = ctx.myTurn(), me = v.players[v.me], timer = mine ? ` <span class="tmr big" data-tmr="${ctx.S.me}"></span>` : "";
  let status = "", actions = "";
  if (v.phase === "client") { status = v.offers.length ? `Pick your client${timer}` : "Waiting for the others"; if (ui.sel) actions = `<div class="actions"><button class="btn big" data-act="keep">Keep ${esc(client(ui.sel).name)}</button></div>`; }
  else if (v.phase === "bid") {
    if (v.myBid != null) status = `You bid ${v.myBid} · waiting for ${v.waiting.length} more`;
    else { status = ui.sel ? `Bid bottle ${ui.sel}?${timer}` : `Bid a bottle${timer}`; if (ui.sel) actions = `<div class="actions"><button class="btn big" data-act="bid">Bid ${ui.sel}</button></div>`; }
  } else if (v.phase === "take") {
    if (v.order[0] === ctx.S.me) {
      const n = me.cellar.length;
      status = ui.prize ? (n ? `Top or bottom of your cellar?${timer}` : `Start your cellar${timer}`) : `Your pick: tap a prize${timer}`;
      if (ui.prize) { const b = bottle(ui.prize); actions = `<div class="actions">${n ? `<button class="btn big" data-act="take" data-end="top">On top <small>(now ${b.age[0]})</small></button><button class="btn big" data-act="take" data-end="bottom">At the bottom <small>(now ${b.age[n]})</small></button>` : `<button class="btn big" data-act="take" data-end="top">Take it</button>`}</div>`; }
    } else status = `${esc(ctx.nameOf(v.order[0]))} is picking`;
  } else { const w = v.result.winners; status = w.includes(ctx.S.me) ? "You win!" : `${esc(w.map(ctx.plainName).join(" & "))} win${w.length === 1 ? "s" : ""}`; actions = `<div class="actions"><button class="btn big" data-act="over">Results</button></div>`; }
  const canBid = v.phase === "bid" && v.myBid == null;
  const hand = v.hand.map(id => btl(id, `${id === (v.myBid ?? ui.sel) ? "chosen" : ""} ${canBid ? "ok" : ""}`, canBid ? `data-act="pickbid" data-n="${id}" role="button"` : "")).join("");
  return `<div class="dock ${mine ? "mine" : ""}"><div class="dockhead">${seat(me, v, ctx, true)}<span class="status ${mine ? "you" : ""}">${status}</span><span class="sc">${me.client ? `${me.score} pts so far` : ""}</span></div>
    ${actions}<div class="hand">${hand || (v.phase === "gameOver" ? "" : `<span class="muted">No bottles left in hand</span>`)}</div></div>`;
}

function onAct(a, el, ctx) {
  const v = ctx.V();
  if (a === "client") { ui.sel = +el.dataset.id; ctx.render(); return true; }
  if (a === "keep") { if (ui.sel) ctx.room.act({ type: "client", id: ui.sel }); return true; }
  if (a === "pickbid") { if (v.myBid == null) { ui.sel = +el.dataset.n; ctx.render(); } return true; }
  if (a === "bid") { if (ui.sel) ctx.room.act({ type: "bid", card: ui.sel }); return true; }
  if (a === "prize") { ui.prize = +el.dataset.n; ctx.render(); return true; }
  if (a === "take") { if (ui.prize) ctx.room.act({ type: "take", card: ui.prize, end: el.dataset.end }); return true; }
  return undefined;
}

function effect(last, v, prev, ctx) {
  const who = pid => esc(ctx.nameOf(pid));
  if (last.kind === "clients") ctx.showFx(`<div class="t">Round 1</div><div class="l">Bid a bottle to win a bottle</div>`, 1600);
  if (last.kind === "bids") ctx.showFx(`<div class="t">Bids revealed</div><div class="bids">${last.order.map((p, i) => `<span class="${p === ctx.S.me ? "mine" : ""}"><b>${last.bids[p]}</b>${i + 1}. ${who(p)}</span>`).join("")}</div>`, 2400);
  if (last.kind === "take") {
    ctx.tag(ctx.rectOf(`.chip[data-pid="${last.pid}"]`), `${bottle(last.card).name} · ${last.end}`, "", 0);
    if (last.next) setTimeout(() => ctx.showFx(`<div class="t">Round ${v.round}</div><div class="l">Last round's bids are the new prizes</div>`, 1500), 200);
  }
}

function scores(ctx) {
  const v = ctx.V();
  return `<div class="tbl"><table><tr><th>Player</th><th>Client</th><th>Bottles</th><th>Score now</th></tr>${v.players.map(p => `<tr><td>${esc(ctx.nameOf(p.id))}</td><td>${p.client ? esc(client(p.client).name) : "…"}</td><td>${p.cellar.length}</td><td><b>${p.score}</b></td></tr>`).join("")}</table></div>
    <p class="muted" style="font-size:13px">"Score now" counts each cellar as if the game ended this moment. Placing bottles on top moves the others down.</p>
    ${v.players.filter(p => p.id !== ctx.S.me && p.client).map(p => `<h4>${esc(p.name)} · ${esc(client(p.client).name)}</h4>${cellarHtml(p.cellar)}`).join("")}`;
}
function podium(ctx) {
  const v = ctx.V(), r = v.result;
  return `<div class="hist">${r.rows.map((row, i) => { const p = v.players.find(x => x.id === row.pid), win = r.winners.includes(row.pid); return `<div class="h prow ${win ? "win" : ""}">
    <span class="av" style="background:${ctx.SEAT[v.players.indexOf(p)]}">${i + 1}</span><b style="flex:1">${esc(ctx.nameOf(row.pid))}${win ? ctx.CROWN : ""}</b><b style="font-size:20px">${row.total}</b>
    <span class="muted">Age ${row.age} · types ${row.t1 + row.t2} · countries ${row.co}</span></div>`; }).join("")}</div>`;
}
window.__wcT = T;
