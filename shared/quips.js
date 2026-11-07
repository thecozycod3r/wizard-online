// Cheeky one-liners for big moments. quip(lines, seed, vars) returns a "quip" line to drop into a showFx card.
// The seed is the event number, so every device at the table shows the same line. Vars must already be escaped.
let styled = false;
function style() {
  if (styled || typeof document === "undefined") return;
  styled = true;
  const s = document.createElement("style");
  s.textContent = ".quip{margin-top:10px;font-style:italic;font-weight:600;font-size:15px;line-height:1.35;color:#ffd77a;text-shadow:0 1px 2px #000a;max-width:34ch;margin-left:auto;margin-right:auto}";
  document.head.appendChild(s);
}
function hash(str) { let h = 2166136261; for (const ch of str) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function pickLine(lines, seed, vars = {}) {
  const line = lines[hash(String(seed)) % lines.length];
  return line.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
}
export function quip(lines, seed, vars = {}) {
  style();
  return `<div class="quip">“${pickLine(lines, seed, vars)}”</div>`;
}
