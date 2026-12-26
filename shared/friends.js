// Friends: one sheet (Friends · Invites · Add), used by the home page and by every game's lobby. Nothing here ever shows
// during a game: the server holds invites back until it ends, and the sheet closes when a game starts.
//   home page:  homeFriends()          every game:  roomFriends(room, GAME)
import { GAMES } from "./games.js";
import { refereeWs } from "./config.js";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const game = p => GAMES.find(g => g.path === p), gname = p => game(p)?.name || "a game";
const and = a => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);
const ones = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const myName = () => { try { return JSON.parse(localStorage.getItem("g4f-name")) || ""; } catch { return ""; } };
const go = (g, code, name) => { location.href = `${location.origin}/${g}/?g=${encodeURIComponent(code)}${name ? `&n=${encodeURIComponent(name)}` : ""}`; };
const wa = text => `https://wa.me/?text=${encodeURIComponent(text)}`;

const CSS = `
#tnfr{box-sizing:border-box;width:min(480px,calc(100vw - 16px));max-width:none;height:min(86vh,720px);height:min(86dvh,720px);max-height:none;margin:auto;padding:0;border:1px solid rgba(255,255,255,.16);border-radius:22px;background:#14173a;color:#f5f0e3;overflow:hidden;font:400 16px/1.4 system-ui,sans-serif;letter-spacing:0;text-transform:none;text-align:left}
#tnfr[open]{display:flex;flex-direction:column}#tnfr::backdrop{background:rgba(4,5,14,.74)}
#tnfr *{box-sizing:border-box;font-family:inherit;letter-spacing:0;text-transform:none;text-shadow:none}
#tnfr .top{flex:none;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 12px 8px 20px}
#tnfr h2{margin:0;font-size:24px;font-weight:800;line-height:1.15;color:#f5f0e3}
#tnfr button,#tnfr a.b{all:unset;box-sizing:border-box;cursor:pointer;touch-action:manipulation;flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 16px;border-radius:12px;font:700 15px/1.2 system-ui,sans-serif;text-align:center;background:rgba(255,255,255,.1);color:#f5f0e3}
#tnfr button.go,#tnfr a.go{background:#f1c75b;color:#1c1606}#tnfr button.x{width:44px;padding:0;font-size:22px}#tnfr button.bad{background:#c21d4a}#tnfr button.flat{background:none;color:#c9c5da;padding:0 10px}
#tnfr button[disabled]{opacity:.65;cursor:default}
#tnfr .frtabs{flex:none;display:flex;gap:6px;padding:0 20px 12px;border-bottom:1px solid rgba(255,255,255,.12)}
#tnfr .frtabs button{flex:1 1 0;padding:0 6px}#tnfr .frtabs button[aria-selected=true]{background:#f5f0e3;color:#14173a}
#tnfr .n{margin-left:7px;min-width:20px;padding:2px 6px;border-radius:99px;background:#5ee6b0;color:#06281a;font-size:12px;font-weight:800}
#tnfr .body{flex:1;overflow:auto;overscroll-behavior:contain;padding:4px 20px 20px}
#tnfr h3{margin:20px 0 4px;font-size:15px;font-weight:700;color:#f1c75b}#tnfr p{margin:8px 0;color:#c9c5da;font-size:15px}
#tnfr .row{display:flex;align-items:center;gap:10px;min-height:62px;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.1)}
#tnfr .who{flex:1;min-width:0}#tnfr .who b{display:block;font-size:17px;font-weight:700;overflow-wrap:anywhere;color:#f5f0e3}#tnfr .who span{display:block;font-size:14px;color:#c9c5da;overflow-wrap:anywhere}
#tnfr .dot{flex:none;width:10px;height:10px;border-radius:50%;background:rgba(255,255,255,.22)}#tnfr .dot.on{background:#5ee6b0}
#tnfr .more{display:flex;flex-wrap:wrap;gap:8px;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.1)}
#tnfr .line{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}#tnfr .line>.go,#tnfr .line>.wide{flex:1 1 auto}
#tnfr input[type=text]{all:unset;box-sizing:border-box;flex:1 1 150px;min-width:0;min-height:44px;padding:0 14px;border-radius:12px;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.25);color:#f5f0e3;font-size:16px}
#tnfr label.pick{display:flex;align-items:center;gap:12px;min-height:48px;cursor:pointer;border-bottom:1px solid rgba(255,255,255,.1);color:#f5f0e3;font-size:16px;overflow-wrap:anywhere}#tnfr input[type=checkbox]{appearance:auto;width:22px;height:22px;margin:0;flex:none;accent-color:#f1c75b}
#tnfr .msg{flex:none;padding:12px 20px;background:#0c2e24;color:#c9f7e4;font-size:15px;font-weight:600}#tnfr .msg.bad{background:#4a1026;color:#ffd9e2}#tnfr .msg:empty{display:none}
#tnfr :is(button,a,input):focus-visible{outline:2px solid #fff;outline-offset:2px}
#tnfrtab{all:unset;box-sizing:border-box;cursor:pointer;position:fixed;right:0;bottom:calc(58% + 8px);z-index:54;padding:12px 4px 12px 5px;min-height:44px;border-radius:12px 0 0 12px;background:#0c2e24;border:1px solid #5ee6b0;border-right:0;color:#c9f7e4;font:700 12px/1.2 system-ui,sans-serif;writing-mode:vertical-rl}
#tnfrbar{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 12px);transform:translateX(-50%);z-index:40;box-sizing:border-box;width:min(520px,calc(100vw - 20px));display:flex;align-items:center;gap:8px;padding:10px 10px 10px 16px;border-radius:16px;background:#0c2e24;border:1px solid rgba(94,230,176,.6);color:#f5f0e3;font:600 15px/1.35 system-ui,sans-serif;box-shadow:0 14px 34px rgba(0,0,0,.55);animation:tnfrin .35s cubic-bezier(.2,.8,.2,1)}
#tnfrbar span{flex:1;min-width:0;overflow-wrap:anywhere}#tnfrbar button{all:unset;box-sizing:border-box;cursor:pointer;touch-action:manipulation;flex:none;min-height:44px;padding:0 14px;display:grid;place-items:center;border-radius:11px;font:700 15px/1.2 system-ui,sans-serif;background:rgba(255,255,255,.12)}
#tnfrbar button.go{background:#5ee6b0;color:#06281a}#tnfrtab:focus-visible,#tnfrbar button:focus-visible{outline:2px solid #fff;outline-offset:2px}
.invitefr{width:100%;margin-top:10px}
@keyframes tnfrin{from{transform:translate(-50%,130%)}}
@media (prefers-reduced-motion:reduce){#tnfrbar{animation:none}}`;
const css = () => { if (!document.getElementById("tnfr-css")) { const s = document.createElement("style"); s.id = "tnfr-css"; s.textContent = CSS; document.head.append(s); } };

// ------------------------------------------------------------------ the sheet
// h: { data(): latest "social" message or null, op(name, more), join(game, code), lobby(): link of the table I'm inviting to, or null }
function makeSheet(h) {
  let d = null, tab = "friends", drawn = "", openRow = null, sure = "", grouping = false, picked = new Set(), msgT = null, asking = new Set();
  const isOpen = () => !!d;
  function open(at) {
    if (at) tab = at; if (d) return draw(true);
    css(); d = document.createElement("dialog"); d.id = "tnfr"; d.setAttribute("aria-label", "Friends");
    d.innerHTML = `<div class="top"><h2></h2><button type="button" class="x" data-x aria-label="Close">×</button></div><div class="frtabs" role="tablist"></div><div class="msg" role="status"></div><div class="body"></div>`;
    d.addEventListener("click", tap); d.addEventListener("change", e => { const c = e.target; if (c.dataset?.pick) { if (c.checked) picked.add(c.dataset.pick); else picked.delete(c.dataset.pick); } else if (c.id === "tnfr-hide") h.op("hide", { on: c.checked }); });
    d.addEventListener("close", () => { d?.remove(); d = null; drawn = ""; openRow = null; sure = ""; grouping = false; picked.clear(); asking.clear(); });
    for (const ev of ["pointerdown", "keydown", "keyup", "touchstart"]) d.addEventListener(ev, e => { if (e.key !== "Escape") e.stopPropagation(); }, { passive: true });     // games listen on the page
    document.body.append(d); d.showModal(); draw(true);
  }
  const close = () => d?.close();
  function say(m) { if (!d) return false; const el = d.querySelector(".msg"); el.textContent = m.msg; el.classList.toggle("bad", !!m.bad); clearTimeout(msgT); msgT = setTimeout(() => { el.textContent = ""; }, 5000); if (m.bad) asking.clear(); return true; }

  const status = f => (f.here ? "At this table" : f.at ? `${f.at.playing ? "Playing" : "In the lobby of"} ${gname(f.at.game)}` : f.on ? "Online" : "Offline");
  const told = f => (f.at?.playing ? "Invited. They'll see it after their game" : f.on ? "Invited" : "Invited. They'll see it when they open Table Night");
  function friendRow(f, lobby) {
    const asked = f.asked || asking.has(f.k);
    const act = lobby ? (f.here ? "" : `<button type="button" class="${asked ? "" : "go"}" data-inv="${f.k}" ${asked ? "disabled" : ""}>${asked ? "Invited" : "Invite"}</button>`)
      : f.at?.code ? `<button type="button" class="go" data-goto="${esc(f.at.game)}|${esc(f.at.code)}">${f.at.how === "watch" ? "Watch" : "Join"}</button>` : "";
    return `<div class="row"><i class="dot ${f.on ? "on" : ""}"></i><div class="who"><b>${esc(f.name)}</b><span>${lobby && asked && !f.here ? told(f) : status(f)}</span></div>${act}<button type="button" class="flat" data-more="${f.k}" aria-label="Options for ${esc(f.name)}" aria-expanded="${openRow === f.k}">•••</button></div>`
      + (openRow === f.k ? `<div class="more"><button type="button" class="${sure === "remove" ? "bad" : ""}" data-sure="remove" data-k="${f.k}">${sure === "remove" ? "Tap again to remove" : "Remove friend"}</button><button type="button" class="${sure === "block" ? "bad" : ""}" data-sure="block" data-k="${f.k}">${sure === "block" ? "Tap again to block" : "Block"}</button></div>` : "");
  }
  const share = (text, url) => `<div class="line"><a class="b go" href="${esc(wa(`${text} ${url}`))}" target="_blank" rel="noopener">Send on WhatsApp</a><button type="button" class="wide" data-copy="${esc(url)}">Copy link</button></div>`;

  function friendsTab(D, lobby) {
    const L = lobby ? `<p>Anyone can join with this link, friend or not.</p>${share(`Join my game of ${lobby.name}:`, lobby.url)}` : "";
    if (!D.friends.length) return `${L}<h3>No friends yet</h3><p>Add people you've played with, or send someone your friend link.</p><div class="line"><button type="button" class="go" data-tab="add">Add friends</button></div>`;
    const groups = D.groups.map(g => {
      const left = D.friends.filter(f => g.ks.includes(f.k) && !f.here && !f.asked && !asking.has(f.k)), on = D.friends.filter(f => g.ks.includes(f.k) && f.on).length, k = `g:${g.id}`;
      return `<div class="row"><div class="who"><b>${esc(g.name)}</b><span>${g.size} people${on ? ` · ${on} online` : ""}</span></div>${lobby ? `<button type="button" class="${left.length ? "go" : ""}" data-invg="${esc(g.id)}" ${left.length ? "" : "disabled"}>${left.length ? "Invite all" : "Invited"}</button>` : ""}<button type="button" class="flat" data-more="${esc(k)}" aria-label="Options for ${esc(g.name)}">•••</button></div>`
        + (openRow === k ? `<div class="more"><p>${esc(and(["You", ...D.friends.filter(f => g.ks.includes(f.k)).map(f => f.name)]))}</p><button type="button" class="${sure === "leave" ? "bad" : ""}" data-sure="leave" data-k="${esc(g.id)}">${sure === "leave" ? "Tap again to leave" : "Leave group"}</button></div>` : "");
    }).join("");
    const make = grouping ? `<h3>New group</h3><div class="line"><input type="text" id="tnfr-g" maxlength="24" placeholder="Group name" aria-label="Group name"></div>${D.friends.map(f => `<label class="pick"><input type="checkbox" data-pick="${f.k}" ${picked.has(f.k) ? "checked" : ""}>${esc(f.name)}</label>`).join("")}<div class="line"><button type="button" class="go" data-mkgroup>Make group</button><button type="button" class="wide" data-nogroup>Cancel</button></div>` : `<div class="line"><button type="button" class="wide" data-newgroup>New group</button></div>`;
    return `${L}${groups ? `<h3>Groups</h3>${groups}` : ""}<h3>Friends</h3>${D.friends.map(f => friendRow(f, lobby)).join("")}${make}`;
  }
  function invitesTab(D) {
    if (!D.invites.length) return `<p>No invites right now. They show up here when a friend asks you to a table, and go away when that table closes or fills up.</p>`;
    return D.invites.map(i => `<div class="row"><div class="who"><b>${esc(i.from)} invited you to ${esc(gname(i.game))}</b><span>${i.players.length ? `${esc(and(i.players))} ${i.players.length === 1 ? "is" : "are"} there` : ""}${i.playing ? " · already playing" : ""}</span></div></div><div class="line"><button type="button" class="go" data-goto="${esc(i.game)}|${esc(i.code)}">${sure === i.code ? `Leave ${esc(gname(D.busy?.game))} and join` : "Join"}</button><button type="button" class="wide" data-no="${esc(i.id)}">Not now</button></div>`).join("");
  }
  function addTab(D) {
    const ask = D.asks.map(r => `<div class="row"><div class="who"><b>${esc(r.name)}</b><span>Wants to be friends</span></div><button type="button" class="go" data-op="accept" data-k="${r.k}">Accept</button><button type="button" data-op="decline" data-k="${r.k}">No</button></div>`).join("");
    const url = `${location.origin}/?friend=${D.me.link}`;
    return `${ask ? `<h3>Friend requests</h3>${ask}` : ""}<h3>Send your friend link</h3><p>Whoever opens it and signs in becomes your friend.</p>${share("Add me on Table Night:", url)}
      ${D.met.length ? `<h3>People you've played with</h3>${D.met.map(r => `<div class="row"><div class="who"><b>${esc(r.name)}</b></div><button type="button" data-op="add" data-k="${r.k}">Add</button></div>`).join("")}` : ""}
      ${D.sent.length ? `<h3>Waiting for an answer</h3>${D.sent.map(r => `<div class="row"><div class="who"><b>${esc(r.name)}</b></div><button type="button" data-op="cancel" data-k="${r.k}">Cancel</button></div>`).join("")}` : ""}
      <h3>How friends see you</h3><div class="line"><input type="text" id="tnfr-n" maxlength="18" value="${esc(D.me.name)}" aria-label="Your name for friends"><button type="button" data-savename>Save</button></div>
      <label class="pick"><input type="checkbox" id="tnfr-hide" ${D.me.hidden ? "checked" : ""}>Hide when I'm online and what I'm playing</label>
      <div class="line"><button type="button" class="wide ${sure === "link" ? "bad" : ""}" data-sure="link">${sure === "link" ? "Tap again: old link stops working" : "Get a new friend link"}</button></div>
      ${D.blocked.length ? `<h3>Blocked</h3>${D.blocked.map(r => `<div class="row"><div class="who"><b>${esc(r.name)}</b></div><button type="button" data-op="unblock" data-k="${r.k}">Unblock</button></div>`).join("")}` : ""}`;
  }
  function draw(force) {
    if (!d) return; const D = h.data(), typing = d.contains(document.activeElement) && document.activeElement.matches("input[type=text]");
    if (typing && !force) return;                                    // never redraw under someone's keyboard
    const lobby = h.lobby(), t = (id, l, n) => `<button type="button" role="tab" data-tab="${id}" aria-selected="${tab === id}">${l}${n ? `<span class="n">${n}</span>` : ""}</button>`;
    const title = lobby ? "Invite friends" : "Friends";
    const tabs = D ? t("friends", "Friends") + t("invites", "Invites", D.invites.length) + t("add", "Add", D.asks.length) : "";
    const body = !D ? "<p>Connecting…</p>" : tab === "invites" ? invitesTab(D) : tab === "add" ? addTab(D) : friendsTab(D, lobby);
    if (title + tabs + body === drawn) return; const b = d.querySelector(".body"), y = b.scrollTop, g = d.querySelector("#tnfr-g")?.value;
    d.querySelector("h2").textContent = title; d.querySelector(".frtabs").innerHTML = tabs; b.innerHTML = body; drawn = title + tabs + body; b.scrollTop = y;
    if (g && d.querySelector("#tnfr-g")) d.querySelector("#tnfr-g").value = g;
  }
  async function tap(e) {
    if (e.target === d || e.target.closest("[data-x]")) return close();
    e.stopPropagation(); const b = e.target.closest("button"); if (!b) return; const s = b.dataset, D = h.data();
    if (s.tab) { tab = s.tab; openRow = null; sure = ""; draw(true); d.querySelector(".body").scrollTop = 0; return; }
    if (s.more) { openRow = openRow === s.more ? null : s.more; sure = ""; return draw(true); }
    if (s.sure) {                                                    // anything that takes something away asks twice
      if (sure !== s.sure) { sure = s.sure; return draw(true); }
      sure = ""; openRow = null; if (s.sure === "link") h.op("newLink"); else if (s.sure === "leave") h.op("ungroup", { id: s.k }); else h.op(s.sure, { k: s.k }); return draw(true);
    }
    if (s.copy) { try { await navigator.clipboard.writeText(s.copy); say({ msg: "Link copied." }); } catch { say({ bad: true, msg: s.copy }); } return; }
    if (s.inv) { asking.add(s.inv); h.op("invite", { ks: [s.inv] }); return draw(true); }
    if (s.invg) { const ks = D.groups.find(g => g.id === s.invg)?.ks || []; ks.forEach(k => asking.add(k)); h.op("invite", { ks }); return draw(true); }
    if (s.goto) { const [g, code] = s.goto.split("|"); if (D.busy && D.busy.code !== code && sure !== code) { sure = code; say({ bad: true, msg: `You're still in a game of ${gname(D.busy.game)}. A bot plays for you if you leave. Tap again to go.` }); return draw(true); } return h.join(g, code); }
    if (s.no) return h.op("no", { id: s.no });
    if (s.op) { b.disabled = true; return h.op(s.op, { k: s.k }); }
    if ("savename" in s) { h.op("name", { name: d.querySelector("#tnfr-n").value }); return b.focus(); }
    if ("newgroup" in s) { grouping = true; draw(true); return d.querySelector("#tnfr-g").focus(); }
    if ("nogroup" in s) { grouping = false; picked.clear(); return draw(true); }
    if ("mkgroup" in s) {
      const name = d.querySelector("#tnfr-g").value.trim(); if (!name) return say({ bad: true, msg: "Give the group a name." }); if (!picked.size) return say({ bad: true, msg: "Pick at least one friend." });
      h.op("group", { name, ks: [...picked] }); grouping = false; picked.clear(); return draw(true);
    }
  }
  return { open, close, say, isOpen, draw: () => { for (const f of h.data()?.friends || []) if (f.asked) asking.delete(f.k); draw(false); } };
}

// ------------------------------------------------------------------ in a game: a button in the lobby, and a small tab on the edge
// when an invite is waiting. During a game: nothing.
export function roomFriends(room, path) {
  if (path === "splendor") path = "lodestone";
  const S = room.S, quiet = () => S.mode === "game" && S.view?.phase !== "gameOver" && !S.watching;
  css();
  const sheet = makeSheet({
    data: () => S.social || null, op: (o, m) => room.soc(o, m),
    lobby: () => (S.mode === "lobby" ? { url: room.linkFor(S.code), name: gname(path) } : null),
    join: (g, code) => { const n = room.name; if (S.watching) room.watch(null); else room.leave(); setTimeout(() => go(g, code, n), 350); },
  });
  let tab = null;
  document.addEventListener("click", e => { if (e.target.closest("[data-invite]")) { e.stopPropagation(); sheet.open("friends"); } }, true);
  function update() {
    if (quiet() || !S.me && !S.watching) { tab?.remove(); tab = null; if (sheet.isOpen()) sheet.close(); return; }
    const n = S.social?.invites.length || 0;
    if (!n) { tab?.remove(); tab = null; }
    else {
      if (!tab) { tab = document.createElement("button"); tab.type = "button"; tab.id = "tnfrtab"; tab.addEventListener("click", e => { e.stopPropagation(); sheet.open("invites"); }); document.body.append(tab); }
      const t = ones(n, "invite"); if (tab.textContent !== t) tab.textContent = t;
    }
    sheet.draw();
  }
  setInterval(update, 500);
  return { update, say: sheet.say };
}

// ------------------------------------------------------------------ the home page
export function homeFriends(btn) {
  const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
  const known = () => { try { return LOCAL ? !!localStorage.getItem("tn-test-uid") : Object.keys(localStorage).some(k => /^sb-.*-auth-token/.test(k)); } catch { return false; } };
  let ws = null, D = null, want = false, wait = 1000, timer = null, bar = null, barKey = "", barAt = 0, hid = null, sure = "";
  css();
  const op = (o, m) => { if (ws?.readyState === 1) ws.send(JSON.stringify({ t: "soc", op: o, ...m })); else sheet.say({ bad: true, msg: "No connection. Try again in a moment." }); };
  const join = (g, code) => go(g, code, myName() || D?.me.name);
  const sheet = makeSheet({ data: () => D, op, join, lobby: () => null });

  async function connect() {
    clearTimeout(timer); if (!want || document.visibilityState !== "visible" || (ws && ws.readyState < 2)) return;
    let jwt, given = ""; try { const a = await import("./auth.js"); jwt = await a.idToken(); given = a.currentUser()?.given || ""; } catch { return; }
    if (ws && ws.readyState < 2) return;
    const me = ws = new WebSocket(refereeWs());
    me.onopen = () => { wait = 1000; me.send(JSON.stringify({ t: "social", jwt, name: myName() || given })); };
    me.onclose = () => { if (ws === me) { ws = null; timer = setTimeout(connect, wait); wait = Math.min(wait * 2, 30000); } };
    me.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === "social") { D = m; draw(); link(); } else if (m.t === "socmsg") { if (!sheet.say(m)) { sheet.open("friends"); sheet.say(m); } } else if (m.t === "socpeek") confirmLink(m);
      else if (m.t === "autherr") { want = false; me.close(); }
    };
  }
  // out of sight = offline: friends shouldn't see a green dot for a forgotten tab
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { clearTimeout(hid); connect(); } else { clearTimeout(hid); hid = setTimeout(() => { const o = ws; ws = null; o?.close(); }, 20000); } });
  addEventListener("pageshow", e => { if (e.persisted) connect(); });

  // a friend link: /?friend=code. Kept while they sign in, since some sign-ins come back without the address.
  const Q = new URLSearchParams(location.search).get("friend"); let code = Q || null;
  try { if (Q) sessionStorage.setItem("tn-friend", Q); else code = sessionStorage.getItem("tn-friend"); } catch { /* storage off */ }
  if (Q) history.replaceState(null, "", location.pathname);
  let asked = null;
  function link() { if (code && asked !== ws) { asked = ws; ws.send(JSON.stringify({ t: "soc", op: "peek", code })); } }
  function confirmLink(m) {
    code = null; try { sessionStorage.removeItem("tn-friend"); } catch { /* storage off */ }
    if (!m.name || m.already) { sheet.open("friends"); return sheet.say(m.name ? { msg: `You and ${m.name} are already friends.` } : { bad: true, msg: "This friend link doesn't work. Ask for a new one." }); }
    show(`link:${m.code}`, `Be friends with ${m.name}?`, "Yes", () => { op("useLink", { code: m.code }); }, () => {});
  }

  function hide() { bar?.remove(); bar = null; barKey = ""; }
  function show(key, text, yes, onYes, onNo, no = "Not now") {
    if (key === barKey && bar) { bar.querySelector("span").textContent = text; bar.querySelector(".go").textContent = yes; bar._yes = onYes; return; }
    hide(); barKey = key; barAt = Date.now(); bar = document.createElement("div"); bar.id = "tnfrbar"; bar.setAttribute("role", "status");
    bar.innerHTML = `<span>${esc(text)}</span><button type="button" class="go">${esc(yes)}</button><button type="button" class="no">${esc(no)}</button>`; bar._yes = onYes;
    bar.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b || Date.now() - barAt < 600) return;      // it just slid in under a finger: not a real tap
      const y = bar._yes; if (b.classList.contains("go")) { if (y() !== false) hide(); } else { hide(); onNo(); }
    });
    document.body.append(bar);
  }
  function draw() {
    const on = D.friends.filter(f => f.on).length, n = D.asks.length + D.invites.length;
    btn.innerHTML = `Friends${on ? ` <small>${on} online</small>` : ""}${n ? ` <i aria-label="${n} new">${n}</i>` : ""}`; sheet.draw();
    if (barKey.startsWith("link:")) return;
    const [i] = D.invites; if (!i) return hide();
    if (D.invites.length > 1) return show("many", `${D.invites.length} invites are waiting`, "See them", () => { sheet.open("invites"); }, () => op("no", { id: "all" }));
    const leave = D.busy && D.busy.code !== i.code;
    show(i.id, sure === i.id ? `A bot takes over your ${gname(D.busy?.game)} seat. Join anyway?` : `${i.from} invited you to ${gname(i.game)}`, "Join", () => { if (leave && sure !== i.id) { sure = i.id; draw(); return false; } join(i.game, i.code); }, () => op("no", { id: i.id }));
  }
  btn.addEventListener("click", async () => { if (!known()) await (await import("./auth.js")).requireUser(); want = true; sheet.open(D?.invites.length ? "invites" : D?.asks.length ? "add" : "friends"); connect(); });
  if (known()) { want = true; connect(); }
  else if (code) import("./auth.js").then(a => a.requireUser()).then(() => { want = true; connect(); });
}
