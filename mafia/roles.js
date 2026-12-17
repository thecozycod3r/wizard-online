// Mafia — the roles. side: who they win with. night: what they do after dark ("hunch" = a private guess, so every phone gets tapped).
export const ROLES = {
  mafia: { name: "Mafia", side: "mafia", night: "kill", short: "Choose who dies, with your team.", long: "Each night the Mafia agree on one player to kill. You know who your teammates are. By day, act innocent." },
  godfather: { name: "Godfather", side: "mafia", night: "kill", optional: true, short: "You look innocent to the Police.", long: "Mafia, and you help choose the kill. If the Police investigate you, they're told you're a civilian." },
  silencer: { name: "Silencer", side: "mafia", night: "kill", optional: true, short: "Help kill, then silence one player.", long: "Mafia, and you help choose the kill. Each night you may also silence one player: they can't speak or vote the next day." },
  doctor: { name: "Doctor", side: "town", night: "protect", short: "Save one player from the Mafia.", long: "Each night, protect one player, yourself included. If the Mafia attack them, they live. You can't protect the same player two nights in a row, and you can't stop the Sniper." },
  police: { name: "Police", side: "town", night: "check", short: "Find out who is Mafia.", long: "Each night, investigate one player. You're told straight away whether they are Mafia or a civilian." },
  sniper: { name: "Sniper", side: "town", night: "shoot", short: "One shot. Miss the Mafia and you die too.", long: "On any night you may take your one shot. That player dies, whoever they are, and the Doctor can't save them. But if they weren't Mafia, you die too. You only get one, so make it count." },
  mayor: { name: "Mayor", side: "town", night: "hunch", optional: true, short: "Your vote counts twice.", long: "Your vote secretly counts as two. The extra vote is added when the votes are counted, so a surprising total may give you away." },
  jester: { name: "Jester", side: "jester", night: "hunch", optional: true, short: "Get yourself voted out.", long: "You're on nobody's side. If the town votes you out, you win, and the game carries on without you. Being killed at night doesn't count. The Police see you as a civilian." },
  civilian: { name: "Civilian", side: "town", night: "hunch", short: "Find the Mafia. Vote them out.", long: "You have no special power, only your judgement and your vote. Each night you note down who you suspect." },
};
export const MAFIA_ROLES = ["mafia", "godfather", "silencer"];
export const isMafia = r => ROLES[r]?.side === "mafia";
// how many Mafia suit a table of n
export const autoMafia = n => (n <= 6 ? 1 : n <= 11 ? 2 : n <= 15 ? 3 : n <= 19 ? 4 : 5);
export const maxMafia = n => Math.min(5, Math.max(1, Math.floor((n - 1) / 3)));
export const mafiaCount = (n, s = {}) => Math.min(+s.mafia || autoMafia(n), maxMafia(n));
// the exact line-up for a table: what the lobby shows and what the engine deals
export function lineup(n, s = {}) {
  const on = (k, def) => !!+(s[k] ?? def), m = mafiaCount(n, s), out = [];
  if (on("godfather", 0)) out.push("godfather");
  if (on("silencer", 0) && out.length < m) out.push("silencer");
  while (out.length < m) out.push("mafia");
  for (const [k, d] of [["police", 1], ["doctor", 1], ["sniper", 1], ["mayor", 0], ["jester", 0]]) if (on(k, d) && out.length < n) out.push(k);
  while (out.length < n) out.push("civilian");
  return out;
}
