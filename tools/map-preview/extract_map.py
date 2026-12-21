# Prototyp: wyciąga z rozpakowanej mapy FS25 dane do podglądu na stronie (pola z map.i3d, działki z infoLayer_farmlands.grle,
# punkty z placeables.xml). Użycie: python3 extract_map.py <folder z rozpakowaną mapą> <wynik.json>
# Docelowo to samo zrobi panel przy wgrywaniu mapy — ten skrypt służy do sprawdzania formatu na prawdziwych mapach.
import sys, re, json, math, xml.etree.ElementTree as ET
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from grle import read_grle
root=sys.argv[1]
mapxml=ET.parse(f'{root}/maps/map.xml').getroot(); W=int(mapxml.get('width')); H=int(mapxml.get('height'))
i3d=ET.parse(f'{root}/maps/map.i3d').getroot()
scene=i3d.find('Scene')
def tr(el): t=[float(x) for x in (el.get('translation') or '0 0 0').split()]; r=[float(x) for x in (el.get('rotation') or '0 0 0').split()]; return t,r
def rotY(p, deg):
    a=math.radians(deg); x,z=p; return (x*math.cos(a)+z*math.sin(a), -x*math.sin(a)+z*math.cos(a))
fields=[]
def walk(el, path):
    for ch in el:
        if ch.tag not in ('TransformGroup','Shape'): continue
        yield ch, path+[ch]
        yield from walk(ch, path+[ch])
def world(path):
    x=z=0.0
    for el in reversed(path):
        t,r=tr(el); 
        if abs(r[1])>0.01: x,z=rotY((x,z),r[1])
        x+=t[0]; z+=t[2]
    return x,z
for el,path in walk(scene,[]):
    if el.get('name')=='fields':
        for f in el:
            if not re.match(r'field\d+', f.get('name') or ''): continue
            pp=[c for c in f if c.get('name')=='polygonPoints']
            if not pp: continue
            pts=[world(path+[f,pp[0],p]) for p in pp[0] if p.tag=='TransformGroup']
            a=0
            for i in range(len(pts)): x1,z1=pts[i]; x2,z2=pts[(i+1)%len(pts)]; a+=x1*z2-x2*z1
            cx=sum(p[0] for p in pts)/len(pts); cz=sum(p[1] for p in pts)/len(pts)
            fields.append({'id':int(re.sub(r'\D','',f.get('name'))),'ha':round(abs(a)/2/10000,2),'c':[round(cx,1),round(cz,1)],'poly':[[round(x,1),round(z,1)] for x,z in pts]})
        break
w,h,px=read_grle(f'{root}/maps/data/infoLayer_farmlands.grle')
from collections import defaultdict
acc=defaultdict(lambda:[0,0,0]); s=W/w
for i,v in enumerate(px):
    if v: a=acc[v]; a[0]+=1; a[1]+=i%w; a[2]+=i//w
farm=[{'id':k,'ha':round(n*s*s/10000,2),'c':[round(sx/n*s-W/2,1),round(sy/n*s-H/2,1)]} for k,(n,sx,sy) in sorted(acc.items())]
pl=ET.parse(f'{root}/maps/placeables.xml').getroot()
poi=[]
for p in pl.iter('placeable'):
    fn=p.get('filename',''); x,y,z=[float(v) for v in p.get('position').split()]
    kind=('sell' if re.search(r'sell|station|elevator|restaurant|dairy|bakery|grain',fn,re.I) else 'shop' if re.search(r'shop|dealer',fn,re.I) else 'prod' if re.search(r'factory|mill|plant|sawmill|BGA|PlanET|biogas',fn,re.I) else 'point' if re.search(r'Point|seed|fertil',fn) else 'farm' if re.search(r'farmhouse|husbandr|cow|pig|sheep|chicken|horse|barn',fn,re.I) else None)
    if kind: poi.append({'k':kind,'f':fn.split('/')[-1].replace('.xml',''),'c':[round(x,1),round(z,1)]})
info={'size':[W,H],'fields':len(fields),'fieldsHa':round(sum(f['ha'] for f in fields),1),'farmlands':len(farm),'farmlandsHa':round(sum(f['ha'] for f in farm),1)}
json.dump({'info':info,'fields':fields,'farmlands':farm,'poi':poi},open(sys.argv[2],'w'))
print(json.dumps(info), len(poi), [ (p['k'],p['f']) for p in poi][:40])
