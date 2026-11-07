import {chromium} from 'playwright';
const b=await chromium.launch();const page=await b.newPage({viewport:{width:1920,height:1080}});
const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.goto('http://localhost:8765/powergrid/');await page.waitForFunction(()=>window.__powergrid?.E);
await page.evaluate(map=>{const T=window.__powergrid;window.G=T.E.newGame(Array.from({length:4},(_,i)=>({id:'p'+i,name:['Dhruv','Ananya','Sam','Maya'][i]})),{map});
 window.paint=()=>{T.S.me=G.turn;T.S.mode='game';T.S.view=T.E.viewFor(G,G.turn);T.cfg.onView(T.S.view,null,T);T.render();};T.room.act=a=>{T.E.act(G,G.turn,a);paint();};paint();},process.argv[2]||'india');
await page.waitForTimeout(2500);
console.log(await page.evaluate(()=>{const r=s=>{const e=document.querySelector(s);if(!e)return null;const b=e.getBoundingClientRect();return [Math.round(b.width),Math.round(b.height),Math.round(b.top)]};return {vp:r('.map-viewport'),size:r('.map-size'),pg:r('.pgmap'),art:!!document.querySelector('.pgart'),board:r('.board-area')}}));
await page.screenshot({path:'/private/tmp/claude-501/-Users-dhruvshricharan/6e7fef6d-e4fd-40cf-a9ef-323e63c0debf/scratchpad/pgdbg.png'});console.log(errs);await b.close();
