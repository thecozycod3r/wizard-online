import * as E from './engine.js';
import { startTable, esc } from '../shared/kit.js';
import { RULES } from './rules.js';
const ui={answer:'',ties:new Set(),tying:false,key:null};
const name=(v,p)=>v.players.find(x=>x.id===p)?.name||'Player';
const T=startTable({path:'katootsie',letter:'O',engine:E,hook:'__kat',title:'Katootsie!',prefix:'kat-',min:2,max:10,tutorial:false,turnTimer:false,
  defaults:{articles:'ignore',timer:30},rules:RULES,eyebrow:'A word race for 2–10 people',
  blurb:'One category. One letter. Everyone talking at once. Find an answer first—or bet that nobody can in ten seconds.',
  note:'Play in the same room or on a call. Original categories · 52 letters · table-judged answers.',
  confetti:['#ed7559','#eec65a','#f7f1e5'],
  hero:()=>'<div class="wordmark-art" aria-hidden="true"><span>K</span><span>!</span><span>A</span></div>',
  welcomeFan:()=>['K','A','T','O','O'].map(l=>`<div class="letter-mini">${l}</div>`),
  lobby:(L,host,ctx)=>`<div class="row"><span>Starting articles</span>${ctx.seg('articles',[['ignore','Ignore a / an / the'],['keep','Count them']],L.settings.articles||'ignore',host)}</div><p class="muted">Read the category together before revealing each letter. Shout answers out loud, then record them. Everyone agrees on validity. A Katootsie bet always lasts 10 seconds.</p>`,
  game,scores,podium:ctx=>`<h2>${ctx.V().result.winners.map(p=>esc(name(ctx.V(),p))).join(' & ')} wins!</h2>${scores(ctx)}`,
  onView:v=>{const key=`${v.gameId}:${v.round}:${v.slot}:${v.phase}:${v.letter}`;if(key!==ui.key){ui.key=key;ui.answer='';ui.tying=false;ui.ties=new Set(v.pending?[v.pending.pid]:[]);}},
  onAct,afterRender:()=>{const input=document.querySelector('#answer');if(input){input.value=ui.answer;input.addEventListener('input',()=>ui.answer=input.value);input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();T.room.act({type:'claim',answer:ui.answer});}});}},
  effect:(last,v,prev,ctx)=>{if(last.kind==='rejected'&&last.reason)ctx.toast(esc(last.reason)+' Out of this tiebreak.');if(last.kind==='award'){ctx.toast(`${esc(name(v,last.pid))} won ${last.cards} letter${last.cards===1?'':'s'}`);ctx.burst();}}
});
function game(ctx){
 const v=ctx.V(),me=ctx.S.me,playing=v.me>=0,can=playing&&(!v.sudden||v.sudden.players.includes(me))&&(!v.contenders||v.contenders.includes(me))&&v.caller!==me;
 const special='QXZ'.includes(v.letter), latest=v.history.at(-1);
 let controls='',status='';
 if(v.phase==='ready'){status='Read the category together. Ready?';controls='<button class="btn main-action" data-act="reveal">Reveal the letter</button>';}
 if(v.phase==='race'){
  status=v.caller?`${name(v,v.caller)} called Katootsie! ${v.caller===me?'You cannot answer your own bet.':'Beat the clock to steal a point.'}`:v.contenders?'Tiebreak: only the selected players can answer.':'Say it out loud, then tap “I have it”.';
  controls=can?'<button class="btn main-action" data-act="buzz">I have it · stop the clock</button>':'';
  if(can&&!v.caller&&!v.contenders&&!v.sudden)controls+='<button class="btn bet-action" data-act="bet">Katootsie! <small>Bet nobody can answer in 10s</small></button>';
 }
 if(v.phase==='answer'){
  status=`${name(v,v.pending.pid)} has an answer.`;
  controls=v.pending.pid===me?`<p>The clock is paused. Record what you said out loud.</p><div class="answer-row"><label class="sr-only" for="answer">Your spoken answer</label><input type="text" id="answer" maxlength="100" autocomplete="off" placeholder="Your spoken answer…"><button class="btn" data-act="claim">Submit answer</button></div><button class="btn ghost" data-act="withdraw">No answer · resume play</button>`:'<p>Waiting for their spoken answer to be recorded.</p><button class="btn ghost" data-act="withdraw">No answer? Resume with table agreement</button>';
 }
 if(v.phase==='review'){
  status=`${name(v,v.pending.pid)} said “${v.pending.answer}”`;
  if(playing&&v.pending.pid!==me){
   controls=ui.tying?`<p>Select everyone who answered at the same time.</p><div class="tie-players">${v.players.filter(p=>(!v.sudden||v.sudden.players.includes(p.id))&&(!v.contenders||v.contenders.includes(p.id))&&p.id!==v.caller).map(p=>`<button class="btn ghost" aria-pressed="${ui.ties.has(p.id)}" data-act="tie-pick" data-p="${esc(p.id)}" ${p.id===v.pending.pid?'disabled':''}>${esc(p.name)}</button>`).join('')}</div><div class="row"><button class="btn" data-act="tie-go" ${ui.ties.size<2?'disabled':''}>Draw tiebreak letter</button><button class="btn ghost" data-act="tie-cancel">Back</button></div>`:
   '<p>Agree with the table before recording the decision.</p><div class="decision-row"><button class="btn" data-act="accept">Valid · award card</button><button class="btn ghost" data-act="reject">Not valid · try again</button><button class="btn ghost" data-act="tie-open">We tied</button></div>';
  }else controls='<p class="muted">Another player will record the table’s decision. The bet clock is paused.</p>';
 }
 if(v.phase==='scored'){status=`${name(v,latest.pid)} won ${latest.cards} letter${latest.cards===1?'':'s'}.`;controls='<button class="btn main-action" data-act="next">Continue</button>';}
 if(v.phase==='gameOver'){status=`${v.result.winners.map(p=>name(v,p)).join(' & ')} wins!`;controls='<button class="btn main-action" data-act="over">Final scores</button>';}
 const countdown=v.caller?`<div class="bet-clock"><span>${['answer','review'].includes(v.phase)?'Clock paused':'Katootsie countdown'}</span><b id="countdown">${['answer','review'].includes(v.phase)?(v.pending.left/1000).toFixed(1):Math.max(0,(v.deadline-Date.now())/1000).toFixed(1)}</b></div>`:'';
 return `<div id="table">${ctx.topBar(`<span class="round-info">${v.sudden?'Sudden death':`Category ${v.round}`} <b>${v.remaining} letters left</b></span>`)}<div class="scroll"><section class="play-stage"><div class="stage-kicker">${v.sudden?'Tied leaders · first to two letters':`Letter ${Math.max(1,v.slot)} of 2`}</div><h1>${esc(v.category)}</h1><div class="letter-card ${v.letter?'revealed':''}"><span>${v.letter||'?'}</span><small>${v.letter?(special?'ANYWHERE IN YOUR ANSWER':'START YOUR ANSWER WITH'):'READY WHEN YOU ARE'}</small></div>${v.pot>1?`<p class="pot">${v.pot} letters up for grabs</p>`:''}${countdown}${v.contenders?`<p class="contenders">In the tiebreak: ${v.contenders.map(p=>esc(name(v,p))).join(', ')}</p>`:''}</section><section class="score-strip" aria-label="Scores">${v.players.map(p=>`<div class="score-seat ${p.id===me?'self':''}"><span>${esc(p.name)}${p.id===me?' · you':''}</span><b>${v.sudden&&v.sudden.players.includes(p.id)?`${v.sudden.wins[p.id]}/2`:p.score}</b></div>`).join('')}</section>${v.debts.length?`<p class="debt-note">IOUs: ${v.debts.map(d=>`${esc(name(v,d.from))} owes a letter to ${esc(name(v,d.to))}`).join(' · ')}</p>`:''}${latest?`<div class="last-answer"><span>Last answer</span><b>${esc(latest.answer)}</b><small>${esc(name(v,latest.pid))} · ${esc(latest.letter)}${latest.steal?latest.steal.iou?' · IOU earned':' · point stolen':''}</small></div>`:''}</div><section class="dock"><h2 class="play-status">${esc(status)}</h2>${playing?controls:'<p>You are watching this game.</p>'}</section></div>`;
}
function scores(ctx){const v=ctx.V();return `<div class="tbl"><table><thead><tr><th>Player</th><th>Letters won</th></tr></thead><tbody>${v.players.slice().sort((a,b)=>b.score-a.score).map(p=>`<tr><td>${esc(p.name)}</td><td>${p.score}</td></tr>`).join('')}</tbody></table></div><div class="answer-history">${v.history.slice().reverse().map(h=>`<p><b>${esc(h.letter)} · ${esc(h.answer)}</b><br><span>${esc(h.category)} · ${esc(name(v,h.pid))} · ${h.cards} card${h.cards===1?'':'s'}</span></p>`).join('')}</div>`;}
function onAct(a,el,ctx){
 const direct={reveal:'reveal',bet:'bet',next:'next',buzz:'buzz',withdraw:'withdraw'};
 if(direct[a]){ctx.room.act({type:direct[a]});return true;}
 if(a==='claim'){ctx.room.act({type:'claim',answer:ui.answer});return true;}
 if(a==='accept'||a==='reject'){ctx.room.act({type:'judge',accept:a==='accept'});return true;}
 if(a==='tie-open'){ui.tying=true;ctx.render();return true;}
 if(a==='tie-cancel'){ui.tying=false;ctx.render();return true;}
 if(a==='tie-pick'){ui.ties.has(el.dataset.p)?ui.ties.delete(el.dataset.p):ui.ties.add(el.dataset.p);ctx.render();return true;}
 if(a==='tie-go'){ctx.room.act({type:'tie',players:[...ui.ties]});return true;}
}
setInterval(()=>{const v=T.V(),el=document.querySelector('#countdown');if(el&&v?.phase==='race'&&v.caller)el.textContent=Math.max(0,(v.deadline-Date.now())/1000).toFixed(1);},100);
