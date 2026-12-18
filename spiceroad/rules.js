// Rules sheet. Source: Century: Spice Road (Emerson Matsuuchi), Next Move Games 2024 English rules.
export const RULES = {
  basics: `<h3>The idea</h3><p>Grow, upgrade and trade spices, then spend them on <b>orders</b> (point cards). Most points at the end wins.</p>
    <h3>Spices</h3><p>From cheapest to dearest: <b>turmeric</b> (yellow), <b>saffron</b> (red), <b>cardamom</b> (green), <b>cinnamon</b> (brown). Your caravan holds 10.</p>
    <h3>On your turn, do one thing</h3><ul><li><b>Play</b> a merchant card from your hand. Spice cards give spices; upgrade cards move spices up one step each; trade cards swap spices, as many times as you can pay for.</li>
    <li><b>Take</b> a merchant card from the row. The first is free; for each card you skip, leave one of your spices on it. You also collect any spices sitting on the card you take.</li>
    <li><b>Rest</b>: take all your played cards back into your hand.</li>
    <li><b>Fill an order</b>: pay the exact spices shown and take the card. The first order in the row also pays a gold coin (3 points), the second a silver coin (1 point), while they last.</li></ul>
    <h3>The end</h3><p>When someone fills their 6th order (2–3 players) or 5th (4–5 players), finish the round. Score orders, coins, and 1 point for every spice that isn't turmeric. A tie goes to the player later in turn order.</p>`,
  cards: `<h3>Your starting cards</h3><p>Everyone starts with a card that makes 2 turmeric and a card that upgrades twice.</p>
    <h3>Starting spices</h3><p>1st player: 3 turmeric · 2nd and 3rd: 4 turmeric · 4th and 5th: 3 turmeric and 1 saffron.</p>
    <h3>Merchant cards (43)</h3><p>8 spice cards, 2 upgrade-3 cards and 33 trades. Bigger trades are better value.</p>
    <h3>Orders (36)</h3><p>Each needs 2 to 5 spices and is worth 6 to 21 points: about 1 per turmeric, 2 per saffron, 3 per cardamom and 4 per cinnamon, plus 1 for five-spice orders.</p>
    <p class="muted" style="font-size:14px">The rules don't list the printed cards, so these are a Table Night set built to the same pattern.</p>`,
  full: `<h3>Details</h3><ul><li>One upgrade step moves one spice up one level; you can put several steps into the same spice. Cinnamon can't go higher.</li>
      <li>You can't use a card the turn you take it, or fill two orders in one turn.</li>
      <li>You may hold more than 10 spices during your turn; at the end, put back spices of your choice until you have 10.</li>
      <li>When you take a merchant card, you pay with your cheapest spices first.</li>
      <li>When the gold runs out, the silver coins move to the first order.</li></ul>
    <h3>Turn timer</h3><p>Run out of time and the game plays for you.</p>
    <p class="muted" style="font-size:14px">Century: Spice Road is designed by Emerson Matsuuchi and published by Plan B Games / Next Move Games. This is a fan-made table for friends; the art is drawn from scratch.</p>`,
};
