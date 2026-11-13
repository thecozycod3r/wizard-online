import * as E from './engine.js';
import {startTable,esc} from '../shared/kit.js';
import {RULES} from './rules.js';
import {PACK_INFO} from './packinfo.js';

const SAME='\u2063SAME\u2063';  // invisible-separator token, never in real card text
let data;
try{const r=await fetch('./catalog.json');if(!r.ok)throw Error('Catalog unavailable');data=await r.json();tidy(data.cards);E.setCatalog(data);}
catch(e){document.querySelector('#app').innerHTML='<main class="loading"><h1>The library couldn’t load.</h1><p>Check your connection and try again.</p><button class="btn" onclick="location.reload()">Retry</button></main>';throw e;}

// Display-only clean-up of the imported text: convention tags like "(Pax East 2014)" are dropped, and the
// "repeat your answer here" marker on two prompts becomes a token that fill() replaces with the first answer.
function tidy(cards){for(const c of cards){c.text=c.text.replace(/\s*\(Pax (?:East|Prime)[^)]*\)\s*$/i,'').replace(/_*\[SAME CARD AGAIN\]_*|\(SAME CARD AGAIN\)\s*/gi,SAME)
  .replace(/(^|[^#\w])([A-Za-z]+)(_{2,})/g,'$1$2 $3').replace(/(_{2,})([A-Za-z])/g,'$1 $2');}}  // "loves___" → "loves ___" (not #hashtag___ or ___2)
const packs=data.packs, byId=new Map(packs.map(p=>[p.id,p]));
const base=packs.find(p=>p.group==='Base edition');
const ui={selected:[],round:0,query:'',group:'',choice:null,pending:null,open:{themed:false}};
let keep=null,pendingT;  // declared before startTable(), which renders synchronously on boot

// A card face. Interactive cards are buttons; the brand line is decoration only.
const cardHTML=(c,attrs='',order='')=>{const tag=attrs?'button':'div';return `<${tag} class="cah-card ${c.kind==='black'?'black':'white'} ${order?'picked':''}" ${attrs}><span class="card-copy">${esc(c.text).replaceAll(SAME,'______ (same answer again)')}</span><span class="card-foot"><span aria-hidden="true">Cards Against<br>Humanity.</span><b>${order?`<span class="sr">Choice </span>${order}`:c.kind==='black'?`PICK ${c.pick}${c.draw?` · DRAW ${c.draw}`:''}`:'<span aria-hidden="true">●</span>'}</b></span></${tag}>`;};

// The prompt read with the answers dropped into its blanks (extra answers follow it), so the Czar can read it aloud.
function fill(prompt,cards){
 const parts=cards.map(c=>c.text.trim()),blanks=prompt.text.match(/_{2,}/g)||[];let i=0;
 const html=esc(prompt.text).replace(/_{2,}/g,()=>{const t=parts[i++];if(t==null)return '_____';return `<mark>${esc(t.replace(/[.]$/,''))}</mark>`;}).replaceAll(SAME,()=>parts[0]?`<mark>${esc(parts[0].replace(/[.]$/,''))}</mark>`:'_____');
 const rest=parts.slice(Math.min(blanks.length,parts.length)).map(t=>`<mark>${esc(t)}</mark>`).join(' ');
 return rest?`${html} ${rest}`:html;
}

// these packs were printed as pictures; without the art their cards don't make sense, so they start switched off
const NEEDS_PICTURES=new Set(['Design Pack','Picture Card Pack 1','Picture Card Pack 2','Picture Pack 3']);
const T=startTable({path:'cah',letter:'J',prefix:'cah-',hook:'__cah',engine:E,title:'Cards Against Humanity',min:4,max:12,tutorial:false,
 eyebrow:'Table Night · A party game for horrible people',
 blurb:'One prompt. Several terrible answers. Pick your editions, send the link, and let your friends judge you.',
 note:`${data.cards.length.toLocaleString()} card records · Classic International · 7 expansions · 34 themed packs`,
 defaults:{packs:packs.filter(p=>!NEEDS_PICTURES.has(p.name)).map(p=>p.id),target:7,timer:120},timers:[[60,'1 min'],[120,'2 min'],[180,'3 min']],rules:RULES,confetti:['#fff','#c9f269','#f3f2ec','#a8e04a'],
 hero:()=>`<div class="cover-cards" aria-hidden="true"><div class="cover-black">Cards<br>Against<br>Humanity.<small>TABLE NIGHT EDITION</small></div><div class="cover-white">Your friends’<br>questionable<br>sense of humor.<small>● &nbsp; THE WHOLE TABLE WINS. SORT OF.</small></div></div>`,
 lobby,game,scores,podium:ctx=>`<h2>${esc(ctx.plainName(ctx.V().result.winners[0]))} wins.</h2>${scores(ctx)}`,onAct,
 onView:v=>{if(v.round!==ui.round||v.gameId!==ui.gameId){ui.round=v.round;ui.gameId=v.gameId;ui.selected=[];ui.choice=null;}
  if(ui.pending&&ui.pending.seq!==v.seq)ui.pending=null;
  ui.selected=ui.selected.filter(id=>v.hand.some(c=>c.id===id));if(ui.choice&&!v.entries.some(e=>e.id===ui.choice))ui.choice=null;},
 snapshot:()=>{keep=capture();return null;},
 afterRender});

// ---------------------------------------------------------------- lobby: deck builder
// The shared kit rebuilds the whole screen on every update (players joining, presence, settings). The pack browser is
// rendered inline, its open/closed state lives in `ui.open`, and focus, caret and list scroll are carried across rebuilds,
// so the host can keep typing or tapping sets while the room updates around them.
function capture(){
 const a=document.activeElement,list=document.querySelector('.pack-list');
 let focus=null;
 if(a?.id==='pack-query')focus={sel:'#pack-query',start:a.selectionStart,end:a.selectionEnd};
  else if(a?.dataset?.act==='pack')focus={sel:`[data-act="pack"][data-id="${a.dataset.id}"]`,fallback:'#pack-query'};
 else if(a?.dataset?.act==='preset')focus={sel:`[data-act="preset"][data-preset="${a.dataset.preset}"]`};
 return {focus,list:list?.scrollTop||0};
}
function restore(k){
 if(!k)return;
 const list=document.querySelector('.pack-list');if(list&&k.list)list.scrollTop=k.list;
 if(!k.focus||(document.activeElement&&document.activeElement!==document.body))return;
 const el=document.querySelector(k.focus.sel)||(k.focus.fallback&&document.querySelector(k.focus.fallback));
 if(!el)return;el.focus({preventScroll:true});
 if(k.focus.start!=null&&el.setSelectionRange)try{el.setSelectionRange(k.focus.start,k.focus.end);}catch{/* not a text field */}
}
function afterRender(ctx){
 restore(keep);keep=null;
 // The kit keeps the table's scroll position across redraws. When the round, phase or your locked-in state changes,
 // that old position hides the new prompt, so start again from the top; on the reveal, bring the winning answer into view.
 const v=ctx?.V?.(),tsc=document.querySelector('#table .scroll');
 if(v&&tsc){const key=`${v.gameId}:${v.round}:${v.phase}:${!!v.submitted}`;
  if(key!==ui.scrollKey){ui.scrollKey=key;
   const win=tsc.querySelector('.answer.winner');
   if(win&&['roundOver','gameOver'].includes(v.phase)){const top=win.getBoundingClientRect().top-tsc.getBoundingClientRect().top+tsc.scrollTop;tsc.scrollTop=Math.max(0,top-(innerWidth<=700?12:24));}
   else tsc.scrollTop=0;}}
 // Cards brought into view (keyboard focus, scrollIntoView) must land below the sticky prompt, not under it.
 const sc=document.querySelector('#table.choosing .scroll'),pa=sc?.querySelector('.prompt-area');
 if(sc&&pa)sc.style.scrollPaddingTop=getComputedStyle(pa).position==='sticky'&&innerWidth<=700?`${pa.offsetHeight+8}px`:'';
 document.querySelector('#pack-query')?.addEventListener('input',e=>{ui.query=e.target.value;updateResults();});
}
document.addEventListener('toggle',e=>{const k=e.target?.dataset?.open;if(k)ui.open[k]=e.target.open;},true);

const lobbyIds=L=>(L.settings.packs||[]).filter(id=>byId.has(id));
const THEMED='Themed packs';
const shortName=n=>n.replace(/(:| - A Few).*$/,'');
function listMatches(){const q=ui.query.trim().toLowerCase();return packs.filter(p=>p.group===THEMED&&(!q||`${p.name} ${PACK_INFO[p.name]?.tag||''} ${PACK_INFO[p.name]?.blurb||''}`.toLowerCase().includes(q)));}
// One set as a tappable card: name, flavour tag, what's in it, any data quirk, and its card counts.
function packRow(p,on,host){const i=PACK_INFO[p.name]||{};
 return `<button class="pack-row" data-act="pack" data-id="${p.id}" aria-pressed="${on}" ${host?'':'disabled'}><span class="pack-check" aria-hidden="true">${on?'✓':'+'}</span><span class="pack-txt"><span class="pack-top"><b>${esc(shortName(p.name))}</b>${i.tag?`<em>${esc(i.tag)}</em>`:''}</span>${i.blurb?`<span class="pack-blurb">${esc(i.blurb)}</span>`:''}${i.note?`<span class="pack-note">${esc(i.note)}</span>`:''}<small>${p.black.length} prompts · ${p.white.length} answers</small></span></button>`;}
function results(ctx=T){
 const L=ctx.S.lobby,selected=new Set(L?lobbyIds(L):[]),matches=listMatches(),host=ctx.room.isHost;
 return `<p class="muted fine" role="status">${matches.length} ${matches.length===1?'pack':'packs'}${ui.query.trim()?` match “${esc(ui.query.trim())}”`:''}</p>${matches.length?`<div class="pack-list">${matches.map(p=>packRow(p,selected.has(p.id),host)).join('')}</div>`:'<p class="muted fine">No packs match. Try another word.</p>'}`;
}
function updateResults(){const el=document.querySelector('#pack-results');if(el)el.innerHTML=results();}
function lobby(L,host,ctx){
 const ids=lobbyIds(L),on=new Set(ids),counts=E.pool(ids),n=L.players.length,need=Math.max(4,n)*12+4;
 const short=!ids.length?'Select at least one card set.':!counts.black.length?'Add a set with prompt (black) cards.':counts.white.length<need?`Add more sets: ${Math.max(4,n)} players need at least ${need} answers.`:'';
 const grp=g=>packs.filter(p=>p.group===g),core=grp('Base edition'),exp=grp('Major expansions'),themed=grp(THEMED),cnt=a=>a.filter(p=>on.has(p.id)).length;
 return `<div class="row spread"><span>First to</span>${ctx.seg('target',[[5,'5 points'],[7,'7'],[10,'10']],L.settings.target,host)}</div>
 <div class="deck-head"><h2>Build your deck.</h2><span>${ids.length} of ${packs.length} sets</span></div>
 ${host?`<div class="presets">${[['all','Everything'],['classic','Core only'],['expansions','Core + expansions'],['none','Clear']].map(([k,l])=>`<button class="btn ghost small" data-act="preset" data-preset="${k}">${l}</button>`).join('')}</div>`:'<p class="muted fine">The host picks the sets. Here is what’s in the deck.</p>'}
 <div class="deck-stats"><div class="ds-black"><b>${counts.black.length.toLocaleString()}</b><small>prompts</small></div><div class="ds-white"><b>${counts.white.length.toLocaleString()}</b><small>answers</small></div></div>
 ${short?`<p class="deck-warn" role="alert">${esc(short)}</p>`:''}
 <h3 class="pack-h">The core game</h3><div class="pack-grid">${core.map(p=>packRow(p,on.has(p.id),host)).join('')}</div>
 <h3 class="pack-h">Major expansions <span>${cnt(exp)} of ${exp.length} in</span></h3><div class="pack-grid">${exp.map(p=>packRow(p,on.has(p.id),host)).join('')}</div>
 <details class="catalog" data-open="themed" ${ui.open.themed?'open':''}><summary><span class="pack-h">Themed packs</span> <span class="sum-n">${cnt(themed)} of ${themed.length} in</span></summary>
 <p class="muted fine">Small packs of about 10–30 cards, each on one topic. Tap a pack to ${host?'add or remove it':'see what it adds'}.</p>
 <label for="pack-query" class="sr">Search themed packs</label><input id="pack-query" type="search" autocomplete="off" placeholder="Search: nerdy, holiday, filthy, movies…" value="${esc(ui.query)}">
 <div id="pack-results">${results(ctx)}</div></details>
 <p class="muted fine">Latest versions only. Weed, Pride, Family, special editions, old numbered expansions and unofficial decks are left out. Duplicate cards across sets are removed.</p>`;
}

// ---------------------------------------------------------------- table
function game(ctx){
 const v=ctx.V(),mine=v.czar===ctx.S.me,submit=v.phase==='submit',over=['roundOver','gameOver'].includes(v.phase),busy=!!ui.pending;
 const pick=v.prompt.pick;
 const status=submit?(mine?'You are the Card Czar. Sit back.':v.submitted?'Your answer is locked in.':`Choose ${pick} card${pick>1?'s, in reading order':''}.`)
  :v.phase==='judge'?(mine?'The table has spoken. Pick your favorite.':`${ctx.plainName(v.czar)} is judging…`)
  :v.phase==='gameOver'?`${ctx.plainName(v.winner)} wins the game.`:`${ctx.plainName(v.winner)} wins this round.`;
 let body='';
 if(submit){
  const answered=v.players.filter(p=>p.submitted).length;
  body=`<div class="submission-meter"><b>${answered} / ${v.players.length-1}</b> answers in</div>`+
  (mine?'<div class="czar-wait"><img class="cah-art" src="art/cah-czar@2x.webp?v=1" width="220" height="220" alt=""><h2>With great power<br>comes terrible judgment.</h2><p>The answers will appear when everyone is ready.</p></div>'
  :v.submitted?`<div class="locked-wait"><img class="cah-art" src="art/cah-wait@2x.webp?v=1" width="180" height="180" alt=""><p>Locked in. Waiting for ${v.players.length-1-answered} more…</p></div><h2>Your answer</h2><p class="reads">${fill(v.prompt,v.ownSubmission)}</p><div class="answer-row">${v.ownSubmission.map(c=>cardHTML(c)).join('')}</div>`
  :`<div class="hand-heading"><h2>Your hand</h2><span>${ui.selected.length} / ${pick} selected</span></div>${ui.selected.length?`<p class="reads preview">${fill(v.prompt,ui.selected.map(E.card))}</p>`:''}<div class="cah-hand">${v.hand.map(c=>{const k=ui.selected.indexOf(c.id);return cardHTML(c,`data-act="pick" data-id="${c.id}" aria-pressed="${k>=0}" ${busy?'disabled':''}`,k>=0&&pick>1?String(k+1):k>=0?'✓':'');}).join('')}</div>`);
 }else body=`<h2>${over?'The reveal.':mine?'Judge the answers.':'The answers.'}</h2><div class="answers">${v.entries.map((e,i)=>{const won=over&&e.pid===v.winner;return `<section class="answer ${ui.choice===e.id&&!over?'chosen':''} ${won?'winner':''}" aria-label="${over?esc(ctx.plainName(e.pid)):`Answer ${i+1}`}"><header><span>${over?esc(ctx.plainName(e.pid)):`ANSWER ${String(i+1).padStart(2,'0')}`}</span>${won?'<b>+1 POINT</b>':''}</header><p class="reads">${fill(v.prompt,e.cards)}</p><div class="answer-row">${e.cards.map(c=>cardHTML(c)).join('')}</div>${mine&&!over?`<button class="btn ${ui.choice===e.id?'':'ghost'}" data-act="nominate" data-entry="${e.id}" aria-pressed="${ui.choice===e.id}" ${busy?'disabled':''}>${ui.choice===e.id?'Selected':'Pick this answer'}</button>`:''}</section>`;}).join('')}</div>`;
 const action=submit&&!mine&&!v.submitted?`<button class="btn" data-act="submit-cards" aria-disabled="${!(ui.selected.length===pick&&!busy)}">Lock in ${pick>1?`${ui.selected.length} / ${pick} cards`:'card'} →</button>`
  :mine&&v.phase==='judge'?`<button class="btn" data-act="award" aria-disabled="${!(ui.choice&&!busy)}">Award the point →</button>`
  :v.phase==='roundOver'?`<button class="btn" data-act="next-round" ${busy?'disabled':''}>Next round →</button>`
  :v.phase==='gameOver'?'<button class="btn" data-act="over">Final scores →</button>':'';
 return `<div id="table" class="${submit&&!mine&&!v.submitted?'choosing':''}">${ctx.topBar(`<span class="rnd"><small>ROUND</small> ${v.round}</span>`)}<div class="scroll"><div class="table-meta"><span>FIRST TO ${v.settings.target}</span><span>CARD CZAR: ${esc(ctx.plainName(v.czar))}${mine?' (YOU)':''}</span></div><div class="play-layout"><aside class="prompt-area">${cardHTML(v.prompt)}<div class="player-scores" aria-label="Scores">${v.players.map(p=>`<div class="${p.id===ctx.S.me?'me':''}"><span>${esc(p.name)} ${p.id===v.czar?'<span aria-label="Card Czar">♛</span>':p.submitted&&submit?'<span aria-label="answered">✓</span>':''}</span><b>${p.score}</b></div>`).join('')}</div></aside><main class="play-area">${body}</main></div></div><div class="dock"><div class="dockhead"><span class="status">${esc(status)}</span><span class="tmr" data-tmr="${ctx.S.me}"></span></div><div class="actions">${action}</div></div></div>`;
}

// Disable the move buttons until the host answers, so double taps never send a second, rejected move.
function send(ctx,a){ui.pending={seq:ctx.V().seq};ctx.room.act(a);clearTimeout(pendingT);pendingT=setTimeout(()=>{if(ui.pending){ui.pending=null;ctx.render();}},4000);ctx.render();}

function onAct(a,el,ctx){
 const v=ctx.V();
 if(a==='pack'){if(!ctx.room.isHost)return true;const ids=new Set(lobbyIds(ctx.S.lobby));ids.has(el.dataset.id)?ids.delete(el.dataset.id):ids.add(el.dataset.id);ctx.room.settings({packs:packs.map(p=>p.id).filter(id=>ids.has(id))});return true;}
 if(a==='preset'){if(!ctx.room.isHost)return true;const k=el.dataset.preset;const selected=k==='classic'?[base]:k==='none'?[]:packs.filter(p=>k==='all'||p.group!=='Themed packs');ctx.room.settings({packs:selected.map(p=>p.id)});return true;}
 if(!v)return;
 if(a==='pick'){if(ui.pending||v.phase!=='submit'||v.submitted)return true;const id=el.dataset.id,pick=v.prompt.pick;
  if(ui.selected.includes(id))ui.selected=ui.selected.filter(x=>x!==id);
  else if(pick===1)ui.selected=[id];
  else if(ui.selected.length<pick)ui.selected.push(id);
  else ctx.toast(`You already chose ${pick} cards. Tap a chosen card to remove it.`);
  ctx.render();return true;}
 // Lock-in and Award stay tappable (aria-disabled, not disabled): the kit can hold a re-render for a moment after a
 // scroll, and a stale disabled button would swallow a valid tap. The real check happens here.
 if(a==='submit-cards'){if(ui.pending)return true;if(ui.selected.length!==v.prompt.pick){ctx.toast(`Choose ${v.prompt.pick} card${v.prompt.pick>1?'s':''} first.`);return true;}send(ctx,{type:'submit',cards:ui.selected.slice()});return true;}
 if(a==='nominate'){if(v.phase!=='judge')return true;ui.choice=el.dataset.entry;ctx.render();return true;}
 if(a==='award'){if(ui.pending)return true;if(!ui.choice){ctx.toast('Tap an answer first.');return true;}send(ctx,{type:'choose',entry:ui.choice});return true;}
 if(a==='next-round'){if(ui.pending)return true;send(ctx,{type:'next',round:v.round});return true;}
}

function scores(ctx){
 const v=ctx.V();
 return `<table><tr><th>Player</th><th>Points</th></tr>${v.players.slice().sort((a,b)=>b.score-a.score).map(p=>`<tr><td>${esc(p.name)}</td><td>${p.score}</td></tr>`).join('')}</table>`+
 (v.history.length?`<h3>Winning combinations</h3>${v.history.slice().reverse().map(h=>`<div class="history-entry"><small>ROUND ${h.round} · ${esc(ctx.plainName(h.winner))}</small><p class="reads">${fill(E.card(h.prompt),h.cards.map(E.card))}</p></div>`).join('')}`:'<p class="muted">No rounds won yet.</p>');
}
