/* Liquid Glass — refrakcja i odbicia w wysokiej rozdzielczości.
   Rozwinięcie GlassPainter z FS25 App (inspirowanego HyperGlass z Rusty Files):
   - mapa soczewki liczona w rozdzielczości ekranu (devicePixelRatio), bez rozciągania — ostre załamanie,
   - profil krawędzi jak wypukłe szkło (squircle): mocne ugięcie tuż przy krawędzi, płynnie znika do środka,
   - odbicie (specular) liczone z wysokości powierzchni soczewki — świecąca, kierunkowa krawędź,
   - delikatna aberracja chromatyczna (R/G/B lekko różnie załamane).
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
	const cache = new Map();
	let uid = 0;

	// Profil wypukłej krawędzi (squircle): wysokość h(t), t = odległość od krawędzi / szerokość krawędzi.
	const height = t => Math.pow(1 - Math.pow(1 - t, 4), 0.25);

	// Mapa: R/G = kierunek i siła ugięcia (128 = brak), B = wysokość powierzchni (do odbić), A = 255.
	function lensMap(w, h, rad, bezelCss) {
		const key = [w, h, rad, bezelCss, DPR].join('|');
		if (cache.has(key)) return cache.get(key);
		const W = Math.round(w * DPR), H = Math.round(h * DPR);
		const r = Math.min(rad * DPR, W / 2, H / 2), bez = Math.max(2, bezelCss * DPR);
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
				d[i + 2] = Math.round(height(t) * 255);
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
				el('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: (o.strength * kk * k).toFixed(2), xChannelSelector: 'R', yChannelSelector: 'G', result: 'd' + i }, f);
				el('feColorMatrix', { in: 'd' + i, type: 'matrix', values: m, result: 'c' + i }, f);
			});
			el('feComposite', { in: 'c0', in2: 'c1', operator: 'arithmetic', k2: 1, k3: 1, result: 'rg' }, f);
			el('feComposite', { in: 'rg', in2: 'c2', operator: 'arithmetic', k2: 1, k3: 1, result: 'refr' }, f);
		} else {
			el('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: (o.strength * k).toFixed(2), xChannelSelector: 'R', yChannelSelector: 'G', result: 'refr' }, f);
		}
		// odbicie: wysokość powierzchni (kanał B mapy) jako relief oświetlony z lewej-góry
		el('feColorMatrix', { in: 'map', type: 'matrix', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0', result: 'bump' }, f);
		const spec = el('feSpecularLighting', { in: 'bump', surfaceScale: o.relief * k, specularConstant: o.spec, specularExponent: o.shine, 'lighting-color': '#ffffff', result: 'spec' }, f);
		el('feDistantLight', { azimuth: 235, elevation: 32 }, spec);
		el('feComposite', { in: 'refr', in2: 'spec', operator: 'arithmetic', k2: 1, k3: o.specMix }, f);
		return `url(#${id}) blur(${o.blur}px) saturate(${o.sat}%) brightness(${o.bri})`;
	}

	// dwa warianty: pełny (z tęczową aberracją) gdy strona stoi, szybki podczas przewijania
	const built = new Set();
	function build(node, o) {
		const w = node.offsetWidth, h = node.offsetHeight;
		if (w < 16 || h < 16 || w * h * DPR * DPR > 3.5e6) return;
		const rad = parseFloat(getComputedStyle(node).borderTopLeftRadius) || 14;
		const bezel = Math.min(o.bezel, Math.min(w, h) / 2);
		const id = node.dataset.lg || ('lg' + (++uid));
		node.dataset.lg = id;
		node._lgFull = makeFilter(id, node, w, h, rad, bezel, o);
		node._lgFast = makeFilter(id + 'f', node, w, h, rad, bezel, Object.assign({}, o, { ca: 0 }));
		node.style.backdropFilter = scrolling ? node._lgFast : node._lgFull;
		node.classList.add('lg-on');
		built.add(node);
	}
	let scrolling = false, sT;
	addEventListener('scroll', () => {
		if (!scrolling) { scrolling = true; built.forEach(n => { n.style.backdropFilter = n._lgFast; }); }
		clearTimeout(sT);
		sT = setTimeout(() => { scrolling = false; built.forEach(n => { n.style.backdropFilter = n._lgFull; }); }, 220);
	}, { passive: true });

	// przejrzyste szkło: mało rozmycia, żeby było widać ostre załamanie treści pod spodem
	const PRESETS = {
		nav:  { bezel: 24, strength: 46, ca: 0.07, relief: 3.2, spec: 0.95, shine: 28, specMix: 0.34, blur: 1.1, sat: 180, bri: 0.9 },
		chip: { bezel: 13, strength: 26, ca: 0.06, relief: 2.4, spec: 0.85, shine: 24, specMix: 0.3, blur: 1.6, sat: 175, bri: 0.84 },
	};
	// szkło, które leży NA treści (tam załamanie widać): pasek, etykiety na zdjęciach, okrągłe przyciski galerii, okienko „Wygląd”
	PRESETS.btn = { bezel: 12, strength: 24, ca: 0.05, relief: 2.4, spec: 0.85, shine: 24, specMix: 0.3, blur: 2.2, sat: 175, bri: 0.86 };
	PRESETS.panel = { bezel: 22, strength: 40, ca: 0.05, relief: 3, spec: 0.9, shine: 26, specMix: 0.28, blur: 14, sat: 180, bri: 0.62 };
	const SEL = '.nav, .chip.lens, .lb-nav, .lb-close, .sheet-close, .sheet-nav, .wip-nav, .look-panel';
	const targets = () => [...document.querySelectorAll(SEL)];
	const presetOf = n => n.classList.contains('nav') ? PRESETS.nav : n.classList.contains('look-panel') ? PRESETS.panel : n.classList.contains('chip') ? PRESETS.chip : PRESETS.btn;

	const idle = window.requestIdleCallback || (fn => setTimeout(fn, 60));
	const done = new WeakMap();
	const io = new IntersectionObserver(es => es.forEach(e => {
		if (!e.isIntersecting) return;
		const n = e.target, key = n.offsetWidth + 'x' + n.offsetHeight;
		if (done.get(n) === key) return;
		idle(() => { build(n, presetOf(n)); done.set(n, key); });
	}), { rootMargin: '400px 0px' });
	const seen = new WeakSet();
	const scan = () => targets().forEach(n => { if (!seen.has(n)) { seen.add(n); io.observe(n); } });
	idle(scan);
	// elementy tworzone później (podgląd moda, okienko ustawień) dołączają po pierwszym kliknięciu, które je otwiera
	addEventListener('click', () => setTimeout(scan, 120), { passive: true });
	let t;
	addEventListener('resize', () => {
		clearTimeout(t);
		t = setTimeout(() => targets().forEach(n => { done.delete(n); io.unobserve(n); io.observe(n); }), 300);
	});
	document.documentElement.classList.add('lg-refract');
})();
