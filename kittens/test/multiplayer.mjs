import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
const base=process.argv[2]||'http://127.0.0.1:8775/kittens/';
const contexts=[],pages=[],errors=[];
try{
 for(let i=0;i<3;i++){const context=await browser.newContext({viewport:{width:390,height:844}});contexts.push(context);const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));pages.push(page);}
 const host=pages[0];await host.goto(base);await host.locator('#nm').fill('Kittens QA host');await host.getByRole('button',{name:'Start a game',exact:true}).click();await host.locator('#link').waitFor({timeout:30000});const link=await host.locator('#link').innerText();
 for(let i=1;i<3;i++){await pages[i].goto(link);await pages[i].locator('#nm').fill('Kittens QA '+i);await pages[i].getByRole('button',{name:'Join game',exact:true}).click();}
 await host.waitForFunction(()=>__kittens.S.lobby?.players.length===3,{},{timeout:30000});
 await host.locator('[data-k=imploding]').click();await host.locator('[data-k=creepy]').click();
 for(const page of pages)await page.waitForFunction(()=>__kittens.S.lobby?.settings.imploding===1&&__kittens.S.lobby?.settings.creepy===1);
 await host.getByRole('button',{name:'Start game',exact:true}).click();
 for(const page of pages)await page.waitForFunction(()=>__kittens.S.mode==='game');
 // Resolve actions from each player's private view, never inspect host state.
 let played=false,passes=0,draws=0;
 for(let step=0;step<24;step++){
  const view=await pages[1].evaluate(()=>__kittens.S.view);if(view.phase==='gameOver')break;
  let active;
  for(const page of pages){if(await page.evaluate(()=>__kittens.S.view.waiting.includes(__kittens.S.me))){active=page;break;}}
  assert(active,'At least one player must be able to act.');
  const action=await active.evaluate(tryPlay=>{
   const v=__kittens.S.view;
   if(v.phase==='reaction')return{type:'pass'};
   if(v.phase==='choice'){
    const c=v.choice;
    if(c.kind==='insert')return{type:'choose',index:v.deckCount};
    if(c.kind==='survive'){const card=v.hand.find(c=>['defuse','zombie_kitten','godcat'].includes(c.type));return card?{type:'choose',card:card.uid,target:v.players.find(p=>!p.alive)?.id}:{type:'choose',keep:false};}
    if(c.kind==='future')return{type:'choose',order:c.cards.map(c=>c.uid)};
    if(['bottom','dig','heck'].includes(c.kind))return{type:'choose',keep:true};
    if(c.kind==='draw_anywhere')return{type:'choose',index:0};
    throw Error('Unexpected choice '+c.kind);
   }
   if(tryPlay){const card=v.hand.find(c=>['skip','shuffle','attack_2x','see_the_future_3x','reverse','super_skip','draw_from_bottom','alter_the_future_3x','look_at_bottom','flip_four'].includes(c.type));if(card)return{type:'play',card:card.uid};}
   return{type:'draw'};
  },!played);
  if(action.type==='play')played=true;if(action.type==='pass')passes++;if(action.type==='draw')draws++;
  const seq=view.seq;await active.evaluate(a=>__kittens.room.act(a),action);
  for(const page of pages)await page.waitForFunction(seq=>__kittens.S.view.seq>seq,seq,{timeout:15000});
  if(action.type==='play'){
   const beforeClose=await pages[1].evaluate(()=>__kittens.S.view.seq);
   await pages[1].evaluate(()=>__kittens.room.act({type:'close'}));
   await pages[1].waitForTimeout(350);
   assert.equal(await pages[1].evaluate(()=>__kittens.S.view.seq),beforeClose,'A guest cannot close the response window early');
  }
  const snapshots=await Promise.all(pages.map(page=>page.evaluate(()=>{const v=__kittens.S.view;return{seq:v.seq,phase:v.phase,turn:v.turn,deck:v.deckCount,players:v.players,discard:v.discard};})));
  assert.deepEqual(snapshots[0],snapshots[1]);assert.deepEqual(snapshots[0],snapshots[2]);
  if(played&&passes>0&&draws>=5)break;
 }
 assert(played,'A card was played');assert(passes>0,'A Nope response was passed');assert(draws>=1,'A draw synchronized');
 const seq=await pages[1].evaluate(()=>__kittens.S.view.seq);
 console.log('Three independent players joined; expansion settings, play, response passes and draws synchronized.');
 await pages[0].close();
 await pages[1].waitForFunction(()=>__kittens.room.isHost||__kittens.S.lobby.hostId!==__kittens.S.lobby.players[0].id,{},{timeout:30000});
 const flags=await Promise.all(pages.slice(1).map(page=>page.evaluate(()=>__kittens.room.isHost)));assert.equal(flags.filter(Boolean).length,1);
 assert((await pages[1].evaluate(()=>__kittens.S.view.seq))>=seq);
 const rejoin=await contexts[0].newPage();await rejoin.goto(link);await rejoin.waitForFunction(()=>__kittens.S.mode==='game',{},{timeout:30000});assert((await rejoin.evaluate(()=>__kittens.S.view.seq))>=seq);
 console.log('Host failover elected exactly one replacement; original host rejoined the preserved game.');assert.deepEqual(errors,[]);
}finally{await browser.close();}
