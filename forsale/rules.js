// Rules sheet. Source: For Sale (Stefan Dorra), Eagle-Gryphon Games 2017 English rules.
export const RULES = {
  basics: `<h3>The idea</h3><p>Buy houses cheaply, then sell them for big cheques. The richest player wins: your <b>cheques plus the cash you didn't spend</b>.</p>
    <h3>Part 1: buying</h3><ol><li>One house per player goes up for sale. Every house is numbered 1 to 30; higher is better.</li>
    <li>In turn, either <b>bid</b> more than the current highest bid, or <b>pass</b>.</li>
    <li>Pass and you take the <b>lowest house left</b> and get <b>half your bid back</b> (rounded down). You're out of this auction.</li>
    <li>The last player still bidding takes the <b>best house</b> and pays their whole bid, then starts the next auction.</li></ol>
    <h3>Part 2: selling</h3><ol><li>One cheque per player is turned up, from $0 to $15,000.</li>
    <li>Everyone secretly picks one of their houses. They're shown together.</li>
    <li>The highest house takes the biggest cheque, the next highest the next biggest, and so on.</li></ol>
    <h3>Winning</h3><p>When every house is sold, add up your cheques and leftover cash. Most money wins; a tie goes to whoever kept more cash.</p>`,
  cards: `<h3>Houses</h3><p>30 houses, numbered 1 to 30, one of each. The number only decides who wins a sale; it isn't money.</p>
    <h3>Cheques</h3><p>30 cheques: two each of $0 and $2,000 to $15,000 (no $1,000 cheque). $238,000 in all.</p>
    <h3>By player count</h3><table class="ftab"><tr><th>Players</th><th>Cash each</th><th>Cards removed</th><th>Rounds</th></tr>
      <tr><td>3</td><td>$18,000</td><td>6 of each</td><td>8 + 8</td></tr><tr><td>4</td><td>$18,000</td><td>2 of each</td><td>7 + 7</td></tr>
      <tr><td>5</td><td>$14,000</td><td>none</td><td>6 + 6</td></tr><tr><td>6</td><td>$14,000</td><td>none</td><td>5 + 5</td></tr></table>
    <p>Removed cards are never seen.</p>`,
  full: `<h3>Bidding</h3><ul><li>Bids go up in $1,000s and must beat the high bid; you can't match it. Raising only costs you the difference from your own earlier bid.</li>
      <li>You can't bid more cash than you have. Out of cash? You can still pass and take a house for free.</li>
      <li>Passing without bidding costs nothing. If everyone passes, the last player gets the best house free.</li></ul>
    <h3>What passing costs</h3><p>Bid 1 or 2: pay 1. Bid 3 or 4: pay 2. Bid 5 or 6: pay 3, and so on (in $1,000s). The winner always pays the full bid.</p>
    <h3>Privacy</h3><p>Your cash is yours to see; everyone else's is hidden until the end. Houses bought and bids made are public.</p>
    <h3>Turn timer</h3><p>Run out of time and the game plays for you: in an auction it passes, in a sale it picks a house.</p>
    <p class="muted" style="font-size:14px">For Sale is designed by Stefan Dorra and published by Eagle-Gryphon Games. This is a fan-made table for friends; the art is drawn from scratch.</p>`,
};
