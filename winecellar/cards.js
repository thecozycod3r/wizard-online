// Wine Cellar card data. The 16 bottles and the client "Alley de la Duraznos" shown in the 2025 rulebook are copied as printed;
// the rest of the 72 bottles and 30 clients are a Table Night set built to the same shape (community-reported mix: 24 White,
// 24 Red, 16 Rosé, 8 Sparkling; 12 countries x 6 bottles; every age row is 1–8 once; each block of 9 numbers holds 3 White,
// 3 Red, 2 Rosé and 1 Sparkling, so every player count gets a fair mix).
export const TYPES = ["White", "Red", "Rosé", "Sparkling"];
export const COUNTRIES = ["France", "Italy", "Spain", "USA", "Germany", "Portugal", "Argentina", "Chile", "Australia", "New Zealand", "South Africa", "Hungary"];
export const FLAG = { France: "🇫🇷", Italy: "🇮🇹", Spain: "🇪🇸", USA: "🇺🇸", Germany: "🇩🇪", Portugal: "🇵🇹", Argentina: "🇦🇷", Chile: "🇨🇱", Australia: "🇦🇺", "New Zealand": "🇳🇿", "South Africa": "🇿🇦", Hungary: "🇭🇺" };

const PRINTED = {
  1: ["Cava", "Sparkling", "Spain", [6, 5, 8, 7, 4, 3, 1, 2]], 2: ["Merlot Rosé", "Rosé", "USA", [8, 7, 6, 5, 4, 3, 2, 1]],
  3: ["Garnacha Rosé", "Rosé", "Spain", [8, 7, 5, 6, 4, 3, 2, 1]], 4: ["Gewurztraminer", "White", "France", [3, 4, 7, 8, 6, 5, 2, 1]],
  5: ["Sauvignon Blanc", "White", "New Zealand", [7, 8, 5, 6, 4, 3, 2, 1]], 7: ["Cabernet Sauvignon", "Red", "USA", [1, 2, 4, 3, 6, 5, 7, 8]],
  8: ["Syrah", "Red", "France", [1, 2, 3, 4, 7, 8, 6, 5]], 9: ["Chardonnay", "White", "France", [1, 2, 5, 6, 7, 8, 4, 3]],
  10: ["Tempranillo", "Red", "Spain", [1, 3, 2, 4, 5, 6, 7, 8]], 11: ["Cinsault Rosé", "Rosé", "France", [5, 6, 8, 7, 4, 3, 2, 1]],
  12: ["Zinfandel", "Red", "USA", [1, 2, 5, 7, 8, 6, 4, 3]], 13: ["Albariño", "White", "Spain", [7, 8, 6, 5, 4, 3, 2, 1]],
  18: ["Pinot Noir", "Red", "France", [1, 2, 3, 4, 5, 7, 8, 6]], 27: ["Bonarda", "Red", "Argentina", [2, 3, 4, 7, 5, 8, 6, 1]],
  29: ["Pinot Blanc", "White", "Germany", [1, 2, 3, 8, 5, 7, 4, 6]], 50: ["Chenin Blanc", "White", "South Africa", [1, 2, 3, 6, 4, 7, 8, 5]],
};
// wines by country: [White, Red, Rosé, Sparkling]
const NAMES = {
  France: [["Sancerre", "Chablis", "Muscadet", "Viognier"], ["Bordeaux", "Beaujolais", "Côtes du Rhône", "Cahors"], ["Provence Rosé", "Tavel"], ["Champagne", "Crémant"]],
  Italy: [["Soave", "Vermentino", "Fiano", "Pinot Grigio"], ["Chianti", "Barolo", "Barbera", "Montepulciano"], ["Cerasuolo", "Chiaretto"], ["Prosecco", "Franciacorta"]],
  Spain: [["Verdejo", "Godello", "Rueda"], ["Rioja", "Mencía", "Priorat", "Monastrell"], ["Rosado", "Navarra Rosado"], ["Cava", "Cava Brut"]],
  USA: [["Napa Chardonnay", "Oregon Pinot Gris"], ["Napa Cabernet", "Oregon Pinot Noir", "Petite Sirah"], ["White Zinfandel", "Merlot Rosé"], ["California Brut", "Blanc de Blancs"]],
  Germany: [["Riesling", "Silvaner", "Müller-Thurgau"], ["Spätburgunder", "Dornfelder", "Lemberger"], ["Weissherbst", "Rotling"], ["Sekt", "Winzersekt"]],
  Portugal: [["Alvarinho", "Vinho Verde", "Encruzado"], ["Touriga Nacional", "Douro Tinto", "Baga"], ["Douro Rosé", "Mateus Rosé"], ["Espumante", "Bairrada Bruto"]],
  Argentina: [["Torrontés", "Mendoza Chardonnay"], ["Malbec", "Bonarda", "Cabernet Franc"], ["Malbec Rosé", "Rosado de Malbec"], ["Mendoza Brut", "Espumante Extra Brut"]],
  Chile: [["Casablanca Sauvignon", "Limarí Chardonnay"], ["Carménère", "Maipo Cabernet", "País"], ["Cinsault Rosé", "Rosé de Syrah"], ["Chilean Brut", "Bío-Bío Brut"]],
  Australia: [["Hunter Sémillon", "Clare Riesling", "Margaret River Chardonnay"], ["Barossa Shiraz", "Coonawarra Cabernet", "GSM Blend"], ["Grenache Rosé", "Barossa Rosé"], ["Sparkling Shiraz", "Tasmanian Brut"]],
  "New Zealand": [["Marlborough Sauvignon", "Pinot Gris", "Gewürztraminer"], ["Central Otago Pinot", "Hawke's Bay Syrah"], ["Pinot Noir Rosé", "Hawke's Bay Rosé"], ["Méthode Traditionnelle", "Marlborough Brut"]],
  "South Africa": [["Chenin Blanc", "Stellenbosch Chardonnay"], ["Pinotage", "Stellenbosch Cabernet", "Cape Blend"], ["Pinotage Rosé", "Blanc de Noir"], ["Cap Classique", "Cap Classique Rosé"]],
  Hungary: [["Furmint", "Hárslevelű", "Olaszrizling"], ["Kékfrankos", "Bikavér", "Kadarka"], ["Kékfrankos Rosé", "Siller"], ["Tokaji Pezsgő", "Hungarian Brut"]],
};
function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; }
function build() {
  const R = rng(20251217), pick = a => a[Math.floor(R() * a.length)];
  const left = Object.fromEntries(COUNTRIES.map(c => [c, 6]));
  for (const p of Object.values(PRINTED)) left[p[2]]--;
  const cards = [];
  for (let b = 0; b < 8; b++) {
    const ids = Array.from({ length: 9 }, (_, i) => b * 9 + i + 1);
    const need = { White: 3, Red: 3, "Rosé": 2, Sparkling: 1 };
    for (const id of ids) if (PRINTED[id]) need[PRINTED[id][1]]--;
    const pool = Object.entries(need).flatMap(([t, k]) => Array(Math.max(0, k)).fill(t)).sort(() => R() - .5);
    for (const id of ids) {
      if (PRINTED[id]) { const [name, type, country, age] = PRINTED[id]; cards.push({ id, name, type, country, age }); continue; }
      const type = pool.pop();
      const cs = COUNTRIES.filter(c => left[c] > 0).sort((a, c) => left[c] - left[a] || R() - .5), country = cs[0]; left[country]--;
      // whites, rosés and sparklings are best opened early, reds late; a little shuffle keeps each bottle its own
      const early = type !== "Red", age = early ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
      for (let k = 0; k < 3; k++) { const i = Math.floor(R() * 7); [age[i], age[i + 1]] = [age[i + 1], age[i]]; }
      if (R() < .25) { const s = Math.floor(R() * 4); const m = age.splice(s, 1)[0]; age.splice(s + 3, 0, m); }
      const taken = new Set([...Object.values(PRINTED).map(x => x[0]), ...cards.map(c => c.name)]), opts = NAMES[country][TYPES.indexOf(type)].filter(x => !taken.has(x)), nm = opts[0] || `${NAMES[country][TYPES.indexOf(type)][0]} ${taken.has(NAMES[country][TYPES.indexOf(type)][0] + " Reserva") ? "Gran Reserva" : "Reserva"}`;
      cards.push({ id, name: nm, type, country, age });
    }
  }
  return cards;
}
export const BOTTLES = build();
export const bottle = id => BOTTLES[id - 1];

const CLIENT_NAMES = ["Alley de la Duraznos", "Aoi Yamada", "Chloe Michel", "Rafael Ortega", "Ingrid Solberg", "Marco Bellini", "Priya Raman", "Hugo Lefèvre", "Nadia Petrova", "Kwame Mensah",
  "Elena Rossi", "Tomás Herrera", "Greta Vogel", "Samuel Okafor", "Lucía Navarro", "Oliver Grant", "Mei Lin", "Anton Kovács", "Sofia Duarte", "Jack Thornton",
  "Isabelle Moreau", "Diego Castillo", "Hannah Weiss", "Arjun Mehta", "Clara Jensen", "Mateo Silva", "Yuki Tanaka", "Fatima Haddad", "Liam O'Connor", "Beatriz Costa"];
function clients() {
  const R = rng(4242), list = [];
  const pairs = [["Sparkling", "White"], ["Red", "Rosé"], ["White", "Sparkling"], ["Red", "White"], ["Rosé", "Sparkling"], ["White", "Red"], ["Sparkling", "Red"], ["Rosé", "White"], ["Red", "Sparkling"], ["White", "Rosé"]];
  const bonus = { White: [1, 2], Red: [1, 2], "Rosé": [2, 3], Sparkling: [3, 6] };
  for (let i = 0; i < 30; i++) {
    if (i === 0) { list.push({ id: 1, name: CLIENT_NAMES[0], t1: "Sparkling", b1: 6, t2: "White", b2: 1, cb: 3, countries: ["France", "Italy", "Germany", "Hungary"] }); continue; }
    const [t1, t2] = pairs[i % pairs.length], cs = COUNTRIES.slice().sort(() => R() - .5).slice(0, 4);
    const pickB = t => bonus[t][0] + Math.floor(R() * (bonus[t][1] - bonus[t][0] + 1));
    list.push({ id: i + 1, name: CLIENT_NAMES[i], t1, b1: pickB(t1), t2, b2: Math.max(1, pickB(t2) - 1), cb: 2 + Math.floor(R() * 2), countries: cs });
  }
  return list;
}
export const CLIENTS = clients();
export const client = id => CLIENTS[id - 1];
// how many of a client's countries count: 1–2 players use the first, 3–4 the first two, 5–6 three, 7–8 all four
export const band = n => Math.min(4, Math.ceil(n / 2));
