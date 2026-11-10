from pathlib import Path
HOOK='__cah'
MAX=12
PLAN = """() => {
 const t=window.__cah,v=t.V();if(!v)return null;
 if(v.phase==='submit'&&v.waiting.includes(t.S.me)){
 const ids=v.hand.slice(0,v.prompt.pick).map(c=>c.id);
 return {a:{type:'submit',cards:ids},taps:[...ids.map(id=>'[data-act="pick"][data-id="'+id+'"]'),'[data-act="submit-cards"]']};
 }
 if(v.phase==='judge'&&v.czar===t.S.me){const id=v.entries[0].id;return {a:{type:'choose',entry:id},taps:['[data-act="nominate"][data-entry="'+id+'"]','[data-act="award"]']};}
 if(v.phase==='roundOver')return {a:{type:'next'},taps:['[data-act="next-round"]']};
 return null;
}"""
exec((Path(__file__).resolve().parents[2]/'shared/test/kit_e2e.py').read_text())
