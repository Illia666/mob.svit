#!/usr/bin/env python3
"""Build public retail data; never write the private supplier URL or purchase prices."""
import argparse, collections, datetime, hashlib, json, os, re, tempfile, urllib.parse, urllib.request, xml.etree.ElementTree as ET
from pathlib import Path

MATS={'u':('Силікон',229,299),'t':('2D пластик',269,349),'sp':('Захисний силікон',349,449)}
HERE=Path(__file__).resolve().parents[1]
SRC_ID=re.compile(r'^(\d+)(u|t|sp)-(\d+)$')
CHUNK=5000

def norm(value):
    return re.sub(r'[^\w]+','',re.sub(r'\(\s*\d+[.,]\d+(?:\s*/\s*\d+[.,]\d+)?\s*["”″\']*\s*\)','',value).casefold()).replace('_','')

def model_keys(model,brand):
    m,b=norm(model),norm(brand)
    short=m[len(b):] if b and m.startswith(b) and m!=b else m
    return {m,b+'|'+short}

def clean(value):
    return ' '.join((value or '').split())

def build(source,root):
    old=json.loads((root/'data/index.json').read_text())
    db=root/'data'
    menu_src=(root/'assets/js/catalog/models_data.js').read_text()
    menu=json.loads(menu_src.split('=',1)[1].strip().rstrip(';'))
    canonical_brand={norm(k):k for k in menu}
    oldcats={str(c['id']):c for c in old['categories']}
    if oldcats.get('1',{}).get('parentId') is not None or '1' not in oldcats: raise ValueError('No base category for cases')
    roots={norm(c['name']):str(c['id']) for c in oldcats.values() if str(c['parentId'])=='1'}
    existing={}
    for c in oldcats.values():
        parent=oldcats.get(str(c['parentId']),{})
        if str(parent.get('parentId'))=='1':
            for key in model_keys(c['name'],parent['name']): existing.setdefault(key,set()).add(str(c['id']))
    menu_keys={key for br, groups in menu.items() for g in groups for model in g['models'] for key in model_keys(model,br)}
    categories={}
    entries={}
    costs=collections.defaultdict(collections.Counter)
    issues=collections.Counter()
    model_map={}
    menu_add={}
    offered=set()
    source_cats={}
    for event, el in ET.iterparse(source,events=('start','end')):
        if event=='start':
            if el.tag=='offers': offers=el
            continue
        if el.tag=='category':
            source_cats[el.attrib['id']]=(clean(el.text),el.get('parentid'))
        if el.tag!='offer': continue
        p={x.get('name'):clean(x.text) for x in el.findall('param')}
        raw_id=el.get('id','')
        m=SRC_ID.fullmatch(raw_id)
        if not m:
            issues['unknown_variant']+=1; offers.remove(el); continue
        design_id, material, model_id=m.groups()
        material_info=p.get('Матеріал','').casefold()
        if not (material=='u' and material_info=='силіконовий' or material=='t' and '2d' in material_info and 'пластик' in material_info or material=='sp' and 'протиудар' in material_info):
            raise ValueError('Material code contradicts supplier XML')
        model=p.get('Сумісність з','')
        cat=clean(el.findtext('categoryId'))
        _, pid=source_cats.get(cat,('',None))
        brand, parent=source_cats.get(pid or '',('',None))
        if not model or not brand or parent not in {'5044','5043','5041'}:
            issues['missing_model']+=1; offers.remove(el); continue
        brand=canonical_brand.get(norm(brand), brand)
        image=clean(el.findtext('picture'))
        img=urllib.parse.urlsplit(image)
        if img.scheme!='https' or img.hostname not in {'static-photo-products.endorphone.com.ua','static.endorphone.com.ua','endorphone.com.ua'}:
            issues['invalid_photo']+=1; offers.remove(el);continue
        name=clean(el.findtext('name'))
        # Display original Ukrainian design name, not the vendor suffix/SKU.
        title=re.sub(r'\s*["«“][^"«»“”\s]+-\d+["»”]\s*$', '', name)
        prefix='Чохол на '+model
        if title[:len(prefix)].casefold()==prefix.casefold() and title[len(prefix):].startswith(' '):
            design=title[len(prefix):].strip()
        else:
            import html
            match=re.search(r'<h1>\s*Чохол\s+["«“](.+?)["»”]\s+для\s+', html.unescape(el.findtext('description','')), re.I)
            if not match:
                issues['ambiguous_design_title']+=1; offers.remove(el); continue
            design=clean(match[1])
        if not design or re.search(r'[ыэъё]',design, re.I):
            issues['needs_ukrainian_title']+=1; offers.remove(el); continue
        if cat not in model_map:
            keys=model_keys(model,brand)
            choices=set().union(*(existing.get(key,set()) for key in keys))
            if len(choices)==1:
                model_cat=next(iter(choices))
            else:
                root_id=roots.get(norm(brand),'endorbrand-'+hashlib.sha256(norm(brand).encode()).hexdigest()[:12])
                if root_id not in oldcats:
                    categories[root_id]={'id':root_id,'parentId':'1','name':brand}
                model_cat='endormodel-'+cat
                categories[model_cat]={'id':model_cat,'parentId':root_id,'name':model}
            model_map[cat]=model_cat
            if not keys & menu_keys:
                menu_add.setdefault(brand,[]).append(model)
                menu_keys.update(keys)
        label, price, prev = MATS[material]
        costs[material][(el.findtext('price') or '').strip()]+=1
        ident='endor-'+design_id+'-'+model_id+'_'+material
        # Unlike the display name, the stable group ID is independent of the translation.
        # Keep the full supplier SKU so the order can be handed to the right fulfillment source.
        row=[ident, f'Чохол з принтом «{design}» для {model}', 'EndorPhone',raw_id, model_map[cat],
            price,prev,image,1 if el.get('available','false').lower()=='true' else 0,0,0,0,0,[label,model,brand]]
        if ident in entries and entries[ident][3:8]!=row[3:8]:
            raise ValueError('Conflicting variants for one SKU')
        entries[ident]=row
        offered.add((brand,model))
        offers.remove(el)
    previous=db/'endor-index.json'
    prior_count=json.loads(previous.read_text()).get('total',0) if previous.exists() else 0
    if prior_count and len(entries)<prior_count*0.75: raise ValueError('Feed dropped over 25%; previous snapshot kept')
    if len(entries)<1000: raise ValueError('Feed unexpectedly small; refusing to replace data')
    rows=sorted(entries.values(),key=lambda v:(v[0].split('_')[0],list(MATS).index(v[0].split('_')[1])))
    for i,row in enumerate(rows): row[12]=10_000_000+i
    def js(x): return json.dumps(x,ensure_ascii=False,separators=(',',':'))
    names=[]
    # Write complete new files before switching the manifest.
    with tempfile.TemporaryDirectory(dir=db) as td:
        stage=Path(td)
        for i in range(0,len(rows),CHUNK):
            content=js(rows[i:i+CHUNK])
            fn='endor-'+str(i//CHUNK+1)+'-'+hashlib.sha256(content.encode()).hexdigest()[:12]+'.json'
            (stage/fn).write_text(content)
            names.append(fn)
        manifest={'parts':names,'categories':list(categories.values()),'models':menu_add,'total':len(rows)}
        (stage/'endor-index.json').write_text(js(manifest))
        for fn in [*names,'endor-index.json']: (stage/fn).replace(db/fn)
    for f in db.glob('endor-*.json'):
        if f.name not in {*names,'endor-index.json'}: f.unlink()
    size=collections.Counter(r[0].split('_')[0] for r in rows)
    print('variants',len(rows),'cards',len(size),'group_sizes',dict(collections.Counter(size.values())),'available',sum(r[8] for r in rows))
    print('additional models',sum(map(len,menu_add.values())),'supported models',len(offered),'issues',dict(issues))
    for material,counter in costs.items(): print('input price counts',material,dict(counter))

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--xml',type=Path)
    parser.add_argument('--root',type=Path,default=HERE)
    args=parser.parse_args()
    if args.xml:
        build(args.xml,args.root)
        return
    url=os.environ.get('ENDORPHONE_FEED_URL','')
    location=urllib.parse.urlsplit(url)
    if location.scheme!='https' or location.hostname!='export.endorphone.com.ua': raise SystemExit('Missing or invalid ENDORPHONE_FEED_URL')
    try:
        with tempfile.NamedTemporaryFile(suffix='.xml') as f:
            with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'MobilSvitCatalog/1.0'}),timeout=65) as resp:
                for block in iter(lambda:resp.read(1024*1024),b''): f.write(block)
            f.flush()
            build(f.name,args.root)
    except Exception as err:
        # Never echo HTTP errors with a private feed URL or put the source XML into Git.
        print('EndorPhone: import failed ('+type(err).__name__+'); previous snapshot not replaced.')
        raise SystemExit(1) from None
if __name__=='__main__': main()
