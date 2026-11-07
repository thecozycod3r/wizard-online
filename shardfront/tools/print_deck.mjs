// Renders the full Shardfront card deck (47 territory cards + 2 wilds + card back) to a print PDF, 9 poker-size cards per A4 page.
// Usage: node shardfront/tools/print_deck.mjs [out.pdf]   (serve wizard-deck/online on :8780 first)
import { chromium } from '/Users/dhruvshricharan/node_modules/playwright/index.mjs';
import { EARTH } from '../earth.js';
import { CARDS } from '../classic-engine.js';
const out = process.argv[2] || 'shardfront-deck.pdf';
const INK = ["#2f7f8f", "#5d8a2f", "#a33f55", "#b9792a", "#6a4f9a", "#1f8f78"], UNIT = { drone: "Drone", mech: "Mech", railgun: "Railgun", wild: "Wild" };
const bbox = d => { const n = d.match(/-?\d+(?:\.\d+)?/g).map(Number); let a = 1e9, b = 1e9, c = -1e9, e = -1e9;
  for (let i = 0; i + 1 < n.length; i += 2) { a = Math.min(a, n[i]); c = Math.max(c, n[i]); b = Math.min(b, n[i + 1]); e = Math.max(e, n[i + 1]); }
  const p = Math.max(c - a, e - b) * .08; return [a - p, b - p, c - a + 2 * p, e - b + 2 * p]; };
const face = c => { const t = c.t === null ? null : EARTH.terr[c.t], ink = t ? INK[t.region] : "#f3d48a", bb = t && bbox(t.d);
  return `<div class="card"><div class="art" style="background-image:url(/shardfront/art/cards/${c.symbol}.webp)"></div>
  ${t ? `<svg class="shape" viewBox="${bb.join(' ')}" preserveAspectRatio="xMidYMid meet"><path d="${t.d}" fill="${ink}" stroke="#f3d48a" stroke-width="${(bb[2] / 70).toFixed(2)}" fill-rule="evenodd"/></svg>` : ''}
  <div class="unit">${UNIT[c.symbol]}</div>
  <div class="txt" style="--ink:${ink}"><b>${t ? t.name : 'Wild'}</b><small>${t ? EARTH.regions[t.region].name + ' · +' + EARTH.regions[t.region].bonus + ' region' : 'Counts as any unit'}</small></div></div>`; };
const pages = [], all = [...CARDS.map(face), ...Array(9).fill('<div class="card back"></div>')];
for (let i = 0; i < all.length; i += 9) pages.push(`<section>${all.slice(i, i + 9).join('')}</section>`);
const html = `<!doctype html><meta charset="utf-8"><style>
@page{size:A4;margin:0}body{margin:0;font-family:Georgia,serif}section{width:210mm;height:297mm;display:grid;grid-template-columns:repeat(3,63mm);grid-auto-rows:88mm;gap:2mm;justify-content:center;align-content:center;page-break-after:always}
.card{position:relative;overflow:hidden;border-radius:3mm;background:#08140f;color:#fff;outline:.2mm dashed #999;outline-offset:.8mm}
.art{position:absolute;inset:0;background:center 70%/cover}.art::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,#08140fe6 0,#08140f30 50%,#08140ff2 82%)}
.shape{position:absolute;left:12%;top:5%;width:76%;height:40%;filter:drop-shadow(0 .6mm .8mm #000)}
.unit{position:absolute;top:2.5mm;right:3mm;font:700 2.6mm/1 sans-serif;letter-spacing:.3mm;text-transform:uppercase;color:#f3d48a}
.txt{position:absolute;left:0;right:0;bottom:0;padding:2.4mm 3mm 3mm;border-top:1.2mm solid var(--ink)}.txt b{display:block;font-size:4.2mm}.txt small{font:2.7mm sans-serif;opacity:.85}
.back{background:url(/shardfront/art/cards/back.webp) center/cover}</style>${pages.join('')}`;
const fs = await import('node:fs'); const tmp = new URL('../art/cards/_print.html', import.meta.url); fs.writeFileSync(tmp, html);
const b = await chromium.launch(), p = await b.newPage(); await p.goto('http://127.0.0.1:8780/shardfront/art/cards/_print.html', { waitUntil: 'networkidle' });
await p.pdf({ path: out, format: 'A4', printBackground: true }); await b.close(); fs.unlinkSync(tmp); console.log('wrote', out, CARDS.length, 'cards');
