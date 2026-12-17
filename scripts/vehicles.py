"""Pojazdy z modów: czyta pliki modów (.zip) → content/site.json (modding.vehicles) + miniatury sklepu (images/vehicles/<klucz>.webp).
   Strona dostaje z tego content/vehicles.json (generuje admin/engine/build.mjs). Pojazdy i obroty 3D można też edytować w panelu.
   Użycie:  python3 scripts/vehicles.py <folder z zipami>
   Obrót 3D:  python3 scripts/vehicles.py --spin <klucz pojazdu> <folder galeria_dodos/<nazwa>> ["Nazwa konfiguracji"]
              (pliki <nazwa>_000.png … _345.png, ułamki _007_5, opcjonalnie <nazwa>.json; z nazwą konfiguracji = dodatkowa wersja, np. „Renault Nostalgia”)
"""
import sys, os, io, re, json, zipfile
import xml.etree.ElementTree as ET
from PIL import Image, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'content/site.json')
IMG = os.path.join(ROOT, 'images/vehicles')
# mod na KingMods (id) → plik moda
ZIPS = {
    '78705': 'FS25_ursus6Unofficial.zip', '75918': 'FS25_Ursus1x34.zip', '83758': 'FS25_ursusC3120.zip', '84373': 'FS25_Ursus1674Forte.zip',
    '84124': 'FS25_SdfSeries6.zip', '85095': 'FS25_SdfSeries7.zip', '84225': 'FS25_SdfSeriesM4.zip', '84171': 'FS25_SdfWeights.zip',
    '84297': 'FS25_XerionTracVC.zip', '84530': 'FS25_ClaasXerionTTPrototype.zip',
}
BRANDS = {'DEUTZFAHR': 'Deutz-Fahr', 'HUERLIMANN': 'Hürlimann', 'LAMBORGHINI': 'Lamborghini', 'SAME': 'SAME', 'URSUS': 'Ursus', 'CLAAS': 'CLAAS'}
slug = lambda s: re.sub(r'-+', '-', re.sub(r'[^a-z0-9]+', '-', s.lower().replace('ü', 'u'))).strip('-')

SITE = None
def load():  # {'mods': {modId: {'zip', 'vehicles': [...]}}} — widok na site.json → modding.vehicles
    global SITE
    SITE = json.load(open(OUT, encoding='utf-8'))
    return {'mods': SITE['modding'].setdefault('vehicles', {})}
def save(d):
    SITE['modding']['vehicles'] = d['mods']
    json.dump(SITE, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1); open(OUT, 'a').write('\n')

def read_mod(path):
    z = zipfile.ZipFile(path); names = {n.lower(): n for n in z.namelist()}
    md = ET.fromstring(z.read(names['moddesc.xml']))
    l10n = {t.get('name'): {c.tag: (c.text or '').strip() for c in t} for t in md.iter('text') if t.get('name')}
    tr = lambda s: (l10n.get(s[6:], {}).get('en') or s) if s and s.startswith('$l10n_') else s
    out = []
    for si in md.iter('storeItem'):
        f = (si.get('xmlFilename') or '').replace('\\', '/')
        if f.lower() not in names: continue
        v = ET.fromstring(z.read(names[f.lower()])); sd = v.find('storeData')
        if sd is None or v.tag != 'vehicle': continue
        brand = BRANDS.get(sd.findtext('brand') or '', (sd.findtext('brand') or '').title())
        name = tr((sd.findtext('name') or '').strip())
        models = []
        for c in v.findall('motorized/motorConfigurations/motorConfiguration'):
            n = tr(c.get('name') or ''); hp = c.get('hp')
            if n and not any(m['name'] == n for m in models): models.append({'name': n, **({'hp': int(float(hp))} if hp else {})})
        key = slug(f'{brand} {name}')
        # nazwane wersje wyglądu (np. „Renault Nostalgia”, „Warrior”) — podpowiedzi konfiguracji w panelu
        opts = []
        for c in v.iter():
            if re.fullmatch(r'design\d*Configuration', c.tag):
                n = tr(c.get('name') or '')
                if n and not n.startswith('$') and n != name and n not in opts: opts.append(n)
        item = {'key': key, 'brand': brand, 'name': name, 'category': sd.findtext('category'),
                'power': int(float(sd.findtext('specs/power'))) if sd.findtext('specs/power') else None,
                'maxSpeed': int(float(sd.findtext('specs/maxSpeed'))) if sd.findtext('specs/maxSpeed') else None,
                'models': models, 'thumb': None, 'spin': None, 'options': opts, 'configs': []}
        img = (sd.findtext('image') or '').replace('$moddir$', '').lower().replace('.png', '.dds')
        if img in names:
            im = Image.open(io.BytesIO(z.read(names[img]))).convert('RGBA')
            bb = im.getbbox()
            if bb: im = im.crop(bb)
            im.thumbnail((360, 360), Image.LANCZOS)
            os.makedirs(IMG, exist_ok=True)
            p = f'images/vehicles/{key}.webp'; im.save(os.path.join(ROOT, p), quality=86, method=6); item['thumb'] = p
        out.append(item)
    return out

def import_mods(folder):
    d = load()
    for mid, zp in ZIPS.items():
        p = os.path.join(folder, zp)
        if not os.path.exists(p): print('brak', zp); continue
        old = {v['key']: v for v in d['mods'].get(mid, {}).get('vehicles', [])}
        vs = read_mod(p)
        for v in vs:  # zachowaj to, co ustawiono ręcznie (podgląd 3D, poprawione nazwy)
            o = old.get(v['key'])
            if o:
                v['spin'] = o.get('spin'); v['name'] = o.get('name', v['name']); v['hidden'] = o.get('hidden', False)
                v['configs'] = o.get('configs', []); v['spinLabel'] = o.get('spinLabel')
        d['mods'][mid] = {'zip': zp, 'vehicles': vs}
        print(mid, zp, '→', ', '.join(f"{v['brand']} {v['name']}" for v in vs))
    save(d)

# ---------- podgląd 3D: klatki obrotu (przezroczyste PNG) → WebP z małym logo ----------
LOGO = Image.open(os.path.join(ROOT, 'images/brand/siemanek-logo.png')).convert('RGBA')
def frame_size(n):  # im więcej klatek, tym mniejsze (tak jak w panelu)
    return (1200, 84) if n <= 48 else (1000, 80) if n <= 120 else (800, 78)
def spin_frame(im, size=1200):
    im = im.convert('RGBA'); im.thumbnail((size, size), Image.LANCZOS)
    W, H = im.size; lw = round(W * .15); lh = round(LOGO.height * lw / LOGO.width); lg = LOGO.resize((lw, lh), Image.LANCZOS)
    a = lg.split()[3].point(lambda v: int(v * .85)); lg.putalpha(a)
    im.alpha_composite(lg, (W - lw - round(W * .02), H - lh - round(W * .02)))
    return im
def angle_of(fname):
    m = re.search(r'_(\d{3})(?:_(\d+))?\.(png|webp)$', fname, re.I)
    return None if not m else (int(m.group(1)) + (int(m.group(2)) / 10 ** len(m.group(2)) if m.group(2) else 0)) % 360
def angle_name(a):  # 7.5 → "007_5", 15 → "015" (tak jak w nazwach renderów)
    w = int(a); f = round(a - w, 3)
    return f'{w:03d}' + (('_' + str(f)[2:]) if f else '')
def import_spin(key, folder, config=None):
    d = load(); veh = next((v for m in d['mods'].values() for v in m['vehicles'] if v['key'] == key), None)
    if not veh: sys.exit(f'Nie ma pojazdu {key}')
    target = veh
    if config:  # dodatkowa konfiguracja (np. „Renault Nostalgia”) z własnym obrotem
        veh.setdefault('configs', [])
        target = next((c for c in veh['configs'] if c['name'] == config), None)
        if not target: target = {'key': slug(f'{key} {config}'), 'name': config, 'spin': None}; veh['configs'].append(target)
    meta = {}
    for f in os.listdir(folder):
        if f.lower().endswith('.json'):
            try: meta = json.load(open(os.path.join(folder, f), encoding='utf-8'))
            except Exception: pass
    files = {}
    for f in sorted(os.listdir(folder)):  # PNG ma pierwszeństwo przed WebP (lepsza jakość źródła)
        a = angle_of(f)
        if a is not None and (a not in files or f.lower().endswith('.png')): files[a] = os.path.join(folder, f)
    if not files: sys.exit('Brak plików *_000.png … *_345.png')
    tag = os.urandom(3).hex()
    out = f'images/vehicles/spin/{target.get("key", key)}-{tag}'; os.makedirs(os.path.join(ROOT, out), exist_ok=True)
    size, q = frame_size(len(files))
    for ang, f in sorted(files.items()):
        spin_frame(Image.open(f), size).save(os.path.join(ROOT, out, angle_name(ang) + '.webp'), quality=q, method=5)
    direction = str(meta.get('direction', meta.get('kierunek', ''))).lower()
    target['spin'] = {'path': out + '/', 'angles': sorted(files), 'reverse': direction in ('cw', 'clockwise', 'zgodnie', 'prawo', 'right', '-1')}
    save(d); print(key, config or '', 'klatki:', len(files), sorted(files)[:4], '…')

if __name__ == '__main__':
    if len(sys.argv) in (4, 5) and sys.argv[1] == '--spin': import_spin(sys.argv[2], sys.argv[3], sys.argv[4] if len(sys.argv) == 5 else None)
    elif len(sys.argv) == 2: import_mods(sys.argv[1])
    else: print(__doc__)
