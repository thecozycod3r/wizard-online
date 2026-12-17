// Rules sheet for Pictionary.
export const RULES = {
  basics: `<h3>Teams</h3><p>Up to six teams: <b>Sales</b>, <b>Analytics</b>, <b>Meta Ads</b>, <b>Google Ads</b>, <b>Social Media AMs</b> and <b>Creative</b>. Pick yours on the first screen. Every team that plays needs at least two people, and you need two teams.</p>
    <h3>A turn</h3><p>Teams take turns; inside a team the drawer rotates. The drawer picks a deck, sees a secret card (with a tip on how to draw it) and draws on the shared board. Everyone sees the drawing live on their own phone.</p>
    <p>The drawer's team types guesses. Close spellings count, and "so close" guesses light up. If the team shouts it out loud instead, the drawer taps <b>They said it</b>.</p>
    <h3>No cheating</h3><ul><li>No letters, numbers or symbols in the drawing.</li><li>Drawer: no talking, no mouthing. Pointing and frantic gestures are fine.</li></ul>
    <h3>Steal</h3><p>Time runs out or the drawer gives up: every other team gets <b>20 seconds</b> to type the answer for <b>half the points</b> (rounded up).</p>
    <h3>All play</h3><p>Every 5th turn (or 4th, or never: the host picks) is <b>All play</b>. Every team guesses the same drawing and the first right answer takes the points.</p>`,
  cards: `<h3>Decks</h3><ul>
    <li><b>Client cameo · 3 pts</b>: draw one of our clients. The card says how.</li>
    <li><b>Ad jargon · 2 pts</b>: ROAS, lookalikes, hook rate…</li>
    <li><b>Agency life · 2 pts</b>: Final_final_v7, Sunday client calls, chai breaks.</li>
    <li><b>Team turf · 2 pts</b>: a deck from one team's world. Your own team's deck scores <b>1 less</b>; another team's deck scores <b>1 more</b>.</li>
    <li><b>Surprise me</b>: a random deck, <b>+1</b> point.</li></ul>
    <h3>Answers</h3><p>Clients can be guessed by their best-known name ("Rochambeau", "Aahana"). Short words like ROAS need the exact spelling.</p>`,
  full: `<h3>Timers</h3><p>The lobby timer is the drawing time (1 min, 1½ min or 2 min). A drawer who doesn't pick a deck in time gets a random one. Steals last 20 seconds and the answer shows for 7 seconds before the next team goes.</p>
    <h3>Length</h3><p>The host sets how many turns each team gets (1–4). Most points wins; a tie is shared.</p>
    <h3>Leaving</h3><p>If a drawer leaves, a bot passes their card straight to the steal. Leave and come back from any device with "This is me".</p>`,
};
