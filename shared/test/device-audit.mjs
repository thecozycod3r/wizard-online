import {chromium,webkit} from 'playwright';
import {GAMES} from '../games.js';
import fs from 'node:fs/promises';
const hooks={katootsie:'__kat',kittens:'__kittens',azul:'__azul',cah:'__cah',powergrid:'__powergrid',wizard:'__wiz',lodestone:'__lode',marvels:'__mar',avalon:'__ava',incan:'__inc',unoflip:'__uno',nomercy:'__uno',skullking:'__sk',nimmt:'__nim',coup:'__coup',bluff:'__bluff',show:'__show',spyfall:'__spy',risk:'__risk',catan:'__tide',codenames:'__cn',kingscup:'__kc',ridebus:'__rb'};
const BASE=process.argv[2]||'http://127.0.0.1:8877';
const engine=process.env.BROWSER==='webkit'?'webkit':'chromium';
const OUT=process.env.AUDIT_DIR||`/tmp/table-night-audit-${engine}`;await fs.mkdir(OUT,{recursive:true});
const pc=GAMES.filter(g=>g.desktopOnly).map(g=>g.path);const browser=await ({chromium,webkit}[engine]).launch();const results=[];
const probe=()=>{
 const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth;};
 const small=[...document.querySelectorAll('button,input,select')].filter(e=>visible(e)&&!e.disabled&&!e.closest('svg')).filter(e=>{const r=e.getBoundingClientRect();return (innerWidth<1000?(e.matches('.btn,.seg button,.tabs button,select')?r.height<43.5:Math.min(r.width,r.height)<32):Math.min(r.width,r.height)<28);}).map(e=>({text:(e.textContent||e.getAttribute('aria-label')||e.id).trim().slice(0,32),cls:e.className,act:e.dataset.act,w:Math.round(e.getBoundingClientRect().width),h:Math.round(e.getBoundingClientRect().height)}));
 const overflow=[...document.querySelectorAll('body *')].filter(e=>{if(!visible(e)||e.closest('svg'))return false;const r=e.getBoundingClientRect();return r.right>innerWidth+2||r.left< -2;}).filter(e=>{for(let p=e.parentElement;p;p=p.parentElement)if(/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX))return false;return true;}).slice(0,8).map(e=>e.tagName+'.'+e.className);
 const dock=document.querySelector('.dock,#mine,.myhand'),r=dock?.getBoundingClientRect();
 const covered=[...document.querySelectorAll('button:not(:disabled),input,select')].filter(visible).filter(e=>{const r=e.getBoundingClientRect();let l=Math.max(0,r.left),t=Math.max(0,r.top),rr=Math.min(innerWidth,r.right),bb=Math.min(innerHeight,r.bottom);for(let p=e.parentElement;p;p=p.parentElement){const s=getComputedStyle(p);if(/auto|scroll|hidden|clip/.test(s.overflow+s.overflowX+s.overflowY)){const q=p.getBoundingClientRect();l=Math.max(l,q.left);t=Math.max(t,q.top);rr=Math.min(rr,q.right);bb=Math.min(bb,q.bottom);}}if(rr-l<12||bb-t<12)return false;const top=document.elementFromPoint((l+rr)/2,(t+bb)/2);return top&&!e.contains(top)&&!top.contains(e)&&!top.closest('.toast,.fx-banner,.fx-welcome,.overlay');}).map(e=>({act:e.dataset.act,text:e.textContent.trim().slice(0,24)}));
 return {covered,over:document.documentElement.scrollWidth>innerWidth+1,overflow,small:small.slice(0,12),dock:r?{top:Math.round(r.top),bottom:Math.round(r.bottom),h:Math.round(r.height),off:r.top>=innerHeight||r.bottom>innerHeight+2}:null};
};
for(const g of GAMES.filter(g=>!process.env.GAMES||process.env.GAMES.split(',').includes(g.path))){const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
 for(const [w,h] of pc.includes(g.path)?[[1280,800],[1440,900]]:[[320,568],[390,844],[844,390]]){
 await page.setViewportSize({width:w,height:h});await page.goto(`${BASE}/${g.path}/`,{waitUntil:'domcontentloaded'});await page.waitForFunction(h=>!!window[h],hooks[g.path]);await page.waitForLoadState('load');await page.evaluate(()=>document.fonts.ready);
 results.push({game:g.path,w,h,state:'landing',...await page.evaluate(probe)});
 await page.evaluate(({hook,g})=>{const c=window[hook];Object.assign(c.S,{mode:'lobby',me:'p0',code:g.letter+'QA2',lobby:{code:g.letter+'QA2',hostId:'p0',settings:{...c.cfg?.defaults},players:Array.from({length:g.max},(_,i)=>({id:'p'+i,name:'Player '+(i+1),online:true}))}});if(c.render)c.render();else{document.querySelector('[data-act=rules]')?.click();document.querySelector('[data-act=close]')?.click();}},{hook:hooks[g.path],g});
 await page.waitForTimeout(100);results.push({game:g.path,w,h,state:'lobby',...await page.evaluate(probe)});

 await page.evaluate(({hook,g})=>{const c=window[hook],E=c.E;window.auditC=c;window.auditE=E;const players=Array.from({length:g.max},(_,i)=>({id:'p'+i,name:['Alexandra','Dhruv','Meera','Kabir','Priya','Arjun','Nisha','Rohan','Tara','Dev','Freya','Omar'][i]}));window.auditG=E.newGame(players,{...c.cfg?.defaults,variant:g.path==='nomercy'?'mercy':'flip',edition:g.path==='kittens'?'party':undefined,rounds:3});window.auditRefresh=(pid)=>{const prev=c.S.view;Object.assign(c.S,{mode:'game',me:pid,view:E.viewFor(window.auditG,pid),net:true,bots:[]});c.cfg?.onView?.(c.S.view,prev,c);if(c.render)c.render();else window.dispatchEvent(new Event('resize'));};auditRefresh(E.waitingOn(auditG)[0]||players[0].id);},{hook:hooks[g.path],g});
 for(const state of ['start','mid']){
 if(state==='mid')await page.evaluate(()=>{const E=auditE,G=auditG;if(G.game==='codenames'&&G.phase==='setup')E.act(G,G.players[0].id,{type:'begin'});if(G.game==='katootsie'&&G.phase==='ready')E.act(G,G.players[0].id,{type:'reveal'});for(let i=0;i<25;i++){if(G.phase==='gameOver')break;const pid=E.waitingOn(G)[0]||G.players[0].id;let a=(E.smartAction||E.autoAction)?.(G,pid);if(!a){const t=E.pause?.(G);if(t&&t.ms<15000)a=t.action;}if(!a)break;try{E.act(G,pid,a);}catch{break;}}auditRefresh(E.waitingOn(G)[0]||G.players[0].id);});
 await page.waitForTimeout(220);results.push({game:g.path,w,h,state,phase:await page.evaluate(()=>auditG.phase),...await page.evaluate(probe)});
 if(w===390||w===1280)await page.screenshot({path:`${OUT}/${g.path}-${w}-${state}.png`});
 if(state==='mid')for(const panel of ['rules','scores']){
  await page.evaluate(panel=>document.querySelector(`.bar [data-act="${panel}"]`)?.click(),panel);
  await page.waitForTimeout(80);results.push({game:g.path,w,h,state:panel,...await page.evaluate(probe)});
  await page.evaluate(()=>document.querySelector('.overlay [data-act=close]')?.click());
 }

 }
 }
 if(errors.length)results.push({game:g.path,errors});
 }catch(e){results.push({game:g.path,error:e.message});}
 await page.close();console.log(g.path+' checked');
}
await browser.close();await fs.writeFile(`${OUT}/results.json`,JSON.stringify(results,null,2));
for(const r of results)if(r.error||r.errors||r.covered?.length||r.over||r.overflow?.length||r.small?.length||r.dock?.off)console.log(JSON.stringify(r));

const issues=results.filter(r=>r.error||r.errors||r.covered?.length||r.over||r.overflow?.length||r.small?.length||r.dock?.off);console.log(`${engine}: ${results.length} screen checks, ${issues.length} issue records`);process.exitCode=issues.length?1:0;
