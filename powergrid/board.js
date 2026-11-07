// Power Grid board: real geography baked once into a picture (Codex textures, regions washed in their colours, unused regions
// dimmed), with the network drawn live on top: pipelines, connection costs and city sockets with three house slots.
import { GEO } from "./geo.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const TEX = ["meadow", "forest", "mountain", "inksea", "parchment"];
let texP = null;
const loadTex = () => (texP ||= Promise.all(TEX.map(k => new Promise(res => {
  const i = new Image(); i.onload = () => res([k, i]); i.onerror = () => res([k, null]); i.src = `art/tex/${k}.webp?v=1`;
}))).then(Object.fromEntries));
const baked = new Map();

// the visible window: the selected regions' cities plus a margin
export function boundsFor(map, cities, active) {
  const g = GEO[map], pts = cities.filter(c => active.has(c.id)).map(c => g.cities[+c.id]);
  const x0 = Math.max(0, Math.min(...pts.map(p => p[0])) - 80), y0 = Math.max(0, Math.min(...pts.map(p => p[1])) - 70);
  const x1 = Math.min(g.w, Math.max(...pts.map(p => p[0])) + 80), y1 = Math.min(g.h, Math.max(...pts.map(p => p[1])) + 60);
  return { x0, y0, w: x1 - x0, h: y1 - y0 };
}

function picture(map, regions, colors, onReady) {
  const key = `${map}:${regions.join(",")}`;
  let b = baked.get(key);
  if (!b) {
    b = {}; baked.set(key, b);
    loadTex().then(tex => {
      const g = GEO[map], S = Math.min(2.4, 3000 / g.w), c = document.createElement("canvas");
      c.width = Math.round(g.w * S); c.height = Math.round(g.h * S);
      const x = c.getContext("2d"); x.setTransform(S, 0, 0, S, 0, 0); x.lineJoin = x.lineCap = "round";
      const pat = (n, size, dx = 0, dy = 0) => { const i = tex[n]; if (!i) return "#55645a"; const p = x.createPattern(i, "repeat"); p.setTransform(new DOMMatrix().translate(dx, dy).scale(size / i.width)); return p; };
      x.fillStyle = pat("inksea", 230); x.fillRect(0, 0, g.w, g.h);
      x.fillStyle = "rgba(6,20,26,.55)"; x.fillRect(0, 0, g.w, g.h);
      const others = new Path2D(g.others), land = new Path2D(g.land);
      x.fillStyle = pat("parchment", 300); x.fill(others);
      x.save(); x.globalCompositeOperation = "multiply"; x.fillStyle = "rgba(48,60,54,.85)"; x.fill(others); x.restore();
      x.strokeStyle = "rgba(220,230,215,.18)"; x.lineWidth = 1; x.stroke(others);
      x.save(); x.shadowColor = "rgba(0,0,0,.7)"; x.shadowBlur = 14 * S; x.shadowOffsetY = 3 * S; x.fillStyle = "#56664f"; x.fill(land); x.restore();
      g.regions.forEach((d, i) => {
        const p = new Path2D(d), on = regions.includes(i);
        // the region's own colour, with painted terrain worked into it
        x.fillStyle = colors[i]; x.fill(p);
        x.save(); x.globalCompositeOperation = "overlay"; x.globalAlpha = .75; x.fillStyle = pat(i % 3 === 1 ? "forest" : "meadow", 150, i * 41, i * 29); x.fill(p); x.restore();
        x.save(); x.globalCompositeOperation = "multiply"; x.globalAlpha = .3; x.fillStyle = pat("mountain", 210, i * 13, i * 7); x.fill(p); x.restore();
        x.save(); x.globalCompositeOperation = "multiply"; x.globalAlpha = .18; x.fillStyle = "#3a4a3e"; x.fill(p); x.restore();
        if (!on) { x.save(); x.globalCompositeOperation = "saturation"; x.fillStyle = "#808080"; x.fill(p); x.restore(); x.fillStyle = "rgba(8,14,12,.62)"; x.fill(p); }
      });
      x.save(); x.setLineDash([6, 5]); x.strokeStyle = "rgba(255,248,225,.55)"; x.lineWidth = 1.6;
      for (const d of g.regions) x.stroke(new Path2D(d));
      x.restore();
      x.strokeStyle = "rgba(10,14,12,.9)"; x.lineWidth = 3.4; x.stroke(land);
      x.strokeStyle = "rgba(250,240,210,.75)"; x.lineWidth = 1.2; x.stroke(land);
      const v = x.createRadialGradient(g.w / 2, g.h / 2, Math.min(g.w, g.h) * .35, g.w / 2, g.h / 2, Math.max(g.w, g.h) * .72);
      v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.55)"); x.fillStyle = v; x.fillRect(0, 0, g.w, g.h);
      c.toBlob(bl => { b.url = URL.createObjectURL(bl); onReady(); }, "image/webp", .9);
    });
  }
  return b.url || null;
}

// each city's name goes where it covers the fewest sockets, cost chips and other names, and stays inside the frame
function placeLabels(list, P, B, f, chipBoxes) {
  const R = 20 * f, placed = [], out = {}, socks = list.map(c => P(c.id));
  const hit = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
  const frame = { x0: B.x0 + 3 * f, x1: B.x0 + B.w - 3 * f, y0: B.y0 + 3 * f, y1: B.y0 + B.h - 3 * f };
  for (const c of list.slice().sort((a, b) => b.on - a.on)) {
    const [x, y] = P(c.id), w = (c.name.length * 7.6 + 4) * f, h = 14 * f;
    const cands = [[x, y - 25 * f, "middle", 0], [x, y + 35 * f, "middle", 1], [x + 23 * f, y + 5 * f, "start", 1.2], [x - 23 * f, y + 5 * f, "end", 1.2],
      [x + 14 * f, y - 22 * f, "start", 1.6], [x - 14 * f, y - 22 * f, "end", 1.6], [x + 14 * f, y + 32 * f, "start", 1.9], [x - 14 * f, y + 32 * f, "end", 1.9]];
    let best = null;
    for (const [tx, ty, anchor, pref] of cands) {
      const x0 = anchor === "middle" ? tx - w / 2 : anchor === "start" ? tx : tx - w, bx = { x0, x1: x0 + w, y0: ty - 11 * f, y1: ty + 3 * f };
      let cost = pref * 25 * f * f + (w * h - hit(bx, frame)) * 8;
      for (const p of socks) cost += hit(bx, { x0: p[0] - R, x1: p[0] + R, y0: p[1] - R, y1: p[1] + R }) * (c.on ? 3 : 1);
      for (const o of chipBoxes) cost += hit(bx, o) * 2.5;
      for (const o of placed) cost += hit(bx, o) * 4;
      if (!best || cost < best.cost) best = { cost, tx, ty, anchor, bx };
    }
    placed.push(best.bx); out[c.id] = best;
  }
  return out;
}

// → html for the board. o: { map, cities, edges, active:Set, regions, colors, seat:[colors], players, me, selected, path:[ids], quotes, onReady }
export function boardHtml(o) {
  const g = GEO[o.map], B = boundsFor(o.map, o.cities, o.active), url = picture(o.map, o.regions, o.colors, o.onReady);
  const P = id => g.cities[+id], vb = `${B.x0} ${B.y0} ${B.w} ${B.h}`;
  // a big window shrinks on screen: scale marks with it so names and costs stay readable
  const f = Math.max(1, Math.max(B.h / 600, B.w / 1000));
  const onRoute = (a, b) => o.path.some((x, i) => i && ((x === a && o.path[i - 1] === b) || (x === b && o.path[i - 1] === a)));
  let s = `<svg class="network" viewBox="${vb}" preserveAspectRatio="none" style="--f:${f.toFixed(3)}" role="img" aria-label="Map. Select a city to see what connecting it costs."><defs>
    <radialGradient id="sock" cx=".4" cy=".32" r=".8"><stop offset="0" stop-color="#55615b"/><stop offset=".6" stop-color="#222b28"/><stop offset="1" stop-color="#0d1311"/></radialGradient>
    <linearGradient id="chip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf4dc"/><stop offset="1" stop-color="#ddcfa6"/></linearGradient>
    <filter id="nsh" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000" flood-opacity=".7"/></filter></defs>`;
  const lines = [], chips = [], chipBoxes = [];
  for (const [a, b, cost] of o.edges) {
    const A = P(a), Bp = P(b), on = o.active.has(a) && o.active.has(b), hot = onRoute(a, b);
    if (!on && !(o.active.has(a) || o.active.has(b))) continue;
    lines.push(`<g class="pipe ${on ? "" : "off"} ${hot ? "hot" : ""}"><path class="case" d="M${A[0]} ${A[1]}L${Bp[0]} ${Bp[1]}"/><path class="core" d="M${A[0]} ${A[1]}L${Bp[0]} ${Bp[1]}"/><path class="shine" d="M${A[0]} ${A[1]}L${Bp[0]} ${Bp[1]}"/></g>`);
    if (on) { const mx = (A[0] + Bp[0]) / 2, my = (A[1] + Bp[1]) / 2, w = (cost >= 10 ? 25 : 20) * f, h = 18 * f; chipBoxes.push({ x0: mx - w / 2, x1: mx + w / 2, y0: my - h / 2, y1: my + h / 2 }); chips.push(`<g class="cost ${hot ? "hot" : ""}"><rect x="${mx - w / 2}" y="${my - h / 2}" width="${w}" height="${h}" rx="${h / 2}"/><text x="${mx}" y="${my + 4.3 * f}">${cost}</text></g>`); }
  }
  s += lines.join("") + chips.join("");
  const slotXY = [[-8, -3], [8, -3], [0, 9]];
  const shown = o.cities.filter(c => o.active.has(c.id) || o.edges.some(([a, b]) => (a === c.id && o.active.has(b)) || (b === c.id && o.active.has(a)))).map(c => ({ ...c, on: o.active.has(c.id) ? 1 : 0 }));
  const L = placeLabels(shown, P, B, f, chipBoxes);
  const names = [];
  for (const c of shown) {
    const [x, y] = P(c.id), on = !!c.on, owners = o.players.filter(p => p.cities.includes(c.id)), mine = owners.some(p => p.id === o.me), sel = o.selected === c.id, lb = L[c.id];
    const q = o.quotes?.[c.id], ring = o.colors[c.region];
    s += `<g class="city ${on ? "" : "inactive"} ${sel ? "selected" : ""} ${mine ? "owned-city" : ""}" ${on ? `tabindex="0" role="button" data-act="city" data-id="${c.id}" aria-label="${esc(c.name)}, ${owners.length} houses"` : ""}>
      <title>${esc(c.name)} · ${owners.length} houses${q?.cost ? ` · ${q.cost} E to build` : ""}</title>
      ${sel ? `<circle class="halo" cx="${x}" cy="${y}" r="${27 * f}"/>` : ""}
      <circle class="city-target" cx="${x}" cy="${y}" r="${19 * f}" fill="url(#sock)" stroke="${ring}" filter="url(#nsh)"/>
      ${slotXY.map(([dx, dy], i) => { const o2 = owners[i], z = 11 * f; return `<rect class="slot ${o2 ? "full" : ""}" x="${x + dx * f - z / 2}" y="${y + dy * f - z / 2}" width="${z}" height="${z}" rx="${2.5 * f}" fill="${o2 ? o.seat[o.players.indexOf(o2)] : "rgba(255,255,255,.08)"}"/>`; }).join("")}
      </g>`;
    names.push(`<text class="city-name ${on ? "" : "off"}" x="${lb.tx.toFixed(1)}" y="${lb.ty.toFixed(1)}"${lb.anchor === "middle" ? "" : ` style="text-anchor:${lb.anchor}"`}>${esc(c.name)}</text>`);
  }
  // names sit on their own layer above every socket, so a city's tap target is just its socket
  s += `<g class="names" aria-hidden="true">${names.join("")}</g></svg>`;
  return `<div class="pgmap ${url ? "" : "raw"}" style="--ar:${(B.w / B.h).toFixed(4)}">${url ? `<div class="pgart" style="background-image:url(${url});background-size:${(GEO[o.map].w / B.w * 100).toFixed(3)}% ${(GEO[o.map].h / B.h * 100).toFixed(3)}%;background-position:${(B.x0 / Math.max(1, GEO[o.map].w - B.w) * 100).toFixed(3)}% ${(B.y0 / Math.max(1, GEO[o.map].h - B.h) * 100).toFixed(3)}%"></div>` : ""}${s}</div>`;
}
