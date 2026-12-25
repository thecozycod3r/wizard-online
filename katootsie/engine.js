import { CATEGORIES, LETTERS } from './data.js';
export const MIN_PLAYERS = 2, MAX_PLAYERS = 10;
const shuffle = a => { for (let i=a.length-1;i>0;i--) { const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
const ids = G => G.players.map(p=>p.id);
const member = (G,p) => G.players.some(x=>x.id===p);
const bump = (G,kind,extra={}) => { G.seq++; G.last={n:++G.n,kind,...extra}; return G; };
export const normalize = s => String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9 ]/g,'').replace(/\s+/g,' ').trim();
export function validAnswer(letter, answer, articles='ignore') {
  const word=normalize(answer), check=articles==='ignore'?word.replace(/^(A|AN|THE) /,''):word;
  return !!check && ('QXZ'.includes(letter)?check.includes(letter):check.startsWith(letter));
}
export function newGame(players,settings={}) {
  if(players.length<2||players.length>10||new Set(players.map(p=>p.id)).size!==players.length) throw Error('Katootsie needs 2–10 distinct players.');
  const G={v:1,game:'katootsie',gameId:Math.random().toString(36).slice(2,10),seq:0,n:0,players:players.map(p=>({id:p.id,name:p.name})),
    settings:{articles:settings.articles==='keep'?'keep':'ignore'},deck:shuffle(LETTERS.slice()),categories:shuffle(CATEGORIES.slice()),
    scores:Object.fromEntries(players.map(p=>[p.id,0])),debts:[],history:[],category:null,round:0,slot:0,used:[],
    letter:null,pot:0,caller:null,deadline:null,pending:null,contenders:null,sudden:null,phase:'ready',result:null};
  category(G); return bump(G,'start');
}
function category(G){ if(!G.categories.length) G.categories=shuffle(CATEGORIES.slice()); G.category=G.categories.pop();G.round++;G.slot=0;G.used=[]; }
function eligible(G,p){return member(G,p)&&(!G.sudden||G.sudden.players.includes(p))&&(!G.contenders||G.contenders.includes(p))&&p!==G.caller;}
function draw(G){G.letter=G.deck.pop();G.pot++;G.phase='race';G.pending=null;G.deadline=null;G.caller=null;}
function give(G,p){ // Each earned card settles the oldest outstanding IOU first, including chained debts.
  let owner=p, i;
  while((i=G.debts.findIndex(d=>d.from===owner))!==-1){const [d]=G.debts.splice(i,1);owner=d.to;}
  G.scores[owner]++;return owner;
}
function award(G,p,answer,betBeaten=false){
  const won=G.pot, recipients=[], caller=G.caller||G.tieCaller;
  betBeaten = betBeaten || !!G.tieCaller;
  for(let i=0;i<won;i++) recipients.push(G.sudden?(G.sudden.wins[p]++,p):give(G,p));
  let steal=null;
  if(betBeaten&&!G.sudden){if(G.scores[caller]>0){G.scores[caller]--;steal={from:caller,to:give(G,p)};}else{G.debts.push({from:caller,to:p});steal={from:caller,to:p,iou:true};}}
  G.history.push({category:G.category,letter:G.letter,pid:p,answer,cards:won,recipients,steal});
  G.pot=0;G.tieCaller=null;G.caller=null;G.deadline=null;G.pending=null;G.contenders=null;
  G.phase='scored';
  if(G.sudden&&G.sudden.wins[p]>=2) finish(G,[p]);
  else if(!G.sudden&&!G.deck.length){
    const top=Math.max(...Object.values(G.scores)), leaders=ids(G).filter(x=>G.scores[x]===top);
    if(leaders.length===1) finish(G,leaders);
    else {G.sudden={players:leaders,wins:Object.fromEntries(leaders.map(x=>[x,0]))};G.deck=shuffle(LETTERS.slice());category(G);G.phase='ready';}
  }
  return bump(G,'award',{pid:p,cards:won,answer,steal});
}
function finish(G,winners){G.phase='gameOver';G.result={winners,rows:G.players.map(p=>({pid:p.id,points:G.scores[p.id]})).sort((a,b)=>b.points-a.points)};}
export function act(G,pid,a){
  if(!member(G,pid))throw Error('Join the table to play.');
  if(!a||typeof a!=='object'||G.phase==='gameOver')throw Error('No move available.');
  if(a.type==='reveal'){
    if(G.phase!=='ready')throw Error('The letter is already revealed.');
    if(!G.deck.length)throw Error('No letters remain.');
    G.slot++;draw(G);return bump(G,'reveal');
  }
  if(a.type==='next'){
    if(G.phase!=='scored')throw Error('Finish this letter first.');
    if(!G.sudden&&G.slot>=2)category(G);
    if(G.sudden&&!G.deck.length)G.deck=shuffle(LETTERS.slice());
    G.phase='ready';return bump(G,'ready');
  }
  if(a.type==='bet'){
    if(G.phase!=='race'||G.caller||G.contenders||G.sudden||!eligible(G,pid))throw Error('You cannot call Katootsie now.');
    G.caller=pid;G.deadline=Date.now()+10000;return bump(G,'bet',{pid});
  }
  if(a.type==='timeout'){
    if(G.phase!=='race'||!G.caller||Date.now()<G.deadline)throw Error('The countdown is still running.');
    return award(G,G.caller,'Katootsie!');
  }
  if(a.type==='buzz'){
    if(G.phase!=='race'||!eligible(G,pid))throw Error('You cannot answer this letter.');
    if(G.caller&&Date.now()>=G.deadline)throw Error('The ten seconds are over.');
    G.pending={pid,answer:null,left:G.caller?Math.max(0,G.deadline-Date.now()):null};
    G.phase='answer';return bump(G,'buzz',{pid});
  }
  if(a.type==='withdraw'){
    if(G.phase!=='answer')throw Error('No answer is being recorded.');
    const claim=G.pending;G.pending=null;G.phase='race';if(G.caller)G.deadline=Date.now()+claim.left;
    if(G.contenders){G.contenders=G.contenders.filter(p=>p!==claim.pid);if(G.contenders.length===1)return award(G,G.contenders[0],'Last player in the tiebreak');}
    return bump(G,'rejected',{pid:claim.pid});
  }
  if(a.type==='claim'){
    const recording=G.phase==='answer'&&G.pending.pid===pid;
    if((G.phase!=='race'&&!recording)||!eligible(G,pid))throw Error('You cannot answer this letter.');
    if(!recording&&G.caller&&Date.now()>=G.deadline)throw Error('The ten seconds are over.');
    const answer=typeof a.answer==='string'?a.answer.trim():'';
    if(!answer||answer.length>100)throw Error('Enter your spoken answer (up to 100 characters).');
    const invalid = !validAnswer(G.letter,answer,G.settings.articles) ? 'That answer does not match the letter.'
      : G.used.some(x=>x.letter===G.letter&&x.answer===normalize(answer)) ? 'That answer already won for this category and letter.' : null;
    if(invalid){
      if(!G.contenders)throw Error(invalid);
      G.pending=null;G.phase='race';
      G.contenders=G.contenders.filter(p=>p!==pid);
      if(G.contenders.length===1)return award(G,G.contenders[0],'Last player in the tiebreak');
      return bump(G,'rejected',{pid,reason:invalid});
    }
    G.pending={pid,answer,left:recording?G.pending.left:G.caller?Math.max(0,G.deadline-Date.now()):null};G.phase='review';return bump(G,'claim',{pid});
  }
  if(a.type==='judge'){
    if(G.phase!=='review'||pid===G.pending.pid||typeof a.accept!=='boolean')throw Error('Another player must record the table decision.');
    const claim=G.pending;
    if(a.accept){G.used.push({letter:G.letter,answer:normalize(claim.answer)});return award(G,claim.pid,claim.answer,!!G.caller);}
    G.pending=null;G.phase='race';if(G.caller)G.deadline=Date.now()+claim.left;
    if(G.contenders){G.contenders=G.contenders.filter(p=>p!==claim.pid);if(G.contenders.length===1)return award(G,G.contenders[0],'Last player in the tiebreak');}
    return bump(G,'rejected',{pid:claim.pid});
  }
  if(a.type==='tie'){
    if(G.phase!=='review'||pid===G.pending.pid)throw Error('Another player must record the tie.');
    const tied=Array.isArray(a.players)?[...new Set(a.players)]:[];
    if(tied.length<2||!tied.includes(G.pending.pid)||tied.some(p=>!eligible(G,p)))throw Error('Include the claimant and at least one other eligible player.');
    if(!G.deck.length)throw Error('No extra letters remain. Agree who answered first and resolve the existing claim.');
    // A valid simultaneous answer already beat the bet. Resolve its penalty with the eventual winner.
    G.tieCaller=G.caller||G.tieCaller||null;
    G.used.push({letter:G.letter,answer:normalize(G.pending.answer)});
    G.contenders=tied;draw(G);return bump(G,'tie');
  }
  throw Error('Unknown move.');
}
export const waitingOn=()=>[]; // Spoken answers and table decisions must never be invented by a bot or turn timer.
export const timerKey=G=>`${G.round}.${G.slot}.${G.phase}.${G.deadline}`;
export const pause=G=>G.phase==='race'&&G.caller?{ms:Math.max(0,G.deadline-Date.now()),action:{type:'timeout'}}:null;
export const smartAction=()=>null;
export const autoAction=smartAction;
export function viewFor(G,pid){return {
  game:G.game,gameId:G.gameId,seq:G.seq,phase:G.phase,me:G.players.findIndex(p=>p.id===pid),waiting:[],
  round:G.round,slot:G.slot,category:G.category,letter:G.phase==='ready'?null:G.letter,pot:G.pot,remaining:G.deck.length,
  caller:G.caller,deadline:G.deadline,pending:structuredClone(G.pending),contenders:G.contenders?.slice()||null,
  sudden:structuredClone(G.sudden),players:G.players.map(p=>({...p,score:G.scores[p.id]})),debts:structuredClone(G.debts),
  history:structuredClone(G.history),last:structuredClone(G.last),result:structuredClone(G.result),settings:{...G.settings}
};}

// ---------------------------------------------------------------- the table voted a player who left out of the game
export function removeSeat(G,pid){
  G.players=G.players.filter(p=>p.id!==pid);delete G.scores[pid];
  G.debts=G.debts.filter(d=>d.from!==pid&&d.to!==pid);
  if(G.tieCaller===pid)G.tieCaller=null;
  if(G.caller===pid){G.caller=null;G.deadline=null;}
  if(G.pending?.pid===pid){const left=G.pending.left;G.pending=null;G.phase='race';if(G.caller)G.deadline=Date.now()+left;}
  bump(G,'removed');
  if(G.sudden){
    G.sudden.players=G.sudden.players.filter(p=>p!==pid);delete G.sudden.wins[pid];
    if(G.sudden.players.length===1&&G.phase!=='gameOver')return finish(G,G.sudden.players.slice());
  }
  if(G.contenders){
    G.contenders=G.contenders.filter(p=>p!==pid);
    if(G.contenders.length===1&&G.phase==='race')return award(G,G.contenders[0],'Last player in the tiebreak');
    if(!G.contenders.length)G.contenders=null;
  }
}

// ---------------------------------------------------------------- someone joins while the game is on (server/table.js)
// JOIN: "now" = straight in; otherwise the phase between rounds, just before the next deal. They start on the lowest score.
export const JOIN='now',canAdd=G=>!G.sudden&&!G.contenders&&['ready','race','scored'].includes(G.phase)&&G.players.length<MAX_PLAYERS;
export function addSeat(G,p){G.scores[p.id]=Math.min(...Object.values(G.scores));G.players.push({id:p.id,name:p.name});bump(G,'joined');}
