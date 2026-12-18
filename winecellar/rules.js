// Rules sheet. Source: Wine Cellar (Andrew Stiles), 25th Century Games, English rulebook 2025-09-02.
export const RULES = {
  basics: `<h3>The idea</h3><p>You're a sommelier filling a cellar for a client. Win bottles at auction, stack them in the order they'll be opened, and score for <b>age</b> and your <b>client's taste</b>.</p>
    <h3>Start</h3><p>Everyone gets eight bottles in hand and picks one of two clients. The bottles left over are the first prizes, one per player.</p>
    <h3>Each round</h3><ol><li><b>Bid:</b> everyone secretly picks a bottle from their hand. Only its number counts.</li>
    <li><b>Pick:</b> highest bid chooses a prize first, then the next highest, down to the lowest.</li>
    <li><b>Store it:</b> put your prize on the <b>top</b> or the <b>bottom</b> of your cellar. Never in the middle.</li>
    <li>This round's bids become next round's prizes.</li></ol>
    <h3>Scoring after 8 rounds</h3><p>Each bottle shows eight age scores. Use the one for the spot it ends up in: top bottle uses the 1st number, bottom uses the 8th. Add your client's bonuses for matching wine types and countries. Highest total wins; ties share the win.</p>`,
  cards: `<h3>Bottles</h3><p>Each bottle has a bid number, a wine type (White, Red, Rosé or Sparkling), a country, and eight age scores. Whites, rosés and sparklings are usually best opened early; reds usually improve with time, but check each bottle.</p>
    <h3>Clients</h3><p>Each client pays a bonus per bottle of two wine types, and per bottle from their countries. How many countries count depends on the table: 1 for 2 players, 2 for 3–4, 3 for 5–6, 4 for 7–8.</p>
    <h3>Bottles in play</h3><p>Bottles numbered 1 to 9 × the number of players (18 for 2 players, 72 for 8).</p>`,
  full: `<h3>Placing bottles</h3><p>Putting a bottle on top pushes every bottle below it down one spot, which changes their age scores. Putting it at the bottom leaves the others where they are.</p>
    <h3>Details</h3><ul><li>You can't win back your own bid in the same round; it becomes a prize next round.</li><li>One bottle can earn several bonuses.</li><li>The last round's bids don't score.</li></ul>
    <h3>Turn timer</h3><p>Run out of time and the game plays for you.</p>
    <p class="muted" style="font-size:14px">Wine Cellar is designed by Andrew Stiles and published by 25th Century Games. This is a fan-made table for friends. The 16 bottles and the client shown in the rulebook are as printed; the other bottles and clients are a Table Night set built to the same pattern.</p>`,
};
