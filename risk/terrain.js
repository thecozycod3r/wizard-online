// Bakes a board into one image: Codex-painted textures, relief, ink borders, labels, sea routes. Ownership and armies are drawn
// live on top (app.js), so the expensive picture is made once per map and stays decoded between renders.
import { center, corner, genMap, geometry } from "./map.js";
import { EARTH } from "./earth.js";

const TEX = ["meadow", "forest", "mountain", "desert", "tundra", "marsh", "sea", "inksea", "parchment"];
const BIOMES = ["meadow", "forest", "mountain", "desert", "tundra", "marsh"];
// antique atlases tint each land mass along its edge: our own set of inks, one per continent
const CONT_INK = ["#2f7f8f", "#5d8a2f", "#a33f55", "#b9792a", "#6a4f9a", "#1f8f78"];
const FONT = '"Spectral SC", Georgia, serif';

const boards = new Map();
export function boardOf(v) {
  const key = v.mapId === "isles" ? `isles:${v.seed}` : "earth";
  if (boards.has(key)) return boards.get(key);
  let b;
  if (v.mapId === "isles") { const map = genMap(v.seed); b = { key, kind: "isles", map, geo: geometry(map) }; }
  else {
    const world = EARTH;
    const d = world.terr.map(t => t.d);
    b = { key, kind: "earth", map: world, geo: { tpath: d, outline: d, base: d.join(""), x0: 0, y0: 0, w: world.w, h: world.h, vb: `0 0 ${world.w} ${world.h}` } };
  }
  boards.set(key, b);
  return b;
}

let texP = null;
const loadTex = () => (texP ||= Promise.all(TEX.map(k => new Promise(res => {
  const i = new Image(); i.onload = () => res([k, i]); i.onerror = () => res([k, null]); i.src = `art/tex/${k}.webp?v=1`;
}))).then(Object.fromEntries));

// the finished picture's URL, or null while it is being painted (onReady fires once it exists)
export function terrainURL(b, onReady) {
  if (b.url) return b.url;
  if (!b.baking) {
    b.baking = (async () => {
      const tex = await loadTex();
      try { await document.fonts?.load(`700 20px ${FONT}`); } catch { /* falls back to Georgia */ }
      const c = paint(b, tex);
      c.toBlob(blob => { b.url = URL.createObjectURL(blob); onReady(); }, "image/webp", 0.92);
    })();
  }
  return null;
}

function paint(b, tex) {
  const { geo } = b, S = Math.min(3, 2600 / geo.w);
  const c = document.createElement("canvas"); c.width = Math.round(geo.w * S); c.height = Math.round(geo.h * S);
  const g = c.getContext("2d");
  g.setTransform(S, 0, 0, S, -geo.x0 * S, -geo.y0 * S);
  g.lineJoin = g.lineCap = "round";
  const pat = (name, size, dx = 0, dy = 0) => {
    const img = tex[name]; if (!img) return "#8a8f7a";
    const p = g.createPattern(img, "repeat"), k = size / img.width;
    p.setTransform(new DOMMatrix().translate(dx, dy).scale(k)); return p;
  };
  if (b.kind === "earth") paintEarth(b, g, S, pat); else paintIsles(b, g, S, pat);
  // the sheet: burnt edges and a double ruled frame
  const { x0, y0, w, h } = geo, v = g.createRadialGradient(x0 + w / 2, y0 + h / 2, h * .45, x0 + w / 2, y0 + h / 2, w * .68);
  v.addColorStop(0, "rgba(20,12,4,0)"); v.addColorStop(1, "rgba(20,12,4,.5)");
  g.fillStyle = v; g.fillRect(x0, y0, w, h);
  g.strokeStyle = "rgba(244,226,180,.5)"; g.lineWidth = 1.4; g.strokeRect(x0 + 5, y0 + 5, w - 10, h - 10);
  g.lineWidth = .5; g.strokeRect(x0 + 8, y0 + 8, w - 16, h - 16);
  return c;
}

function paintEarth(b, g, S, pat) {
  const { map, geo } = b, land = new Path2D(geo.base), sea = pat("inksea", 170);
  g.fillStyle = sea; g.fillRect(0, 0, geo.w, geo.h);
  // engraved water lines following the coast
  for (const i of [3, 2, 1]) {
    g.strokeStyle = "rgba(24,52,58,.3)"; g.lineWidth = 3 + i * 5; g.stroke(land);
    g.strokeStyle = sea; g.lineWidth = 2.2 + i * 5; g.stroke(land);
  }
  g.save(); g.shadowColor = "rgba(20,12,4,.6)"; g.shadowBlur = 5 * S; g.shadowOffsetY = 1.5 * S; g.fillStyle = pat("parchment", 240); g.fill(land); g.restore();
  for (const t of map.terr) {
    const p = new Path2D(t.d);
    g.fillStyle = pat("parchment", 240, t.id * 13, t.id * 7); g.fill(p);
    g.save(); g.globalCompositeOperation = "multiply"; g.globalAlpha = .62; g.fillStyle = pat(t.terrain, 92, t.id * 31, t.id * 17); g.fill(p); g.restore();
    g.save(); g.clip(p); g.strokeStyle = CONT_INK[t.region]; g.globalAlpha = .5; g.lineWidth = 7; g.stroke(p); g.restore();
  }
  g.strokeStyle = "rgba(44,27,12,.88)"; g.lineWidth = .85;
  for (const t of map.terr) g.stroke(new Path2D(t.d));
  // sea routes
  const dot = (x, y) => { g.beginPath(); g.arc(x, y, 1.9, 0, 6.3); g.fillStyle = "#7c1d16"; g.fill(); g.strokeStyle = "rgba(255,240,205,.8)"; g.lineWidth = .5; g.stroke(); };
  const route = (x1, y1, x2, y2) => { g.save(); g.strokeStyle = "rgba(124,29,22,.9)"; g.lineWidth = 1.05; g.setLineDash([3.2, 2.4]); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.restore(); };
  for (const [, , x1, y1, x2, y2] of map.links) { route(x1, y1, x2, y2); dot(x1, y1); dot(x2, y2); }
  for (const [, , x1, y1, x2, y2] of map.wraps) { route(x1, y1, 8, y1); route(x2, y2, geo.w - 8, y2); dot(x1, y1); dot(x2, y2); }
  compass(g, geo.w * .085, geo.h * .8, 26);
  // a province whose token had to move keeps a pin and a leader line
  for (const t of map.terr) if (Math.hypot(t.tx - t.lx, t.ty - t.ly) > 5) {
    g.strokeStyle = "rgba(44,27,12,.9)"; g.lineWidth = .8; g.beginPath(); g.moveTo(t.lx, t.ly); g.lineTo(t.tx, t.ty); g.stroke();
    g.fillStyle = "#2c1b0c"; g.beginPath(); g.arc(t.lx, t.ly, 1.5, 0, 6.3); g.fill();
  }
}

function compass(g, x, y, r) {
  g.save(); g.translate(x, y);
  g.strokeStyle = "rgba(244,226,180,.75)"; g.lineWidth = .7;
  for (const k of [1, .72]) { g.beginPath(); g.arc(0, 0, r * k, 0, 6.3); g.stroke(); }
  for (let i = 0; i < 8; i++) {
    const long = i % 2 === 0, len = r * (long ? .98 : .6), w = r * (long ? .13 : .09);
    g.save(); g.rotate(i * Math.PI / 4);
    g.beginPath(); g.moveTo(0, -len); g.lineTo(w, -w); g.lineTo(0, 0); g.closePath(); g.fillStyle = "rgba(244,226,180,.92)"; g.fill();
    g.beginPath(); g.moveTo(0, -len); g.lineTo(-w, -w); g.lineTo(0, 0); g.closePath(); g.fillStyle = "rgba(60,38,16,.9)"; g.fill();
    g.restore();
  }
  g.fillStyle = "rgba(244,226,180,.95)"; g.font = `700 8px ${FONT}`; g.textAlign = "center"; g.fillText("N", 0, -r - 3);
  g.restore();
}

function paintIsles(b, g, S, pat) {
  const { map, geo } = b, land = new Path2D(geo.base);
  g.fillStyle = pat("sea", 170); g.fillRect(geo.x0, geo.y0, geo.w, geo.h);
  g.save(); g.shadowColor = "rgba(130,225,210,.7)"; g.shadowBlur = 16 * S; g.fillStyle = "#3f8f8c"; g.fill(land); g.restore();
  // tile thickness: a cliff under the land
  g.save(); g.translate(0, 4.5); g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 6 * S; g.shadowOffsetY = 2 * S; g.fillStyle = "#3b2a1a"; g.fill(land); g.restore();
  const order = BIOMES.map((n, i) => [Math.sin(map.seed + i * 91.7), n]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  map.regions.forEach((r, ri) => {
    const p = new Path2D(r.terrs.map(t => geo.tpath[t]).join(""));
    g.fillStyle = pat(order[ri % order.length], 110, ri * 37, ri * 23); g.fill(p); g.lineWidth = .8; g.strokeStyle = g.fillStyle; g.stroke(p);
  });
  // each hex is a carved tile: lit from the top left
  for (const t of map.terr) for (const k of t.hexes) {
    const [x, y] = center(k), cs = [0, 1, 2, 3, 4, 5].map(j => corner(x, y, j)).map(([a, c]) => [x + (a - x) * .93, y + (c - y) * .93]);
    const shade = (ids, col) => { g.beginPath(); ids.forEach((i, n) => (n ? g.lineTo(...cs[i]) : g.moveTo(...cs[i]))); g.strokeStyle = col; g.lineWidth = 1.1; g.stroke(); };
    shade([3, 4, 5, 0], "rgba(255,250,225,.26)"); shade([0, 1, 2, 3], "rgba(0,0,0,.3)");
  }
  g.strokeStyle = "rgba(25,16,8,.5)"; g.lineWidth = 1; g.stroke(new Path2D(geo.thin));
  g.strokeStyle = "rgba(20,12,6,.92)"; g.lineWidth = 2.8; g.stroke(new Path2D(geo.thick));
  g.strokeStyle = "rgba(247,233,195,.85)"; g.lineWidth = 1.5; g.stroke(new Path2D(geo.coast));
}
