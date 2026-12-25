// The first time a phone sits down at a game: three short cards (the goal, your turn, how you win), about 30 seconds.
// Skippable, shown once per game per phone, only in the lobby, and gone the moment the game starts. Rules has the detail.
import { GAMES } from "./games.js";

//            goal                                             your turn                                             how you win
export const GUIDE = {
  mafia: ["A few of you are secretly Mafia. Everyone else is the town and has to work out who.", "At night, everyone taps something on their own phone. By day, talk, accuse and vote someone out.", "The town wins when every Mafia is gone. The Mafia win when they're half of who's left."],
  forsale: ["Buy houses cheaply, then sell them for big cheques.", "Bid more, or pass: passing takes the lowest house and gives back half your bid. Later, everyone secretly picks a house to sell; the best house gets the best cheque.", "Most money at the end: cheques plus the cash you didn't spend."],
  winecellar: ["Fill your cellar with bottles that score well where you put them.", "Everyone bids a bottle at once. The highest bid picks a prize first and adds it to the top or bottom of their cellar.", "After eight rounds, the best-scoring cellar wins. Match your client's favourites for extra."],
  spiceroad: ["Trade cheap spices up into dear ones, then use them to fill orders.", "Do one thing: play a card, take a card, rest to pick your cards back up, or fill an order.", "Most points when someone's last order ends the game. Coins and good spices count too."],
  katootsie: ["One category, one letter: be first to say an answer out loud.", "Tap “I have it”, then type your answer. Another player accepts or rejects it. Sure nobody has one? Bet on it with Katootsie!", "Each letter is a point. Most letters at the end wins."],
  kittens: ["Don't be the one who draws an Exploding Kitten.", "Play as many cards as you like, or none, then draw one to end your turn. A Defuse saves you once.", "Everyone who explodes is out. Last player left wins."],
  azul: ["Build the best tile wall.", "Take all tiles of one colour from a plate or the middle, and put them on one of your lines. Tiles that don't fit cost you points.", "Full lines move to your wall and score. The game ends when someone fills a row across; most points wins."],
  cah: ["Finish the sentence with your funniest card.", "Everyone but the Card Czar plays a white card. The Czar reads them all and picks a favourite.", "A pick is worth one point. First to the target wins."],
  powergrid: ["Power the most cities.", "Each round: bid for power plants, buy fuel, connect cities, then run your plants for money.", "When someone has built enough cities, whoever can power the most wins."],
  wizard: ["Say exactly how many tricks you'll take, then take that many.", "Bid once each round, then play a card each trick. Follow the suit that was led if you can; Wizards and Jesters can always be played.", "Exact bids score, wrong bids cost you. Most points after the last round wins."],
  lodestone: ["Collect gems to buy cards. Your cards make later ones cheaper.", "Do one thing: take gems, reserve a card, or buy a card.", "Someone reaching the target starts the last round. Most points wins."],
  marvels: ["Build a city and its wonder over three Ages.", "Everyone picks a card at once, then hands pass along. Build it, use it for your wonder, or sell it for 3 coins.", "Add up armies, science, buildings, coins and your wonder. Most points wins."],
  avalon: ["Good knights must win three quests. Hidden among you are traitors who want them to fail.", "The leader picks a team and everyone votes on it. The team then secretly plays Success or Fail.", "Three successes and Good is nearly there: evil gets one guess at who Merlin is. Three fails and Evil wins."],
  incan: ["Go deeper for treasure, or leave before the temple gets you.", "Everyone chooses at once: torch to go on, camp to leave. Whoever leaves splits what's on the path.", "The same danger twice and everyone inside loses the pot. Most treasure after five temples wins."],
  unoflip: ["Empty your hand first. The cards have a light side and a nastier dark side.", "Match the colour, number or symbol, or draw. A Flip card turns every card over. Call UNO on your second-last card.", "Going out wins the round and scores what's left in everyone else's hands."],
  nomercy: ["Empty your hand first, or outlast everyone. Draw cards stack up.", "Match the colour, number or symbol. Hit with a draw card? Pass it on with one at least as big, or take the lot.", "First out wins. Reach 25 cards and you're knocked out."],
  skullking: ["Say exactly how many tricks you'll take, then take that many.", "Bid each round, then follow suit if you can. Pirates beat numbers, the Skull King beats pirates, a mermaid beats him.", "Exact bids score, wrong bids cost you. Most points after the last round wins."],
  nimmt: ["Take as few bull heads as you can.", "Everyone picks a card at once. Lowest first, each goes on the row that ends closest below it.", "Place the sixth card in a row and you take the row. Fewest bull heads wins."],
  coup: ["Keep your two hidden characters longer than everyone else.", "Take coins or use a character's power. You can claim any character, and anyone can challenge you. Seven coins buys a coup.", "Lose a challenge, lose a card. Last player with a card left wins."],
  bluff: ["Get rid of all your cards. Lying is allowed.", "Play 1 to 4 cards face down and claim they're the round's rank, or pass. Anyone can call Bluff! on the latest play.", "A caught liar takes the pile; a wrong call and you take it. First with no cards wins."],
  show: ["Have the lowest hand when someone calls Show.", "Drop a card, or several of the same rank, then draw one. Think you're lowest? Call Show instead.", "Points add up and too many puts you out. The last player left wins."],
  spyfall: ["Everyone knows the secret place, except the spy.", "Ask someone a question about it. Answer so friends believe you, without giving the place away.", "Catch the spy with a vote everyone agrees on. The spy wins by staying hidden or guessing the place."],
  risk: ["Take over the whole map.", "Place new armies, attack next-door lands as often as you like, then move armies once.", "Lose all your land and you're out. The last army standing wins."],
  catan: ["Build roads, settlements and cities on the island.", "Roll the dice: land with that number pays whoever built beside it. Then trade and build.", "Settlements are 1 point, cities 2. First to the target on their own turn wins."],
  codenames: ["Two teams race to find their own words on the board.", "Your spymaster gives one word and a number. The rest of the team taps the words they think it means.", "Find all your words first. Touch the assassin and your team loses on the spot."],
  kingscup: ["Take turns drawing from the ring of cards and do what each one says.", "Tap to draw, follow the card's rule, then tap Next player.", "Nobody really wins, but whoever draws the fourth King drinks the cup. Water counts."],
  ridebus: ["Guess your cards and hand out drinks.", "Red or black, higher or lower, inside or outside, then the suit. Right: give drinks. Wrong: take them.", "Then a pyramid of cards hands out more, and whoever has the most cards left rides the bus. Water counts."],
};
const HEAD = ["The goal", "Your turn", "How you win"];
const CSS = `
#tn-guide{position:fixed;inset:0;z-index:90;display:flex;align-items:flex-end;justify-content:center;padding:12px 10px calc(12px + env(safe-area-inset-bottom,0px));background:rgba(5,6,14,.62);opacity:0;transition:opacity .2s;font:17px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:#f5f0e3}
#tn-guide.on{opacity:1}
#tn-guide .card{box-sizing:border-box;width:100%;max-width:440px;padding:20px 20px 16px;border-radius:22px;background:#171a34;border:1px solid rgba(255,255,255,.14);box-shadow:0 24px 60px rgba(0,0,0,.55);transform:translateY(24px);transition:transform .3s cubic-bezier(.2,.8,.2,1)}
#tn-guide.on .card{transform:none}
#tn-guide .top{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:0 0 12px;color:#b9b6c8;font-size:14px}
#tn-guide h2{margin:0 0 6px;font-size:24px;line-height:1.15;letter-spacing:-.01em;color:#f1c75b}
#tn-guide p{margin:0;min-height:6em}
#tn-guide button{all:unset;box-sizing:border-box;cursor:pointer;border-radius:12px;text-align:center;font-weight:700;touch-action:manipulation}
#tn-guide .skip{padding:10px 12px;margin:-8px -10px -8px 0;color:#d9d5e6;font-size:14px}
#tn-guide .row{display:flex;align-items:center;gap:14px;margin-top:14px}
#tn-guide .dots{display:flex;gap:7px;flex:1}#tn-guide .dots i{width:8px;height:8px;border-radius:50%;background:rgba(255,255,255,.22)}#tn-guide .dots i.on{background:#f1c75b}
#tn-guide .next{min-width:132px;min-height:48px;padding:12px 20px;background:#f1c75b;color:#1c1606}
#tn-guide button:focus-visible{outline:2px solid #fff;outline-offset:2px}
@media (min-width:700px){#tn-guide{align-items:center}}
@media (prefers-reduced-motion:reduce){#tn-guide,#tn-guide .card{transition:none}}`;

const OFF = navigator.webdriver && !new URLSearchParams(location.search).has("guide");      // read now: the page swaps its address for the table link
let state = "new", box = null, finish = null, waiting = null;
function close(seen, key) {
  if (seen) try { localStorage.setItem(key, "1"); } catch { /* storage off */ }
  const b = box; box = null; if (b) { b.classList.remove("on"); setTimeout(() => b.remove(), 220); }
  document.removeEventListener("keydown", onKey); finish?.(); finish = null;
}
let onKey = () => {};
// open the cards whenever someone asks for them (the waiting screen's "How to play")
export function showGuide(path) {
  if (path === "splendor") path = "lodestone";
  if (box || !GUIDE[path]) return;
  open(path, GUIDE[path], `tn-guide-${path}`);
}
// inLobby false = the game has started: put the cards away (they'll be offered again next time). Resolves when they're gone.
export function firstGuide(path, inLobby) {
  if (path === "splendor") path = "lodestone";
  const key = `tn-guide-${path}`, G = GUIDE[path];
  if (!inLobby) { if (box) close(false, key); return Promise.resolve(); }
  if (state !== "new") return waiting || Promise.resolve();
  state = "shown";
  let seen = false; try { seen = !!localStorage.getItem(key); } catch { /* storage off */ }
  if (!G || seen || (OFF)) return Promise.resolve();   // kept off the automated tests
  return open(path, G, key);
}
function open(path, G, key) {
  const name = GAMES.find(g => g.path === path)?.name || ""; let at = 0;
  const st = document.createElement("style"); st.textContent = CSS; document.head.append(st);
  box = document.createElement("div"); box.id = "tn-guide"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", `How to play ${name}`);
  const draw = () => {
    box.innerHTML = `<div class="card"><div class="top"><span>New to ${name}?</span><button class="skip" type="button">I know this one</button></div>
      <h2>${HEAD[at]}</h2><p aria-live="polite">${G[at]}</p><div class="row"><span class="dots" aria-hidden="true">${HEAD.map((_, i) => `<i class="${i === at ? "on" : ""}"></i>`).join("")}</span><button class="next" type="button">${at < 2 ? "Next" : "Got it"}</button></div></div>`;
    box.querySelector(".next").focus({ preventScroll: true });
  };
  box.addEventListener("click", e => {
    if (e.target.closest(".skip")) return close(true, key);
    if (e.target.closest(".next")) { if (at === 2) return close(true, key); at++; draw(); }
  });
  onKey = e => { if (e.key === "Escape") close(true, key); };
  document.addEventListener("keydown", onKey);
  document.body.append(box); draw();
  requestAnimationFrame(() => requestAnimationFrame(() => box?.classList.add("on")));
  return (waiting = new Promise(r => { finish = r; }));
}
