// Rules sheet for Risk.
import { goalOf, mapIdOf, mostOf, sizeOf, startArmies, CRATE_CAP } from "./legacy-engine.js";

export const RULES = (s = {}, n = 4) => {
  const g = goalOf(s), id = mapIdOf(s), NT = sizeOf(id), MOST = mostOf(id), N = Math.min(6, Math.max(n || 4, 2));
  return {
    basics: `<h3>The goal</h3><p>${g === "most" ? `Hold <b>${MOST} of the ${NT} provinces</b> at once, or knock everyone else out.` : `Take <b>every province</b> on the map. Knock a player out by taking their last province.`} ${id === "earth" ? `The board is the world: ${NT} provinces on 6 continents, with dotted sea routes linking coasts.` : `This table plays on a freshly drawn hex continent: ${NT} provinces in 6 regions.`}</p>
    <h3>Your turn has three steps</h3><ol>
      <li><b>Reinforce.</b> You draw armies: your provinces ÷ 3 (at least 3), plus the bonus of every region you hold whole. Tap your provinces to place them.</li>
      <li><b>Attack</b> as often as you like. Tap one of your provinces with 2+ armies, then a neighbouring enemy, then <b>Roll</b> (one battle) or <b>Blitz</b> (keep rolling until you win or run down to 1 army).</li>
      <li><b>Fortify</b> once: move armies between two of your provinces that are linked through your own land. Then the turn passes.</li></ol>
    <h3>Battles</h3><p>The attacker rolls 1–3 dice (one per army, always leaving one army behind). The defender rolls 1–2. Pair the highest dice, then the next highest: the higher die wins each pair, and <b>ties go to the defender</b>. Each lost pair costs one army.</p>
    <p>Empty a province and it's yours. Move in at least as many armies as dice you just rolled.</p>`,
    cards: `<h3>Regions</h3><p>${id === "earth" ? "The six continents are the regions." : "Thick lines on the map mark the 6 regions."} Hold every province in one and it pays its bonus each turn (shown in the region list under the map). Bigger regions with longer borders pay more.</p>
    <h3>Supply crates</h3><p>Take at least one province in a turn and you earn a crate. At the start of a turn, trade 3 crates for extra armies. The table's trades pay 4, 6, 8, 10, 12, 15, then 5 more each time, so they get better as the game goes on. Holding ${CRATE_CAP} forces a trade. Knock a player out and you take their crates.</p>
    <h3>Starting out</h3><p>Provinces are dealt out at random and everyone's starting armies (${startArmies(id, N)} each with ${N} players) are spread over them. The first player is picked at random.</p>`,
    full: `<h3>Turn clock</h3><p>The host picks 30 s, 1 min or 2 min. The clock restarts after every move you make. If it runs out, the game finishes your turn for you: it moves the fewest armies into a province you just took, trades crates, puts your remaining armies on your most threatened border, and ends the turn. It never attacks for you.</p>
    <h3>Leaving and dropping out</h3><p>Leave any time from the 🚪 button. A bot plays your seat so the others can finish; open the link again and tap <b>This is me</b> to take it back. A phone that locks or loses signal comes back in by itself, and if the host's phone drops, another player's phone keeps the table going.</p>
    <h3>Removing a disconnected player</h3><p>Once a player has been disconnected for a full minute, the host can <b>Remove</b> them or <b>Wait</b>. A removed player's provinces turn <b>neutral</b> (grey): their armies stay put and anyone can attack them. Neutral land never moves.</p>
    <h3>Game end</h3><p>${g === "most" ? `The game ends the moment someone holds ${MOST} provinces, or when only one player is left.` : "The game ends when one player is left."} Final standings: the winner, then players still in by provinces held, then everyone knocked out (last out ranks highest).</p>`,
  };
};
