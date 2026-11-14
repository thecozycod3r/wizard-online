// Bluff table: the face-down pile and the claimed rank in the middle, players with their card counts, your hand in the dock.
import * as E from "./engine.js";
import { startTable, esc } from "../shared/kit.js";
import { faceSvg, rankOf, RANK_NAME, RANK_TXT } from "../drinks/cards.js";
import { RULES } from "./rules.js";

const V_ART = "?v=1";
const base = id => id.split(".")[0];   // extra decks' copies are "7H.2", "7H.3"; they look the same
const face = (id, cls = "", attrs = "") => `<div class="pcard ${cls}" ${attrs}>${faceSvg(base(id))}</div>`;
const back = (cls = "", attrs = "") => `<div class="pcard back ${cls}" ${attrs}><img src="art/bluff-back.webp${V_ART}" srcset="art/bluff-back@2x.webp${V_ART} 2x" alt="" draggable="false"></div>`;
const plural = r => (r === 6 ? "Sixes" : `${RANK_NAME(r)}s`);
const pick = { sel: [], rank: null };

const T = startTable({
  path: "bluff", letter: "B", engine: E, hook: "__bluff", title: "Bluff", prefix: "bluff-", min: E.MIN_PLAYERS, max: E.MAX_PLAYERS,
  rules: RULES, defaults: { decks: 0 }, eyebrow: "Table Night · Card game",
  blurb: `Lay your cards face down and say what they are — true or not. Call "Bluff!" on a liar and they take the whole pile; get it wrong and it's yours. First to empty their hand wins. ${E.MIN_PLAYERS}–${E.MAX_PLAYERS} players.`,
  confetti: ["#e3b04b", "#2fb6a3", "#b34a8c", "#fff"],
  hero: () => `<div class="fan">${["1S", null, "12H"].map((id, i) => `<div class="c" style="--r:${(i - 1) * 12}deg;--y:${Math.abs(i - 1) * 10}px;--d:${i * .1}s">${id ? face(id) : back()}</div>`).join("")}</div>`,
  welcomeFan: () => ["7S", null, "7H", null, "13D", "1C"].map(id => (id ? face(id) : back())),
  preload: [`art/bluff-hero@2x.webp${V_ART}`, `art/bluff-back@2x.webp${V_ART}`, `art/bluff-back.webp${V_ART}`],
  lobby: (L, host, ctx) => {
    const n = Math.max(L.players.length, 1), d = E.decksFor(L.settings, n), { base: each, extra } = E.dealSizes(d, n);
    return `<div class="row" style="justify-content:space-between"><span>Decks</span>${ctx.seg("decks", [[0, "Auto"], [1, "1"], [2, "2"], [3, "3"], [4, "4"]], L.settings.decks || 0, host)}</div>
      <p class="deal">${d} deck${d > 1 ? "s" : ""} · ${52 * d} cards · <b>${each} card${each === 1 ? "" : "s"} each</b>${extra ? ` (${extra} player${extra > 1 ? "s" : ""} get${extra > 1 ? "" : "s"} ${each + 1})` : ""} with ${n} player${n > 1 ? "s" : ""}</p>`;
  },
  game, scores, podium, effect, onAct,
  onView: (v, prev, ctx) => {
    if (!prev || prev.seq !== v.seq) pick.sel = pick.sel.filter(c => v.hand.includes(c));
    if (!v.waiting.includes(ctx.S.me)) pick.sel = [];
    if (!v.waiting.includes(ctx.S.me) || v.rank !== null) pick.rank = null;
  },
});

// the single player holding the fewest cards gets the crown (none on a tie)
function leaderOf(v) {
  const min = Math.min(...v.players.map(p => p.cards)), top = v.players.filter(p => p.cards === min);
  return top.length === 1 ? top[0].id : null;
}
// a cheap stable pseudo-random from a number: the pile's mess stays put between renders
const jit = (i, k) => (((i + 1) * (k * 7919 + 104729)) % 997) / 997;
// the smoky card room: a felt oval under a lamp, players seated round it on poker chips, you at the bottom,
// the face-down pile in the middle growing as people lie, and the claim on the table in big gold type
function game(ctx) {
  const v = ctx.V(), { S } = ctx, lead = leaderOf(v), n = v.players.length, mi = Math.max(0, v.me);
  const lp = v.plays.at(-1), over = v.phase === "gameOver";
  const seats = v.players.map((p, i) => {
    const put = v.plays.filter(x => x.pid === p.id).reduce((s, x) => s + x.count, 0), last = !over && v.lastBy === p.id;
    const ang = 90 + ((i - mi + n) % n) * 360 / n, me = p.id === S.me, turn = v.waiting.includes(p.id), bot = S.bots?.includes(p.id);
    const sub = over ? (v.result.winners[0] === p.id ? "out first!" : `${p.cards} left`) : last ? `just played ${lp.count}` : put ? `${put} down` : p.caught ? `caught ${p.caught}×` : "";
    return `<div class="chip seat ${turn ? "turn" : ""} ${me ? "me" : ""} ${last ? "lastby" : ""} ${p.id === lead ? "lead" : ""}" data-pid="${p.id}" style="--a:${ang}deg;--c:${ctx.SEAT[i]}">
      <span class="tok"><span class="av">${esc(p.name[0]?.toUpperCase())}</span>${p.id === lead ? ctx.CROWN : ""}
        <span class="val" title="Cards in hand"><i></i>${p.cards}</span>${bot ? `<span class="badge bot">BOT</span>` : ""}</span>
      <span class="nm">${esc(p.name)}${sub || me ? `<span class="sub">${sub || "you"}</span>` : ""}<span class="tmr" data-tmr="${p.id}"></span></span></div>`;
  }).join("");
  const claimed = v.plays.reduce((s, x) => s + x.count, 0), cap = 4 * v.decks;
  let claim;
  if (over) claim = `<small>GAME OVER</small><b>${esc(ctx.nameOf(v.result.winners[0]))} ${v.result.winners[0] === S.me ? "win" : "wins"}!</b><span class="cap">out of cards first</span>`;
  else if (v.rank === null) claim = `<small>NEW ROUND</small><b class="nr">${v.turn === S.me ? "You name" : `${esc(ctx.nameOf(v.turn))} names`} the rank</b>`;
  else claim = `<small>${lp ? `${esc(ctx.nameOf(lp.pid)).toUpperCase()} CLAIMS` : "CLAIMING"}</small><b>${lp ? `<span class="x">${lp.count} ×</span> ` : ""}${plural(v.rank)}</b><span class="cap ${claimed > cap ? "over" : ""}">${claimed} of ${cap} ${plural(v.rank).toLowerCase()} claimed${claimed > cap ? " — someone's lying" : ""}</span>`;
  const shown = Math.min(v.pileCount, 22);
  const pile = Array.from({ length: shown }, (_, i) => back(i === shown - 1 && v.canCall ? "top" : "", `style="--rot:${Math.round(jit(i, 3) * 70 - 35)}deg;--dx:${Math.round(jit(i, 5) * 34 - 17)}px;--dy:${Math.round(jit(i, 11) * 22 - 11)}px"`)).join("");
  const mid = `<div class="felt-mid">
      <div class="claim">${claim}</div>
      <div class="pile ${v.pileCount ? "" : "empty"}" id="pile">${pile || `<span class="ghostpile"></span>`}${v.pileCount ? `<span class="pilen">${v.pileCount}</span>` : ""}</div>
      ${!over && (v.pileCount || v.cleared) ? `<div class="pilecount">${v.pileCount ? `${v.pileCount} face down` : "pile is empty"}${v.cleared ? ` · ${v.cleared} cleared` : ""}</div>` : ""}
    </div>`;
  return `<div id="table">${ctx.topBar(`<span class="rnd"><small>DECKS</small>${v.decks}</span>`)}
    <div class="scroll"><div class="room n${n}"><div class="felt"><div class="rail"></div>${mid}</div><div class="chips seats">${seats}</div></div></div>${dock(v, ctx)}</div>`;
}
function dock(v, ctx) {
  const mine = ctx.myTurn(), timer = mine ? ` <span class="tmr big" data-tmr="${ctx.S.me}"></span>` : "", n = pick.sel.length;
  const lp = v.plays.at(-1), callBtn = (cls = "") => `<button class="btn bluff ${cls}" data-act="call" data-at="${v.callAt}"><span class="bl">Bluff!</span><span class="on">${esc(ctx.nameOf(lp.pid))}'s ${lp.count}</span></button>`;
  let status, actions = "";
  if (v.phase === "gameOver") { status = `${esc(ctx.nameOf(v.result.winners[0]))} ${v.result.winners[0] === ctx.S.me ? "are" : "is"} out of cards!`; actions = `<button class="btn big" data-act="over">Results</button>`; }
  else if (!mine) {
    if (v.canCall) { status = `${esc(ctx.nameOf(lp.pid))} put down ${lp.count} “${plural(v.rank)}” — believe it?`; actions = callBtn("wide"); }
    else status = v.rank === null ? `${esc(ctx.nameOf(v.turn))} is starting a round…` : lp && lp.pid === ctx.S.me ? `Your ${lp.count} “${plural(v.rank)}” are down — anyone can call` : `${esc(ctx.nameOf(v.turn))}'s turn — play or pass`;
  }
  else if (v.rank === null) {
    const r = pick.rank;
    status = r ? `Pick 1–${E.MAX_PLAY} cards to play as ${plural(r)}` : "You start: name a rank, then pick your cards";
    actions = `<div class="ranks">${E.RANKS.map(x => `<button class="rk ${r === x ? "on" : ""}" data-act="rank" data-r="${x}">${RANK_TXT(x)}</button>`).join("")}</div>
      <button class="btn primary" data-act="play" ${r && n ? "" : "disabled"}>Play ${n || ""} as ${r ? plural(r) : "…"}</button>`;
  } else {
    status = v.canCall ? `${esc(ctx.nameOf(lp.pid))} put down ${lp.count} “${plural(v.rank)}”` : `${esc(ctx.nameOf(lp.pid))}'s ${lp.count} “${plural(v.rank)}” — play or pass`;
    actions = `${v.canCall ? callBtn() : ""}
      <button class="btn primary" data-act="play" ${n ? "" : "disabled"}>Play ${n || ""} as ${plural(v.rank)}</button>
      <button class="btn ghost" data-act="pass">Pass</button>`;
  }
  const hand = v.hand.slice().sort((a, b) => rankOf(a) - rankOf(b) || (a < b ? -1 : 1));
  // the whole hand always fits: at most 10 cards a row, overlapping sideways, and the rows overlap so each card shows its corner
  const per = Math.ceil(hand.length / Math.max(1, Math.ceil(hand.length / 10)));
  const rows = Array.from({ length: Math.ceil(hand.length / per) }, (_, i) => hand.slice(i * per, (i + 1) * per));
  const cardBtn = (c, k, m) => `<button class="hc ${pick.sel.includes(c) ? "on" : ""} ${v.rank && rankOf(c) === v.rank ? "match" : ""}" style="--k:${(k - (m - 1) / 2).toFixed(1)}" data-act="card" data-card="${c}" ${mine ? "" : "disabled"}>${face(c)}</button>`;
  const handHtml = `<div class="hand ${mine ? "pickable" : ""}">${rows.map(r => `<div class="hrow" style="--n:${r.length}">${r.map((c, k) => cardBtn(c, k, r.length)).join("")}</div>`).join("")}</div>`;
  return `<div class="dock ${mine ? "mine" : ""} ${!mine && v.canCall ? "callable" : ""}"><div class="dockhead"><span class="status ${mine ? "you" : ""}">${status}${timer}</span><span class="muted handn">${v.hand.length} in hand${n ? ` · ${n} picked` : ""}</span></div>${actions ? `<div class="actions">${actions}</div>` : ""}${handHtml}</div>`;
}
function onAct(a, el, ctx) {
  const v = ctx.V();
  if (a === "card") {
    const c = el.dataset.card, i = pick.sel.indexOf(c);
    if (i >= 0) pick.sel.splice(i, 1); else if (pick.sel.length < E.MAX_PLAY) pick.sel.push(c); else ctx.toast(`At most ${E.MAX_PLAY} cards a turn`);
    ctx.render(); return true;
  }
  if (a === "rank") { pick.rank = +el.dataset.r; ctx.render(); return true; }
  if (a === "play") {
    if (!pick.sel.length) return true;
    const act = { type: "play", cards: pick.sel.slice() }; if (v.rank === null) act.rank = pick.rank;
    pick.sel = []; pick.rank = null; ctx.room.act(act); return true;
  }
  if (a === "pass") { pick.sel = []; ctx.room.act({ type: "pass" }); return true; }
  if (a === "call") { if (!v.canCall) return true; if (ctx.myTurn()) pick.sel = []; ctx.room.act({ type: "call", at: +el.dataset.at }); return true; }
  return undefined;
}
function effect(last, v, prev, ctx) {
  const who = p => esc(ctx.nameOf(p)), chip = p => ctx.rectOf(`.chip[data-pid="${p}"]`),
    // tags float up from the top of the token, so they never cover the name — or your own seat right above the dock
    above = p => { const r = ctx.rectOf(`.chip[data-pid="${p}"] .tok`); return r && { left: r.left, width: r.width, top: r.top - 6, height: 0 }; }, pileR = () => ctx.rectOf("#pile");
  if (last.kind === "play") {
    for (let i = 0; i < last.count; i++) ctx.fly(back(), chip(last.pid), pileR(), { w: 34, h: 51, delay: i * 90, rot: (i - 1) * 9 });
    setTimeout(() => ctx.tag(above(last.pid), `${last.count} × ${RANK_TXT(last.rank)}`, ""), 120);
    if (last.lead) ctx.tag(ctx.rectOf(".claim"), plural(last.rank), "good", 200);
    if (!last.left) ctx.showFx(`<div class="t">Last cards down!</div><div class="l">${who(last.pid)} ${last.pid === ctx.S.me ? "have" : "has"} nothing left — anyone can call it</div>`, 1800);
  }
  if (last.kind === "pass") ctx.tag(above(last.pid), "Pass", "");
  if (last.clear) ctx.showFx(`<div class="t">Everyone passed</div><div class="l">${last.clear.count} cards cleared away · ${who(last.clear.by)} start${last.clear.by === ctx.S.me ? "" : "s"} a new round</div>`, 1700);
  if (last.kind === "call") {
    // the dramatic bit: the called cards land face down, flip one by one, then the verdict is stamped across them
    const cards = last.cards.map((c, i) => `<div class="flipc ${rankOf(c) === last.rank ? "true" : "lie"}" style="--d:${0.35 + i * 0.22}s"><div class="fc-in">${back("fc-b")}${face(c, "fc-f")}</div></div>`).join("");
    const stampAt = (0.35 + last.cards.length * 0.22 + 0.35).toFixed(2);
    const line = last.lie ? `${who(last.liar)} lied about ${plural(last.rank)} · takes ${last.count} card${last.count === 1 ? "" : "s"}` : `${who(last.liar)} told the truth · ${who(last.pid)} take${last.pid === ctx.S.me ? "" : "s"} ${last.count} card${last.count === 1 ? "" : "s"}`;
    ctx.showFx(`<div class="caller">${who(last.pid)}: “Bluff!”</div><div class="reveal">${cards}<div class="stamp ${last.lie ? "lie" : "true"}" style="--d:${stampAt}s">${last.lie ? "Liar!" : "True"}</div></div><div class="t sm" style="--d:${stampAt}s">${last.lie ? "Caught bluffing!" : "No bluff!"}</div><div class="l" style="--d:${stampAt}s">${line}</div>`, 3200, `callfx ${last.lie ? "good" : "bad"}`);
    setTimeout(() => { ctx.tag(above(last.taker), `+${last.count} 🂠`, "bad"); if (last.taker === ctx.S.me) ctx.shake(); }, 3100);
  }
}
function scores(ctx) {
  const v = ctx.V();
  return `<div class="tbl"><table><tr><th>Player</th><th>Cards</th><th>Right calls</th><th>Wrong calls</th><th>Caught</th></tr>${v.players.map(p => `<tr><td>${esc(ctx.nameOf(p.id))}</td><td><b>${p.cards}</b></td><td>${p.right}</td><td>${p.wrong}</td><td>${p.caught}</td></tr>`).join("")}</table></div>`;
}
function podium(ctx) {
  const v = ctx.V(), r = v.result;
  return `<p style="margin-top:0">🏆 <b>${esc(ctx.nameOf(r.winners[0]))}</b> emptied ${r.winners[0] === ctx.S.me ? "your" : "their"} hand first.</p>
    <div class="hist">${r.rows.map((row, i) => `<div class="h"><b class="pl">${i + 1}</b><span class="av" style="background:${ctx.SEAT[v.players.findIndex(p => p.id === row.pid)]}">${esc(ctx.plainName(row.pid)[0])}</span><b style="flex:1">${esc(ctx.nameOf(row.pid))}</b><b style="font-size:18px">${row.points} 🂠</b></div>`).join("")}</div>`;
}
window.__bluffT = T;
