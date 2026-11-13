"""Rebuild the catalog from the supplied Google Sheets XLSX export (stdlib only).
Usage: python3 cah/scripts/import_cards.py /tmp/cah.xlsx
"""
import sys, zipfile, xml.etree.ElementTree as ET, re, json, hashlib
from pathlib import Path
from collections import Counter
NS = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
z = zipfile.ZipFile(sys.argv[1])
strings = [''.join(x.itertext()) for x in ET.fromstring(z.read('xl/sharedStrings.xml')).findall('m:si', NS)]
names = [x.get('name') for x in ET.fromstring(z.read('xl/workbook.xml')).find('m:sheets', NS)]
def col(ref):
    n=0
    for c in re.sub(r'\d','',ref): n=n*26+ord(c)-64
    return n
sheets={}
for i,name in enumerate(names,1):
    rows={}
    for row in ET.fromstring(z.read(f'xl/worksheets/sheet{i}.xml')).findall('m:sheetData/m:row',NS):
        d={}
        for c in row:
            v=c.find('m:v',NS)
            if v is not None and c.get('t')!='e': d[col(c.get('r'))]=(strings[int(v.text)] if c.get('t')=='s' else v.text or '').strip()
        rows[int(row.get('r'))]=d
    sheets[name]=rows
cards={}; packs={}; skipped=Counter()
def uid(s):return hashlib.sha256(s.encode()).hexdigest()[:16]
def add(text,kind,title,sheet,special='',version=''):
    if not text or text.startswith('#REF!'):return
    text=re.sub(r'\s+',' ',text).strip()
    pick=re.search(r'pick\s*(\d+)',special,re.I)
    draw=re.search(r'draw\s*(\d+)',special,re.I)
    pick=int(pick[1]) if pick else max(1,len(re.findall(r'_{2,}',text))) if kind=='black' else 0
    draw=int(draw[1]) if draw else 0
    key=uid(f'{kind}|{text}|{pick}|{draw}')
    cards.setdefault(key,dict(id=key,text=text,kind=kind,pick=pick,draw=draw))
    title=re.sub(r'\s+',' ',title).strip()
    label=title+(' · '+version if version else '')
    pid=uid(sheet+'|'+label)
    if pid not in packs:packs[pid]=dict(id=pid,name=label,group=sheet,version=version,black=set(),white=set())
    packs[pid][kind].add(key)
version_re=re.compile(r'^(?:v\s*\d|beta|KS$|OC v|BBBv|PDNBTP|\d+(?:st|nd|rd|th)$)',re.I)
for sheet,rows in sheets.items():
    if sheet in ['Master Cards List','Index','Changes  comments','Info & Links','Bōks Cards Template']:continue
    # Typed blocks explicitly identify card kinds and set boundaries.
    lanes=sorted({c for row in rows.values() for c,t in row.items() if t=='Set'})
    current={}
    for rn,row in sorted(rows.items()):
        for c in lanes:
            if row.get(c)=='Set' and row.get(c+1):
                end=next((x for x in lanes if x>c),max([max(r,default=0) for r in rows.values()])+1)
                current[c]=(row[c+1],{j:v for j,v in row.items() if c+2<=j<end},end)
            kind=row.get(c,'').lower()
            if kind not in ['prompt','response','mechanic'] or c not in current:continue
            if kind=='mechanic':skipped['mechanic']+=1;continue
            title,headers,end=current[c];text=row.get(c+1,'');special=row.get(c+2,'') if headers.get(c+2)=='Special' else ''
            versions=[]
            for j in range(c+2,end):
                value=row.get(j,'');header=headers.get(j,'')
                if not value or header in ['Special','Source','Comments','Duplicates','Printed']:continue
                if version_re.match(value) or version_re.match(header):
                    version=header if version_re.match(header) else value
                    if sheet=='CAH Main Deck':version=rows.get(5,{}).get(j,'')+' '+version
                    versions.append(version.strip())
            add(text,'black' if kind=='prompt' else 'white',title,sheet,special)
            for v in set(versions):add(text,'black' if kind=='prompt' else 'white',title,sheet,special,v)
# Master list covers legacy/untyped sheets and preserves the curator's set names.
for row in sheets['Master Cards List'].values():
    if row.get(1) and row.get(3) and row.get(1)!='Prompt Cards':add(row[1],'black',row[3],row.get(4,'Archive'),row.get(2,''))
    if row.get(7) and row.get(8) and row.get(7)!='Response Cards':add(row[7],'white',row[8],row.get(9,'Archive'))
# Holiday archive is typed Black/White instead of Prompt/Response.
for row in sheets['CAH - Holiday Specials'].values():
    if row.get(2) in ['Black','White']:add(row.get(3,''),row[2].lower(),row.get(5,'Holiday Specials'),'CAH - Holiday Specials')
for p in packs.values():
    p['black']=sorted(p['black']);p['white']=sorted(p['white'])
    p['count']=len(p['black'])+len(p['white'])
# User-approved curated catalog: one current listed version per included product.
config=json.loads((Path(__file__).parent/'curation.json').read_text())
def latest(title,group):
    candidates=[p for p in packs.values() if p['group']==group and p['name'].split(' · ')[0]==title]
    versions=[p for p in candidates if p['version']]
    def version_key(p):
        return tuple(int(x) for x in re.findall(r'\d+',p['version']))+(ord(p['version'][-1]) if p['version'][-1].isalpha() else 0,)
    return max(versions,key=version_key) if versions else next(p for p in candidates if not p['version'])
selected=[next(p for p in packs.values() if p['group']=='CAH Main Deck' and p['version']==config['baseVersion'])]
selected += [latest(title,'CAH Expansions') for title in config['expansions']]
selected += [latest(title,'CAH Packs') for title in config['themedPacks']]
canonical={}; aliases={}; curated={}
for p in selected:
    for kind in ['black','white']:
        outids=[]
        for id in p[kind]:
            c=cards[id]
            normalized=re.sub(r'_{2,}','_',c['text']).translate(str.maketrans({'’':"'",'‘':"'",'“':'"','”':'"','…':'...'})).casefold()
            normalized=re.sub(r'\s+',' ',normalized).strip().rstrip('.')
            key=(kind,normalized,c['pick'],c['draw'])
            target=canonical.setdefault(key,id);aliases[id]=target;curated[target]=cards[target];outids.append(target)
        p[kind]=sorted(set(outids))
    p['count']=len(p['black'])+len(p['white'])
    p['sourceName']=p['name'];p['sourceGroup']=p['group']
    p['group']='Base edition' if p is selected[0] else 'Major expansions' if p in selected[1:8] else 'Themed packs'
    p['name']='Classic International Edition' if p is selected[0] else p['name'].split(' · ')[0].replace('Cards Against Humanity: ','').replace('Cards Against Humanity : ','')
# Hand-checked corrections (typos, broken quotes, bracketed picture captions, wrong Pick counts), keyed by card id so ids stay stable.
for fid,f in json.loads((Path(__file__).parent/'fixes.json').read_text()).items():
    if fid in curated:curated[fid].update({k:v for k,v in f.items() if k in ('text','pick')})
result=dict(source='https://docs.google.com/spreadsheets/d/1lsy7lIwBe-DWOi2PALZPf5DgXHx9MEvKfRw1GaWQkzg/edit',imported='2026-11-10',cards=list(curated.values()),packs=selected,curation=config)
out=Path(__file__).resolve().parents[1]
(out/'catalog.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')))
summary=dict(cards=len(curated),prompts=sum(c['kind']=='black' for c in curated.values()),responses=sum(c['kind']=='white' for c in curated.values()),sets=len(selected),groups=dict(Counter(p['group'] for p in selected)),excluded=config['excluded'],selection=[dict(name=p['name'],version=p['version'],prompts=len(p['black']),responses=len(p['white'])) for p in selected])
(out/'import-report.json').write_text(json.dumps(summary,indent=2))
print(json.dumps({k:v for k,v in summary.items() if k!='selection'},indent=2))
