// Spyfall table: your secret card (tap to peek), the round clock, who's asking, the location list, and the accuse / vote / guess moves.
import * as E from "./engine.js";
import { startTable, esc } from "../shared/kit.js";
import { LOCATIONS, LOC } from "./locations.js";
import { RULES } from "./rules.js";

const ART = n => `art/spy-${n}@2x.webp?v=1`;
const ui = { peek: false, crossed: new Set(), guess: null, pick: null, round: 0, gameId: null, suspect: null, remaining: false, prompt: 0 };
let peekTimer;
const PROMPTS = ["What would you wear here?", "What is the first thing you would do here?", "What sound would you expect to hear?", "Would you come here alone?", "What would you bring with you?", "What would make you leave early?"];
function hideSecret() { clearTimeout(peekTimer); if (ui.peek) { ui.peek = false; T.render(); } }
document.addEventListener("visibilitychange", () => { if (document.hidden) hideSecret(); });
window.addEventListener("blur", hideSecret);
const T = startTable({
  path: "spyfall", letter: "Y", engine: E, hook: "__spy", title: "Spyfall", prefix: "spy-", min: E.MIN_PLAYERS, max: E.MAX_PLAYERS,
  defaults: { rounds: 5, mins: 6, timer: 30 },
  rules: RULES, eyebrow: "Table Night · Hidden roles · 3–10 players",
  blurb: "Everyone's at the same place — a casino, a submarine, a wedding — except the spy, who has no idea. Ask each other sharp questions, give answers that prove you belong, and unmask the spy before they work out where you are.",
  confetti: ["#ffb347", "#3dd6c6", "#ffffff", "#ff5d73"],
  hero: () => `<div class="fan">${[["spy", "spy"], ["back", "back"], ["loc", "casino"]].map(([k, x], i) => `<div class="c" style="--r:${(i - 1) * 12}deg;--y:${Math.abs(i - 1) * 10}px;--d:${i * .1}s">${k === "loc" ? locCard(x) : `<div class="sc"><img src="${ART(x)}" alt=""></div>`}</div>`).join("")}</div>`,
  welcomeFan: () => ["airplane", "casino", "pirate", "submarine", "zoo", "wedding"].map(l => locCard(l)),
  preload: ["spy", "back", "hero"].map(ART),
  timers: [[20, "20 s"], [30, "30 s"], [60, "1 min"]],
  lobby: (L, host, ctx) => `<div class="row" style="justify-content:space-between"><span>Rounds</span>${ctx.seg("rounds", [[3, "3"], [5, "5"], [8, "8"]], L.settings.rounds || 5, host)}</div>
    <div class="row" style="justify-content:space-between"><span>Round length</span>${ctx.seg("mins", [[4, "4 min"], [6, "6 min"], [8, "8 min"]], L.settings.mins || 6, host)}</div>
    <p class="muted" style="margin:0;font-size:14px">The turn timer below is for votes and accusations. Play in the same room or on a call — the questions are spoken out loud.</p>`,
  game, scores, podium, effect, onAct,
  onView: (v, prev) => {
    if (v.round !== ui.round || v.gameId !== ui.gameId) {
      clearTimeout(peekTimer); Object.assign(ui, { round: v.round, gameId: v.gameId, peek: false, crossed: new Set(), guess: null, pick: null, suspect: null, remaining: false, prompt: 0 });
    }
    if (prev && v.phase !== prev.phase) { clearTimeout(peekTimer); ui.peek = false; ui.pick = null; ui.suspect = null; }
  },
});

function locCard(id) { const l = LOC[id]; return `<div class="sc loc"><img src="${ART("back")}" alt=""><span class="li">${l.icon}</span><span class="ln">${esc(l.name)}</span></div>`; }
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const leftOf = v => (v.phase === "play" ? v.deadline - Date.now() : v.phase === "vote" && !v.vote?.final ? v.left ?? 0 : 0);
setInterval(() => { const v = T.V(); const el = document.querySelector(".sclock b"); if (v && el) { const l = leftOf(v); el.textContent = mmss(l); el.parentElement.classList.toggle("low", v.phase === "play" && l < 60000); } }, 250);

function secret(v) {   // your card lies face down in the middle of the table — only a tap turns it over, and only on your phone
  if (!v.you) return `<div class="secret watch"><span><b>Observer</b><small>You're watching this round</small></span></div>`;
  if (!ui.peek) return `<button class="secret closed" data-act="peek"><img src="${ART("back")}" alt=""><span><em>Top secret</em><b>Your card</b><small>Tap to reveal for 8 seconds</small></span></button>`;
  if (v.you.spy) return `<button class="secret open spy" data-act="peek"><img src="${ART("spy")}" alt=""><span><em>Clearance: none</em><b>You are the spy</b><small>Blend in. Find the location. Tap to hide.</small></span></button>`;
  const l = LOC[v.you.loc];
  return `<button class="secret open" data-act="peek"><span><em>Location</em><i>${l.icon}</i><b>${esc(l.name)}</b><small>Your role: <u>${esc(v.you.role)}</u></small><small>Tap to hide · auto-hides in 8s</small></span></button>`;
}
function agent(v, ctx, p, i, ys) {
  const { S } = ctx, me = p.id === S.me, n = v.players.length, mi = Math.max(0, v.me), ang = 90 + ((i - mi + n) % n) * 360 / n, o = v.outcome;
  const asking = v.asker === p.id && v.phase === "play", sus = v.vote?.suspect === p.id;
  const vote = v.vote && !sus && p.id in v.vote.votes ? `<span class="stamp ${v.vote.votes[p.id] ? "y" : "n"}">${v.vote.votes[p.id] ? "✓" : "✗"}</span>` : "";
  const open = (v.phase === "roundOver" || v.phase === "gameOver") && o;   // roles only once the round's cards are turned over
  const role = open ? (o.spy === p.id ? `<span class="role spy">SPY</span>` : o.roles[p.id] ? `<span class="role">${esc(o.roles[p.id])}</span>` : "") : "";
  return `<div class="chip agent ${asking ? "turn" : ""} ${me ? "me" : ""} ${sus ? "aim" : ""} ${open && o.spy === p.id ? "wasspy" : ""} ${p.name.length > 8 ? "long" : ""}" data-pid="${p.id}" style="--a:${ang}deg;--y:${ys(ang).toFixed(3)}">
      <span class="photo" style="--c:${ctx.SEAT[i]}"><span class="av"></span><span class="ini">${esc(p.name[0]?.toUpperCase())}</span>${asking ? `<span class="mic">🎤</span>` : ""}${sus ? `<span class="sus">SUSPECT</span>` : ""}${vote}</span>
      <span class="nm"><span class="pn">${esc(p.name)}</span><span class="sub">${p.score} pt${p.score === 1 ? "" : "s"}${v.stopped.includes(p.id) && v.phase === "play" ? " · ⏸ used" : ""}</span></span>${role}
      <span class="val">${asking ? "🎤" : ""}</span>
      ${S.bots?.includes(p.id) ? `<span class="badge bot">BOT</span>` : ""}<span class="tmr" data-tmr="${p.id}"></span></div>`;
}
function game(ctx) {
  const v = ctx.V(), { S } = ctx, me = v.players[v.me], n = v.players.length;
  const sin = a => Math.sin(a * Math.PI / 180), up = Math.max(...v.players.map((_, j) => -sin(90 + j * 360 / n))), ys = a => (sin(a) < 0 && up > 0 ? sin(a) / up : sin(a));
  const agents = v.players.map((p, i) => agent(v, ctx, p, i, ys)).join("");
  const spyMe = v.you?.spy, over = v.phase === "roundOver" || v.phase === "gameOver";
  const locs = `<div class="locs ${spyMe ? "spyview" : ""}">${LOCATIONS.filter(l => !ui.remaining || !ui.crossed.has(l.id)).map(l => `<button aria-pressed="${ui.crossed.has(l.id)}" class="lc ${ui.crossed.has(l.id) ? "x" : ""} ${!spyMe && v.you?.loc === l.id && ui.peek ? "here" : ""}" data-act="cross" data-l="${l.id}"><i>${l.icon}</i>${esc(l.name)}</button>`).join("")}</div>`;
  const centre = over ? caseShut(v, ctx) : secret(v);
  const briefing = v.phase === "play" ? `<section class="mission"><div><span class="eyebrow">Question on the table</span><h2>${v.asker === S.me ? "Your move. Stay subtle." : `${esc(ctx.plainName(v.asker))} is asking.`}</h2><p>Ask out loud. Let them answer, then pass the question to them. ${v.prevAsker ? "No asking straight back." : "Don't name the location."}</p></div><div class="prompt"><small>Need an opener?</small><p>“${PROMPTS[ui.prompt]}”</p><button data-act="prompt-next">Another question</button></div></section>` : "";
  return `<div id="table">${ctx.topBar(`<span class="rnd"><small>ROUND</small>${v.round}/${v.rounds}</span><span class="sclock"><small>${v.phase === "play" ? "CLOCK" : v.phase === "vote" && !v.vote?.final ? "STOPPED" : "TIME"}</small><b>${mmss(leftOf(v))}</b></span>`)}
    <div class="scroll">${over ? reveal(v, ctx) : ""}${briefing}<div class="room n${n}"><div class="desk"><div class="lamp"></div><div class="desk-in">${centre}</div></div><div class="chips">${agents}</div></div>
      <section class="dossier"><div class="notebook-head"><div><h2>Location notebook</h2><p>${LOCATIONS.length - ui.crossed.size} possible · your marks stay private</p></div><button data-act="reset-locations" ${ui.crossed.size ? "" : "disabled"}>Reset</button></div><div class="notebook-tools"><button data-act="filter-locations" aria-pressed="${ui.remaining}">${ui.remaining ? "Show all locations" : "Hide ruled-out locations"}</button><span>Tap a place to rule it out</span></div>${locs}${ui.remaining && ui.crossed.size === LOCATIONS.length ? `<p class="empty-note">All locations ruled out. Reset your notebook to reconsider.</p>` : ""}</section></div>${dock(v, ctx, me)}</div>`;
}
function caseShut(v, ctx) {   // after the round: the location card lies face up in the middle
  const o = v.outcome; if (!o) return "";
  const l = LOC[o.loc];
  return `<div class="secret open shut"><span><em>It was</em><i>${l.icon}</i><b>${esc(l.name)}</b><small>Spy: <u>${esc(ctx.plainName(o.spy))}</u></small></span></div>`;
}
function reveal(v, ctx) {
  const o = v.outcome; if (!o) return "";
  const l = LOC[o.loc], spy = esc(ctx.nameOf(o.spy));
  const were = o.spy === ctx.S.me ? "were" : "was";
  const line = o.how === "caught" ? `${spy} ${were} caught!`
    : o.how === "framed" ? `Wrong person! ${esc(ctx.nameOf(o.suspect))} ${o.suspect === ctx.S.me ? "weren't" : "wasn't"} the spy — ${spy} ${were}.`
    : o.how === "nobody" ? `Nobody was convicted — ${spy} ${o.spy === ctx.S.me ? "get" : "gets"} away.`
    : o.winner === "spy" ? `${spy} worked out the location!` : `${spy} guessed ${esc(LOC[o.guess]?.name || "")} — wrong!`;
  const pts = Object.entries(o.gain).map(([p, n]) => `${esc(ctx.nameOf(p))} +${n}`).join(" · ");
  return `<div class="reveal-r ${o.winner}"><span class="verdict">${o.winner === "spy" ? "Spy escaped" : "Spy caught"}</span><img src="${ART(o.winner === "spy" ? "spy" : "back")}" alt=""><div><div class="eyebrow">${o.winner === "spy" ? "The spy wins" : "The players win"}</div>
    <h2>${l.icon} ${esc(l.name)}</h2><p>${line}</p><p class="muted">${pts}</p>
    <details><summary>Everyone's roles</summary>${Object.entries(o.roles).map(([p, r]) => `${esc(ctx.nameOf(p))}: ${esc(r)}`).join(" · ")}</details></div></div>`;
}
function dock(v, ctx, me) {
  const { S } = ctx, mine = ctx.myTurn(), timer = mine ? ` <span class="tmr big" data-tmr="${S.me}"></span>` : "";
  let status = "", actions = "";
  const others = v.players.filter(p => p.id !== S.me);
  const pickBtns = (act, list) => `<div class="targets ${act}">${list.map(p => `<button class="tgt" data-act="${act}" data-t="${p.id}"><span class="av" style="background:${ctx.SEAT[v.players.indexOf(p)]}">${esc(p.name[0]?.toUpperCase())}</span><span class="tn">${esc(p.name)}</span></button>`).join("")}${act === "accuse" && v.phase === "play" ? `<button class="btn ghost small" data-act="unpick">Back</button>` : ""}</div>`;
  if (ui.suspect && (v.phase === "play" || (v.phase === "final" && mine))) {
    status = `Accuse ${esc(ctx.plainName(ui.suspect))}?`;
    actions = `<div class="confirm-accuse"><p>${v.phase === "play" ? "This uses your one clock stop this round. " : ""}Everyone except the suspect must agree. Convict an innocent player and the spy wins.</p><div class="opts"><button class="btn reject" data-act="accuse-confirm">Confirm accusation</button><button class="btn ghost" data-act="accuse-cancel">Go back</button></div></div>`;
  } else if (v.phase === "play") {
    if (ui.pick === "accuse") { status = "Stop the clock — who's the spy?"; actions = pickBtns("accuse", others); }
    else if (ui.pick === "guess") {
      status = ui.guess ? `Guess ${esc(LOC[ui.guess].name)}? You can't take it back.` : "Where are you? Tap a location";
      actions = `<div class="locs pick">${LOCATIONS.map(l => `<button class="lc ${ui.crossed.has(l.id) ? "ruled-out" : ""} ${ui.guess === l.id ? "here" : ""}" data-act="guesspick" data-l="${l.id}"><i>${l.icon}</i>${esc(l.name)}</button>`).join("")}</div>
        <div class="row" style="justify-content:center;width:100%"><button class="btn" data-act="guessgo" ${ui.guess ? "" : "disabled"}>Reveal & guess</button><button class="btn ghost small" data-act="unpick">Back</button></div>`;
    } else {
      const asking = v.asker === S.me;
      status = asking ? "Ask out loud, hear their answer, then pass to them" : `${esc(ctx.nameOf(v.asker))} ${v.asker === S.me ? "are" : "is"} asking a question`;
      const askable = others.filter(p => p.id !== v.prevAsker || v.players.length <= 2);
      actions = `${asking ? pickBtns("ask", askable) : ""}<div class="row moves">${v.stopped.includes(S.me) ? `<span class="muted" style="font-size:13px">You've used your clock stop this round</span>` : `<button class="btn reject stampbtn" data-act="accuse-open">⏸ Stop the clock & accuse</button>`}${v.you?.spy ? `<button class="btn guessbtn" data-act="guess-open">I know where we are!</button>` : ""}</div>`;
    }
  } else if (v.phase === "vote") {
    const by = esc(ctx.nameOf(v.vote.by)), sus = v.vote.suspect === S.me ? "you" : esc(ctx.nameOf(v.vote.suspect));
    status = `${by} ${v.vote.by === S.me ? "accuse" : "accuses"} ${sus} of being the spy${v.vote.final ? "" : " · clock stopped"}`;
    if (mine) actions = `<div class="opts"><button class="btn approve" data-act="vote" data-y="1">Yes, it's ${sus === "you" ? "me" : sus}</button><button class="btn reject" data-act="vote" data-y="0">No</button></div>`;
    else if (v.vote.suspect === S.me) actions = `<p class="muted" style="margin:0">Plead your case — everyone else votes. One "no" and you're safe.</p>`;
    else actions = `<p class="muted" style="margin:0">Waiting for ${v.waiting.map(p => esc(ctx.plainName(p))).join(", ")}…</p>`;
  } else if (v.phase === "final") {
    status = mine ? "Time's up! Accuse someone — everyone else must agree" : `Time's up — ${esc(ctx.nameOf(v.waiting[0]))} ${v.waiting[0] === S.me ? "accuse" : "accuses"} next`;
    if (mine) actions = pickBtns("accuse", others);
  } else if (v.phase === "roundOver") {
    status = v.round >= v.rounds ? "Last round done — final scores next" : `Round ${v.round + 1} starts in a moment`;
    actions = `<button class="btn" data-act="next">${v.round >= v.rounds ? "See the results" : "Next round now"}</button>`;
  } else { status = "Game over"; actions = `<button class="btn big" data-act="over">Results</button>`; }
  return `<div class="dock ${mine || (v.phase === "play" && v.asker === S.me) ? "mine" : ""}"><div class="dockhead"><span class="status ${mine ? "you" : ""}">${status}${timer}</span><span class="pts">${me ? `${me.score} pt${me.score === 1 ? "" : "s"}` : ""}</span></div>${actions ? `<div class="actions">${actions}</div>` : ""}</div>`;
}
function onAct(a, el, ctx) {
  if (a === "peek") { clearTimeout(peekTimer); ui.peek = !ui.peek; if (ui.peek) peekTimer = setTimeout(hideSecret, 8000); ctx.render(); return true; }
  if (a === "prompt-next") { ui.prompt = (ui.prompt + 1) % PROMPTS.length; ctx.render(); return true; }
  if (a === "filter-locations") { ui.remaining = !ui.remaining; ctx.render(); return true; }
  if (a === "reset-locations") { ui.crossed.clear(); ctx.render(); return true; }
  if (a === "accuse-cancel") { ui.suspect = null; ctx.render(); return true; }
  if (a === "accuse-confirm") { const target = ui.suspect; if (!target) return true; ui.suspect = null; ui.pick = null; ctx.room.act({ type: "accuse", target }); return true; }
  if (a === "cross") { const l = el.dataset.l; ui.crossed.has(l) ? ui.crossed.delete(l) : ui.crossed.add(l); ctx.render(); return true; }
  if (a === "ask") { ctx.room.act({ type: "ask", target: el.dataset.t }); return true; }
  if (a === "accuse-open") { ui.pick = "accuse"; ctx.render(); return true; }
  if (a === "guess-open") { ui.pick = "guess"; ui.guess = null; ctx.render(); return true; }
  if (a === "unpick") { ui.pick = null; ctx.render(); return true; }
  if (a === "accuse") { ui.suspect = el.dataset.t; ctx.render(); return true; }
  if (a === "guesspick") { ui.guess = el.dataset.l; ctx.render(); return true; }
  if (a === "guessgo") { const loc = ui.guess; ui.pick = null; ui.guess = null; ctx.room.act({ type: "guess", loc }); return true; }
  if (a === "vote") { el.parentElement.classList.add("sent"); ctx.room.act({ type: "vote", yes: el.dataset.y === "1" }); return true; }
  if (a === "next") { ctx.room.act({ type: "next" }); return true; }
  return undefined;
}
function effect(last, v, prev, ctx) {
  const n = p => esc(ctx.nameOf(p)), chip = p => ctx.rectOf(`.chip[data-pid="${p}"]`);
  if (last.kind === "ask") ctx.fly("🎤", chip(last.pid), chip(last.target), { w: 30 });
  if (last.kind === "accuse") ctx.showFx(`<div class="t">${last.final ? "J'accuse!" : "⏸ Clock stopped!"}</div><div class="l">${n(last.pid)} ${last.pid === ctx.S.me ? "accuse" : "accuses"} ${last.target === ctx.S.me ? "you" : n(last.target)}</div>`, 1800, "bad");
  if (last.kind === "vote" && last.failed) ctx.showFx(`<div class="t">Not unanimous</div><div class="l">${last.suspect === ctx.S.me ? "You're" : `${n(last.suspect)} is`} off the hook${v.phase === "play" ? " — the clock runs again" : ""}</div>`, 1600);
  if (last.kind === "timeup") ctx.showFx(`<div class="t">⏰ Time's up!</div><div class="l">Accuse in turn — everyone else must agree</div>`, 2200, "boom");
  if (last.kind === "roundOver") {
    const o = last.outcome, l = LOC[o.loc];
    ctx.showFx(`<div class="big"><img src="${ART(o.winner === "spy" ? "spy" : "back")}" alt=""></div><div class="t">${o.winner === "spy" ? "The spy wins" : "Spy unmasked!"}</div><div class="l">${n(o.spy)} ${o.spy === ctx.S.me ? "were" : "was"} the spy · ${l.icon} ${esc(l.name)}</div>`, 2600, o.winner === "spy" ? "bad" : "good");
    if (o.winner !== "spy") ctx.burst();
  }
  if (last.kind === "round") ctx.showFx(`<div class="t">Round ${last.round}</div><div class="l">New place, new spy — tap your card to peek</div>`, 1800);
}
function scores(ctx) {
  const v = ctx.V();
  return `<div class="tbl"><table><tr><th>Player</th><th>Points</th></tr>${v.players.slice().sort((a, b) => b.score - a.score).map(p => `<tr><td>${esc(ctx.nameOf(p.id))}</td><td><b>${p.score}</b></td></tr>`).join("")}</table></div>
    ${v.history.length ? `<div class="hist">${v.history.map(h => `<div class="h"><b style="width:24px">${h.round}</b><span style="flex:1">${LOC[h.loc].icon} ${esc(LOC[h.loc].name)}</span><span class="muted">${esc(ctx.plainName(h.spy))} · ${h.winner === "spy" ? "spy won" : "caught"}</span></div>`).join("")}</div>` : ""}`;
}
function podium(ctx) {
  const v = ctx.V(), r = v.result, single = r.winners.length === 1;
  return `<div class="hist">${r.rows.map((row, i) => { const p = v.players.find(x => x.id === row.pid); return `<div class="h"><b style="width:24px">${i + 1}</b><span class="av" style="background:${ctx.SEAT[v.players.indexOf(p)]}">${esc(p.name[0])}</span><b style="flex:1">${esc(ctx.nameOf(p.id))}${single && r.winners[0] === p.id ? ` ${ctx.CROWN}` : ""}</b><b style="font-size:18px">${row.points}</b></div>`; }).join("")}</div>${scores(ctx)}`;
}
window.__spyT = T;
