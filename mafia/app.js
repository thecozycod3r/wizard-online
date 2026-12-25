// Mafia table: the town is a wall of windows, one per player (lit = alive, boarded = out). Tap a window, then confirm in the dock.
// Every phone looks alike at night and everybody has something to tap, so nobody can be read from across the room.
import * as E from "./engine.js";
import { startTable, esc } from "../shared/kit.js";
import { ROLES, isMafia, lineup, maxMafia } from "./roles.js";
import { RULES } from "./rules.js";

const ART = n => `art/maf-${n}@2x.webp?v=1`;
const ui = { sel: null, flipped: false, key: "", endsAt: 0 };
const OPTIONAL = ["doctor", "police", "sniper", "godfather", "silencer", "mayor", "jester"], DEFAULT_ON = ["doctor", "police", "sniper"];
const isOn = (s, k) => !!+(s[k] ?? (DEFAULT_ON.includes(k) ? 1 : 0));
let T = null;
T = startTable({
  path: "mafia", letter: "V", engine: E, hook: "__maf", title: "Mafia", prefix: "maf-", min: E.MIN_PLAYERS, max: E.MAX_PLAYERS,
  defaults: { mafia: 0, night: 45, day: 3, ballot: 45, reveal: 1, doctor: 1, police: 1, sniper: 1, godfather: 0, silencer: 0, mayor: 0, jester: 0 },
  rules: RULES, cardsTab: "Roles", scoresTitle: "The town", tutorial: false, turnTimer: false,
  eyebrow: "Table Night · Hidden roles · 5–20 players",
  blurb: "Some of you are Mafia. The town doesn't know who. Each night someone dies, each day you argue and vote one player out. No narrator needed: your phones run the night.",
  confetti: ["#d8452f", "#efe4cc", "#f0b45a", "#6f86c9"],
  hero: () => `<div class="fan">${["police", "mafia", "doctor"].map((r, i) => `<div class="c" style="--r:${(i - 1) * 12}deg;--y:${Math.abs(i - 1) * 10}px;--d:${i * .1}s"><img src="${ART(r)}" alt=""></div>`).join("")}</div>`,
  welcomeFan: () => ["doctor", "police", "mafia", "sniper", "civilian"].map(r => `<img src="${ART(r)}" alt="">`),
  preload: ["back", "hero"].map(ART),
  lobby, game, scores, podium, effect, onAct, overlay: ctx => (ctx.ui.overlay === "role" && ctx.V()?.you ? ctx.sheet("Your role", `<div class="sheetbody">${roleSheet(ctx.V(), ctx)}</div>`) : ""),
  afterRender: paintClock,
  onView: v => {
    const key = `${v.gameId}.${v.day}.${v.phase}`;
    if (key !== ui.key) { if (!ui.key.startsWith(v.gameId)) ui.flipped = false; ui.key = key; ui.sel = null; }
    if (ui.sel && !v.players.find(p => p.id === ui.sel)?.alive) ui.sel = null;
    ui.endsAt = Date.now() + v.left;
    document.body.dataset.sky = ["deal", "night"].includes(v.phase) ? "night" : v.phase === "gameOver" ? (v.result?.side === "mafia" ? "night" : "day") : v.phase;
  },
});

// ---------------------------------------------------------------- lobby
function lobby(L, host, ctx) {
  const s = L.settings, n = L.players.length, size = Math.max(5, n), count = {};
  for (const r of lineup(size, s)) count[r] = (count[r] || 0) + 1;
  const row = (label, seg) => `<div class="row lrow"><span>${label}</span>${seg}</div>`;
  const mafs = [0, 1, 2, 3, 4, 5].filter(m => m <= maxMafia(size));
  const tog = k => `<div class="toggle"><img src="${ART(k)}" alt=""><span>${ROLES[k].name}<small>${ROLES[k].short}</small></span><button class="sw" role="switch" aria-checked="${isOn(s, k)}" aria-label="${ROLES[k].name}" ${host ? `data-act="set" data-k="${k}" data-v="${isOn(s, k) ? 0 : 1}"` : "disabled"}></button></div>`;
  return `<div class="cast"><small>${n < 5 ? "With 5 players" : `With ${n} players`}</small><p>${Object.entries(count).map(([r, c]) => `<b class="${isMafia(r) ? "bad" : ""}">${c} ${ROLES[r].name}${c > 1 && r === "civilian" ? "s" : ""}</b>`).join("")}</p></div>
    ${row("Mafia", ctx.seg("mafia", mafs.map(m => [m, m ? String(m) : "Auto"]), +s.mafia || 0, host))}
    <div class="toggles">${OPTIONAL.slice(0, 3).map(tog).join("")}</div>
    <div class="eyebrow">Extra roles</div><div class="toggles">${OPTIONAL.slice(3).map(tog).join("")}</div>
    ${row("Night", ctx.seg("night", [[30, "30 s"], [45, "45 s"], [60, "60 s"], [90, "90 s"]], s.night || 45, host))}
    ${row("Discussion", ctx.seg("day", [[2, "2 min"], [3, "3 min"], [5, "5 min"], [8, "8 min"]], s.day || 3, host))}
    ${row("Show roles of the dead", ctx.seg("reveal", [[1, "Yes"], [0, "No"]], +(s.reveal ?? 1), host))}`;
}

// ---------------------------------------------------------------- the table
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
function paintClock() { const el = document.querySelector(".clk b"); if (!el) return; const l = ui.endsAt - Date.now(); el.textContent = mmss(l); el.parentElement.classList.toggle("low", l < 10500); }
setInterval(paintClock, 250);
const LINES = {
  death: ["The bakery never opened. {n} is dead.", "{n}'s lamp burned all night. Nobody was home.", "The dog wouldn't stop barking outside {n}'s door.", "They found {n}'s hat in the fountain.", "{n} didn't come down for breakfast.", "The church bell rang early, for {n}."],
  two: ["A terrible night. {n} are dead."],
  none: ["Everyone came down for breakfast.", "A quiet night. Too quiet.", "Every door opened this morning."],
};
const listNames = a => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
const PHASE = { deal: "Roles", night: "Night", dawn: "Dawn", day: "Day", vote: "Vote", verdict: "Verdict", gameOver: "The end" };

function canPick(v, ctx) {
  if (v.phase === "night" && v.night) { const n = v.night; if (n.duty === "kill" || n.pick === undefined) return n.can; return []; }
  if (v.phase === "vote" && v.you?.alive && v.silenced !== ctx.S.me) return v.players.filter(p => p.alive && p.id !== ctx.S.me).map(p => p.id);
  return [];
}
function game(ctx) {
  const v = ctx.V(), { S } = ctx;
  const bar = ctx.topBar(`<span class="rnd"><small>MAFIA</small>${PHASE[v.phase]}${["night", "dawn", "day"].includes(v.phase) ? ` ${v.day}` : ""}</span>${v.phase === "gameOver" ? "" : `<span class="clk"><small>TIME</small><b></b></span>`}`);
  const body = v.phase === "deal" ? deal(v, ctx) : `${scene(v, ctx)}${town(v, ctx)}`;
  return `<div id="table" class="ph-${v.phase}">${bar}<div class="scroll">${body}</div>${dock(v, ctx)}</div>`;
}
function deal(v, ctx) {
  if (!v.you) return "";
  return `<div class="deal"><p class="lead">${ui.flipped ? "Remember it. Then hide it." : "Make sure nobody can see your screen."}</p>
    <button class="rcard ${ui.flipped ? "open" : ""}" data-act="flip" aria-label="${ui.flipped ? "Hide your role" : "Show your role"}"><img src="${ART(ui.flipped ? v.you.role : "back")}" alt="">${ui.flipped ? `<span class="cap"><b>${ROLES[v.you.role].name}</b><small>${ROLES[v.you.role].short}</small></span>` : `<span class="cap"><b>Knock to open</b><small>Tap to see your role</small></span>`}</button>
    ${ui.flipped ? teamLine(v, ctx) : ""}</div>`;
}
function teamLine(v, ctx) {
  if (!isMafia(v.you.role)) return "";
  const t = v.players.filter(p => p.id !== ctx.S.me && p.role && isMafia(p.role));
  return `<p class="team">${t.length ? `Your team: ${t.map(p => `<b>${esc(p.name)}</b>${p.role !== "mafia" ? ` (${ROLES[p.role].name})` : ""}`).join(", ")}` : "You're working alone."}</p>`;
}
function roleSheet(v, ctx) {
  const r = v.you.role, c = v.you.checks, nm = id => esc(v.players.find(p => p.id === id)?.name);
  return `<div class="mine-role"><img src="${ART(r)}" alt=""><div><h3>${ROLES[r].name}</h3><p>${ROLES[r].long}</p>${teamLine(v, ctx)}
    ${r === "sniper" ? `<p><b>${v.you.shot ? `Shot used on night ${v.you.shot.day}: ${nm(v.you.shot.target)}.` : "Your shot is still loaded."}</b></p>` : ""}</div></div>
    ${r === "police" ? `<h4>Your notebook</h4>${c.length ? `<ul class="notes">${c.map(x => `<li><span>Night ${x.day}</span><b>${nm(x.target)}</b><em class="${x.mafia ? "bad" : "ok"}">${x.mafia ? "Mafia" : "Civilian"}</em></li>`).join("")}</ul>` : `<p>Nobody investigated yet.</p>`}` : ""}`;
}
// the strip above the town: the same words on every phone
function scene(v, ctx) {
  const nm = id => esc(ctx.plainName(id)), roleOf = id => { const r = v.players.find(p => p.id === id)?.role; return r && v.settings.reveal ? `<em class="${isMafia(r) ? "bad" : "ok"}">${ROLES[r].name}</em>` : ""; };
  if (v.phase === "night") return `<section class="scene"><h2>The town sleeps</h2><p>No talking. ${v.count[0]} of ${v.count[1]} have chosen.</p></section>`;
  if (v.phase === "dawn" || v.phase === "day") {
    const d = v.dawn, names = d.deaths.map(nm), pool = names.length > 1 ? LINES.two : names.length ? LINES.death : LINES.none;
    const line = pool[d.line % pool.length].replace("{n}", `<b>${listNames(names)}</b>`);
    return `<section class="scene ${v.phase}"><h2>${v.phase === "day" ? (names.length ? names.length > 1 ? `${names.length} dead. Who did it?` : `${names[0]} is dead. Who did it?` : "Nobody died. Who's lying?") : names.length ? "A death in the night" : "Everyone woke up"}</h2>
      ${v.phase === "dawn" ? `<p>${line}</p>${d.deaths.length && v.settings.reveal ? `<div class="faces">${d.deaths.map(id => `<figure><img src="${ART(v.players.find(p => p.id === id).role)}" alt=""><figcaption>${nm(id)} ${roleOf(id)}</figcaption></figure>`).join("")}</div>` : ""}` : `<p>${d.deaths.length && (v.settings.reveal || names.length > 1) ? d.deaths.map(id => `${nm(id)} ${roleOf(id)}`).join(" · ") : "Talk it out. Accuse someone."}</p>`}
      ${d.saved ? `<p class="saved">The Doctor saved someone last night.</p>` : ""}${d.silenced ? `<p class="hush">${d.silenced === ctx.S.me ? "<b>You</b> have been silenced. Don't speak, and you can't vote today." : `<b>${nm(d.silenced)}</b> has been silenced and can't speak or vote today.`}</p>` : ""}</section>`;
  }
  if (v.phase === "vote") return `<section class="scene vote"><h2>Who goes?</h2><p>Most votes is out. ${v.count[0]} of ${v.count[1]} have voted.</p></section>`;
  const r = v.verdict;
  if (v.phase === "verdict" && r) {
    const rows = Object.entries(r.counts).filter(([, c]) => c).sort((a, b) => b[1] - a[1]), max = Math.max(1, ...rows.map(x => x[1]));
    const p = r.out && v.players.find(x => x.id === r.out);
    return `<section class="scene verdict"><h2>${p ? `${nm(r.out)} ${r.out === ctx.S.me ? "(you) " : ""}is voted out` : r.tie ? "A tie. Nobody goes" : "The town let everyone go"}</h2>
      ${p?.role && (v.settings.reveal || r.jester) ? `<div class="faces"><figure><img src="${ART(p.role)}" alt=""><figcaption>${ROLES[p.role].name}</figcaption></figure></div><p>${r.jester ? "Exactly what the Jester wanted. The Jester wins, and the game goes on." : isMafia(p.role) ? "The town got one." : "An innocent player. The Mafia are still out there."}</p>` : ""}
      <ul class="tally">${rows.map(([id, c]) => { const by = v.players.filter(x => r.votes[x.id] === id).map(x => esc(x.name)); return `<li style="--w:${c / max * 100}%"><b>${id === "skip" ? "Skip" : nm(id)}</b><span>${by.join(", ") || "didn't vote"}</span><i>${c}</i></li>`; }).join("")}</ul></section>`;
  }
  if (v.phase === "gameOver") return `<section class="scene"><h2>${v.result.side === "mafia" ? "The Mafia own this town" : "The town is safe"}</h2><p>${v.result.side === "mafia" ? "There are too few left to stop them." : "Every last one of them is gone."}</p></section>`;
  return "";
}
function town(v, ctx) {
  const { S } = ctx, can = new Set(canPick(v, ctx)), n = v.players.length, night = v.night, team = night?.team || {};
  const mine = v.phase === "night" ? night?.pick : v.votes?.[S.me], sel = ui.sel || mine, notes = Object.fromEntries((v.phase === "night" && v.you?.checks || []).map(c => [c.target, c.mafia]));
  return `<div class="town ${n > 12 ? "big" : ""}" style="--n:${n}">${v.players.map((p, i) => {
    const by = v.votes ? v.players.filter(x => v.votes[x.id] === p.id) : [], pals = Object.entries(team).filter(([m, t]) => t === p.id && m !== S.me).map(([m]) => esc(ctx.plainName(m)));
    // by day a Mafia phone shows nothing a neighbour could read; the team is under My role
    const open = p.role && (!p.alive || !v.you?.alive || v.phase === "night" || v.phase === "gameOver");
    const tag = open && (p.id !== S.me || !p.alive) ? `<em class="${isMafia(p.role) ? "bad" : "ok"}">${ROLES[p.role].name}</em>` : p.id in notes ? `<em class="${notes[p.id] ? "bad" : "ok"}">${notes[p.id] ? "Mafia" : "Civilian"}</em>` : p.id === S.me ? `<em>You</em>` : pals.length ? `<em class="bad">${pals.join(", ")}</em>` : night?.lastSaved === p.id ? `<em>Saved last</em>` : "";
    return `<button class="win ${p.alive ? "" : "out"} ${p.id === S.me ? "me" : ""} ${sel === p.id ? "sel" : ""} ${can.has(p.id) ? "can" : ""}" data-act="sel" data-t="${p.id}" data-pid="${p.id}" ${can.has(p.id) ? "" : "disabled"} aria-pressed="${sel === p.id}" aria-label="${esc(p.name)}${p.alive ? "" : ", out"}">
      <span class="pane" style="--c:${ctx.SEAT[i]}"><i>${esc(p.name[0]?.toUpperCase())}</i>${by.length ? `<u>${by.length}</u>` : pals.length ? `<u>${pals.length}</u>` : ""}${v.silenced === p.id && p.alive ? `<s>Silenced</s>` : ""}${S.bots?.includes(p.id) ? `<s>Bot</s>` : ""}</span>
      <span class="wn">${esc(p.name)}</span>${tag}</button>`;
  }).join("")}</div>`;
}
// ---------------------------------------------------------------- the dock: what you can do now
const ASK = { kill: "Who dies tonight?", protect: "Who will you protect?", check: "Who will you investigate?", shoot: "One shot. Take it tonight?", hunch: "Who do you suspect?" };
const DO = { kill: "Kill", protect: "Protect", check: "Investigate", shoot: "Shoot", hunch: "Suspect" };
function dock(v, ctx) {
  const { S } = ctx, nm = id => esc(id === S.me ? "yourself" : ctx.plainName(id)), y = v.you;
  let status = "", actions = "", note = "";
  const btn = (act, label, cls = "", dis = false, extra = "") => `<button class="btn ${cls}" data-act="${act}" ${extra} ${dis ? "disabled" : ""}>${label}</button>`;
  if (v.phase === "deal") {
    const ready = y && !v.waiting.includes(S.me);
    status = ready ? `Waiting for everyone: ${v.count[0]} of ${v.count[1]} ready` : "Look at your role, then tap ready";
    if (!ready) actions = btn("ready", "I know my role", "big", !ui.flipped);
  } else if (v.phase === "gameOver") { status = "Game over"; actions = btn("over", "See who was who", "big"); }
  else if (!y?.alive) { status = "You're out"; note = "You can see every role now. Keep a straight face."; }
  else if (v.phase === "night") {
    const n = v.night, d = n.duty, quietStep = y.role === "silencer" && n.pick !== undefined && !n.silence;
    if (quietStep) { status = "Silence someone for tomorrow?"; note = `Your kill pick: ${nm(n.pick)}.`; actions = btn("hush", ui.sel ? `Silence ${nm(ui.sel)}` : "Pick a player", "big reject", !ui.sel) + btn("nohush", "Nobody", "ghost"); }
    else if (n.pick === undefined || (d === "kill" && ui.sel && ui.sel !== n.pick)) {
      status = ASK[d];
      actions = btn("pick", ui.sel ? `${DO[d]} ${nm(ui.sel)}` : "Tap a window", "big", !ui.sel);
      if (d === "shoot" || d === "hunch") actions += btn("nopick", d === "shoot" ? "Hold fire" : "No idea", "ghost");
      if (d === "shoot") note = "Your only shot. If they aren't Mafia, you die too.";
      if (d === "protect" && n.lastSaved) note = `You protected ${nm(n.lastSaved)} last night, so pick someone else.`;
    } else {
      const last = y.checks[y.checks.length - 1];
      status = d === "check" && last?.day === v.day ? `${nm(last.target)} is ${last.mafia ? "Mafia" : "a civilian"}` : d === "kill" ? (n.done ? `Agreed: ${nm(n.pick)}` : "Your team hasn't agreed yet") : n.pick ? `Done: ${DO[d].toLowerCase()} ${nm(n.pick)}` : "Done for tonight";
      note = d === "kill" && !n.done ? "Tap another window to change your pick. If you're still split when time runs out, most picks wins." : "Keep looking at your phone until morning.";
    }
    if (d === "kill") { const t = Object.entries(n.team).filter(([m]) => m !== S.me); if (t.length) note = `${t.map(([m, p]) => `${esc(ctx.plainName(m))}: ${p ? nm(p) : "deciding"}`).join(" · ")}${note ? `<br>${note}` : ""}`; }
  } else if (v.phase === "dawn") { status = "The town gathers in the square"; note = "Time to talk in a moment."; }
  else if (v.phase === "day") {
    if (v.silenced === S.me) { status = "You're silenced today"; note = "Don't speak, and you can't vote."; }
    else { status = v.called ? "Waiting for the others" : "Argue. Then vote"; note = `${v.count[0]} of the ${v.count[1]} needed are ready to vote.`; if (!v.called) actions = btn("callvote", "Ready to vote", "big"); }
  } else if (v.phase === "vote") {
    const mine = v.votes[S.me];
    if (v.silenced === S.me) { status = "You're silenced"; note = "No vote for you today."; }
    else {
      status = mine ? (mine === "skip" ? "You skipped" : `You voted for ${nm(mine)}`) : "Cast your vote"; if (mine) note = "You can change it until everyone has voted.";
      actions = btn("vote", ui.sel && ui.sel !== mine ? `Vote out ${nm(ui.sel)}` : mine && mine !== "skip" ? "Voted" : "Tap a window", "big reject", !ui.sel || ui.sel === mine) + btn("skip", "Skip", "ghost", mine === "skip");
    }
  } else if (v.phase === "verdict") { status = "Night is falling"; note = "Phones up, mouths shut."; }
  const roleBtn = y && v.phase !== "deal" && v.phase !== "gameOver" ? btn("role", "My role", "ghost small") : "";
  return `<div class="dock ${v.waiting.length ? "mine" : ""}"><div class="dockhead"><span class="status ${v.waiting.length ? "you" : ""}">${status}</span>${roleBtn}</div>${note ? `<p class="dnote">${note}</p>` : ""}${actions ? `<div class="actions">${actions}</div>` : ""}</div>`;
}
function onAct(a, el, ctx) {
  const go = x => { ctx.room.act(x); return true; }, target = ui.sel;
  if (a === "flip") { ui.flipped = !ui.flipped; ctx.render(); return true; }
  if (a === "sel") { ui.sel = ui.sel === el.dataset.t ? null : el.dataset.t; ctx.render(); return true; }
  if (a === "role") { ctx.ui.overlay = "role"; ctx.render(); return true; }
  if (a === "ready") return go({ type: "ready" });
  if (a === "pick") { if (!target) return true; ui.sel = null; return go({ type: "pick", target }); }
  if (a === "nopick") { ui.sel = null; return go({ type: "pick", target: null }); }
  if (a === "hush") { if (!target) return true; ui.sel = null; return go({ type: "silence", target }); }
  if (a === "nohush") { ui.sel = null; return go({ type: "silence", target: null }); }
  if (a === "callvote") return go({ type: "callvote" });
  if (a === "vote") { if (!target) return true; ui.sel = null; return go({ type: "vote", target }); }
  if (a === "skip") { ui.sel = null; return go({ type: "vote", target: "skip" }); }
  return undefined;
}
// ---------------------------------------------------------------- announcements
function effect(last, v, prev, ctx) {
  const n = id => esc(ctx.nameOf(id)), say = (t, l, ms, cls) => ctx.showFx(`<div class="t">${t}</div>${l ? `<div class="l">${l}</div>` : ""}`, ms, cls);
  if (["night", "dawn", "vote", "verdict"].includes(last.kind)) ctx.ui.overlay = null;
  if (last.kind === "night") say("Night falls", "Eyes on your own phone", 1500);
  if (last.kind === "dawn") say(last.deaths.length ? `${listNames(last.deaths.map(n))}` : "Nobody died", last.deaths.length ? "didn't survive the night" : last.saved ? "The Doctor got there in time" : "A quiet night", 2400, last.deaths.length ? "bad" : "good");
  if (last.kind === "vote") say("Time to vote", "Most votes is out", 1400);
  if (last.kind === "verdict") say(last.out ? n(last.out) : last.tie ? "A tie" : "Nobody goes", last.out ? (last.jester ? "was the Jester, and just won" : "voted out") : "The town sleeps on it", 2200, last.out ? "boom" : "");
  if (last.kind === "gameOver") say(last.side === "mafia" ? "The Mafia win" : "The town wins", "", 2200, last.side === "mafia" ? "bad" : "good");
}
// ---------------------------------------------------------------- sheets
function scores(ctx) {
  const v = ctx.V(), left = v.players.filter(p => p.alive).length;
  return `<p>${left} of ${v.players.length} still alive. Roles dealt at the start:</p><div class="cast"><p>${v.lineup.map(([r, c]) => `<b class="${isMafia(r) ? "bad" : ""}">${c} ${ROLES[r].name}${c > 1 && r === "civilian" ? "s" : ""}</b>`).join("")}</p></div>
    <ul class="notes">${v.players.filter(p => !p.alive).sort((a, b) => a.out.day - b.out.day).map(p => `<li><span>Day ${p.out.day}</span><b>${esc(p.name)}</b>${p.out.how === "vote" ? "voted out" : p.out.how === "left" ? "left the game" : "killed at night"}${p.role ? `<em class="${isMafia(p.role) ? "bad" : "ok"}">${ROLES[p.role].name}</em>` : ""}</li>`).join("") || "<li>Nobody is out yet.</li>"}</ul>`;
}
function podium(ctx) {
  const v = ctx.V(), r = v.result, nm = id => esc(ctx.plainName(id)), role = id => v.players.find(p => p.id === id).role;
  const order = v.players.slice().sort((a, b) => Object.keys(ROLES).indexOf(a.role) - Object.keys(ROLES).indexOf(b.role));
  const sharp = Object.entries(v.hunches || {}).map(([id, h]) => [id, h.filter(Boolean).length, h.length]).filter(x => x[1]).sort((a, b) => b[1] / b[2] - a[1] / a[2] || b[1] - a[1])[0];
  const story = v.log.map(e => {
    if (e.t === "vote") return `<li><span>Day ${e.day}</span>${e.out ? `<b>${nm(e.out)}</b> voted out (${ROLES[role(e.out)].name})` : e.tie ? "The vote was tied" : "Nobody voted out"}</li>`;
    const bits = [];
    if (e.hit) bits.push(e.saved ? `Mafia attacked <b>${nm(e.hit)}</b>, and the Doctor saved them` : `Mafia killed <b>${nm(e.hit)}</b>`);
    for (const s of e.shots) bits.push(`the Sniper shot <b>${nm(s.target)}</b> (${ROLES[role(s.target)].name})${e.deaths.some(d => d.pid === s.by && d.by === "guilt") ? `, so <b>${nm(s.by)}</b> died too` : ""}`);
    if (e.silenced) bits.push(`<b>${nm(e.silenced)}</b> was silenced`);
    return `<li><span>Night ${e.day}</span>${bits.join("; ") || "Nothing happened"}</li>`;
  }).join("");
  return `<h3 class="wtitle">${r.side === "mafia" ? "The Mafia win" : "The town wins"}</h3>
    <div class="cards">${order.map(p => `<figure class="${r.winners.includes(p.id) ? "won" : ""}"><img src="${ART(p.role)}" alt=""><figcaption><b>${esc(ctx.nameOf(p.id))}</b><small class="${isMafia(p.role) ? "bad" : ""}">${ROLES[p.role].name}${p.role === "jester" && r.winners.includes(p.id) ? ", won" : ""}</small></figcaption></figure>`).join("")}</div>
    ${sharp ? `<p class="sharp">Best instincts: <b>${nm(sharp[0])}</b> suspected a Mafia member on ${sharp[1]} of ${sharp[2]} night${sharp[2] === 1 ? "" : "s"}.</p>` : ""}
    <h4>What really happened</h4><ul class="notes story">${story}</ul>`;
}
