// Public-view-only commentary. Never reads hands, roles or the authoritative state.
import { pickLine } from './quips.js';

export const LINES = {
  'avalon.approved': ['Trust issues postponed until the quest.', 'What could possibly go wrong with this group?', 'The vibes passed the background check.'],
  'avalon.rejected': ['The committee has detected suspicious vibes.', 'Trust falls cancelled. Nobody caught anyone.', 'That team did not survive the group chat.'],
  'avalon.success': ['Suspiciously competent. Keep an eye on them.', 'A rare win for trusting your friends.', 'The kingdom lives to overthink another day.'],
  'avalon.fail': ['Someone packed betrayal instead of snacks.', 'The friendship warranty has expired.', 'Funny how everyone claims they helped.'],
  'avalon.lady': ['The background check just got personal.', 'One private investigation, extra awkward.', 'Your poker face has an appointment.'],
  'avalon.assassin': ['One guess. An entire evening of arguments.', 'The final performance review is pointy.', 'Merlin, this would be a great time to look ordinary.'],
  'lodestone.reserve': ['Just browsing. Also, nobody else can have this.', 'Mine. I will work out the budget later.', 'Window shopping with a hostage.'],
  'lodestone.buy': ['Retail therapy, but make it a strategy.', 'The gems have left the chat.', 'An investment in being insufferable later.'],
  'lodestone.noble': ['Even the aristocracy likes a bargain.', 'Fancy friends. Excellent benefits.', 'Networking finally paid off.'],
  'marvels.stage': ['A monument to excellent priorities.', 'Subtle flex. Visible from space.', 'The neighbours are pretending not to stare.'],
  'marvels.battles': ['Neighbourhood relations have deteriorated.', 'Diplomacy has been replaced with arithmetic.', 'Love thy neighbour. Outscore thy neighbour.'],
  'marvels.salvage': ['One empire\'s rubbish, another empire\'s strategy.', 'Recycling, but with bragging rights.', 'Found it in the bin. Calling it innovation.'],
  'marvels.discard': ['Sold the dream for three coins.', 'Urban planning has taken a budget cut.', 'That building is now lunch money.'],
  'incan.disaster': ['Greed called. It wants its gems back.', 'We were so close to making sensible choices.', 'The temple does not validate parking. Or survival plans.'],
  'incan.artifact': ['Finder\'s keepers. Everyone else\'s regrets.', 'Museum-quality loot. Questionable ownership.', 'Left early. Took the good stuff.'],
  'incan.leave': ['Cashing out is a personality trait.', 'Alive, solvent, and slightly smug.', 'The exit strategy was the strategy.'],
  'incan.hazard': ['That looks like a problem for future us.', 'The temple has issued a very clear hint.', 'Probably fine. Famous last words.'],
  'uno.flip': ['New side. Same toxic friendships.', 'The plot twist came with a colour palette.', 'Your carefully arranged hand says thanks.'],
  'uno.stack': ['A little gift. Absolutely no returns.', 'Friendship is temporary. The stack is growing.', 'Your turn has been converted into paperwork.'],
  'uno.swap': ['Hippity hoppity, that hand is my property.', 'Nice cards. I will take it from here.', 'An involuntary exchange programme.'],
  'uno.rotate': ['Please pass your problems to the next person.', 'Everyone gets a fresh set of regrets.', 'Musical chairs, but the chairs are grudges.'],
  'uno.caught': ['One word. You had to say one word.', 'Silence was expensive.', 'Caught in 4K. Plus two.'],
  'uno.out': ['That is a collection, not a hand.', 'The deck has filed for custody.', 'No Mercy was not a metaphor.'],
  'uno.roulette': ['The colour wheel has chosen violence.', 'A very colourful way to ruin an evening.', 'Your luck is buffering.'],
  'uno.skip': ['Your contribution this turn: moral support.', 'Please hold. Your turn is important to us.', 'Benched by a piece of cardboard.'],
  'uno.reverse': ['Return to sender. With attitude.', 'Actually, let us inconvenience the other person.', 'The table has made a U-turn.'],
  'skullking.mermaid': ['Your Majesty, you have been catfished.', 'All hail the queen of hostile takeovers.', 'The king forgot to read the tide chart.'],
  'skullking.king': ['The captain would like his tricks back.', 'Piracy has a management structure.', 'Your pirate just met upper management.'],
  'skullking.bids': ['Bold claims. Let us consult the ocean.', 'The sea has received your predictions.', 'Some of these bids belong in fiction.'],
  'skullking.scored': ['The ocean has audited your confidence.', 'Time to count the treasure and the excuses.', 'Bragging rights, freshly recalculated.'],
  'nimmt.take': ['Congratulations on your new bull collection.', 'That row comes with emotional baggage.', 'Sixth place. First in regrets.'],
  'nimmt.choose': ['Pick your poison. It has horns.', 'A buffet of bad decisions.', 'The smallest card brought the biggest problem.'],
  'coup.bluff': ['Your imaginary job has been terminated.', 'The CV did not survive the reference check.', 'Source: trust me, bro. Verdict: no.'],
  'coup.truth': ['Imagine demanding receipts and getting them.', 'The audacity was real. So was the card.', 'That accusation aged beautifully. For them.'],
  'coup.block': ['Request denied by someone in a fancy hat.', 'Your evil plan is on administrative hold.', 'Please contact a different department.'],
  'coup.coup': ['Seven coins. Zero room for discussion.', 'Democracy has left the building.', 'The hostile takeover is now very literal.'],
  'coup.assassinate': ['A three-coin solution to a people problem.', 'Someone has ordered express removal.', 'The invitation was not to dinner.'],
  'coup.dead': ['Your political career was brief but dramatic.', 'Both references came back face up.', 'Please collect your belongings from the palace.'],
  'bluff.play': ['A bold statement, delivered face down.', 'The confidence is public. The evidence is not.', 'That is certainly a claim.'],
  'bluff.pass': ['Plausible deniability is a strategy.', 'Silence. Very diplomatic.', 'Let someone else sign that statement.'],
  'show.match': ['That discard just found its entire family.', 'Decluttering, aggressively.', 'A group discount on getting rid of cards.'],
  'show.pile': ['One person\'s rubbish, another person\'s master plan.', 'Recycling with suspicious confidence.', 'Someone saw potential in that mess.'],
  'spyfall.accuse': ['The vibes have been submitted as evidence.', 'A very confident lack of proof.', 'The group chat has become a courtroom.'],
  'spyfall.failed': ['Insufficient evidence. Abundant side-eye.', 'Not guilty. Still suspicious.', 'The jury cannot even agree on lunch.'],
  'spyfall.spy': ['Undercover and overconfident. It worked.', 'The tourist has fooled the locals.', 'Nobody checked the visitor badge.'],
  'spyfall.locals': ['The cover story has left the building.', 'A little less spy. A lot more spotted.', 'Next time, research the location.'],
  'risk.capture': ['Your border was more of a suggestion.', 'Hippity hoppity, give me your property.', 'The map has accepted a hostile edit.'],
  'risk.defend': ['The dice have declined your expansion plans.', 'Invasion returned to sender.', 'That border came with a bouncer.'],
  'risk.trade': ['Three cards. A worrying number of reinforcements.', 'The military budget just found a loophole.', 'A small exchange. An enormous problem.'],
  'catan.seven': ['Seven. The sound of everyone checking their pockets.', 'The robber has entered the group chat.', 'Those resources were looking far too comfortable.'],
  'catan.robber': ['Nice neighbourhood. Shame about the new tenant.', 'An unsolicited resource redistribution.', 'Location, location, extortion.'],
  'catan.build': ['The housing market has become personal.', 'Another tasteful monument to blocking your friends.', 'Planning permission granted by pure audacity.'],
  'catan.trade': ['A fair trade, according to the person profiting.', 'Diplomacy, now with invoices.', 'Friendship has an exchange rate.'],
  'catan.bank': ['The bank thanks you for your terrible exchange rate.', 'Convenience has a very steep markup.', 'At least the bank does not negotiate.'],
  'powergrid.bid': ['Nothing says restraint like another bid.', 'The budget is starting to sweat.', 'Financial planning by competitive instinct.'],
  'powergrid.build': ['The neighbours can see the ambition from here.', 'Another city added to the electricity bill.', 'Expansion: expensive, addictive, approved.'],
  'powergrid.power': ['Let there be light. And a very large invoice.', 'The lights are on. The profits are personal.', 'Finally, a bright idea with a cash payout.'],
  'powergrid.scrap': ['Thank you for your service. Into the bin.', 'Yesterday\'s investment is today\'s vintage scrap.', 'The upgrade came with a breakup.'],
  'codenames.clue': ['That made perfect sense in one person\'s head.', 'One word. Several opportunities for disaster.', 'The spymaster has left you a very vague voicemail.'],
  'codenames.neutral': ['Just a bystander, dragged into your confidence.', 'A civilian would like to be excluded from this narrative.', 'The clue was not THAT cryptic. Apparently.'],
  'codenames.enemy': ['Excellent work. For the other team.', 'An unpaid internship with the opposition.', 'Your rivals appreciate the contribution.'],
  'codenames.assassin': ['One click. Entire team muted.', 'That was certainly a decisive interpretation.', 'The spymaster is staring into the distance.'],
  'kingscup.draw': ['The deck has assigned you a side quest.', 'Royal decree. Questionable judgement.', 'House rules have entered their chaotic era.'],
  'ridebus.right': ['A correct guess. Do not let it become a personality.', 'Briefly, statistically impressive.', 'Confidence restored. Temporarily.'],
  'ridebus.restart': ['Your bus pass has been renewed against your will.', 'Back to the start. The scenery is familiar.', 'The bus driver knows you by name now.'],
  'ridebus.match': ['A matching card and a very personal decision.', 'Special delivery. Someone else\'s problem.', 'The pyramid has a forwarding address.'],
  'finish': ['Good game. Terrible news for everyone else.', 'Bragging rights unlocked. Friendships under review.', 'The rematch requests are about to get personal.'],
};

export function eventFor(game, v, prev) {
  if (!v || !prev || v.gameId !== prev.gameId || v.seq === prev.seq) return null;
  const e = v.last || {}, k = e.kind || e.type;
  if (game === 'wizard') return null;   // Wizard runs without commentary.
  // Engines without event numbers can retain the last event during private choices.
  // Do not repeat it or expose the timing/content of those choices.
  if (JSON.stringify(v.last) === JSON.stringify(prev.last)) {
    return v.phase === 'gameOver' && prev.phase !== v.phase ? 'finish' : null;
  }
  switch (game) {
    case 'avalon':
      if (k === 'vote') return e.approved ? 'avalon.approved' : 'avalon.rejected';
      if (k === 'quest') return e.success ? 'avalon.success' : 'avalon.fail';
      if (['lady', 'assassin'].includes(k)) return `avalon.${k}`;
      break;
    case 'lodestone':
      if (e.noble) return 'lodestone.noble';
      if (['reserve', 'buy'].includes(k)) return `lodestone.${k}`;
      break;
    case 'marvels':
      if (e.battles) return 'marvels.battles';
      if (k === 'salvage') return 'marvels.salvage';
      if (e.plays?.some(p => p.how === 'stage')) return 'marvels.stage';
      if (e.plays?.some(p => p.how === 'sell')) return 'marvels.discard';
      break;
    case 'incan':
      if (e.cards?.some(c => c.disaster)) return 'incan.disaster';
      if (e.artifacts?.length) return 'incan.artifact';
      if (e.leavers?.length) return 'incan.leave';
      if (e.cards?.some(c => c.id?.startsWith('h'))) return 'incan.hazard';
      break;
    case 'unoflip': case 'nomercy': case 'uno':
      if (e.knocked?.length) return 'uno.out';
      if (e.flipped) return 'uno.flip';
      if (e.swap) return 'uno.swap';
      if (e.rotate) return 'uno.rotate';
      if (k === 'caught' || k === 'roulette') return `uno.${k}`;
      if (k === 'play' && e.pend) return 'uno.stack';
      if (k === 'play' && ['skip', 'skipall'].includes(e.face?.k)) return 'uno.skip';
      if (k === 'play' && ['rev', 'wrd4'].includes(e.face?.k)) return 'uno.reverse';
      break;
    case 'skullking': {
      if (k === 'bids') return 'skullking.bids';
      if (k === 'trick') {
        const winner = e.trick?.find(p => p.pid === e.winner);
        if (winner?.id.startsWith('mer') && e.trick.some(p => p.id === 'sk')) return 'skullking.mermaid';
        if (winner?.id === 'sk' && e.trick.some(p => p.id.startsWith('pir'))) return 'skullking.king';
        if (e.roundEnd) return 'skullking.scored';
      }
      break;
    }
    case 'nimmt':
      if (e.steps?.some(s => s.took?.length)) return 'nimmt.take';
      if (e.waitRow) return 'nimmt.choose';
      break;
    case 'coup': {
      const items = e.items || [];
      if (items.some(i => i.k === 'lose' && i.dead)) return 'coup.dead';
      const challenge = items.find(i => i.k === 'challenge');
      if (challenge) return challenge.proved ? 'coup.truth' : 'coup.bluff';
      if (items.some(i => i.k === 'blocked')) return 'coup.block';
      const action = items.find(i => i.k === 'declare');
      if (action?.type === 'coup') return 'coup.coup';
      if (action?.type === 'assassinate') return 'coup.assassinate';
      break;
    }
    // Existing quip cards cover challenges/Show/royal penalties; fill their gaps.
    case 'bluff':
      if (k === 'play' && e.left && e.count >= 2) return 'bluff.play';
      if (k === 'pass' && !e.clear) return 'bluff.pass';
      break;
    case 'show':
      if (k === 'turn' && e.cards?.length >= 3) return 'show.match';
      if (k === 'turn' && e.draw === 'pile') return 'show.pile';
      break;
    case 'spyfall':
      if (k === 'accuse') return 'spyfall.accuse';
      if (k === 'vote' && e.failed) return 'spyfall.failed';
      if (k === 'roundOver') return e.outcome?.winner === 'spy' ? 'spyfall.spy' : 'spyfall.locals';
      break;
    case 'risk':
      if (k === 'trade' && e.v < 12) return 'risk.trade';
      if (k === 'battle' && !e.wiped) {
        if (e.won) return 'risk.capture';
        if (e.lost > 0 && !e.killed) return 'risk.defend';
      }
      break;
    case 'catan':
      if (k === 'roll' && e.dice?.reduce((a,b) => a+b, 0) === 7) return 'catan.seven';
      if (k === 'choose' && prev.task?.kind === 'robber') return 'catan.robber';
      if (k === 'build') return 'catan.build';
      if (k === 'confirm') return 'catan.trade';
      if (k === 'bank') return 'catan.bank';
      break;
    case 'powergrid':
      if (v.auction && prev.auction && v.auction.bid > prev.auction.bid) return 'powergrid.bid';
      if (v.players?.some(p => p.cities?.length > (prev.players?.find(b => b.id === p.id)?.cities?.length ?? 0))) return 'powergrid.build';
      if (e.text?.includes(' cities and earned ')) return 'powergrid.power';
      if (e.text?.includes(' scrapped plant ')) return 'powergrid.scrap';
      break;
    case 'codenames':
      if (e.how === 'assassin') return 'codenames.assassin';
      if (k === 'clue') return 'codenames.clue';
      if (k === 'guess' && e.color === 'neutral') return 'codenames.neutral';
      if (k === 'guess' && ['red', 'blue'].includes(e.color) && e.color !== e.team) return 'codenames.enemy';
      break;
    case 'kingscup':
      if (k === 'draw' && !e.cup && e.kings === undefined) return 'kingscup.draw';
      break;
    case 'ridebus':
      if (e.restart) return 'ridebus.restart';
      if (k === 'guess' && e.win) return 'ridebus.right';
      if (k === 'match') return 'ridebus.match';
      break;
  }
  return v.phase === 'gameOver' && prev.phase !== v.phase ? 'finish' : null;
}

export function lineFor(game, v, prev) {
  const event = eventFor(game, v, prev);
  return event ? pickLine(LINES[event], `${v.gameId}:${v.seq}:${event}`) : null;
}

// One compact, click-through caption; never adds to the gameplay animation queue.
export function createBanter(game) {
  let node, timer, seen;
  function clear() { clearTimeout(timer); node?.remove(); node = null; }
  return (v, prev) => {
    if (!v) { clear(); seen = null; return; }
    const key = `${v.gameId}:${v.seq}`;
    if (seen === key) return;
    seen = key;
    if (!prev || prev.gameId !== v.gameId) { clear(); return; }
    const line = lineFor(game, v, prev);
    if (!line || document.hidden) return;
    clear();
    if (!document.getElementById('table-banter-style')) {
      const css = document.createElement('style'); css.id = 'table-banter-style';
      css.textContent = '.table-banter{position:fixed;z-index:190;top:calc(env(safe-area-inset-top,0px) + 62px);left:50%;transform:translateX(-50%);box-sizing:border-box;width:max-content;max-width:calc(100vw - 28px);padding:10px 16px;border:1px solid #ffd77a66;border-radius:12px;background:#171b24f5;color:#ffe5a3;font:italic 600 clamp(13px,3.5vw,16px)/1.4 system-ui,sans-serif;text-align:center;box-shadow:0 5px 20px #0005;pointer-events:none}.table-banter span{display:block;max-width:38ch}';
      document.head.append(css);
    }
    node = document.createElement('div'); node.className = 'table-banter'; node.setAttribute('role', 'status'); node.setAttribute('aria-live', 'polite');
    const text = document.createElement('span'); text.textContent = `“${line}”`; node.append(text); document.body.append(node);
    timer = setTimeout(clear, 4200);
  };
}
