// Rules sheet for Show (5-card least count).
import { targetOf, decksFor, WRONG_SHOW, HAND } from "./engine.js";

export const RULES = (s = {}, n = 4) => {
  const t = targetOf(s), d = decksFor(n || 4);
  return {
    basics: `<h3>The goal</h3><p>Finish each round with the <b>lowest hand total</b>, and call <b>Show</b> when you think yours is lowest. Scores add up over rounds. Reach <b>${t}</b> points and you're out. The last player left wins.</p>
    <h3>A turn</h3><ol><li><b>Drop</b> one card, or several cards of the same rank together (pairs and sets can always be dropped).</li>
      <li><b>Draw</b> one card: the top of the stock (face down), or the top card of the previous player's drop.</li></ol>
    <p><b>Match:</b> if what you drop matches the rank of the card on top of the pile, you skip the draw — your hand gets smaller. (If it would leave you with no cards, you draw as usual.)</p>
    <p><b>Match anytime:</b> when it isn't your turn and you hold the rank on top of the pile, tap it and hit <b>⚡ Match drop</b>. It goes straight on the pile, no draw. Only the <b>first</b> match on each drop counts; anyone slower keeps their card <b>and draws a penalty card</b> from the stock. The turn order doesn't change. You can't match your own drop, a match can't be matched, and you always keep at least one card. The host can switch matching out of turn, or the penalty, off before the game starts.</p>
    <p>Or, instead of dropping, call <b>Show</b>. It asks for a second tap, so you can't call it by accident.</p>
    <h3>Calling Show</h3><ul><li><b>You have the lowest total</b> (ties count): you, and anyone tied with you, score 0. Everyone else adds their total minus the lowest.</li>
      <li><b>Someone is lower than you:</b> a wrong Show. You take a flat <b>+${WRONG_SHOW}</b> and nobody else scores that round.</li></ul>`,
    cards: `<h3>Card values</h3><ul><li>Ace = <b>1</b> · 2 to 10 = their number · Jack, Queen, King = <b>10</b></li><li><b>Jokers = 0</b>, and so is every card of the round's <b>joker rank</b>.</li></ul>
    <h3>The round's joker card</h3><p>At the start of each round one card is flipped and set aside — the small <b>Joker</b> chip. Every card of that rank is worth 0 this round. It is not playable. A second card starts the open pile (shown larger), so the two are never confused. If a Joker comes up, it goes back under the stock and the next card is flipped.</p>
    <h3>Decks</h3><p>2–3 players: one deck + 1 Joker (53 cards). 4–8 players: two decks + 2 Jokers (106 cards). Each player gets ${HAND} cards. ${d === 1 ? "This table uses one deck." : "This table uses two decks."} When the stock runs out, the pile (except its top drop) is shuffled into a new stock.</p>`,
    full: `<h3>Turn clock</h3><p>The host picks 30 s, 1 min or 2 min per turn (1 min by default). If time runs out, the game moves for you: it drops matching cards if you have any (no draw), otherwise your highest card and draws from the stock. It never calls Show for you. <b>Miss 2 turns in a row and you're removed</b>; your cards go back into the stock.</p>
    <h3>Between rounds</h3><p>Everyone's hand is shown with its total. The host deals the next round; if nobody has in 20 seconds, it deals itself. The starting player moves one seat round each round.</p>
    <h3>Out of the game</h3><p>A player who reaches ${t} is out: they keep watching but can't rejoin that game. If fewer than 2 players are left, the game ends and the last one standing wins.</p>
    <h3>Leaving and dropping out</h3><p>Leave any time from the 🚪 button. A bot plays your seat so the others can finish; open the link again and tap <b>This is me</b> to take it back. A phone that locks or loses signal comes back in by itself, and if the host's phone drops, another player's phone keeps the table going.</p>
    <h3>Removing a disconnected player</h3><p>Once a player has been disconnected for a full minute, the host can <b>Remove</b> them or <b>Wait</b>. A removed player's cards go back into the stock, and they can watch but not play the rest of that game.</p>`,
  };
};
