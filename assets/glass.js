/* Liquid Glass refraction — web port of GlassPainter._lens/_refract from the FS25 App
   (inspired by HyperGlass in Rusty Files): the backdrop is bent near each panel's rounded edge
   using a signed-distance lens map, with slight chromatic aberration.
   Runs only in Chromium browsers (backdrop-filter with SVG filters); elsewhere the CSS frosted glass stays. */
(() => {
	'use strict';
	const brands = (navigator.userAgentData && navigator.userAgentData.brands) || [];
	const chromium = brands.some(b => /Chromium|Google Chrome|Microsoft Edge|Opera/.test(b.brand));
	if (!chromium || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
	if (!matchMedia('(pointer: fine)').matches || (navigator.hardwareConcurrency || 8) < 4) return; // telefony: zostaje lekkie matowe szkło z CSS

	const NS = 'http://www.w3.org/2000/svg';
	const svg = document.createElementNS(NS, 'svg');
	svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
	svg.setAttribute('aria-hidden', 'true');
	svg.style.position = 'absolute';
	document.body.appendChild(svg);

	const cache = new Map();
	let uid = 0;

	// Lens map: R/G = displacement direction (128 = none), strongest at the rounded edge, smooth fade inwards.
	function lensMap(w, h, rad) {
		const key = w + 'x' + h + 'r' + rad;
		if (cache.has(key)) return cache.get(key);
		const S = 0.5, W = Math.max(4, Math.round(w * S)), H = Math.max(4, Math.round(h * S));
		const r = Math.min(rad * S, W / 2, H / 2);
		const c = document.createElement('canvas'); c.width = W; c.height = H;
		const ctx = c.getContext('2d'), img = ctx.createImageData(W, H), d = img.data;
		const cx = (W - 1) / 2, cy = (H - 1) / 2, hx = W / 2 - r, hy = H / 2 - r;
		const bez = Math.max(4, Math.min(22, Math.min(W, H) * 0.18));
		for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
			const sx = Math.sign(x - cx) || 1, sy = Math.sign(y - cy) || 1;
			const qx = Math.abs(x - cx) - hx, qy = Math.abs(y - cy) - hy;
			const ox = Math.max(qx, 0), oy = Math.max(qy, 0), out = Math.hypot(ox, oy);
			const sdf = out + Math.min(Math.max(qx, qy), 0) - r;
			let nx, ny;
			if (qx > 0 && qy > 0) { nx = ox / (out || 1) * sx; ny = oy / (out || 1) * sy; }
			else if (qx > qy) { nx = sx; ny = 0; } else { nx = 0; ny = sy; }
			let t = Math.min(1, Math.max(0, 1 - (-sdf) / bez));
			const mag = t * t * (3 - 2 * t);
			const i = (y * W + x) * 4;
			d[i] = 128 - nx * mag * 127;
			d[i + 1] = 128 - ny * mag * 127;
			d[i + 2] = 128; d[i + 3] = 255;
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

	function build(node, strength) {
		const w = node.offsetWidth, h = node.offsetHeight;
		if (w < 24 || h < 24 || w * h > 2.2e6) return;
		const rad = parseFloat(getComputedStyle(node).borderTopLeftRadius) || 14;
		const id = node.dataset.lg || ('lg' + (++uid));
		node.dataset.lg = id;
		let f = document.getElementById(id);
		if (f) f.remove();
		f = el('filter', { id, x: '0', y: '0', width: w, height: h, filterUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }, svg);
		el('feImage', { href: lensMap(w, h, rad), x: 0, y: 0, width: w, height: h, preserveAspectRatio: 'none', result: 'map' }, f);
		const ch = [['1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0', 1], ['0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0', 0.9], ['0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0', 0.8]];
		ch.forEach(([m, k], i) => {
			el('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: (strength * k).toFixed(1), xChannelSelector: 'R', yChannelSelector: 'G', result: 'd' + i }, f);
			el('feColorMatrix', { in: 'd' + i, type: 'matrix', values: m, result: 'c' + i }, f);
		});
		el('feComposite', { in: 'c0', in2: 'c1', operator: 'arithmetic', k2: 1, k3: 1, result: 'rg' }, f);
		el('feComposite', { in: 'rg', in2: 'c2', operator: 'arithmetic', k2: 1, k3: 1 }, f);
		const bf = `url(#${id}) blur(14px) saturate(125%) brightness(.86)`;
		node.style.backdropFilter = bf;
	}

	const targets = () => [...document.querySelectorAll('.nav, .glass.card, .glass.stat, .collab, .cta, .filters, .contact-info, form.glass, .step, .quote, .eyebrow.glass')];
	const strengthOf = n => n.classList.contains('nav') ? 26 : n.classList.contains('eyebrow') ? 10 : 34;
	const idle = window.requestIdleCallback || (fn => setTimeout(fn, 60));
	const done = new WeakMap();
	const io = new IntersectionObserver(es => es.forEach(e => {
		if (!e.isIntersecting) return;
		const n = e.target, key = n.offsetWidth + 'x' + n.offsetHeight;
		if (done.get(n) === key) return;
		idle(() => { build(n, strengthOf(n)); done.set(n, key); });
	}), { rootMargin: '300px 0px' });
	idle(() => targets().forEach(n => io.observe(n)));
	let t;
	addEventListener('resize', () => {
		clearTimeout(t);
		t = setTimeout(() => targets().forEach(n => { io.unobserve(n); io.observe(n); }), 300);
	});
	document.documentElement.classList.add('lg-refract');
})();
