// Century: Spice Road card data. The rules give the counts (10 starting cards, 43 merchant cards, 36 point cards) but not the faces,
// so this is a Table Night set built to the same pattern. Spices by worth: Y turmeric 1 · R saffron 2 · G cardamom 3 · B cinnamon 4.
// Spice cards make about 3–4 worth; trades gain 1–4 worth (bigger trades gain more); point cards are worth the spices they need
// (Y1 R2 G3 B4) plus 1 for five-spice orders, so 6 to 21 points.
export const C = ["Y", "R", "G", "B"], WORTH = { Y: 1, R: 2, G: 3, B: 4 };
export const NAME = { Y: "Turmeric", R: "Saffron", G: "Cardamom", B: "Cinnamon" };
export const bag = s => { const b = { Y: 0, R: 0, G: 0, B: 0 }; for (const ch of s) b[ch]++; return b; };
export const worth = b => C.reduce((s, c) => s + b[c] * WORTH[c], 0);
export const size = b => C.reduce((s, c) => s + b[c], 0);

const SPICE = ["YYY", "YYYY", "YR", "YYR", "RR", "G", "YG", "B"];
const TRADES = [
  ["YY", "G"], ["YYY", "B"], ["YYY", "RRR"], ["YYYY", "GG"], ["YYYY", "RB"], ["YYYYY", "BB"], ["YYYYY", "GGG"],
  ["R", "YYY"], ["RR", "GG"], ["RR", "YYB"], ["RR", "YYYG"], ["RRR", "BB"], ["RRR", "GGG"], ["RRR", "YGB"],
  ["G", "RR"], ["G", "YYYR"], ["GG", "BB"], ["GG", "YRRB"], ["GGG", "BBB"], ["GG", "RRRY"],
  ["B", "GG"], ["B", "RRR"], ["B", "YYGG"], ["BB", "GGGR"], ["BB", "YRGGG"],
  ["YR", "B"], ["YG", "BB"], ["RG", "BB"], ["YYG", "BB"], ["YRR", "GGB"], ["YB", "GGG"], ["RRB", "GGGG"], ["YYRR", "BBB"],
];
export const START = [{ id: "s1", kind: "spice", get: bag("YY") }, { id: "s2", kind: "up", n: 2 }];
export const MERCHANTS = [
  ...SPICE.map((s, i) => ({ id: "m" + (i + 1), kind: "spice", get: bag(s) })),
  { id: "m9", kind: "up", n: 3 }, { id: "m10", kind: "up", n: 3 },
  ...TRADES.map(([a, b], i) => ({ id: "m" + (i + 11), kind: "trade", give: bag(a), get: bag(b) })),
];
// point cards: a spread of orders from 2 to 5 spices, never all turmeric
function orders() {
  const all = [];
  const rec = (s, from) => { if (s.length >= 2 && s.length <= 5) all.push(s); if (s.length === 5) return; for (let i = from; i < 4; i++) rec(s + C[i], i); };
  rec("", 0);
  const ok = all.filter(s => !/^Y+$/.test(s) && new Set(s).size <= 3).map(s => { const b = bag(s); return { s, pts: worth(b) + (s.length === 5 ? 1 : 0) }; }).filter(o => o.pts >= 6);
  // take a spread: sort by points, then pick evenly
  ok.sort((a, b) => a.pts - b.pts || a.s.localeCompare(b.s));
  const out = []; for (let k = 0; k < 36; k++) out.push(ok[Math.floor(k * ok.length / 36)]);
  return out.map((o, i) => ({ id: "p" + (i + 1), need: bag(o.s), pts: o.pts }));
}
export const POINTS = orders();
export const byId = Object.fromEntries([...START, ...MERCHANTS, ...POINTS].map(c => [c.id, c]));
