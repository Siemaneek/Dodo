/* Liquid Glass — refrakcja i odbicia w wysokiej rozdzielczości.
   Rozwinięcie GlassPainter z FS25 App (inspirowanego HyperGlass z Rusty Files):
   - mapa soczewki liczona w rozdzielczości ekranu (devicePixelRatio), bez rozciągania — ostre załamanie,
   - profil krawędzi jak wypukłe szkło (squircle): mocne ugięcie tuż przy krawędzi, płynnie znika do środka,
   - odbicie (specular) liczone z wysokości powierzchni soczewki — świecąca, kierunkowa krawędź,
   - delikatna aberracja chromatyczna (R/G/B lekko różnie załamane),
   - wygładzanie: mapa soczewki liczona z nadpróbkowaniem, a relief do odbić lekko rozmyty — krawędź odbicia
     na łukach nie „schodkuje” (ważne przy skalowaniu ekranu 100–125%),
   - siła załamania z suwaka w okienku „Wygląd” (html[data-refract], 0–100; 0 = sama mgiełka z CSS).

   DWA MATERIAŁY (html[data-mat]):
   - „akryl” — wcześniejszy wygląd strony: mocna mgiełka, załamanie tylko tuż przy krawędzi (kod „AKRYL” niżej, bez zmian);
   - „szkło” (domyślny) — model optyczny HyperGlass z Rusty Files (MIT, © Özer Güzel; model za tomacco/amazing-glass, MIT).
     Napisany tu od nowa z opisanych tam wzorów i liczb, bez kopiowania kodu:
       · szeroka obwódka (do 44 px) o profilu squircle; kąt padania z nachylenia profilu → prawo Snella (n = 1,5) → przesunięcie
         promienia na grubości szkła. Przy samej krawędzi obraz jest czytany nawet ~75 px głębiej — stąd „zaokrąglanie” się
         obiektów pod oknem;
       · kierunek ugięcia z łagodniejszego łuku niż obrys (bez szwu w narożnikach), głębokość z prawdziwego obrysu;
       · mgiełka (rozmycie) tylko w środku tafli, przy samej krawędzi jej nie ma — ugięty obraz na brzegu jest ostry;
       · światło krawędzi: cienka linia + miękka poświata od strony światła (lewy górny róg), delikatna ciemna linia naprzeciw.
   Działa w przeglądarkach Chromium (backdrop-filter + filtr SVG); w pozostałych zostaje szkło z CSS. */
(() => {
	'use strict';
	const brands = (navigator.userAgentData && navigator.userAgentData.brands) || [];
	const chromium = brands.some(b => /Chromium|Google Chrome|Microsoft Edge|Opera/.test(b.brand));
	const force = /[?&]glass=1/.test(location.search);
	if (!force && (!chromium || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off')) return;
	if (!force && (!matchMedia('(pointer: fine)').matches || (navigator.hardwareConcurrency || 8) < 4)) return;

	const NS = 'http://www.w3.org/2000/svg';
	const svg = document.createElementNS(NS, 'svg');
	svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
	svg.setAttribute('aria-hidden', 'true');
	svg.style.position = 'absolute';
	document.body.appendChild(svg);

	const DPR = Math.min(2, window.devicePixelRatio || 1);
	// nadpróbkowanie mapy: na ekranach poniżej 2× liczymy ją 2 razy gęściej, przeglądarka zmniejsza ją z wygładzaniem
	const SS = DPR < 1.75 ? 2 : 1;
	// suwak „Załamanie”: 50 = fabrycznie (×1), 100 = ×2, 0 = wyłączone
	const refr = () => { const v = parseFloat(document.documentElement.dataset.refract); return (v >= 0 && v <= 100 ? v : 50) / 50; };
	let REFR = refr();
	const root = document.documentElement;
	const matNow = () => root.dataset.mat === 'akryl' ? 'akryl' : 'szklo';
	// suwak „Przezroczystość” → ile mgiełki zostaje w szkle: 50 = fabrycznie (×1), 100 = czyste szkło (×0), 0 = ×2,5
	const frostNow = () => { let v = parseFloat(root.dataset.clear); if (!(v >= 0 && v <= 100)) v = 50; return v <= 50 ? 1 + (50 - v) / 50 * 1.5 : 1 - (v - 50) / 50; };
	let MAT = matNow(), FROST = frostNow();
	const cache = new Map();
	let uid = 0;

	// ====================================================================== AKRYL (wcześniejszy wygląd)
	// Profil wypukłej krawędzi (squircle): wysokość h(t), t = odległość od krawędzi / szerokość krawędzi.
	const height = t => Math.pow(1 - Math.pow(1 - t, 4), 0.25);

	// Mapa: R/G = kierunek i siła ugięcia (128 = brak), B = wysokość powierzchni (do odbić), A = 255.
	function lensMap(w, h, rad, bezelCss) {
		// mapa do ~60 tys. punktów: każde użycie obrazka w filtrze kosztuje co klatkę proporcjonalnie do jego wielkości (patrz „WYDAJNOŚĆ” niżej)
		const q = Math.min(DPR * SS, Math.sqrt(6e4 / (w * h)));
		const key = [w, h, rad, bezelCss, q].join('|');
		if (cache.has(key)) return cache.get(key);
		const W = Math.round(w * q), H = Math.round(h * q);
		const r = Math.min(rad * q, W / 2, H / 2), bez = Math.max(2, bezelCss * q);
		const c = document.createElement('canvas'); c.width = W; c.height = H;
		const ctx = c.getContext('2d'), img = ctx.createImageData(W, H), d = img.data;
		const cx = W / 2, cy = H / 2, hx = W / 2 - r, hy = H / 2 - r;
		const eps = 1e-3, slope = t => (height(Math.min(1, t + eps)) - height(Math.max(0, t - eps))) / (2 * eps);
		const sMax = slope(0.02);
		for (let y = 0; y < H; y++) {
			const py = y + 0.5 - cy, sy = py < 0 ? -1 : 1, qy = Math.abs(py) - hy;
			for (let x = 0; x < W; x++) {
				const px = x + 0.5 - cx, sx = px < 0 ? -1 : 1, qx = Math.abs(px) - hx;
				const ox = Math.max(qx, 0), oy = Math.max(qy, 0), out = Math.hypot(ox, oy);
				const dist = -(out + Math.min(Math.max(qx, qy), 0) - r);
				let nx = 0, ny = 0;
				if (qx > 0 && qy > 0) { nx = ox / (out || 1) * sx; ny = oy / (out || 1) * sy; }
				else if (qx > qy) nx = sx; else ny = sy;
				const t = Math.min(1, Math.max(0, dist / bez));
				const m = t >= 1 ? 0 : Math.min(1, slope(Math.max(t, 0.02)) / sMax);
				const i = (y * W + x) * 4;
				d[i] = 128 - nx * m * 127;
				d[i + 1] = 128 - ny * m * 127;
				// wysokość z miękkim wejściem na samym brzegu (pół piksela ekranu) — bez ostrego progu, który dawał schodki na łukach
				d[i + 2] = Math.round(height(t) * Math.min(1, Math.max(0, dist / q + .5)) * 255);
				d[i + 3] = 255;
			}
		}
		ctx.putImageData(img, 0, 0);
		const url = c.toDataURL();
		cache.set(key, url);
		return url;
	}

	function el(tag, attrs, parent) {
		const n = document.createElementNS(NS, tag);
		for (const k in attrs) n.setAttribute(k, attrs[k]);
		parent && parent.appendChild(n);
		return n;
	}

	function makeFilter(id, node, w, h, rad, bezel, o) {
		let f = document.getElementById(id);
		if (f) f.remove();
		// Chrome liczy filtry SVG w backdrop-filter w pikselach urządzenia: geometria i siła ugięcia × DPR
		const k = window.devicePixelRatio || 1, W = w * k, H = h * k;
		f = el('filter', { id, x: 0, y: 0, width: W, height: H, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }, svg);
		el('feImage', { href: lensMap(w, h, rad, bezel), x: 0, y: 0, width: W, height: H, preserveAspectRatio: 'none', result: 'map' }, f);
		// załamanie; aberracja chromatyczna (osobno R/G/B) tylko gdy o.ca > 0 - to 3× więcej pracy
		if (o.ca > 0) {
			const ch = [['1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0', 1], ['0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0', 1 - o.ca], ['0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0', 1 - 2 * o.ca]];
			ch.forEach(([m, kk], i) => {
				el('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: (o.strength * REFR * kk * k).toFixed(2), xChannelSelector: 'R', yChannelSelector: 'G', result: 'd' + i }, f);
				el('feColorMatrix', { in: 'd' + i, type: 'matrix', values: m, result: 'c' + i }, f);
			});
			el('feComposite', { in: 'c0', in2: 'c1', operator: 'arithmetic', k2: 1, k3: 1, result: 'rg' }, f);
			el('feComposite', { in: 'rg', in2: 'c2', operator: 'arithmetic', k2: 1, k3: 1, result: 'refr' }, f);
		} else {
			el('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: (o.strength * REFR * k).toFixed(2), xChannelSelector: 'R', yChannelSelector: 'G', result: 'refr' }, f);
		}
		// odbicie: wysokość powierzchni (kanał B mapy) jako relief oświetlony z lewej-góry
		el('feColorMatrix', { in: 'map', type: 'matrix', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0', result: 'bump0' }, f);
		el('feGaussianBlur', { in: 'bump0', stdDeviation: (0.55 * k).toFixed(2), result: 'bump' }, f); // wygładzenie reliefu = gładka linia odbicia
		const spec = el('feSpecularLighting', { in: 'bump', surfaceScale: o.relief * k, specularConstant: o.spec, specularExponent: o.shine, 'lighting-color': '#ffffff', result: 'spec' }, f);
		el('feDistantLight', { azimuth: 235, elevation: 32 }, spec);
		el('feComposite', { in: 'refr', in2: 'spec', operator: 'arithmetic', k2: 1, k3: o.specMix }, f);
		// jasność mnożona przez suwak „Jasność” (zmienna --gbf z assets/boot.js)
		// --glt: 0 w trybie ciemnym, 1 w jasnym (wtedy tło pod szkłem nie jest przyciemniane); --gbf: suwak „Jasność”
		return `url(#${id}) blur(${o.blur}px) saturate(${o.sat}%) brightness(calc((${o.bri} + ${(1 - o.bri).toFixed(2)} * var(--glt, 0)) * var(--gbf, 1)))`;
	}

	// dwa warianty: pełny (z tęczową aberracją) gdy strona stoi, szybki podczas przewijania
	const built = new Set();
	function build(node, o) {
		const w = node.offsetWidth, h = node.offsetHeight;
		if (!o) { if (built.has(node)) strip(node); return; } // ten materiał nie obejmuje tej tafli
		if (w < 16 || h < 16 || (!o.glass && w * h * DPR * DPR > 3.5e6)) return;
		const rad = parseFloat(getComputedStyle(node).borderTopLeftRadius) || 14;
		if (o.glass) return buildGlass(node, o, w, h, rad);
		const bezel = Math.min(o.bezel, Math.min(w, h) / 2);
		const base = node.dataset.lg || (node.dataset.lg = 'lg' + (++uid));
		// każda przebudowa dostaje nowe id filtra — przeglądarka na pewno przerysuje tło (stare filtry sprzątamy)
		(node._lgIds || []).forEach(x => { const f = document.getElementById(x); f && f.remove(); });
		const id = base + '-' + (node._lgV = (node._lgV || 0) + 1);
		node._lgIds = [id, id + 'f'];
		node._lgFull = makeFilter(id, node, w, h, rad, bezel, o);
		node._lgFast = makeFilter(id + 'f', node, w, h, rad, bezel, Object.assign({}, o, { ca: 0 }));
		node.style.backdropFilter = scrolling ? node._lgFast : node._lgFull;
		node.style.removeProperty('--lgl');
		node.classList.add('lg-on');
		built.add(node);
	}
	let scrolling = false, sT;
	addEventListener('scroll', () => {
		if (!scrolling) { scrolling = true; built.forEach(n => { if (n._lgFast !== n._lgFull) n.style.backdropFilter = n._lgFast; }); }
		clearTimeout(sT);
		sT = setTimeout(() => { scrolling = false; built.forEach(n => { if (n._lgFast !== n._lgFull) n.style.backdropFilter = n._lgFull; }); }, 220);
	}, { passive: true });

	// przejrzyste szkło: mało rozmycia, żeby było widać ostre załamanie treści pod spodem
	const PRESETS = {
		nav:  { bezel: 24, strength: 46, ca: 0.07, relief: 3.2, spec: 0.95, shine: 28, specMix: 0.34, blur: 1.1, sat: 180, bri: 0.9 },
		chip: { bezel: 13, strength: 26, ca: 0.06, relief: 2.4, spec: 0.85, shine: 24, specMix: 0.3, blur: 1.6, sat: 175, bri: 0.84 },
	};
	// szkło, które leży NA treści (tam załamanie widać): pasek, etykiety na zdjęciach, okrągłe przyciski galerii, okienko „Wygląd”
	PRESETS.btn = { bezel: 12, strength: 24, ca: 0.05, relief: 2.4, spec: 0.85, shine: 24, specMix: 0.3, blur: 2.2, sat: 175, bri: 0.86 };
	PRESETS.panel = { bezel: 22, strength: 40, ca: 0.05, relief: 3, spec: 0.9, shine: 26, specMix: 0.28, blur: 14, sat: 180, bri: 0.62 };

	// ====================================================================== SZKŁO (model HyperGlass)
	const IOR = 1.5;
	// profil obwódki: squircle — pionowy przy krawędzi (t = 0), płaski na górze (t = 1)
	const prof = t => Math.pow(Math.max(t * (4 - t * (6 - t * (4 - t))), 0), 0.25);
	// przesunięcie promienia w obwódce szerokości B i grubości T, dla t = 0…1 (tablica 512 kroków)
	function rimTable(B, T) {
		const N = 512, a = new Float32Array(N + 1);
		for (let i = 0; i < N; i++) {
			const t0 = Math.max(i / N, 0.001), t1 = Math.min(t0 + 0.001, 1);
			const inc = Math.atan((prof(t1) - prof(t0)) / 0.001 * T / B);
			a[i] = T * Math.tan(inc - Math.asin(Math.sin(inc) / IOR));
		}
		return a;
	}
	// zaokrąglony prostokąt: odległość (ujemna w środku) i normalna na zewnątrz
	function box(px, py, hx, hy, r, out) {
		const qx = Math.abs(px) - (hx - r), qy = Math.abs(py) - (hy - r), sx = px >= 0 ? 1 : -1, sy = py >= 0 ? 1 : -1;
		if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy); out[0] = qx / l * sx; out[1] = qy / l * sy; return l - r; }
		if (qx > qy) { out[0] = sx; out[1] = 0; } else { out[0] = 0; out[1] = sy; }
		return Math.max(qx, qy) - r;
	}
	const gcache = new Map();
	// WYDAJNOŚĆ (zmierzone w Chromium na karcie graficznej): rozmycie, przesunięcie i korekty koloru w filtrze są praktycznie
	// darmowe, ale KAŻDE użycie obrazka (feImage) kosztuje co klatkę proporcjonalnie do jego liczby pikseli — przy mapie okna moda
	// w pełnej rozdzielczości było to ~8 ms na użycie, cztery użycia dawały 19 kl./s. Dlatego:
	//   · mapa załamania jest mała (do ~60 tys. punktów; pole przesunięć jest gładkie, przeglądarka je dociąga) i użyta w filtrze RAZ,
	//   · światło krawędzi nie siedzi w filtrze — jest zwykłym tłem tafli (zmienna CSS --lgl), rysowanym raz,
	//   · mieszanie „ostry brzeg / mgiełka w środku” robi rozmyty prostokąt z feFlood, bez obrazka.
	function glassMaps(w, h, rad, o, depth) {
		const kd = window.devicePixelRatio || 1;
		const key = [w, h, rad, o.rimMax, o.rimFrac, depth.toFixed(3), o.zoom, o.gain, o.shade, kd].join('|');
		if (gcache.has(key)) return gcache.get(key);
		const hx = w / 2, hy = h / 2, hmin = Math.min(hx, hy), r = Math.min(rad, hmin), short = 2 * hmin;
		// mała tafla (pasek, wyspa): obwódka najwyżej 1/3 krótszego boku, żeby został czysty środek
		const B = Math.max(4, Math.min(o.rimMax, short * (short < 160 ? Math.min(o.rimFrac, 1 / 3 + (o.small || 0)) : o.rimFrac)));
		const T = B * depth, lut = rimTable(B, T), rO = Math.min(Math.max(r, B), hmin), zk = 1 - 1 / o.zoom;
		const nrm = [0, 0], nT = [0, 0];

		// --- mapa załamania: R, G = dokąd sięga promień
		const qm = Math.min(2, Math.sqrt(6e4 / (w * h)));
		const W = Math.max(2, Math.round(w * qm)), H = Math.max(2, Math.round(h * qm));
		const vx = new Float32Array(W * H), vy = new Float32Array(W * H);
		let vmax = 0.5;
		for (let y = 0; y < H; y++) {
			const py = (y + 0.5) * h / H - hy;
			for (let x = 0; x < W; x++) {
				const px = (x + 0.5) * w / W - hx, i = y * W + x;
				const D = -box(px, py, hx, hy, r, nT);
				const t = D <= 0 ? 0 : D >= B ? 1 : D / B;
				let sx = -px * zk, sy = -py * zk;
				if (t < 1) { box(px, py, hx, hy, rO, nrm); const f = t * 512, k0 = f | 0, rim = lut[k0] + (lut[k0 + 1] - lut[k0]) * (f - k0); sx -= nrm[0] * rim; sy -= nrm[1] * rim; }
				vx[i] = sx; vy[i] = sy;
				const ax = Math.abs(sx), ay = Math.abs(sy); if (ax > vmax) vmax = ax; if (ay > vmax) vmax = ay;
			}
		}
		const S = 2 * vmax; // feDisplacementMap: przesunięcie = scale × (kanał − 0,5)
		const cm = document.createElement('canvas'); cm.width = W; cm.height = H;
		const mctx = cm.getContext('2d'), mimg = mctx.createImageData(W, H), md = mimg.data;
		for (let i = 0, j = 0; i < W * H; i++, j += 4) { md[j] = 127.5 + vx[i] / S * 255; md[j + 1] = 127.5 + vy[i] / S * 255; md[j + 2] = 128; md[j + 3] = 255; }
		mctx.putImageData(mimg, 0, 0);

		// --- światło krawędzi (w pikselach ekranu, z nadpróbkowaniem): cienka linia + poświata od strony światła, ciemna linia naprzeciw
		const ql = Math.min(DPR * SS, Math.sqrt(7.5e5 / (w * h)));
		const LW = Math.max(2, Math.round(w * ql)), LH = Math.max(2, Math.round(h * ql));
		const cl = document.createElement('canvas'); cl.width = LW; cl.height = LH;
		const lctx = cl.getContext('2d'), limg = lctx.createImageData(LW, LH), ld = limg.data;
		const Lx = -Math.SQRT1_2, Ly = -Math.SQRT1_2; // światło z lewego górnego rogu
		const rw = Math.max(0.3 * kd, 1), glow = 0.55 * B * kd, far = 5 * glow, farCss = far / kd + 1;
		for (let y = 0; y < LH; y++) {
			const py = (y + 0.5) * h / LH - hy, ey = hy - Math.abs(py);
			for (let x = 0; x < LW; x++) {
				const px = (x + 0.5) * w / LW - hx;
				if (ey > farCss && hx - Math.abs(px) > farCss) continue; // środek tafli: bez światła
				const Dd = -box(px, py, hx, hy, r, nT) * kd;
				if (Dd <= -1 || Dd >= far) continue;
				box(px, py, hx, hy, rO, nrm);
				const facing = nrm[0] * Lx + nrm[1] * Ly, lit = facing > 0 ? Math.pow(facing, 1.6) : 0, back = facing < 0 ? Math.pow(-facing, 2.2) * 0.55 : 0;
				const aa = Math.min(1, Dd + 1), e = Dd / rw;
				const al = Math.min(1, (Math.exp(-e * e) * (0.22 + 0.78 * (lit + back)) + Math.exp(-Dd / glow) * 0.22 * (lit + 0.6 * back)) * aa * o.gain);
				const dz = (Dd - 1.6 * rw) / (0.9 * rw), sh = Math.exp(-dz * dz) * o.shade * aa * (1 - lit);
				const A = 1 - (1 - al) * (1 - sh), c = A > 0 ? al * (1 - sh) / A : 0, j = (y * LW + x) * 4;
				ld[j] = ld[j + 1] = ld[j + 2] = 255 * c; ld[j + 3] = 255 * A;
			}
		}
		lctx.putImageData(limg, 0, 0);
		const res = { map: cm.toDataURL(), light: cl.toDataURL(), S, B };
		if (gcache.size > 40) gcache.clear();
		gcache.set(key, res);
		return res;
	}

	// Łańcuch filtra: lekkie rozmycie → załamanie (jedno użycie mapy) → mgiełka nałożona tylko w środku tafli (przy krawędzi ugięty obraz zostaje ostry).
	function glassFilter(id, w, h, m, o, sigma) {
		const k = window.devicePixelRatio || 1, W = w * k, H = h * k;
		const f = el('filter', { id, x: 0, y: 0, width: W, height: H, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }, svg);
		el('feImage', { href: m.map, x: 0, y: 0, width: W, height: H, preserveAspectRatio: 'none', result: 'map' }, f);
		const frost = sigma * k >= 0.35;
		// w obwódce obraz jest mocno ściśnięty — bez odrobiny rozmycia by się iskrzył
		el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: ((frost ? Math.max(0.8, sigma * o.rimFrost) : 0.6) * k).toFixed(2), edgeMode: 'duplicate', result: 'sh' }, f);
		el('feDisplacementMap', { in: 'sh', in2: 'map', scale: (m.S * k).toFixed(2), xChannelSelector: 'R', yChannelSelector: 'G', result: 'bent' }, f);
		const b = 0.55 * m.B * k; // środek tafli: od połowy obwódki w głąb, z miękkim przejściem
		if (frost && W - 2 * b > 4 && H - 2 * b > 4) {
			el('feGaussianBlur', { in: 'bent', stdDeviation: (sigma * k).toFixed(2), edgeMode: 'duplicate', result: 'fr' }, f);
			el('feFlood', { 'flood-color': '#000', x: b.toFixed(1), y: b.toFixed(1), width: (W - 2 * b).toFixed(1), height: (H - 2 * b).toFixed(1), result: 'core' }, f);
			el('feGaussianBlur', { in: 'core', stdDeviation: (0.2 * m.B * k).toFixed(2), result: 'mix' }, f);
			el('feComposite', { in: 'fr', in2: 'mix', operator: 'in', result: 'frm' }, f);
			const mg = el('feMerge', {}, f);
			el('feMergeNode', { in: 'bent' }, mg); el('feMergeNode', { in: 'frm' }, mg);
		}
		return `url(#${id}) saturate(${o.sat}) brightness(calc((${o.bri} + ${(1 - o.bri).toFixed(2)} * var(--glt, 0)) * var(--gbf, 1)))`;
	}

	function buildGlass(node, o, w, h, rad) {
		// suwak „Załamanie”: 50 = fabryczna grubość, 100 = półtorej, 0 = brak (wtedy szkło w ogóle nie jest budowane)
		const depth = o.depth * (REFR <= 1 ? REFR : 1 + (REFR - 1) / 2);
		const m = glassMaps(w, h, rad, o, depth);
		const base = node.dataset.lg || (node.dataset.lg = 'lg' + (++uid));
		(node._lgIds || []).forEach(x => { const f = document.getElementById(x); f && f.remove(); });
		const id = base + '-' + (node._lgV = (node._lgV || 0) + 1);
		node._lgIds = [id];
		node._lgFull = node._lgFast = glassFilter(id, w, h, m, o, o.frost * FROST);
		node.style.backdropFilter = node._lgFull;
		node.style.setProperty('--lgl', `url("${m.light}")`); // światło krawędzi jako tło tafli (patrz site.css, „Materiał szkło”)
		node.classList.add('lg-on');
		built.add(node);
	}
	// wygląd jak w Rusty Files: okno (obwódka do 44 px, grubość 1,6), mała „soczewka” (obwódka do 10 px, lekkie powiększenie, prawie bez mgiełki)
	const G = { glass: true, rimMax: 44, rimFrac: 0.421, depth: 1.6, zoom: 1, rimFrost: 0.12, sat: 1.8, gain: 0.25, shade: 0.03 };
	const GLASS = {
		win: Object.assign({}, G, { frost: 8, bri: 0.6 }),                 // okno moda
		panel: Object.assign({}, G, { frost: 7, bri: 0.68 }),              // okienko „Wygląd”
		bar: Object.assign({}, G, { frost: 5, bri: 0.86 }),                // pasek nawigacji
		lens: { glass: true, rimMax: 10, rimFrac: 0.45, small: 0.12, depth: 0.9, zoom: 1.04, rimFrost: 0.3, frost: 2.5, sat: 1.6, bri: 0.9, gain: 0.6, shade: 0.06 },
	};

	const SEL = '.nav, .chip.lens, .lb-nav, .lb-close, .sheet-close, .sheet-nav, .wip-nav, .look-panel, .sheet-panel';
	const targets = () => [...document.querySelectorAll(SEL)];
	const presetOf = n => {
		const c = n.classList;
		if (MAT === 'akryl') return c.contains('sheet-panel') ? null : c.contains('nav') ? PRESETS.nav : c.contains('look-panel') ? PRESETS.panel : c.contains('chip') ? PRESETS.chip : PRESETS.btn;
		return c.contains('sheet-panel') ? GLASS.win : c.contains('nav') ? GLASS.bar : c.contains('look-panel') ? GLASS.panel : GLASS.lens;
	};
	// klasa na <html>: style CSS materiału „szkło” działają tylko wtedy, gdy soczewki naprawdę pracują
	const flag = () => root.classList.toggle('lg-glass', MAT === 'szklo' && REFR > 0);
	flag();

	const idle = window.requestIdleCallback || (fn => setTimeout(fn, 60));
	const done = new WeakMap();
	const io = new IntersectionObserver(es => es.forEach(e => {
		if (!e.isIntersecting) return;
		const n = e.target, key = n.offsetWidth + 'x' + n.offsetHeight;
		if (done.get(n) === key) return;
		idle(() => { if (REFR > 0) build(n, presetOf(n)); done.set(n, key); });
	}), { rootMargin: '400px 0px' });
	const seen = new WeakSet();
	// okno moda zmienia wysokość po wczytaniu treści — soczewka musi pasować do nowego rozmiaru
	const ro = new ResizeObserver(es => es.forEach(e => {
		const n = e.target;
		if (!done.has(n) || REFR <= 0) return; // jeszcze nieobsłużona (zrobi to obserwator widoczności) albo soczewki wyłączone
		clearTimeout(n._lgRT);
		n._lgRT = setTimeout(() => { const key = n.offsetWidth + 'x' + n.offsetHeight; if (done.get(n) !== key && n.offsetWidth) { build(n, presetOf(n)); done.set(n, key); } }, 140);
	}));
	const scan = () => targets().forEach(n => { if (!seen.has(n)) { seen.add(n); io.observe(n); ro.observe(n); } });
	idle(scan);
	// elementy tworzone później (podgląd moda, okienko ustawień) dołączają po pierwszym kliknięciu, które je otwiera
	addEventListener('click', () => setTimeout(scan, 120), { passive: true });
	let t;
	addEventListener('resize', () => {
		clearTimeout(t);
		t = setTimeout(() => targets().forEach(n => { done.delete(n); io.unobserve(n); io.observe(n); }), 300);
	});
	// suwak „Załamanie” zmieniony w okienku „Wygląd” (także w innej karcie) → przebuduj soczewki; 0 = wróć do samego szkła z CSS
	function strip(n) { (n._lgIds || []).forEach(x => { const f = document.getElementById(x); f && f.remove(); }); n._lgIds = []; n.style.backdropFilter = ''; n.style.removeProperty('--lgl'); n.classList.remove('lg-on'); built.delete(n); }
	let rT;
	addEventListener('dodo-look', () => {
		const v = refr(), m = matNow(), fr = frostNow();
		if (v === REFR && m === MAT && (fr === FROST || m === 'akryl')) { FROST = fr; return; }
		REFR = v; MAT = m; FROST = fr;
		flag();
		clearTimeout(rT);
		rT = setTimeout(() => {
			if (REFR <= 0) { [...built].forEach(strip); return; }
			// tafle już raz obsłużone przebudowujemy od razu; pozostałe i tak czekają w obserwatorze na pojawienie się na ekranie
			targets().forEach(n => { if (done.has(n)) build(n, presetOf(n)); });
			scan();
		}, 70);
	});
	document.documentElement.classList.add('lg-refract');
})();
