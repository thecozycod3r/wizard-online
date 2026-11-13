// Show table: stock, open pile and the round's Joker chip in the middle, players with scores and a small fanned hand,
// your 5 cards and the Drop / Draw / Show choices in the dock.
import * as E from "./engine.js";
import { startTable, esc } from "../shared/kit.js";
import { faceSvg, RANK_NAME, RANK_TXT } from "../drinks/cards.js";
import { RULES } from "./rules.js";

const V_ART = "?v=1";
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const JOKER_SVG = `<svg class="pc" viewBox="0 0 100 150" role="img" aria-label="Joker">
  <rect x="1" y="1" width="98" height="148" rx="9" fill="#fffdf8" stroke="#d9d3c6" stroke-width="1.5"/>
  <text x="10" y="20" font-size="10" font-weight="800" fill="#c21d4a" font-family="Georgia,serif" letter-spacing="1">J</text>
  <text x="10" y="31" font-size="10" font-weight="800" fill="#c21d4a" font-family="Georgia,serif">K</text>
  <path d="M28 70 Q36 40 50 62 Q64 40 72 70 Z" fill="#c21d4a"/><path d="M28 70 Q22 50 18 56 Q22 66 28 70" fill="#1f7a4a"/><path d="M72 70 Q78 50 82 56 Q78 66 72 70" fill="#1f7a4a"/>
  <circle cx="18" cy="55" r="4" fill="#e3b04b"/><circle cx="82" cy="55" r="4" fill="#e3b04b"/><circle cx="50" cy="60" r="4" fill="#e3b04b"/>
  <circle cx="50" cy="88" r="17" fill="#fde9cf" stroke="#c21d4a" stroke-width="2"/><path d="M41 92 Q50 102 59 92" fill="none" stroke="#c21d4a" stroke-width="2.5" stroke-linecap="round"/>
  <circle cx="44" cy="84" r="2.2" fill="#16161c"/><circle cx="56" cy="84" r="2.2" fill="#16161c"/>
  <text x="50" y="130" text-anchor="middle" font-size="14" font-weight="900" fill="#16161c" font-family="Georgia,serif" letter-spacing="2">JOKER</text></svg>`;
const faceOf = id => (E.isJoker(id) ? JOKER_SVG : faceSvg(E.base(id)));
const face = (id, cls = "", attrs = "") => `<div class="pcard ${cls}" ${attrs}>${faceOf(id)}</div>`;
const back = (cls = "", attrs = "") => `<div class="pcard back ${cls}" ${attrs}><img src="art/show-back.webp${V_ART}" srcset="art/show-back@2x.webp${V_ART} 2x" alt="" draggable="false"></div>`;
const rankWord = id => (E.isJoker(id) ? "Joker" : RANK_NAME(parseInt(id, 10)));
const rankPlural = id => (E.isJoker(id) ? "Jokers" : parseInt(id, 10) === 6 ? "Sixes" : `${RANK_NAME(parseInt(id, 10))}s`);
const pick = { sel: [], arm: 0, seqKey: null, endSeq: null, endAt: 0, counted: null, turnSeen: null };

const T = startTable({
  path: "show", letter: "L", engine: E, hook: "__show", title: "Show", prefix: "show-", min: E.MIN_PLAYERS, max: E.MAX_PLAYERS,
  rules: RULES, defaults: { timer: 60, target: 100, snap: "on", slow: "penalty" }, timers: [[30, "30 s"], [60, "1 min"], [120, "2 min"]], eyebrow: "Table Night · Card game",
  blurb: `Five cards, lowest total wins. Drop a card or a set, draw one, and call <b>Show</b> when you think your hand is the lowest at the table. Hit the points limit and you're out — last one standing wins. ${E.MIN_PLAYERS}–${E.MAX_PLAYERS} players.`,
  confetti: ["#e3b04b", "#2fb67a", "#c21d4a", "#fff"],
  hero: () => `<div class="fan">${["1S", "JK", "2H"].map((id, i) => `<div class="c" style="--r:${(i - 1) * 12}deg;--y:${Math.abs(i - 1) * 10}px;--d:${i * .1}s">${face(id)}</div>`).join("")}</div>`,
  welcomeFan: () => ["1H", null, "JK", null, "2S", "3C"].map(id => (id ? face(id) : back())),
  preload: [`art/show-hero@2x.webp${V_ART}`, `art/show-back@2x.webp${V_ART}`, `art/show-back.webp${V_ART}`],
  lobby: (L, host, ctx) => {
    const t = E.targetOf(L.settings), n = Math.max(L.players.length, 1), d = E.decksFor(n);
    return `<div class="row" style="justify-content:space-between"><span>Points to be out</span>${ctx.seg("target", E.TARGETS.map(x => [x, String(x)]), t, host)}</div>
      <div class="row" style="justify-content:space-between"><span class="muted" style="font-size:14px">Or any number, 20–1000</span>
        <input class="tgt" id="tgt" type="number" inputmode="numeric" min="20" max="1000" step="10" value="${t}" autocomplete="off" ${host ? "" : "disabled"} aria-label="Points to be out"></div>
      <div class="row" style="justify-content:space-between"><span>Match anytime<small class="muted" style="display:block;font-size:12px">drop a match out of turn</small></span>${ctx.seg("snap", [["on", "On"], ["off", "Off"]], L.settings.snap === "off" ? "off" : "on", host)}</div>
      <div class="row" style="justify-content:space-between${L.settings.snap === "off" ? ";opacity:.45" : ""}"><span>Too slow to match<small class="muted" style="display:block;font-size:12px">keep your card${L.settings.slow === "none" ? "" : " + draw 1"}</small></span>${ctx.seg("slow", [["penalty", "+1 card"], ["none", "No penalty"]], L.settings.slow === "none" ? "none" : "penalty", host && L.settings.snap !== "off")}</div>
      <p class="deal">${d === 1 ? "One deck + 1 Joker" : "Two decks + 2 Jokers"} with ${n} player${n > 1 ? "s" : ""} · <b>5 cards each</b> · out at <b>${t}</b></p>`;
  },
  game, scores, podium, effect, onAct, afterRender,
  onView: (v, prev, ctx) => {
    // the kit only plays effects when there was a view before, and a new game has none: the opening deal starts here, once per game
    if (!prev && v.last?.kind === "deal" && v.last.first && v.seq === 0 && pick.opened !== v.gameId) {
      pick.opened = v.gameId;
      setTimeout(() => effect(v.last, v, null, ctx), 350);   // after the first render and after the welcome screen has appeared
    }
    const sk = `${v.gameId}:${v.seq}`;   // only a real move clears the pick (presence pings re-run this with no prev)
    if (pick.seqKey !== sk) { pick.seqKey = sk; pick.sel = pick.sel.filter(c => v.hand.includes(c)); pick.arm = 0; }
    if (v.phase === "roundEnd" && pick.endSeq !== v.seq) { pick.endSeq = v.seq; pick.endAt = Date.now(); }
    const mine = v.phase === "play" && v.waiting.includes(ctx.S.me), key = `${v.gameId}:${v.seq}`;
    if (mine && prev && !prev.waiting?.includes(ctx.S.me) && pick.turnSeen !== key) {
      pick.turnSeen = key;
      setTimeout(() => ctx.showFx(`<div class="t">Your turn</div><div class="l">Drop, draw — or call Show</div>`, 1100, "turnfx"), Math.max(0, ctx.fxHold ? 0 : 450));
    }
  },
});

// the single lowest score among players still in gets the crown (none on a tie)
function leaderOf(v) {
  const act = v.players.filter(p => p.status === "in"); if (act.length < 2) return act[0]?.id ?? null;
  const min = Math.min(...act.map(p => p.score)), top = act.filter(p => p.score === min);
  return top.length === 1 ? top[0].id : null;
}
const onlineOf = (ctx, pid) => ctx.S.lobby?.players.find(p => p.id === pid)?.online !== false;
function chipsHtml(v, ctx) {
  const lead = leaderOf(v), S = ctx.S;
  return v.players.map((p, i) => {
    const gone = p.status !== "in", st = p.status === "out" ? "OUT" : p.status === "removed" ? "REMOVED" : "";
    const mini = !gone && v.phase === "play" ? `<span class="mini" aria-label="${p.cards} cards">${Array.from({ length: p.cards }, (_, k) => `<i style="--k:${k - (p.cards - 1) / 2}"></i>`).join("")}</span>` : "";
    return `<div class="chip ${v.waiting.includes(p.id) ? "turn" : ""} ${p.id === S.me ? "me" : ""} ${gone ? "gone" : ""}" data-pid="${p.id}">${p.id === lead ? ctx.CROWN : ""}
      <span class="av" style="background:${ctx.SEAT[i]}">${esc(p.name[0]?.toUpperCase())}<span class="dot ${onlineOf(ctx, p.id) ? "" : "off"}"></span></span>
      <span class="nm">${esc(p.name)}${p.id === S.me ? " <span class='muted'>(you)</span>" : ""}<span class="sub">${st ? st : mini || "&nbsp;"}</span></span>
      <span class="val" title="Score">${p.score}<small>/${v.target}</small></span>${S.bots?.includes(p.id) ? `<span class="badge bot">BOT</span>` : ""}<span class="tmr" data-tmr="${p.id}"></span></div>`;
  }).join("");
}
function middle(v, ctx) {
  if (v.phase === "gameOver") {
    const w = v.winner;
    return `<div class="table-mid"><div class="claim"><small>GAME OVER</small><b>${w ? `${esc(ctx.nameOf(w))} ${w === ctx.S.me ? "win" : "wins"}!` : "Game over"}</b><span class="cap">last one standing</span></div></div>`;
  }
  if (v.phase === "roundEnd") return roundEnd(v, ctx);
  const top = v.pile.at(-1), under = v.pile.slice(0, -1).flatMap(d => d.cards).slice(-3);
  return `<div class="table-mid">
    <div class="felt">
      <div class="stack" id="stock" aria-label="Stock, ${v.stock} cards">${Array.from({ length: Math.min(4, Math.ceil(v.stock / 12) + 1) }, (_, i) => back("", `style="--i:${i}"`)).join("")}<span class="cnt">${v.stock}</span><span class="lbl">Stock</span></div>
      <div class="openpile" id="pile">${under.map((c, i) => face(c, "under", `style="--i:${i}"`)).join("")}${top ? top.cards.map((c, i) => face(c, "top", `style="--j:${i - (top.cards.length - 1) / 2}"`)).join("") : ""}<span class="lbl">${top?.pid ? `${esc(ctx.nameOf(top.pid))} ${top.snap ? "matched ⚡" : "dropped"}` : "Open card"}</span></div>
      <div class="jok" id="jok" title="Joker rank this round">${face(v.jokerCard)}<span><small>JOKER</small><b>${RANK_TXT(v.jokerRank)}s = 0</b></span></div>
    </div></div>`;
}
function roundEnd(v, ctx) {
  const r = v.result, ids = Object.keys(r.totals);
  const rows = ids.sort((a, b) => r.totals[a] - r.totals[b]).map(pid => {
    const p = v.players.find(x => x.id === pid), cls = pid === r.caller ? (r.valid ? "good" : "bad") : r.totals[pid] === r.low ? "good" : "";
    return `<div class="rv ${cls}"><div class="who"><b>${esc(ctx.nameOf(pid))}</b>${pid === r.caller ? `<span class="badge">SHOW</span>` : ""}${r.knocked.includes(pid) ? `<span class="badge off">OUT</span>` : ""}</div>
      <div class="cards">${r.hands[pid].map((c, i) => face(c, `flip ${E.cardValue(c, r.jokerRank) === 0 ? "zero" : ""}`, `style="animation-delay:${i * .08}s"`)).join("")}</div>
      <div class="nums"><span class="tot">${r.totals[pid]}</span><span class="dl ${r.delta[pid] ? "plus" : ""}">${r.delta[pid] ? `+${r.delta[pid]}` : "0"}</span><span class="sc" data-count="${p.score - r.delta[pid]}:${p.score}">${p.score}</span></div></div>`;
  }).join("");
  const head = r.valid ? `${esc(ctx.nameOf(r.caller))} called Show — and ${r.caller === ctx.S.me ? "were" : "was"} right` : `Wrong Show by ${esc(ctx.nameOf(r.caller))} · +${E.WRONG_SHOW}`;
  return `<div class="table-mid"><div class="claim"><small>ROUND ${v.round}</small><b class="sm">${head}</b></div>
    <div class="revealall"><div class="rvh"><span></span><span></span><span>Hand · Added · Score</span></div>${rows}</div></div>`;
}
function game(ctx) {
  const v = ctx.V();
  return `<div id="table">${ctx.topBar(`<span class="rnd"><small>ROUND</small>${v.round}</span><span class="rnd"><small>OUT AT</small>${v.target}</span>`)}
    <div class="scroll">${middle(v, ctx)}<div class="chips">${chipsHtml(v, ctx)}</div></div>${dock(v, ctx)}</div>`;
}
function dock(v, ctx) {
  const S = ctx.S, mine = ctx.myTurn(), meP = v.players[v.me], n = pick.sel.length;
  let status, actions = "";
  if (v.phase === "gameOver") { status = v.winner ? `${esc(ctx.nameOf(v.winner))} ${v.winner === S.me ? "are" : "is"} the last one standing!` : "Game over"; actions = `<button class="btn big" data-act="over">Results</button>`; }
  else if (v.phase === "roundEnd") {
    const left = Math.max(0, Math.ceil((E.DEAL_WAIT - (Date.now() - pick.endAt)) / 1000));
    status = ctx.room.isHost ? "Deal when everyone has seen the hands" : `Waiting for the host to deal · auto in <span id="dealin">${left}</span>s`;
    if (ctx.room.isHost) actions = `<button class="btn big" data-act="deal">Deal next round <span class="muted" id="dealin2">${left}s</span></button>`;
  } else if (meP?.status !== "in") status = meP?.status === "out" ? `You're out at ${meP.score} — watching the rest` : "You were removed for missing turns — watching";
  else if (!mine) {
    // out of turn: you may drop a match on the pile; the first one in wins
    const sel = pick.sel, ok = n && snapOk(v, ctx) && sel.every(c => E.rankKey(c) === E.rankKey(v.top)) && n < v.hand.length;
    const can = snapOk(v, ctx) ? snapCards(v) : [];
    status = n ? (ok ? `Match! Drop ${n === 1 ? "it" : "them"} before anyone else` : sel.length >= v.hand.length ? "Keep at least one card" : "Out of turn, you can only drop a match")
      : can.length ? `${esc(ctx.nameOf(v.turn))}'s turn · <b class="mtl">you can match the ${rankWord(v.top)}!</b>` : `${esc(ctx.nameOf(v.turn))}'s turn`;
    if (ok) actions = `<button class="btn snap" data-act="snap">⚡ Match drop</button>`;
  }
  else {
    const top = v.top, rk = n ? E.rankKey(pick.sel[0]) : null, match = n && top && E.rankKey(top) === rk && n < v.hand.length && v.canMatch !== false;
    status = n ? (match ? `Match! Drop ${n === 1 ? "it" : "them"} — no draw this turn` : `Drop ${n > 1 ? `${n} ${rankPlural(pick.sel[0])}` : `your ${rankWord(pick.sel[0])}`}, then draw`) : "Pick a card (or a set) to drop";
    const armed = Date.now() - pick.arm < 4000;
    actions = (match ? `<button class="btn" data-act="drop" data-draw="none">Drop · match</button>`
      : `<button class="btn" data-act="drop" data-draw="stock" ${n ? "" : "disabled"}>Drop + draw stock</button>
         <button class="btn ghost" data-act="drop" data-draw="pile" ${n && top ? "" : "disabled"}>Drop + take ${top ? `<span class="mc">${esc(RANK_TXT(E.rankNum(top)) || "")}${E.isJoker(top) ? "🃏" : ""}</span>` : "pile"}</button>`)
      + `<button class="btn show ${armed ? "armed" : ""}" data-act="show">${armed ? `Tap again · Show ${v.total}` : "Show"}</button>`;
  }
  const hand = v.hand.slice().sort((a, b) => E.cardValue(a, v.jokerRank) - E.cardValue(b, v.jokerRank) || E.rankNum(a) - E.rankNum(b));
  const can = !mine && snapOk(v, ctx) ? snapCards(v) : [];
  const canPick = v.phase === "play" && meP?.status === "in" && (mine || can.length > 0);
  const cardBtn = c => `<button class="hc ${pick.sel.includes(c) ? "on" : ""} ${can.includes(c) ? "mt" : ""} ${E.cardValue(c, v.jokerRank) === 0 ? "zero" : ""}" data-act="card" data-card="${c}" ${canPick ? "" : "disabled"}>${face(c)}</button>`;
  const handHtml = meP?.status === "in" && v.phase === "play" ? `<div class="hand ${canPick ? "pickable" : ""}" id="myhand" style="--n:${Math.max(5, hand.length)}">${hand.map(cardBtn).join("")}</div>` : "";
  const bar = mine ? `<div class="tbar"><i id="tbar"></i></div>` : "";
  return `<div class="dock ${mine ? "mine" : ""}">${bar}<div class="dockhead"><span class="status ${mine ? "you" : ""}">${status}</span>${handHtml ? `<span class="muted handn">Your total <b>${v.total}</b></span>` : ""}</div>${actions ? `<div class="actions">${actions}</div>` : ""}${handHtml}</div>`;
}
// can I match the pile out of turn right now? (someone else's turn, the drop isn't matched yet and isn't mine)
const snapOk = (v, ctx) => v.phase === "play" && v.rules?.snap !== false && !!v.top && v.canMatch !== false && v.dropBy !== ctx.S.me && v.turn !== ctx.S.me && v.players[v.me]?.status === "in";
// my cards that match the top of the pile, as long as I'd keep one
function snapCards(v) { const m = v.hand.filter(c => E.rankKey(c) === E.rankKey(v.top)); return m.length && m.length < v.hand.length ? m : m.slice(0, v.hand.length - 1); }
function onAct(a, el, ctx) {
  const v = ctx.V();
  if (a === "card") {
    const c = el.dataset.card, i = pick.sel.indexOf(c);
    if (i >= 0) pick.sel.splice(i, 1);
    else if (pick.sel.length && E.rankKey(pick.sel[0]) !== E.rankKey(c)) pick.sel = [c];   // a different rank starts a new pick
    else pick.sel.push(c);
    pick.arm = 0; ctx.render(); return true;
  }
  if (a === "drop") {
    if (!pick.sel.length) return true;
    const act = { type: "turn", cards: pick.sel.slice() };
    if (el.dataset.draw !== "none") act.draw = el.dataset.draw;
    else act.draw = "stock";   // the engine skips the draw on a match anyway
    pick.sel = []; pick.arm = 0; ctx.room.act(act); return true;
  }
  if (a === "snap") {
    if (!pick.sel.length) return true;
    ctx.room.act({ type: "snap", cards: pick.sel.slice(), drop: v.drop }); pick.sel = []; ctx.render(); return true;
  }
  if (a === "show") {
    if (Date.now() - pick.arm < 4000) { pick.arm = 0; pick.sel = []; ctx.room.act({ type: "show" }); return true; }
    pick.arm = Date.now(); ctx.render(); setTimeout(() => ctx.render(), 4100); return true;
  }
  if (a === "deal") { if (v?.phase === "roundEnd") ctx.room.act({ type: "deal" }); return true; }
  return undefined;
}

// ---------------------------------------------------------------- effects
const rect = (ctx, sel) => ctx.rectOf(sel);
const chipR = (ctx, pid) => (pid === ctx.S.me ? rect(ctx, "#myhand") || rect(ctx, `.chip[data-pid="${pid}"]`) : rect(ctx, `.chip[data-pid="${pid}"]`));
const SLOW = 1.3;   // everything runs 30% slower than the first cut
function packs(count) {
  if (still()) return 0;
  const box = document.createElement("div"); box.className = "packfx";
  box.innerHTML = Array.from({ length: count }, (_, i) => `<div class="pk" style="--i:${i - (count - 1) / 2}"><div class="seal"></div>${Array.from({ length: 7 }, (_, k) => `<div class="pf" style="--k:${k - 3}">${back()}</div>`).join("")}</div>`).join("");
  document.body.append(box);
  setTimeout(() => box.classList.add("open"), 700 * SLOW);
  setTimeout(() => box.classList.add("riffle"), 1300 * SLOW);
  setTimeout(() => box.classList.add("gone"), 2100 * SLOW);
  setTimeout(() => box.remove(), 2500 * SLOW);
  return 2200 * SLOW;
}
function effect(last, v, prev, ctx) {
  const who = p => esc(ctx.nameOf(p));
  if (last.kind === "deal" && last.first && document.querySelector(".fx-welcome:not(.out)") && !(effect.waited > 25)) {
    // the first deal waits for the welcome screen to close, so the packs and the deal are seen
    effect.waited = (effect.waited || 0) + 1; setTimeout(() => effect(last, v, prev, ctx), 300); return;
  }
  effect.waited = 0;
  if (last.kind === "deal") {
    let t0 = 0;
    if (last.first) t0 = packs(last.decks);
    else if (prev && !still()) {   // sweep everything back to the middle first
      for (const p of v.players) if (p.status === "in") for (let k = 0; k < 3; k++) ctx.fly(back(), chipR(ctx, p.id), rect(ctx, "#stock") || rect(ctx, ".table-mid"), { w: 30, h: 45, delay: k * 60, rot: 12 });
      t0 = 700 * SLOW;
    }
    setTimeout(() => {
      const act = v.players.filter(p => p.status === "in");
      act.forEach((p, i) => { for (let k = 0; k < E.HAND; k++) ctx.fly(back(), rect(ctx, "#stock"), chipR(ctx, p.id), { w: 34, h: 51, delay: (k * act.length + i) * 70 * SLOW, rot: (k - 2) * 6 }); });
      const done = (E.HAND * act.length) * 70 * SLOW + 400;
      ctx.flash("#pile", "pop", done); ctx.flash("#jok", "pop", done + 350 * SLOW);
      ctx.tag(rect(ctx, "#jok"), `${RANK_TXT(v.jokerRank)}s are 0`, "good", done + 450 * SLOW);
      if (last.first) setTimeout(() => ctx.burst(["#e3b04b", "#fff"], innerWidth / 2, innerHeight * .35, 50), done);
    }, t0);
    if (!last.first) ctx.showFx(`<div class="t">Round ${last.round}</div><div class="l">Shuffled and dealt · ${last.players} players</div>`, 1300 * SLOW);
  }
  if (last.kind === "turn") {
    const from = chipR(ctx, last.pid), pileR = rect(ctx, "#pile");
    last.cards.forEach((c, i) => ctx.fly(face(c), from, pileR, { w: 46, h: 69, delay: i * 90, rot: (i - 1) * 8 }));
    if (last.draw === "stock") ctx.fly(back(), rect(ctx, "#stock"), from, { w: 38, h: 57, delay: 380 * SLOW });
    if (last.draw === "pile" && last.took) ctx.fly(face(last.took), pileR, from, { w: 38, h: 57, delay: 380 * SLOW });
    if (last.match) { ctx.flash("#pile", "ring", 420); ctx.tag(pileR, "Match!", "good", 450); }
    if (last.auto) ctx.tag(rect(ctx, `.chip[data-pid="${last.pid}"]`), "Time's up", "bad", 150);
    if (last.removed) ctx.showFx(`<div class="t">${who(last.removed)} removed</div><div class="l">Two missed turns in a row · their cards went back into the stock</div>`, 2200, "bad");
    if (last.reshuffled) ctx.tag(rect(ctx, "#stock"), "Reshuffled", "", 500);
  }
  if (last.kind === "snap") {
    const from = chipR(ctx, last.pid), pileR = rect(ctx, "#pile");
    last.cards.forEach((c, i) => ctx.fly(face(c), from, pileR, { w: 46, h: 69, delay: i * 70, rot: (i - 1) * 10 }));
    ctx.flash("#pile", "ring", 300);
    ctx.tag(pileR, last.pid === ctx.S.me ? "You matched first!" : `${who(last.pid)} matched!`, "good", 330);
  }
  if (last.kind === "penalty") {
    const to = chipR(ctx, last.pid);
    if (last.got) ctx.fly(back(), rect(ctx, "#stock"), to, { w: 38, h: 57, delay: 120 });
    ctx.tag(rect(ctx, `.chip[data-pid="${last.pid}"]`) || to, last.pid === ctx.S.me ? "Too slow! +1 card" : `${who(last.pid)} too slow +1`, "bad", 200);
    if (last.pid === ctx.S.me) ctx.showFx(`<div class="t">Too slow!</div><div class="l">${who(last.by)} matched first · penalty card</div>`, 1400, "bad");
  }
  if (last.kind === "removed") ctx.showFx(`<div class="t">${who(last.pid)} removed</div><div class="l">Disconnected for over a minute · their cards went back into the stock</div>`, 2200, "bad");
  if (last.kind === "show") {
    const r = v.result;
    if (last.valid) {
      ctx.showFx(`<div class="t">Show!</div><div class="l">${who(last.caller)} ${last.caller === ctx.S.me ? "have" : "has"} the lowest hand · ${r?.low ?? ""}</div>`, 2000 * SLOW, "good");
      setTimeout(() => ctx.burst(), 300);
    } else {
      ctx.showFx(`<div class="t">Wrong Show!</div><div class="l">${who(last.caller)} take${last.caller === ctx.S.me ? "" : "s"} +${E.WRONG_SHOW}</div>`, 2000 * SLOW, "bad boom");
    }
    for (const p of last.knocked || []) ctx.showFx(`<div class="t">${who(p)} ${p === ctx.S.me ? "are" : "is"} out</div><div class="l">Reached ${v.target} points</div>`, 1500, "bad");
  }
}
// scores count up once per round
function afterRender(ctx) {
  const v = ctx.V();
  const bar = document.getElementById("tbar");
  if (bar) tickBar(ctx);
  if (!v || v.phase !== "roundEnd" || pick.counted === `${v.gameId}:${v.seq}`) return;
  pick.counted = `${v.gameId}:${v.seq}`;
  if (still()) return;
  for (const el of document.querySelectorAll("[data-count]")) {
    const [a, b] = el.dataset.count.split(":").map(Number); if (a === b) continue;
    const t0 = performance.now(), dur = 900 * SLOW;
    const step = now => { const k = Math.min(1, (now - t0 - 600) / dur); const cur = document.querySelector(`[data-count="${el.dataset.count}"]`) || el; cur.textContent = Math.round(a + (b - a) * Math.max(0, k)); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
}
// the turn clock as a shrinking bar; between rounds the deal countdown
function tickBar(ctx) {
  const c = ctx.room.clock(), bar = document.getElementById("tbar");
  if (bar) {
    const k = c && c.total ? Math.max(0, Math.min(1, c.left / c.total)) : 0;
    bar.style.width = `${k * 100}%`;
    const sec = c ? Math.ceil(c.left / 1000) : 0;
    bar.classList.toggle("low", sec <= 10); bar.parentElement.classList.toggle("tick", sec <= 5 && sec > 0);
  }
  const left = Math.max(0, Math.ceil((E.DEAL_WAIT - (Date.now() - pick.endAt)) / 1000));
  const d1 = document.getElementById("dealin"), d2 = document.getElementById("dealin2");
  if (d1) d1.textContent = left; if (d2) d2.textContent = `${left}s`;
}
setInterval(() => tickBar(T), 250);
document.addEventListener("change", e => {
  if (e.target.id !== "tgt") return;
  const t = Math.round(+e.target.value);
  if (t >= 20 && t <= 1000) T.room.settings({ target: t }); else { T.toast("Pick a number from 20 to 1000"); T.render(); }
});

function scores(ctx) {
  const v = ctx.V(), rounds = v.history;
  return `<p class="muted" style="margin-top:0">Out at <b>${v.target}</b>. Lowest score is leading.</p><div class="tbl"><table><tr><th>Player</th>${rounds.map(h => `<th>R${h.round}</th>`).join("")}<th>Total</th></tr>
    ${v.players.map(p => `<tr><td>${esc(ctx.nameOf(p.id))}${p.status !== "in" ? ` <span class="badge off">${p.status === "out" ? "OUT" : "REMOVED"}</span>` : ""}</td>${rounds.map(h => `<td>${h.delta[p.id] === undefined ? "–" : h.caller === p.id ? `<b>${h.delta[p.id]}${h.valid ? "" : "!"}</b>` : h.delta[p.id]}</td>`).join("")}<td><b>${p.score}</b></td></tr>`).join("")}</table></div>
    <p class="muted" style="font-size:13px">Bold = called Show that round · ! = wrong Show</p>`;
}
function podium(ctx) {
  const v = ctx.V(), r = v.result;
  return `<p style="margin-top:0">🏆 <b>${esc(ctx.nameOf(v.winner))}</b> ${v.winner === ctx.S.me ? "are" : "is"} the last one standing after ${v.round} round${v.round === 1 ? "" : "s"}.</p>
    <div class="hist">${r.rows.map((row, i) => `<div class="h"><b class="pl">${i + 1}</b><span class="av" style="background:${ctx.SEAT[v.players.findIndex(p => p.id === row.pid)]}">${esc(ctx.plainName(row.pid)[0])}</span><b style="flex:1">${esc(ctx.nameOf(row.pid))}${row.status === "removed" ? ` <span class="muted" style="font-size:13px">removed</span>` : ""}</b><b style="font-size:18px">${row.points}</b></div>`).join("")}</div>`;
}
window.__showT = T;
