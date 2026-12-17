// Rules sheet for Mafia. Function of the table's settings so it only lists the roles in play.
import { ROLES, lineup } from "./roles.js";
const sideName = { mafia: "Mafia", town: "Town", jester: "Alone" };
export function RULES(s = {}, n = 8) {
  const inPlay = [...new Set(lineup(Math.max(5, n || 5), s))], rest = Object.keys(ROLES).filter(r => !inPlay.includes(r));
  const li = r => `<li><b>${ROLES[r].name}</b> (${sideName[ROLES[r].side]}): ${ROLES[r].long}</li>`;
  return {
    basics: `<h3>The idea</h3><p>A few of you are <b>Mafia</b> and know each other. Everyone else is the <b>town</b> and knows nothing. The Mafia kill at night. The town votes someone out by day.</p>
      <h3>Night</h3><p>Stop talking and look at your own phone. <b>Everyone</b> taps something every night, even Civilians, who note down who they suspect. That way nobody can spot the special roles by watching who is busy.</p>
      <h3>Morning</h3><p>The game tells you who died. Then talk: accuse, defend, lie. When more than half are ready, or the clock runs out, the vote opens.</p>
      <h3>Vote</h3><p>Votes show live and you can change yours until the last one is in. Most votes goes out. A tie, or most people skipping, means nobody goes.</p>
      <h3>Winning</h3><ul><li><b>Town</b> wins when every Mafia is gone.</li><li><b>Mafia</b> win when they are at least half of the players left.</li></ul>`,
    cards: `<h3>In this game</h3><ul>${inPlay.map(li).join("")}</ul>${rest.length ? `<h3>Not in this game</h3><ul>${rest.map(li).join("")}</ul>` : ""}`,
    full: `<h3>How the night is settled</h3><ol><li>The Mafia's pick is attacked. If the team is split when time runs out, the player with most picks is attacked; a tie is decided by chance.</li>
        <li>If the Doctor protected that player, they live and the town hears that someone was saved, but not who.</li>
        <li>The Sniper's shot always kills, even if the Doctor protected the target. If the target wasn't Mafia, the Sniper dies too, and the Doctor can't prevent that either.</li>
        <li>Everything happens at once: a Sniper killed tonight still gets their shot.</li></ol>
      <h3>Details</h3><ul><li>The Doctor can't protect the same player two nights in a row. Protecting yourself is allowed.</li><li>The Mafia can't attack each other.</li>
        <li>If time runs out at night, the Doctor and Police act at random and the Sniper holds fire. An undecided Mafia team attacks at random.</li>
        <li>When you're out you see every role. Keep a straight face and say nothing.</li></ul>
      <h3>How many Mafia</h3><p>On Auto: 1 for 5–6 players, 2 for 7–11, 3 for 12–15, 4 for 16–19, 5 for 20.</p>
      <h3>Leaving</h3><p>A bot plays your seat, quietly. Come back from any device with "This is me".</p>`,
  };
}
