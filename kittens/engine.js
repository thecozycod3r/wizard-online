import {CARDS,DECKS,EDITIONS,PACKS,partyDeck} from './cards.js';
import {RECIPES} from './recipes.js';
export const MIN_PLAYERS=2,MAX_PLAYERS=10;
const clone=x=>structuredClone(x),shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const opaqueId=()=>globalThis.crypto?.randomUUID?.()||Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2);
const player=(G,id)=>G.players.find(p=>p.id===id),live=G=>G.players.filter(p=>p.alive),dead=G=>G.players.filter(p=>!p.alive&&!p.gone);
const current=G=>G.players[G.current];
const has=(p,type)=>p.hand.some(c=>c.type===type);
const now=type=>CARDS[type]?.kind==='now';
const survival=c=>['defuse','zombie_kitten','godcat'].includes(c.type);
const clear=c=>({...c,marked:false});
const fail=msg=>{throw Error(msg);};
function nextIndex(G,from=G.current){for(let i=1;i<=G.players.length;i++){const index=(from+i*G.direction+G.players.length*20)%G.players.length;if(G.players[index].alive)return index;}return from;}
function log(G,text,fx){G.log.push(text);if(G.log.length>60)G.log.shift();G.last={n:++G.n,kind:'event',text,...(fx||{})};}
export function tableSettings(s={},n=2){const result={edition:EDITIONS[s.edition]?s.edition:'original',reactionSeconds:[5,8,12,20].includes(+s.reactionSeconds)?+s.reactionSeconds:8,curse:s.curse===0?0:1,recipe:s.recipe||'exploding-kittens-classic-mode'};for(const key of Object.keys(PACKS))result[key]=s[key]?1:0;return result;}
export function newGame(players,settings={}){
 const s=tableSettings(settings,players.length),n=players.length,max=s.edition==='party'?10:s.edition==='original'&&s.zombie?9:s.edition==='original'&&(s.imploding||s.barking)?6:5;
 if(n<2||n>max||new Set(players.map(p=>p.id)).size!==n)throw Error(`This deck supports 2–${max} distinct players.`);
 const recipe=s.edition==='recipes'?RECIPES[s.recipe]?.players[n]:null;
 if(s.edition==='recipes'&&!recipe)fail('This recipe does not support this player count.');
 let counts={...(DECKS[s.edition==='zombie'?'zombie_base':s.edition==='good_evil'?'good_evil':s.edition==='party'?'party':'original']||DECKS.original)};
 if(s.edition==='party')counts=partyDeck(n);
 if(recipe)counts={...recipe.counts};
 for(const pack of Object.keys(PACKS))if(s[pack]&&!(s.edition==='zombie'&&pack==='zombie'))for(const [type,qty] of Object.entries(DECKS[pack]))counts[type]=(counts[type]||0)+qty;
 if(!s.curse)delete counts.curse_of_cat_butt;
 const G={v:1,game:'kittens',gameId:Math.random().toString(36).slice(2),settings:s,seq:0,n:0,phase:'action',current:0,remaining:1,attacked:false,direction:1,players:players.map(p=>({id:p.id,name:p.name,alive:true,hand:[],blind:false,face:[],tower:false,forced:false})),deck:[],discard:[],stash:[],playmat:{godcat:true,devilcat:true},pending:null,choice:null,queue:[],suspended:[],lastInsert:null,revealedFuture:null,log:[],result:null};
 let serial=0;const card=type=>({uid:opaqueId(),type,marked:false,faceUp:false});
 const cards=Object.entries(counts).flatMap(([t,n])=>Array.from({length:n},()=>card(t)));
 let shields=cards.filter(c=>survival(c)),pool=cards.filter(c=>!['exploding_kitten','imploding_kitten','defuse','zombie_kitten','tower_of_power'].includes(c.type));
 const perPlayer=recipe?recipe.defuses:1,handSize=recipe?recipe.hand:7;
 if(shields.length<n*perPlayer||pool.length<n*handSize)fail('Not enough cards for this setup.');
 shuffle(pool);shuffle(shields);
 for(const p of G.players){for(let i=0;i<perPlayer;i++)p.hand.push(shields.pop());p.hand.push(...pool.splice(0,handSize));}
 if(s.edition==='good_evil'){let remove=Math.max(0,DECKS.good_evil.defuse-n-2);shields=shields.filter(c=>c.type!=='defuse'||remove--<=0);}
 if(counts.tower_of_power)G.stash=pool.splice(0,6);
 pool.push(...shields,...cards.filter(c=>c.type==='tower_of_power'));
 const addedStreaking=recipe?Math.max(0,(counts.streaking_kitten||0)-(recipe.counts.streaking_kitten||0)):0;
 const imploding=recipe?(counts.imploding_kitten||0):(counts.imploding_kitten?1:0),lethal=recipe?(counts.exploding_kitten||0)+imploding+addedStreaking:n-1+(counts.streaking_kitten||0);
 for(let i=0;i<lethal-imploding;i++)pool.push(card('exploding_kitten'));
 for(let i=0;i<imploding;i++)pool.push(card('imploding_kitten'));
 G.nextUid=serial;G.deck=shuffle(pool);log(G,'The kittens are shuffled. Last living player wins.');return G;
}
function eligible(G,p){return !p.gone&&(p.alive||!!G.settings.zombie||G.settings.edition==='zombie');}
export function waitingOn(G){if(G.phase==='gameOver')return[];if(G.phase==='reaction')return G.players.filter(p=>eligible(G,p)&&!G.pending.passed.includes(p.id)).map(p=>p.id);if(G.phase==='choice')return[G.choice.actor];return[current(G).id];}
export const timerKey=G=>`${G.seq}.${G.phase}`;
export const pause=G=>G.phase==='reaction'?{ms:G.settings.reactionSeconds*1000,action:{type:'close'}}:null;
function choose(G,choice){G.choice=choice;G.phase='choice';}
function task(G,...jobs){G.queue.unshift(...jobs);}
function finish(G,id,all=false){const p=player(G,id);if(current(G).id!==id)return;if(all)G.remaining=0;else G.remaining--;if(!p.alive||G.remaining<=0){G.current=nextIndex(G);G.remaining=1;G.attacked=false;}}
function checkWin(G){if(live(G).length<=1){G.phase='gameOver';G.pending=null;G.choice=null;G.queue=[];G.suspended=[];const winner=live(G)[0];G.result={winners:winner?[winner.id]:[],rows:G.players.map(p=>({pid:p.id,points:p.alive?1:0}))};log(G,winner?`${winner.name} is the last kitten standing!`:'No kittens survived.');return true;}return false;}
function die(G,p,card){p.alive=false;p.blind=false;p.forced=false;const zombie=G.settings.zombie||G.settings.edition==='zombie';if(zombie&&['exploding_kitten','imploding_kitten'].includes(card.type))p.fatal=clear(card);else if(!['devilcat','barking_kitten'].includes(card.type))G.discard.push(clear(card));G.discard.push(...p.face);p.face=[];if(!G.settings.zombie&&G.settings.edition!=='zombie')G.discard.push(...p.hand.splice(0).map(clear));log(G,`${p.name} exploded.`,{fx:'explode',pid:p.id});checkWin(G);}
function touchDeck(G){G.lastInsert=null;G.revealedFuture=null;}
function resolveHazard(G,p,c,origin='draw'){
 if(c.type==='imploding_kitten'){
  if(c.faceUp){die(G,p,c);return;}
  c.faceUp=true;choose(G,{kind:'insert',actor:p.id,card:c,cards:[c],maxIndex:G.deck.length,public:true,reason:'imploding'});log(G,`${p.name} revealed the Imploding Kitten.`,{fx:'implode',pid:p.id});return;
 }
 if(c.type==='exploding_kitten'&&origin!=='played'&&p.hand.filter(c=>c.type==='streaking_kitten').length>p.hand.filter(c=>c.type==='exploding_kitten').length){p.hand.push(clear(c));return;}
 if(['exploding_kitten','barking_kitten','devilcat'].includes(c.type)){
  choose(G,{kind:'survive',actor:p.id,card:c,cards:[c],origin,options:p.hand.filter(survival),deadTargets:dead(G).map(p=>p.id)});log(G,`${p.name} must survive ${CARDS[c.type].name}.`,{fx:'danger',pid:p.id,card:c.type});return;
 }
 p.hand.push(clear(c));
}
function scan(G){for(const p of G.players){if(!p.alive)continue;const protectedCount=p.hand.filter(c=>c.type==='streaking_kitten').length;const kittens=p.hand.filter(c=>c.type==='exploding_kitten');if(kittens.length>protectedCount){const c=kittens[protectedCount];p.hand.splice(p.hand.indexOf(c),1);task(G,{kind:'scan'});resolveHazard(G,p,c,'hand');return;}}}
function draw(G,id,index=0){const p=player(G,id);if(!p.alive)return;if(!G.deck.length){finish(G,id);return;}touchDeck(G);const c=G.deck.splice(index<0?G.deck.length-1:index,1)[0];p.blind=false;p.forced=false;const attachment=p.face.find(c=>c.type==='ill_take_that'&&player(G,c.owner)?.alive);let recipient=p;if(attachment){p.face.splice(p.face.indexOf(attachment),1);G.discard.push(clear(attachment));recipient=player(G,attachment.owner);log(G,`${recipient.name} takes ${p.name}’s draw.`);}G.last={n:++G.n,kind:'event',text:'',fx:'draw',pid:recipient.id};resolveHazard(G,recipient,c);}
function transfer(G,from,to,c){from.hand.splice(from.hand.indexOf(c),1);to.hand.push(clear(c));task(G,{kind:'scan'});}
function steal(G,actor,target,mode,named){const p=player(G,actor),t=player(G,target);if(t.tower&&G.stash.length&&mode!=='triple'){const c=G.stash.splice(Math.floor(Math.random()*G.stash.length),1)[0];p.hand.push(clear(c));task(G,{kind:'scan'});return;}if(mode==='triple'){const c=t.hand.find(c=>c.type===named);if(c)transfer(G,t,p,c);return;}if(!t.hand.length)return;if(mode==='favor')choose(G,{kind:'favor',actor:t.id,recipient:p.id,options:t.hand});else choose(G,{kind:'steal',actor:p.id,target:t.id,count:t.hand.length,options:t.hand.map((c,i)=>({index:i,card:c.marked?c:null}))});}
function contributions(G,type,actor,target){let ps=type==='grave_robber'?dead(G):live(G);if(type==='feed_the_dead')ps=ps.filter(p=>p.id!==actor);if(type==='potluck'){const start=G.players.findIndex(p=>p.id===actor);ps=Array.from({length:G.players.length},(_,i)=>G.players[(start+i*G.direction+G.players.length*20)%G.players.length]).filter(p=>p.alive);}
 const jobs=ps.filter(p=>p.hand.length&&(type!=='feed_the_dead'||p.hand.some(c=>c.type!=='exploding_kitten'))).map(p=>({kind:'contribution',actor:p.id,mode:type,target}));if(['garbage_collection','grave_robber'].includes(type))jobs.push({kind:'shuffle'});task(G,...jobs);}
function attack(G,actor,target,amount,reverse=false){if(reverse)G.direction*=-1;const next=target?G.players.findIndex(p=>p.id===target):nextIndex(G);const debt=G.attacked?G.remaining:0;G.current=next;G.remaining=debt+amount;G.attacked=true;if(G.remaining<=0){G.current=nextIndex(G);G.remaining=1;G.attacked=false;}}
function effect(G,a){const p=player(G,a.actor),type=a.effect||a.cardType;
 if(!p.alive&& !now(type))return;
 switch(type){
 case 'skip':finish(G,p.id);break;
 case 'super_skip':finish(G,p.id,true);break;
 case 'reverse':G.direction*=-1;finish(G,p.id);break;
 case 'attack_2x':attack(G,p.id,null,2);break;
 case 'targeted_attack_2x':attack(G,p.id,a.target,2);break;
 case 'reverse_attack_2x':attack(G,p.id,null,2,true);break;
 case 'personal_attack_3x':attack(G,p.id,p.id,3);break;
 case 'attack_of_the_dead':if(dead(G).length)attack(G,p.id,null,dead(G).length*3);else finish(G,p.id);break;
 case 'shuffle':case 'shuffle_now':touchDeck(G);shuffle(G.deck);break;
 case 'favor':steal(G,p.id,a.target,'favor');break;
 case 'pair':case 'triple':steal(G,p.id,a.target,type,a.named);break;
 case 'five':{const options=G.discard.filter(c=>!a.cards.includes(c.uid));if(options.length)choose(G,{kind:'discard',actor:p.id,options});else log(G,'There is no earlier discard to recover.');break;}
 case 'see_the_future_3x':case 'see_the_future_5x':case 'alter_the_future_3x':case 'alter_the_future_5x':case 'alter_the_future_3x_now':case 'share_the_future_3x':{
 const count=type.includes('5x')?5:3;choose(G,{kind:'future',actor:p.id,cards:clone(G.deck.slice(0,count)),reorder:!type.startsWith('see_'),share:type==='share_the_future_3x'});break;}
 case 'reveal_the_future_3x':G.deck.slice(0,3).forEach(c=>c.faceUp=true);break;
 case 'draw_from_bottom':task(G,{kind:'draw',actor:p.id,index:-1},{kind:'finish',actor:p.id});break;
 case 'draw_from_anywhere':choose(G,{kind:'draw_anywhere',actor:p.id,maxIndex:G.deck.length-1});break;
 case 'choose_your_fate':finish(G,p.id);current(G).forced=true;break;
 case 'swap_top_and_bottom':touchDeck(G);if(G.deck.length>1)[G.deck[0],G.deck[G.deck.length-1]]=[G.deck[G.deck.length-1],G.deck[0]];break;
 case 'flip_four':touchDeck(G);G.deck.splice(0,4,...G.deck.slice(0,4).reverse().map(c=>({...c,faceUp:!c.faceUp})));break;
 case 'look_at_bottom':case 'raising_heck':case 'dig_deeper':{const index=type==='dig_deeper'?0:G.deck.length-1;choose(G,{kind:type==='dig_deeper'?'dig':type==='raising_heck'?'heck':'bottom',actor:p.id,cards:clone(G.deck[index]?[G.deck[index]]:[]),index});break;}
 case 'bury':{touchDeck(G);const c=G.deck.shift();if(!c){finish(G,p.id);break;}task(G,{kind:'finish',actor:p.id});choose(G,{kind:'insert',actor:p.id,card:c,cards:[c],maxIndex:G.deck.length,reason:'bury'});break;}
 case 'garbage_collection':case 'potluck':case 'grave_robber':case 'feed_the_dead':contributions(G,type,p.id,a.target);break;
 case 'catomic_bomb':{touchDeck(G);const kittens=G.deck.filter(c=>c.type==='exploding_kitten').map(c=>({...c,faceUp:false}));G.deck=[...kittens,...shuffle(G.deck.filter(c=>c.type!=='exploding_kitten'))];finish(G,p.id);break;}
 case 'mark':{const t=player(G,a.target);if(t.hand.length)t.hand[Math.floor(Math.random()*t.hand.length)].marked=true;break;}
 case 'curse_of_cat_butt':{const t=player(G,a.target);t.blind=true;t.hand=shuffle(t.hand).map(c=>({...c,uid:opaqueId()}));break;}
 case 'tower_of_power':G.players.forEach(x=>x.tower=false);p.tower=true;break;
 case 'ill_take_that':{const t=player(G,a.target);t.face.push({uid:a.card.uid,type:'ill_take_that',owner:p.id});G.discard=G.discard.filter(c=>c.uid!==a.card.uid);break;}
 case 'barking_kitten':{
 const target=G.players.find(t=>t.alive&&t.id!==p.id&&(has(t,'barking_kitten')||t.face.some(c=>c.type==='barking_kitten')));
 const own=p.hand.find(c=>c.type==='barking_kitten')||p.face.find(c=>c.type==='barking_kitten');
 if(own){choose(G,{kind:'barking_target',actor:p.id,companionUid:own.uid,options:live(G).filter(t=>t.id!==p.id).map(t=>({id:t.id,name:t.name}))});}
 else if(target){const companion=target.hand.find(c=>c.type==='barking_kitten')||target.face.find(c=>c.type==='barking_kitten');if(target.hand.includes(companion))target.hand.splice(target.hand.indexOf(companion),1);else target.face.splice(target.face.indexOf(companion),1);G.discard.push(clear(companion));resolveHazard(G,target,{uid:a.card.uid+'-bark',type:'barking_kitten'},'bark');}
 else{p.face.push(a.card);G.discard=G.discard.filter(c=>c.uid!==a.card.uid);}break;}
 case 'clairvoyance':if(G.lastInsert){G.lastInsert.revealed=true;log(G,`Clairvoyance: the kitten is ${G.lastInsert.index+1} from the top.`);}break;
 case 'buried_treasure':{touchDeck(G);const cards=[];for(const t of live(G).filter(t=>t.id!==p.id)){if(t.hand.length)cards.push(clear(t.hand.splice(Math.floor(Math.random()*t.hand.length),1)[0]));}G.deck.push(...shuffle(cards));task(G,{kind:'scan'});break;}
 case 'armageddon':choose(G,{kind:'armageddon',actor:p.id,target:a.target,stage:'offer'});break;
 default:fail('That effect cannot be played.');
 }
}
function pump(G){while(G.phase!=='gameOver'&&!G.choice&&!G.pending){const job=G.queue.shift();if(!job){if(G.suspended.length){const saved=G.suspended.pop();G.pending=saved;G.phase='reaction';return;}G.phase='action';if(!current(G).alive){G.current=nextIndex(G);G.remaining=1;G.attacked=false;}return;}
 switch(job.kind){case'effect':effect(G,job.action);break;case'finish':finish(G,job.actor,job.all);break;case'draw':draw(G,job.actor,job.index);break;case'scan':scan(G);break;case'shuffle':touchDeck(G);shuffle(G.deck);break;case'contribution':{const p=player(G,job.actor);if(p.hand.length)choose(G,{...job,options:p.hand});break;}case'revival_insert':choose(G,{kind:'insert',actor:job.actor,card:job.card,cards:[job.card],maxIndex:G.deck.length,reason:'revival'});break;case'hazard':resolveHazard(G,player(G,job.actor),job.card,job.origin);break;}
 }if(G.choice)G.phase='choice';}
const targetTypes=new Set(['favor','targeted_attack_2x','mark','curse_of_cat_butt','ill_take_that','feed_the_dead','armageddon']);
function validateTarget(G,p,type,target){if(!targetTypes.has(type))return;const t=player(G,target);if(!t)fail('Choose a player.');if(type==='feed_the_dead'){if(t.alive||t.gone)fail('Choose a dead player.');return;}if(!t.alive||(t.id===p.id&&type!=='targeted_attack_2x'))fail('Choose a living opponent.');if(['favor','mark'].includes(type)&&!t.hand.length&&!(t.tower&&G.stash.length))fail('That player has no cards.');}
function begin(G,p,a,cards,type){
 let effectType=type;
 if(type==='clone'){const previous=G.discard.at(-1);const copied=previous?.copiedType||previous?.type;if(!previous||!['action','now'].includes(CARDS[copied]?.kind)||copied==='clone'||copied==='ill_take_it_from_here')fail('The top discard cannot be cloned.');effectType=copied;}
 if(type==='godcat'){effectType=a.as;if(!CARDS[effectType]||!['action','now'].includes(CARDS[effectType].kind)||effectType==='clone')fail('Choose an action for Godcat.');}
 validateTarget(G,p,effectType,a.target);
 if(effectType==='clairvoyance'&&!G.lastInsert)fail('There is no recent kitten insertion to reveal.');
 if(effectType==='armageddon'&&(!G.playmat.godcat||!G.playmat.devilcat))fail('Godcat and Devilcat must both be on the playmat.');
 for(const c of cards){p.hand.splice(p.hand.indexOf(c),1);if(c.type==='godcat')G.playmat.godcat=true;else G.discard.push({...clear(c),...(type==='clone'?{copiedType:effectType}:{})});}
 const pending={actor:p.id,cardType:type,effect:effectType,card:cards[0],cards:cards.map(c=>c.uid),target:a.target,named:a.named,nopes:0,passed:[]};
 log(G,`${p.name} plays ${CARDS[type]?.name||type}.`,{fx:'play',pid:p.id,card:type});
 if(G.pending){G.suspended.push(G.pending);G.pending=null;}
 if(type==='godcat'){task(G,{kind:'scan'},{kind:'effect',action:pending});pump(G);}else{G.pending=pending;G.phase='reaction';}
}
function resolvePending(G){const a=G.pending;G.pending=null;if(a.nopes%2)log(G,'Nope! The action is cancelled.',{fx:'noped'});else task(G,{kind:'effect',action:a});task(G,{kind:'scan'});pump(G);}
function selectChoice(G,p,a){const q=G.choice;if(q.actor!==p.id)fail('Another player is choosing.');const getCard=(list,uid=a.card)=>{const c=list.find(c=>c.uid===uid);if(!c)fail('Choose an available card.');return c;};
 switch(q.kind){
 case 'favor':case 'contribution':{const c=getCard(p.hand);if(q.mode==='feed_the_dead'&&c.type==='exploding_kitten')fail('An Exploding Kitten cannot be given to a dead player.');if(q.kind==='favor')transfer(G,p,player(G,q.recipient),c);else{p.hand.splice(p.hand.indexOf(c),1);if(q.mode==='feed_the_dead')player(G,q.target).hand.push(clear(c));else{touchDeck(G);if(q.mode==='potluck')G.deck.unshift(clear(c));else G.deck.push(clear(c));}task(G,{kind:'scan'});}break;}
 case 'steal':{const t=player(G,q.target);if(!Number.isInteger(a.index)||a.index<0||a.index>=t.hand.length)fail('Choose a card position.');transfer(G,t,p,t.hand[a.index]);break;}
 case 'discard':{const options=G.discard.filter(c=>q.options.some(o=>o.uid===c.uid));const c=getCard(options);G.discard.splice(G.discard.indexOf(c),1);p.hand.push(clear(c));task(G,{kind:'scan'});break;}
 case 'future':{if(q.reorder){if(!Array.isArray(a.order)||a.order.length!==q.cards.length||new Set(a.order).size!==q.cards.length||a.order.some(id=>!q.cards.some(c=>c.uid===id)))fail('Keep every viewed card exactly once.');const reordered=a.order.map(id=>G.deck.find(c=>c.uid===id));if(reordered.some(c=>!c))fail('The deck changed; refresh your view.');touchDeck(G);G.deck.splice(0,reordered.length,...reordered);}if(q.share){G.revealedFuture=clone(G.deck.slice(0,q.cards.length));log(G,`${p.name} shares the future: ${G.revealedFuture.map(c=>CARDS[c.type].name).join(', ')}.`);}break;}
 case 'insert':{if(!Number.isInteger(a.index)||a.index<0||a.index>G.deck.length)fail('Choose a position in the deck.');const c=q.card;touchDeck(G);G.deck.splice(a.index,0,c);if(q.reason!=='bury')G.lastInsert={actor:p.id,index:a.index,uid:c.uid,type:c.type,revealed:!!c.faceUp};log(G,`${p.name} returns a card to the deck${c.faceUp?' face-up':''}.`);break;}
 case 'survive':{
 if(a.keep===false){G.choice=null;if(q.card.type==='devilcat')G.playmat.devilcat=true;die(G,p,q.card);pump(G);return;}
 const c=getCard(p.hand);if(!survival(c)){if(p.blind){p.hand.splice(p.hand.indexOf(c),1);if(c.type==='exploding_kitten')task(G,{kind:'hazard',actor:p.id,card:c,origin:'played'});else G.discard.push(clear(c));G.choice.options=p.hand.map(c=>({uid:c.uid,type:null}));log(G,`${p.name} blindly discards a card while searching for protection.`);return;}fail('Use a Defuse, Zombie Kitten or Godcat.');}
 if(c.type==='zombie_kitten'&&dead(G).length){const revived=player(G,a.target);if(!revived||revived.alive||revived.gone)fail('Choose a dead player to revive.');revived.alive=true;if(revived.fatal){task(G,{kind:'revival_insert',actor:p.id,card:revived.fatal});delete revived.fatal;}log(G,`${revived.name} returns from the dead.`,{fx:'revive',pid:revived.id});}
 p.hand.splice(p.hand.indexOf(c),1);if(c.type==='godcat')G.playmat.godcat=true;else G.discard.push(clear(c));
 if(['barking_kitten','devilcat'].includes(q.card.type)){if(q.card.type==='devilcat')G.playmat.devilcat=true;log(G,`${p.name} survives.`,{fx:'survive',pid:p.id});break;}
 G.choice={kind:'insert',actor:p.id,card:q.card,cards:[q.card],maxIndex:G.deck.length,reason:'defuse',defuser:p.id};G.phase='choice';log(G,`${p.name} defuses the kitten.`,{fx:'defuse',pid:p.id});return;
 }
 case 'dig':{if(!G.deck.length)break;const index=a.keep===false&&G.deck.length>1?1:0;task(G,{kind:'draw',actor:p.id,index},{kind:'finish',actor:p.id});break;}
 case 'heck':case 'bottom':{if(!G.deck.length)break;if(a.keep===true&&q.kind==='heck')task(G,{kind:'draw',actor:p.id,index:-1});else if(a.keep===false){touchDeck(G);G.deck.unshift(G.deck.pop());}if(q.kind==='heck')G.queue.push({kind:'finish',actor:p.id});break;}
 case 'draw_anywhere':{if(!Number.isInteger(a.index)||a.index<0||a.index>=G.deck.length)fail('Choose an available draw position.');task(G,{kind:'draw',actor:p.id,index:a.index},{kind:'finish',actor:p.id});break;}
 case 'barking_target':{const target=player(G,a.target);if(!target?.alive||target.id===p.id)fail('Choose a living opponent.');const companion=p.hand.find(c=>c.uid===q.companionUid)||p.face.find(c=>c.uid===q.companionUid);if(!companion)fail('The other Barking Kitten is missing.');if(p.hand.includes(companion))p.hand.splice(p.hand.indexOf(companion),1);else p.face.splice(p.face.indexOf(companion),1);G.discard.push(clear(companion));task(G,{kind:'hazard',actor:target.id,card:{uid:'bark'+(++G.nextUid),type:'barking_kitten'},origin:'bark'});break;}
 case 'armageddon':{
 if(q.stage==='offer'){if(typeof a.swap!=='boolean'&&typeof a.godSide!=='boolean')fail('Choose which side gets Godcat.');G.choice={kind:'armageddon',actor:q.target,target:q.actor,stage:'pick',godLeft:a.godSide??a.swap};return;}
 if(typeof a.swap!=='boolean')fail('Choose a face-down card.');const godTo=a.swap===q.godLeft?p:player(G,q.target),devilTo=godTo===p?player(G,q.target):p;G.playmat.godcat=false;G.playmat.devilcat=false;godTo.hand.push({uid:'god'+(++G.nextUid),type:'godcat'});task(G,{kind:'hazard',actor:devilTo.id,card:{uid:'devil'+(++G.nextUid),type:'devilcat'},origin:'armageddon'});break;
 }
 default:fail('Unknown choice.');
 }
 G.choice=null;pump(G);
}
function apply(G,pid,a){
 const p=player(G,pid);if(!p||!a||typeof a!=='object')fail('Invalid player or action.');if(G.phase==='gameOver')fail('This game is over.');
 if(a.type==='close'){if(!G.pending)fail('No response window is open.');resolvePending(G);return;}
 if(a.type==='choose'){if(!G.choice)fail('No choice is waiting.');selectChoice(G,p,a);return;}
 if(a.type==='pass'){if(!G.pending||!eligible(G,p)||G.pending.passed.includes(pid))fail('You cannot pass now.');G.pending.passed.push(pid);if(!waitingOn(G).length)resolvePending(G);return;}
 if(a.type==='nope'){
  if(!G.pending||!eligible(G,p))fail('There is nothing to Nope.');const c=p.hand.find(c=>c.uid===a.card&&c.type==='nope');if(!c)fail('Choose a Nope.');p.hand.splice(p.hand.indexOf(c),1);G.discard.push(clear(c));G.pending.nopes++;G.pending.passed=[];log(G,`${p.name}: ${G.pending.nopes%2?'NOPE':'YUP'}!`,{fx:G.pending.nopes%2?'nope':'yup',pid:p.id});return;
 }
 if(a.type==='draw'){
  if(G.phase!=='action'||current(G).id!==pid||!p.alive)fail('Wait for your draw.');
  if(p.forced){choose(G,{kind:'draw_anywhere',actor:pid,maxIndex:G.deck.length-1});return;}
  task(G,{kind:'draw',actor:pid,index:0},{kind:'finish',actor:pid});pump(G);return;
 }
 if(a.type==='play'){
 const c=p.hand.find(c=>c.uid===a.card);if(!c)fail('That card is not in your hand.');
 if(c.type==='ill_take_it_from_here'){
  if(!eligible(G,p)||G.choice?.kind!=='insert'||G.choice.reason!=='defuse'||G.choice.intercepted)fail('Play this when another player is reinserting a defused kitten.');
  if(G.choice.actor===pid)fail('You already choose the insertion.');p.hand.splice(p.hand.indexOf(c),1);G.discard.push(clear(c));G.choice.actor=pid;G.choice.intercepted=true;log(G,`${p.name} takes over the kitten insertion.`);return;
 }
 let isNow=now(c.type);if(c.type==='clone')isNow=now(G.discard.at(-1)?.type);
 if(G.choice||!eligible(G,p)||(!isNow&&(G.phase!=='action'||current(G).id!==pid||!p.alive)))fail('That card cannot be played now.');
 if(p.forced&&current(G).id===pid&&!isNow)fail('Choose Your Fate: draw anywhere before playing actions.');
 if(!['action','now','wild'].includes(CARDS[c.type]?.kind)){
  if(p.blind){p.hand.splice(p.hand.indexOf(c),1);task(G,{kind:'scan'});if(c.type==='exploding_kitten')resolveHazard(G,p,c,'played');else{G.discard.push(clear(c));log(G,`${p.name} blindly discards ${CARDS[c.type].name}.`);}pump(G);return;}
  fail('That card is used as a combo, passive protection, or survival card.');
 }
 begin(G,p,a,[c],c.type);return;
 }
 if(a.type==='combo'){
 if(G.phase!=='action'||current(G).id!==pid||!p.alive||p.forced)fail('Combos are only available on your action turn.');
 if(!Array.isArray(a.cards)||![2,3,5].includes(a.cards.length)||new Set(a.cards).size!==a.cards.length)fail('Choose two, three, or five distinct cards.');
 const cards=a.cards.map(id=>p.hand.find(c=>c.uid===id));if(cards.some(c=>!c))fail('Use cards from your hand.');if(cards.some(c=>c.type==='exploding_kitten'))fail('Exploding Kittens cannot be spent in a combo.');
 let valid;if(cards.length===5)valid=new Set(cards.map(c=>c.type)).size===5;else{const cats=cards.filter(c=>c.type!=='feral_cat');valid=cards.every(c=>CARDS[c.type].kind==='cat')&&new Set(cats.map(c=>c.type)).size<=1;}
 if(!valid){if(p.blind){for(const c of cards){p.hand.splice(p.hand.indexOf(c),1);G.discard.push(clear(c));}task(G,{kind:'scan'});pump(G);log(G,`${p.name}’s blind combo failed.`);return;}fail('Use matching Cat Cards (Feral is wild), or five different titles.');}
 const type=cards.length===2?'pair':cards.length===3?'triple':'five';
 if(type!=='five'){const t=player(G,a.target);if(!t?.alive||t.id===pid)fail('Choose a living opponent.');if(type==='triple'&&!CARDS[a.named])fail('Name a card type.');}
 for(const c of cards){p.hand.splice(p.hand.indexOf(c),1);if(c.type==='godcat')G.playmat.godcat=true;else G.discard.push(clear(c));}
 G.pending={actor:pid,cardType:type,effect:type,cards:a.cards,target:a.target,named:a.named,nopes:0,passed:[]};G.phase='reaction';log(G,`${p.name} plays a ${cards.length}-card combo.`,{fx:'combo',pid:p.id,count:cards.length});return;
 }
 fail('Unknown action.');
}
// Apply to a detached draft so every rejection leaves the live table unchanged.
export function act(G,pid,a){const draft=clone(G);apply(draft,pid,a);draft.seq++;for(const key of Object.keys(G))delete G[key];Object.assign(G,draft);return G;}
function publicCard(c){return c?clone(c):null;}
export function viewFor(G,pid){const p=player(G,pid),q=G.choice;let choice=null;if(q){choice={kind:q.kind,actor:q.actor,target:q.target,stage:q.stage,reason:q.reason};if(q.actor===pid){choice=clone(q);if(q.kind==='armageddon'&&q.stage==='pick')delete choice.godLeft;if(p.blind&&['favor','contribution','survive'].includes(q.kind))choice.options=p.hand.map(c=>({uid:c.uid,type:null}));}else if(q.kind==='survive')choice.card=publicCard(q.card);}
 const pending=G.pending?{actor:G.pending.actor,type:G.pending.cardType,effect:G.pending.effect,target:G.pending.target,nopes:G.pending.nopes,passed:[...G.pending.passed]}:null;
 return {game:'kittens',gameId:G.gameId,seq:G.seq,settings:clone(G.settings),phase:G.phase,turn:current(G).id,remaining:G.remaining,direction:G.direction,me:G.players.findIndex(p=>p.id===pid),players:G.players.map(p=>({id:p.id,name:p.name,alive:p.alive,handCount:p.hand.length,blind:p.blind,forced:p.forced,marked:p.hand.filter(c=>c.marked).map(publicCard),face:clone(p.face),tower:p.tower})),hand:p?(p.blind?p.hand.map(c=>({uid:c.uid,type:null})):clone(p.hand)):[],deckCount:G.deck.length,deckPublic:G.deck.flatMap((c,index)=>c.faceUp?[{index,card:publicCard(c)}]:[]),discard:clone(G.discard),stashCount:G.stash.length,playmat:clone(G.playmat),pending,choice,waiting:waitingOn(G),last:clone(G.last),log:[...G.log],revealedFuture:clone(G.revealedFuture),lastInsert:G.lastInsert?{actor:G.lastInsert.actor,...(G.lastInsert.revealed?{index:G.lastInsert.index,type:G.lastInsert.type}:{})}:null,result:clone(G.result)};
}
export function autoAction(G,pid){
 const p=player(G,pid);if(!p||G.phase==='gameOver')return null;
 if(G.pending)return waitingOn(G).includes(pid)?{type:'pass'}:null;
 const q=G.choice;if(q){if(q.actor!==pid)return null;switch(q.kind){
 case'survive':{const c=p.blind?p.hand[Math.floor(Math.random()*p.hand.length)]:p.hand.find(survival);return c?{type:'choose',card:c.uid,target:c.type==='zombie_kitten'?dead(G)[0]?.id:undefined}:{type:'choose',keep:false};}
 case'insert':return{type:'choose',index:Math.floor(Math.random()*(G.deck.length+1))};
 case'future':return{type:'choose',order:q.cards.map(c=>c.uid)};
 case'favor':case'contribution':{const choices=p.hand.filter(c=>q.mode!=='feed_the_dead'||c.type!=='exploding_kitten');return{type:'choose',card:p.blind?choices[Math.floor(Math.random()*choices.length)]?.uid:choices.find(c=>!survival(c)&&c.type!=='streaking_kitten')?.uid||choices[0]?.uid};}
 case'steal':return{type:'choose',index:Math.floor(Math.random()*q.count)};
 case'discard':return{type:'choose',card:q.options.find(survival)?.uid||q.options[0]?.uid};
 case'dig':case'heck':return{type:'choose',keep:!['exploding_kitten','imploding_kitten'].includes(q.cards[0]?.type)};
 case'bottom':return{type:'choose',keep:!['exploding_kitten','imploding_kitten'].includes(q.cards[0]?.type)};
 case'draw_anywhere':{const safe=G.deck.findIndex(c=>c.faceUp&&!['exploding_kitten','imploding_kitten'].includes(c.type));return{type:'choose',index:safe<0?0:safe};}
 case'barking_target':return{type:'choose',target:live(G).find(t=>t.id!==pid)?.id};
 case'armageddon':return{type:'choose',swap:Math.random()<.5};
 }}
 return current(G).id===pid?{type:'draw'}:null;
}
export function smartAction(G,pid){
 if(G.phase!=='action'||current(G).id!==pid)return autoAction(G,pid);const p=player(G,pid);if(p.blind||p.forced)return autoAction(G,pid);
 // Bot uses only its hand and publicly face-up danger, never hidden draw order.
 const danger=G.deck[0]?.faceUp&&['exploding_kitten','imploding_kitten'].includes(G.deck[0].type);
 const types=danger?['super_skip','attack_2x','reverse_attack_2x','skip','reverse','shuffle','catomic_bomb']:['tower_of_power','barking_kitten'];
 for(const type of types){const c=p.hand.find(c=>c.type===type);if(c)return{type:'play',card:c.uid};}
 return autoAction(G,pid);
}

// ---------------------------------------------------------------- the table voted a player who left out of the game
// Their cards leave the game, one Exploding Kitten goes with them, and anything waiting on them is dropped.
export const canRemove=(G,pid)=>G.phase!=='gameOver'&&!!player(G,pid)&&!player(G,pid).gone;
export function removeSeat(G,pid){
 const p=player(G,pid),q=G.choice,wasAlive=p.alive;
 p.alive=false;p.gone=true;p.blind=false;p.forced=false;p.tower=false;delete p.fatal;
 G.discard.push(...p.face.splice(0).map(clear),...p.hand.splice(0).filter(c=>c.type!=='exploding_kitten').map(clear));
 let spare=wasAlive;
 if(q&&[q.actor,q.target,q.recipient].includes(pid)){
  if(q.kind==='survive'&&q.card.type==='exploding_kitten')spare=false;
  else if(q.kind==='survive'||q.kind==='insert'){if(!['barking_kitten','devilcat'].includes(q.card.type))G.deck.splice(Math.floor(Math.random()*(G.deck.length+1)),0,q.card);}
  G.choice=null;
 }else if(q?.deadTargets)q.deadTargets=q.deadTargets.filter(id=>id!==pid);
 if(spare){const i=G.deck.findIndex(c=>c.type==='exploding_kitten');if(i>=0&&G.deck.filter(c=>c.type==='exploding_kitten').length>live(G).length-1){touchDeck(G);G.deck.splice(i,1);}}
 const theirs=a=>a&&(a.actor===pid||a.target===pid);
 if(theirs(G.pending))G.pending=null;
 G.suspended=G.suspended.filter(a=>!theirs(a));
 G.queue=G.queue.filter(j=>j.actor!==pid&&!theirs(j.action));
 log(G,`${p.name} is out of the game.`);G.seq++;
 if(checkWin(G))return;
 if(G.pending){if(!waitingOn(G).length)resolvePending(G);}else if(!G.choice)pump(G);
}
