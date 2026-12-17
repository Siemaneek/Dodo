"""Znak wodny galerii Dodos Company × Siemanek — ta sama kompozycja co w panelu (admin/js/images.js)."""
from PIL import Image, ImageFilter
import json
import sys
import os
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
BR=os.path.join(ROOT,'images/brand/')
PAT=Image.open(BR+'wm-pattern.png').convert('RGBA'); DODO=Image.open(BR+'wm-dodo.png').convert('RGBA'); LOGO=Image.open(BR+'siemanek-logo.png').convert('RGBA')
def apply(im):
    im=im.convert('RGBA'); W,H=im.size; L=max(W,H)
    # 1) wzór dodoscompany.com na całym zdjęciu (cover, środek)
    p=PAT.resize((L,L), Image.LANCZOS); im.alpha_composite(p,((W-L)//2,(H-L)//2))
    # 2) dodo na środku (wysokość 62%)
    d=int(H*.62); dd=DODO.resize((d,d), Image.LANCZOS); im.alpha_composite(dd,((W-d)//2,(H-d)//2))
    # 3) logo Siemanek w prawym dolnym rogu (szerokość 19%, min 150 px) z miękkim cieniem
    lw=max(150,int(W*.19)); lh=round(LOGO.height*lw/LOGO.width); lg=LOGO.resize((lw,lh), Image.LANCZOS)
    m=int(W*.022); x,y=W-lw-m, H-lh-m; oy=max(2,lw//50); pad=40
    sh=Image.new('RGBA',(lw+2*pad,lh+2*pad),(0,0,0,0)); a=lg.split()[3].point(lambda v:int(v*.55))
    sh.paste(Image.new('RGBA',(lw,lh),(0,0,0,255)),(pad,pad),a); sh=sh.filter(ImageFilter.GaussianBlur(lw/60))
    im.alpha_composite(sh,(x-pad,y-pad+oy)); im.alpha_composite(lg,(x,y))
    return im

def batch():
    """Nakłada znak wodny na zdjęcia galerii bez znaku (content/site.json → images/gallery/), aktualizuje rejestr."""
    os.chdir(ROOT)
    S=json.load(open('content/site.json')); R=json.load(open('content/images.json')); I=R['images']
    other=json.dumps({**S,'modding':{**S['modding'],'gallery':[]}})
    os.makedirs('images/gallery',exist_ok=True); removed=[]
    for g in S['modding']['gallery']:
        src=g['image']
        if not src.startswith('images/') or I.get(src,{}).get('wm'): continue
        im=Image.open(src); im.load()
        alpha = im.mode in ('RGBA','LA','P') and im.convert('RGBA').getextrema()[3][0] < 255
        out=apply(im)
        name=os.path.splitext(os.path.basename(src))[0]; base=f'images/gallery/{name}'
        W,H=out.size
        main=f'{base}.png' if alpha else f'{base}.jpg'
        (out if alpha else out.convert('RGB')).save(main, **({'optimize':True} if alpha else {'quality':88,'progressive':True}))
        variants=[]
        for w in (480,960,1600):
            if w>W and variants: break
            ww=min(w,W); hh=round(H*ww/W); p=f'{base}-{ww}.webp'
            out.resize((ww,hh),Image.LANCZOS).save(p,quality=82,method=5); variants.append([ww,p])
        I[main]={'w':W,'h':H,'variants':variants,'wm':1}
        g['image']=main
        if src not in other:
            old=[src]+[v[1] for v in I.get(src,{}).get('variants',[])]
            for f in old:
                if os.path.exists(f): os.remove(f); removed.append(f)
            I.pop(src,None)
    json.dump(S,open('content/site.json','w'),ensure_ascii=False,indent=1); open('content/site.json','a').write('\n')
    json.dump(R,open('content/images.json','w'),ensure_ascii=False,indent=1); open('content/images.json','a').write('\n')
    print('usunięto plików bez znaku:',len(removed))

if __name__=='__main__':
    # python3 scripts/watermark.py            → oznacz wszystkie zdjęcia galerii, które jeszcze nie mają znaku
    # python3 scripts/watermark.py in.png out.jpg → pojedynczy plik
    import sys
    if len(sys.argv)==3: apply(Image.open(sys.argv[1])).convert('RGB').save(sys.argv[2], quality=90)
    else: batch()
