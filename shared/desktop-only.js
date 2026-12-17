// These board games are intentionally supported on laptop/desktop-sized screens only.
const names={powergrid:'Power Grid',risk:'Risk',azul:'Azul'};
const slug=location.pathname.split('/').find(part=>names[part]);
const name=names[slug];
if(name){
 const section=document.createElement('section');section.className='desktop-notice';section.setAttribute('aria-label','Desktop required');
 const label=document.createElement('span');label.className='device-label';label.textContent='Desktop only';
 const title=document.createElement('h1');title.textContent=`Play ${name} on a computer`;
 const copy=document.createElement('p');copy.textContent='This board is designed for a laptop or desktop with a browser window at least 1,000 pixels wide. Open this same link there to play.';
 const button=document.createElement('button');button.textContent='Copy game link';button.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(location.href);button.textContent='Link copied';}catch{button.textContent='Copy the address from your browser';}});
 const back=document.createElement('a');back.href='../';back.textContent='Find a phone-friendly game';
 section.append(label,title,copy,button,back);document.body.append(section);
}
