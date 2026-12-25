// Azul, standard coloured wall. Pure, serializable engine; invalid moves are atomic.
export const MIN_PLAYERS=2, MAX_PLAYERS=4;
export const COLORS=['Blue','Yellow','Red','Black','White'];
export const PENALTIES=[1,1,2,2,2,3,3];
export const wallColor=(r,c)=>(c-r+5)%5;
export const wallColumn=(r,color)=>(r+color)%5;
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
export function newGame(players,settings={}){
 if(players.length<2||players.length>4||new Set(players.map(p=>p.id)).size!==players.length)throw Error('Azul needs 2–4 distinct players.');
 const G={game:'azul',v:1,gameId:Math.random().toString(36).slice(2),seq:0,n:0,round:0,phase:'draft',turn:players[0].id,starter:players[0].id,nextStarter:null,players:players.map(p=>({id:p.id,name:p.name,score:0,lines:Array.from({length:5},()=>[]),wall:Array.from({length:5},()=>Array(5).fill(false)),floor:[]})),bag:shuffle(Array.from({length:100},(_,i)=>i%5)),discard:[],factories:[],center:[],marker:true,log:[],result:null};
 deal(G);return G;
}
function deal(G){
 G.round++;G.turn=G.nextStarter??G.starter;G.starter=G.turn;G.nextStarter=null;G.marker=true;G.center=[];G.phase='draft';
 G.factories=Array.from({length:2*G.players.length+1},()=>{const tiles=[];for(let i=0;i<4;i++){if(!G.bag.length)G.bag=shuffle(G.discard.splice(0));if(G.bag.length)tiles.push(G.bag.pop());}return tiles;});
 G.seq++;G.last={n:++G.n,kind:'deal',round:G.round};
}
export const waitingOn=G=>G.phase==='draft'?[G.turn]:[];
export const timerKey=G=>`${G.round}.${G.seq}.${G.phase}`;
export const pause=G=>G.phase==='roundOver'?{ms:10000,action:{type:'next'}}:null;
export function canPlace(p,row,color){return Number.isInteger(row)&&row>=0&&row<5&&p.lines[row].length<row+1&&(!p.lines[row].length||p.lines[row][0]===color)&&!p.wall[row][wallColumn(row,color)];}
export function tileScore(wall,r,c){
 let h=1,v=1;
 for(const d of [-1,1]){for(let x=c+d;x>=0&&x<5&&wall[r][x];x+=d)h++;for(let y=r+d;y>=0&&y<5&&wall[y][c];y+=d)v++;}
 return h===1&&v===1?1:(h>1?h:0)+(v>1?v:0);
}
export function bonuses(p){const rows=p.wall.filter(r=>r.every(Boolean)).length,cols=Array.from({length:5},(_,c)=>p.wall.every(r=>r[c])).filter(Boolean).length,colors=COLORS.filter((_,c)=>p.wall.every((r,i)=>r[wallColumn(i,c)])).length;return{rows,cols,colors,total:rows*2+cols*7+colors*10};}
function floor(G,p,tiles){for(const t of tiles){if(p.floor.length<7)p.floor.push(t);else if(t!==-1)G.discard.push(t);}}
export function act(G,pid,a){
 const p=G.players.find(p=>p.id===pid);
 if(!p||!a||typeof a!=='object')throw Error('Invalid player or action.');
 if(a.type==='next'&&G.phase==='roundOver'){deal(G);return G;}
 if(G.phase!=='draft'||G.turn!==pid)throw Error('Wait for your turn.');
 if(a.type!=='draft'||!Number.isInteger(a.source)||a.source< -1||a.source>=G.factories.length||!Number.isInteger(a.color)||a.color<0||a.color>4||!Number.isInteger(a.row)||a.row< -1||a.row>4)throw Error('Choose a factory, colour and pattern line.');
 const source=a.source===-1?G.center:G.factories[a.source],picked=source.filter(c=>c===a.color);
 if(!picked.length)throw Error('Those tiles are no longer available.');
 if(a.row!==-1&&!canPlace(p,a.row,a.color))throw Error('That colour cannot go in this pattern line.');
 if(a.source===-1){G.center=source.filter(c=>c!==a.color);if(G.marker){floor(G,p,[-1]);G.marker=false;G.nextStarter=pid;}}
 else{G.center.push(...source.filter(c=>c!==a.color));G.factories[a.source]=[];}
 let placed=0;
 if(a.row!==-1){placed=Math.min(picked.length,a.row+1-p.lines[a.row].length);p.lines[a.row].push(...picked.slice(0,placed));}
 floor(G,p,picked.slice(placed));G.seq++;G.last={n:++G.n,kind:'draft',pid,source:a.source,color:a.color,count:picked.length,row:a.row,overflow:picked.length-placed};
 G.turn=G.players[(G.players.indexOf(p)+1)%G.players.length].id;
 if(!G.center.length&&G.factories.every(f=>!f.length))endRound(G);
 return G;
}
function endRound(G){
 const summary=[];
 for(const p of G.players){const before=p.score,placements=[];for(let r=0;r<5;r++){if(p.lines[r].length!==r+1)continue;const color=p.lines[r][0],c=wallColumn(r,color);p.wall[r][c]=true;const points=tileScore(p.wall,r,c);p.score+=points;placements.push({row:r,col:c,color,points});G.discard.push(...p.lines[r].slice(1));p.lines[r]=[];}
 const penalty=p.floor.reduce((n,_,i)=>n+PENALTIES[i],0);p.score=Math.max(0,p.score-penalty);G.discard.push(...p.floor.filter(t=>t!==-1));p.floor=[];summary.push({pid:p.id,placements,penalty,delta:p.score-before,score:p.score});}
 G.log.push({round:G.round,summary});G.phase='roundOver';G.last={n:++G.n,kind:'score',summary};
 if(G.players.some(p=>bonuses(p).rows)){
 G.phase='gameOver';const rows=G.players.map(p=>{const bonus=bonuses(p);p.score+=bonus.total;return{pid:p.id,points:p.score,bonus};}).sort((a,b)=>b.points-a.points||b.bonus.rows-a.bonus.rows);
 G.result={rows,winners:rows.filter(r=>r.points===rows[0].points&&r.bonus.rows===rows[0].bonus.rows).map(r=>r.pid)};
 }
}
export function viewFor(G,pid){const {bag,discard,...rest}=G;return{...structuredClone(rest),bagCount:bag.length,discardCount:discard.length,me:G.players.findIndex(p=>p.id===pid),waiting:waitingOn(G)};}
export function legalActions(G,pid){if(G.phase!=='draft'||G.turn!==pid)return[];const p=G.players.find(p=>p.id===pid);return [G.center,...G.factories].flatMap((f,i)=>[...new Set(f)].flatMap(color=>[-1,0,1,2,3,4].filter(row=>row===-1||canPlace(p,row,color)).map(row=>({type:'draft',source:i-1,color,row}))));}
export function autoAction(G,pid){if(G.phase==='roundOver')return{type:'next'};const a=legalActions(G,pid);return a[Math.floor(Math.random()*a.length)]??null;}
export function smartAction(G,pid){
 if(G.phase==='roundOver')return{type:'next'};
 const p=G.players.find(p=>p.id===pid);let best=null,value=-Infinity;
 for(const a of legalActions(G,pid)){const count=(a.source===-1?G.center:G.factories[a.source]).filter(c=>c===a.color).length,space=a.row===-1?0:a.row+1-p.lines[a.row].length,used=Math.min(count,space),spill=count-used,marker=a.source===-1&&G.marker?1:0,loss=PENALTIES.slice(p.floor.length,p.floor.length+spill+marker).reduce((a,b)=>a+b,0);let score=used*.6-loss*1.8;
 if(a.row!==-1){const c=wallColumn(a.row,a.color);if(used===space)score+=tileScore(p.wall,a.row,c)+2;score+=p.wall[a.row].filter(Boolean).length*.25;}
 if(score>value){value=score;best=a;}}
 return best;
}

// ---------------------------------------------------------------- the table voted a player who left out of the game
export function removeSeat(G,pid){
 const i=G.players.findIndex(p=>p.id===pid),p=G.players[i],next=G.players[(i+1)%G.players.length].id;
 for(const line of p.lines)G.discard.push(...line);
 G.discard.push(...p.floor.filter(t=>t!==-1));
 p.wall.forEach((row,r)=>row.forEach((on,c)=>{if(on)G.discard.push(wallColor(r,c));}));
 G.players.splice(i,1);
 for(const k of ['turn','starter','nextStarter'])if(G[k]===pid)G[k]=next;
 G.seq++;G.last={n:++G.n,kind:'removed'};
}
