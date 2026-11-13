// On-screen effects for special cards. Purely visual: a fixed, click-through layer above the table
// (a canvas for particles + DOM for banners), never touched by the app's re-renders.

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
let layer, canvas, ctx, parts = [], running = false, W = 0, H = 0, dpr = 1;

function ensure() {
  if (layer) return;
  layer = document.createElement("div");
  layer.id = "fx";
  layer.setAttribute("aria-hidden", "true");
  canvas = document.createElement("canvas");
  layer.append(canvas);
  document.body.append(layer);
  ctx = canvas.getContext("2d");
  const size = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + "px"; canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  size(); addEventListener("resize", size);
}

// ---------------- particles ----------------
const rand = (a, b) => a + Math.random() * (b - a);
function emit(n, f) { for (let i = 0; i < n; i++) parts.push({ age: 0, ...f(i) }); if (!running) { running = true; requestAnimationFrame(tick); } }

function tick(t) {
  ctx.clearRect(0, 0, W, H);
  parts = parts.filter(p => (p.age += 1) < p.life);
  for (const p of parts) {
    if (p.delay && p.age < p.delay) continue;
    p.vx *= p.drag ?? 0.985; p.vy = p.vy * (p.drag ?? 0.985) + (p.g ?? 0);
    p.x += p.vx; p.y += p.vy;
    if (p.spin) p.rot = (p.rot || 0) + p.spin;
    const k = 1 - p.age / p.life;
    ctx.globalAlpha = Math.max(0, Math.min(1, p.fade === false ? 1 : k * 1.4));
    ctx.save(); ctx.translate(p.x, p.y); if (p.rot) ctx.rotate(p.rot);
    if (p.add) ctx.globalCompositeOperation = "lighter";
    if (p.fire) p.color = k > .72 ? "rgba(255,236,170,.9)" : k > .48 ? "rgba(255,150,40,.8)" : k > .24 ? "rgba(225,60,18,.7)" : "rgba(70,40,34,.45)";
    if (p.text) { ctx.font = `${p.size}px serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(p.text, 0, 0); }
    else if (p.line) { ctx.strokeStyle = p.color; ctx.lineWidth = p.size; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-p.vx * p.line, -p.vy * p.line); ctx.stroke(); }
    else if (p.star) { ctx.fillStyle = p.color; star(p.size * (0.6 + 0.4 * Math.sin(p.age / 3))); }
    else { const r = p.size * (p.grow ? 1 + (1 - k) * p.grow : k * 0.7 + 0.3); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, p.color); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  if (parts.length) requestAnimationFrame(tick); else { running = false; ctx.clearRect(0, 0, W, H); }
}
function star(r) { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, rr = i % 2 ? r * 0.3 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); }

// ---------------- DOM pieces ----------------
function el(cls, html = "", ms = 1800) {
  const d = document.createElement("div"); d.className = cls; d.innerHTML = html;
  layer.append(d); setTimeout(() => d.remove(), ms); return d;
}
function shake(strength = 1) {
  if (reduce) return;
  const a = document.getElementById("app");
  a.style.setProperty("--shake", strength * 9 + "px");
  a.classList.remove("shake"); void a.offsetWidth; a.classList.add("shake");
  setTimeout(() => a.classList.remove("shake"), 650);
}
function flash(color, ms = 500) { el("fx-flash", "", ms).style.background = color; }
function vignette(color, ms = 1600) { el("fx-vig", "", ms).style.setProperty("--vc", color); }

// Big card swoop + caption. `from` = rect of the played card (or null → centre).
function banner(id, title, line, color, from) {
  const d = el("fx-banner", `<img src="cards/${id}@2x.webp" alt=""><div class="fx-title" style="--fc:${color}">${title}</div>${line ? `<div class="fx-line">${line}</div>` : ""}`, reduce ? 1300 : 1700);
  if (from && !reduce) {
    const cx = from.left + from.width / 2 - innerWidth / 2, cy = from.top + from.height / 2 - innerHeight / 2;
    d.style.setProperty("--fx", cx + "px"); d.style.setProperty("--fy", cy + "px");
  }
}

const centre = r => r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: W / 2, y: H / 2 };

function explode(c, big = 1) {
  flash("rgba(255,255,255,.9)", 380); shake(2.2 * big);
  el("fx-ring", "", 900).style.cssText += `left:${c.x}px;top:${c.y}px`;
  emit(reduce ? 25 : Math.round(180 * big), () => { const a = rand(0, 6.28), s = rand(3, 13) * big;
    return { x: c.x, y: c.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 0.15, drag: 0.96, life: rand(30, 70), size: rand(8, 24) * big, color: ["#fff1b8", "#ffb03a", "#ff5a1f", "#7a7a7a"][Math.floor(rand(0, 4))], grow: 0.8, add: Math.random() < .5 }; });
}

// ---------------- per-card effects ----------------
const EFFECTS = {
  dragon(r) {
    const c = centre(r);
    shake(1.4); flash("rgba(255,120,30,.28)", 450); vignette("rgba(160,30,0,.55)");
    emit(reduce ? 20 : 140, () => ({ x: c.x, y: c.y, vx: rand(-7, 7), vy: rand(-9, 2), g: 0.12, life: rand(45, 85), size: rand(10, 26), color: ["#ffcc55", "#ff7a1a", "#ff3b1f", "#ffe9a8"][Math.floor(rand(0, 4))], grow: 1.2 }));
    emit(reduce ? 0 : 40, () => ({ x: rand(0, W), y: H + 10, vx: rand(-.5, .5), vy: rand(-6, -3), life: rand(60, 100), size: rand(3, 7), color: "#ffb347" }));
  },
  fairy(r) {
    const c = centre(r);
    vignette("rgba(255,170,240,.25)", 1400);
    emit(reduce ? 15 : 90, i => { const a = rand(0, 6.28), s = rand(1, 4.5);
      return { x: c.x, y: c.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, g: -0.02, life: rand(50, 95), size: rand(4, 9), star: true, color: ["#fff6b0", "#ffc4f2", "#b7f3ff", "#ffffff"][i % 4] }; });
  },
  bomb(r) { // played: it goes off right there on the table
    const c = centre(r);
    setTimeout(() => explode(c, 1), reduce ? 0 : 180);
  },
  boom(r) { // kept for old callers: a full explosion with the word
    explode(centre(r), 1);
    el("fx-word", "BOOM!", 1200).style.setProperty("--fc", "#ff9b3d");
  },
  smoke(r) { // the bombed trick resolves: smoke drifts off the empty table
    const c = centre(r);
    emit(reduce ? 8 : 46, () => ({ x: c.x + rand(-70, 70), y: c.y + rand(-20, 30), vx: rand(-.7, .7), vy: rand(-2.2, -.6), g: -0.01, drag: .99, life: rand(60, 110), size: rand(18, 42), color: "rgba(120,116,110,.5)", grow: 1.4 }));
  },
  // ---- combos: a card meeting another card already in the trick ----
  inferno() { // Dragon lands on a Wizard: the whole screen catches fire, briefly
    shake(1.8); flash("rgba(255,140,40,.45)", 600);
    el("fx-inferno", "<i></i>", reduce ? 900 : 1900);
    if (reduce) return;
    emit(170, () => ({ x: rand(-30, W + 30), y: H + rand(10, 60), vx: rand(-.8, .8), vy: rand(-12, -5), g: 0.03, drag: .985, life: rand(45, 90), size: rand(30, 72), fire: true, add: true, grow: 0.5, delay: rand(0, 34) }));
    emit(80, () => ({ x: rand(0, W), y: H + 10, vx: rand(-1.5, 1.5), vy: rand(-14, -7), g: 0.05, life: rand(40, 80), size: 2, line: 2.5, color: "#ffd27a", add: true, delay: rand(0, 50) }));
  },
  enchant() { // Dragon and Fairy meet: the screen sparkles
    flash("rgba(255,220,250,.45)", 700);
    el("fx-enchant", "", reduce ? 1000 : 2100);
    const cols = ["#fff6b0", "#ffc4f2", "#b7f3ff", "#ffffff", "#e8c8ff"];
    emit(reduce ? 30 : 170, i => ({ x: rand(0, W), y: rand(0, H), vx: rand(-.3, .3), vy: rand(-.7, .1), g: 0, drag: 1, life: rand(40, 90), size: rand(4, 13), star: true, add: true, color: cols[i % 5], delay: rand(0, 60) }));
    if (reduce) return;
    emit(110, i => ({ x: rand(0, W), y: rand(-60, -5), vx: rand(-.6, .6), vy: rand(1.2, 3.2), g: 0.01, drag: 1, life: rand(90, 140), size: rand(2, 6), star: true, add: true, color: cols[i % 5], delay: rand(0, 40) }));
    emit(72, i => { const a = (i / 72) * 6.28 * 2, d = 20 + i * 3; return { x: W / 2 + Math.cos(a) * d, y: H * .44 + Math.sin(a) * d, vx: -Math.sin(a) * 2.2, vy: Math.cos(a) * 2.2, drag: .97, life: 60, size: rand(4, 8), star: true, add: true, color: cols[i % 5], delay: i * .5 }; });
  },
  megaboom(r) { // a Bomb lands on a Wizard or the Dragon: a bigger blast
    const c = centre(r);
    setTimeout(() => {
      explode(c, 1.6);
      if (reduce) return;
      setTimeout(() => el("fx-ring", "", 900).style.cssText += `left:${c.x}px;top:${c.y}px;border-color:rgba(255,120,60,.9)`, 160);
      emit(36, () => ({ x: c.x + rand(-10, 10), y: c.y, vx: rand(-14, 14), vy: rand(-18, -6), g: 0.45, drag: .99, life: rand(50, 80), size: rand(5, 10), spin: rand(-.3, .3), text: ["🃏", "✦", "▰"][Math.floor(rand(0, 3))], color: "#fff" }));
      emit(40, () => ({ x: c.x + rand(-40, 40), y: c.y + rand(-10, 20), vx: rand(-.8, .8), vy: rand(-3.5, -1.2), g: -0.01, drag: .99, life: rand(80, 130), size: rand(24, 52), color: "rgba(95,88,80,.5)", grow: 1.5, delay: rand(10, 30) }));
    }, reduce ? 0 : 180);
  },
  fizzle(r, word) { // a card that can't win any more: a sad little puff
    const c = centre(r);
    emit(reduce ? 6 : 26, () => ({ x: c.x + rand(-20, 20), y: c.y + rand(-20, 10), vx: rand(-.8, .8), vy: rand(-2, -.5), g: -0.01, life: rand(40, 70), size: rand(10, 22), color: "rgba(140,140,150,.55)", grow: 1.2 }));
    emit(reduce ? 0 : 14, () => ({ x: c.x, y: c.y, vx: rand(-2, 2), vy: rand(-3, 0), g: 0.2, life: rand(15, 30), size: 1.5, line: 2, color: "#9aa0b4" }));
    if (word) el("fx-word fx-small", word, 1200).style.setProperty("--fc", "#8f97b8");
  },
  werewolf() {
    vignette("rgba(10,20,60,.75)", 2000);
    el("fx-moon", "", 2000);
    el("fx-word", "Awooo!", 1700).style.setProperty("--fc", "#d8e4ff");
    emit(reduce ? 0 : 50, () => ({ x: rand(0, W), y: rand(H * .3, H), vx: rand(-.3, .3), vy: rand(-1.2, -.4), life: rand(60, 110), size: rand(2, 4), color: "#cfe0ff" }));
  },
  juggler(r) {
    const c = centre(r), cols = ["#4c86ee", "#2fb36a", "#e2493f", "#eeb52b"];
    if (reduce) return;
    for (let k = 0; k < 4; k++) {
      const o = document.createElement("div"); o.className = "fx-orb"; o.style.background = cols[k];
      o.style.left = c.x + "px"; o.style.top = c.y + "px"; o.style.animationDelay = k * 0.12 + "s";
      layer.append(o); setTimeout(() => o.remove(), 1700);
    }
  },
  jester(r) { // a little harlequin puff; Jesters are common, so no banner
    const c = centre(r), cols = ["#e2493f", "#eeb52b", "#4c86ee", "#2fb36a"];
    emit(reduce ? 6 : 34, i => { const a = rand(-2.7, -0.45), s = rand(2, 6);
      return { x: c.x, y: c.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 0.16, life: rand(30, 55), size: rand(3, 6), star: true, color: cols[i % 4] }; });
  },
  pass() { // everyone just passed a card left
    el("fx-pass", `<span>↺</span><b>Cards passed left</b>`, 1500);
  },
  cloud(r) {
    vignette("rgba(20,24,40,.7)", 1700);
    const bolt = () => { flash("rgba(220,230,255,.75)", 160); el("fx-bolt", `<svg viewBox="0 0 60 200"><path d="M34 0 L8 110 L28 110 L14 200 L52 76 L32 76 L48 0Z"/></svg>`, 420).style.left = rand(15, 75) + "%"; };
    bolt(); if (!reduce) setTimeout(bolt, 380);
    emit(reduce ? 0 : 160, () => ({ x: rand(-40, W), y: rand(-H * .4, 0), vx: 1.6, vy: rand(9, 14), g: 0, drag: 1, life: rand(40, 70), size: 1.4, line: 2.2, color: "rgba(170,195,255,.8)", fade: false }));
  },
  cloudBid() { el("fx-word", "Bid ±1", 1300).style.setProperty("--fc", "#b8c8ff"); },
  witch(r) {
    const c = centre(r);
    vignette("rgba(30,90,30,.45)", 1600);
    emit(reduce ? 15 : 90, i => ({ x: c.x + rand(-30, 30), y: c.y + rand(-10, 30), vx: Math.sin(i) * rand(.5, 2.4), vy: rand(-3.2, -1), g: -0.01, life: rand(55, 100), size: rand(14, 34), color: i % 3 ? "rgba(120,255,140,.55)" : "rgba(190,120,255,.5)", grow: 1.6 }));
  },
  swap(r) { // the Witch swap happens
    const c = centre(r);
    emit(reduce ? 10 : 60, i => { const a = (i / 60) * 6.28; return { x: c.x + Math.cos(a) * 60, y: c.y + Math.sin(a) * 60, vx: -Math.sin(a) * 3, vy: Math.cos(a) * 3, drag: 0.97, life: 50, size: 5, star: true, color: "#9dffb0" }; });
    el("fx-word", "Swapped!", 1100).style.setProperty("--fc", "#9dffb0");
  },
  vampire(r) {
    vignette("rgba(130,0,20,.55)", 1800);
    emit(reduce ? 4 : 22, i => { const left = i % 2 === 0; return { x: left ? -30 : W + 30, y: rand(H * .1, H * .7), vx: (left ? 1 : -1) * rand(5, 9), vy: rand(-1.5, 1.5), g: 0, drag: 1, life: 110, size: rand(22, 38), text: "🦇", fade: false, delay: rand(0, 25) }; });
  },
  shapeshifter(r) {
    const c = centre(r);
    if (!reduce) el("fx-morph", "", 1100).style.cssText += `left:${c.x}px;top:${c.y}px`;
    emit(reduce ? 10 : 70, i => { const a = rand(0, 6.28), s = rand(1, 5); return { x: c.x, y: c.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(30, 60), size: rand(6, 14), color: i % 2 ? "rgba(162,114,255,.8)" : "rgba(255,210,120,.7)" }; });
  },
  wizard(r) { // a Wizard (or Shapeshifter-as-Wizard) is played: quick arcane burst
    const c = centre(r);
    emit(reduce ? 6 : 36, () => { const a = rand(0, 6.28), s = rand(2, 6); return { x: c.x, y: c.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(20, 40), size: 2, line: 3, color: "#a8ccff" }; });
  },
};

const INFO = {
  dragon: ["Dragon!", "Beats every Wizard — unless the Fairy is here", "#ff7a2a"],
  fairy: ["Fairy", "The only card that beats the Dragon", "#ffc4f2"],
  bomb: ["Bomb", "Nobody will win this trick", "#ffb03a"],
  juggler: ["Juggler", "7½ · everyone passes a card left after this trick", "#eeb52b"],
  cloud: ["Cloud", "9¾ · the trick's winner must change their bid", "#b8c8ff"],
  witch: ["Witch", "Will swap a card with the trick", "#7dff9a"],
  vampire: ["Vampire", "Copies the trump card", "#ff4d5e"],
  shapeshifter: ["Shapeshifter", "Wizard or Jester — its player decides", "#c9a7ff"],
  werewolf: ["Werewolf!", "Swapped for the trump card — new trump called", "#d8e4ff"],
};

// Public: the special card `kind` was played (rect = its card on the table, if visible).
// `combo` (optional) = { fx, line, word }: this card meets one already in the trick; its effect replaces the card's own.
export function playFx(kind, id, rect, who, extra = "", combo = null) {
  ensure();
  const info = INFO[kind];
  if (info) banner(id, info[0], [who, combo?.line || extra || info[1]].filter(Boolean).join(" · "), info[2], rect);
  (EFFECTS[combo?.fx || kind] || (() => {}))(rect, info ? null : combo?.word);
}

// Public: an effect with no banner (boom, pass, cloudBid, swap, wizard).
export function burst(kind, rect, word) { ensure(); (EFFECTS[kind] || (() => {}))(rect, word); }

// Public: the finished trick's cards sweep into the winner's seat tile. `hide` hides the real trick cards as the copies leave.
export function flyWin(cards, to, mine, hide) {
  ensure();
  if (!to || !cards.length) return;
  setTimeout(() => {
    const tx = to.left + to.width / 2, ty = to.top + to.height / 2;
    if (!reduce) {
      hide();
      cards.forEach((c, i) => {
        const d = document.createElement("img"); d.className = "fx-fly"; d.src = `cards/${c.id}.webp`; d.alt = "";
        Object.assign(d.style, { left: c.r.left + "px", top: c.r.top + "px", width: c.r.width + "px", animationDelay: i * 45 + "ms" });
        d.style.setProperty("--dx", tx - c.r.left - c.r.width / 2 + "px"); d.style.setProperty("--dy", ty - c.r.top - c.r.height / 2 + "px");
        layer.append(d); setTimeout(() => d.remove(), 700 + i * 45);
      });
    }
    setTimeout(() => {
      Object.assign(el("fx-glow", "", 900).style, { left: to.left + "px", top: to.top + "px", width: to.width + "px", height: to.height + "px" });
      emit(reduce ? 4 : mine ? 40 : 14, () => { const a = rand(0, 6.28), s = rand(1, mine ? 4.5 : 2.5);
        return { x: tx, y: ty, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(25, 45), size: rand(3, 6), star: true, color: "#ffe9a8" }; });
    }, reduce ? 0 : 560);
  }, 650);
}

// Public: your own round result, the moment the round is scored.
export function result(r) {
  ensure();
  const made = r.bid === r.won, off = Math.abs(r.bid - r.won);
  el("fx-word", made ? "Nailed it!" : `${r.won > r.bid ? "Over" : "Under"} by ${off}`, 1500).style.setProperty("--fc", made ? "#7be3a4" : "#ff7b6b");
  if (made) emit(reduce ? 20 : 120, i => ({ x: rand(0, W), y: -10, vx: rand(-1, 1), vy: rand(2, 5), g: 0.05, drag: 1, life: rand(70, 120), size: rand(4, 8), star: true,
    color: ["#7be3a4", "#ffe9a8", "#ffffff", "#e3c375"][i % 4] }));
  else shake(0.6);
}

// Public: game-start welcome on every screen. Tap to skip.
export function welcome() {
  ensure();
  const words = "Welcome to Dhruv's Vibe Coded Wizard".split(" ");
  const d = document.createElement("div");
  d.className = "fx-welcome";
  d.innerHTML = `<div class="wl-fan">${["blue-wizard", "sp-dragon", "red-wizard", "sp-fairy", "green-wizard", "sp-witch", "yellow-wizard"]
      .map((id, i) => `<img src="cards/${id}@2x.webp" alt="" style="--i:${i - 3}">`).join("")}</div>
    <h1>${words.map((w, i) => `<span style="animation-delay:${0.5 + i * 0.16}s">${w}</span>`).join(" ")}</h1>
    <p>Manifest his greatness and you may win</p><small>Tap to start</small>`;
  document.body.append(d);
  // Always on screen for at least 3 whole seconds; after that a tap skips it.
  const shownAt = Date.now();
  const close = () => { if (Date.now() - shownAt < 3000 || d.classList.contains("out")) return; d.classList.add("out"); setTimeout(() => d.remove(), 500); };
  d.addEventListener("pointerdown", close);
  setTimeout(close, 5200);
  if (!reduce) {
    setTimeout(() => emit(160, i => { const a = rand(0, 6.28), sp = rand(2, 9);
      return { x: W / 2, y: H * 0.42, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, g: 0.05, life: rand(60, 120), size: rand(4, 10), star: true,
        color: ["#ffe9a8", "#e3c375", "#ffffff", "#b7d2ff", "#ffc4f2"][i % 5] }; }), 450);
    setTimeout(() => emit(70, () => ({ x: rand(0, W), y: -10, vx: rand(-.6, .6), vy: rand(1.5, 3.5), g: 0.01, drag: 1, life: rand(110, 170), size: rand(3, 7), star: true, color: "#e3c375" })), 1400);
  }
}
