// Games this phone has played lately, newest first: "Recently played" on the home page.
const KEY = "tn-recent";
export function recent() { try { const r = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(r) ? r.filter(p => typeof p === "string") : []; } catch { return []; } }
export function notePlayed(path) {
  if (path === "splendor") path = "lodestone";
  try { localStorage.setItem(KEY, JSON.stringify([path, ...recent().filter(p => p !== path)].slice(0, 6))); } catch { /* storage off */ }
}
