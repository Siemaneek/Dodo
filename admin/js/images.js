/* Wgrywanie zdjęć: zmniejszanie i lekkie wersje WebP robione w przeglądarce (bez serwera). */
const MAX = 2000;            // najdłuższy bok oryginału
const WIDTHS = [480, 960, 1600];

const slug = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l')
	.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'zdjecie';

function toBlob(canvas, type, q) { return new Promise(res => canvas.toBlob(res, type, q)); }
async function blobToBase64(blob) {
	const buf = new Uint8Array(await blob.arrayBuffer());
	let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
	return btoa(bin);
}
async function hasTransparency(bitmap) { // czy zdjęcie ma przezroczyste tło (np. render) — wtedy PNG, inaczej lżejszy JPG
	const c = draw(bitmap, Math.min(256, bitmap.width), Math.max(1, Math.round(bitmap.height * Math.min(256, bitmap.width) / bitmap.width)));
	const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
	for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
	return false;
}
function draw(bitmap, w, h) {
	const c = document.createElement('canvas'); c.width = w; c.height = h;
	const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(bitmap, 0, 0, w, h);
	return c;
}

/* ---------- znak wodny galerii (ta sama kompozycja co scripts/watermark.py) ---------- */
let WM = null;
async function loadWM() {
	if (WM) return WM;
	const get = async f => { const r = await fetch(`../images/brand/${f}`, { cache: 'force-cache' }); if (!r.ok) throw new Error('Nie udało się wczytać znaku wodnego (' + f + ').'); return createImageBitmap(await r.blob()); };
	const [pattern, dodo, logo] = await Promise.all([get('wm-pattern.webp'), get('wm-dodo.webp'), get('siemanek-logo.png')]);
	return (WM = { pattern, dodo, logo });
}
export async function watermark(canvas) {
	const { pattern, dodo, logo } = await loadWM();
	const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height, L = Math.max(W, H);
	ctx.imageSmoothingQuality = 'high';
	ctx.drawImage(pattern, Math.round((W - L) / 2), Math.round((H - L) / 2), L, L);   // wzór dodoscompany.com
	const d = Math.round(H * .62);
	ctx.drawImage(dodo, Math.round((W - d) / 2), Math.round((H - d) / 2), d, d);        // dodo na środku
	const lw = Math.max(150, Math.round(W * .19)), lh = Math.round(logo.height * lw / logo.width), m = Math.round(W * .022);
	ctx.save();
	ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = lw / 30; ctx.shadowOffsetY = Math.max(2, Math.floor(lw / 50));
	ctx.drawImage(logo, W - lw - m, H - lh - m, lw, lh);                                 // logo Siemanek
	ctx.restore();
	return canvas;
}

/* Zwraca: { path, entry: {w,h,variants}, files: [{path, base64}], preview: dataURL }
   watermark: true → znak wodny wtopiony we wszystkie wersje (zdjęcia galerii) */
export async function processImage(file, { folder = 'images/uploads', watermark: wm = false } = {}) {
	if (!/^image\/(jpeg|png|webp|gif|avif|bmp)$/i.test(file.type)) throw new Error('To nie jest obraz (wybierz plik JPG, PNG lub WebP).');
	if (file.size > 40 * 1024 * 1024) throw new Error('Plik jest za duży (maks. 40 MB).');
	let bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
	const k = Math.min(1, MAX / Math.max(bitmap.width, bitmap.height));
	const W = Math.round(bitmap.width * k), H = Math.round(bitmap.height * k);
	const now = new Date();
	const base = wm ? `images/gallery/${slug(file.name.replace(/\.[^.]+$/, ''))}-${Math.random().toString(36).slice(2, 7)}`
		: `${folder}/${now.getFullYear()}/${slug(file.name.replace(/\.[^.]+$/, ''))}-${Math.random().toString(36).slice(2, 7)}`;
	if (wm) { // najpierw zmniejszenie, potem znak — wszystkie wersje powstają z oznaczonego obrazu
		const c = await watermark(draw(bitmap, W, H));
		bitmap.close && bitmap.close();
		bitmap = await createImageBitmap(c);
	}
	const files = [];
	// oryginał (do podglądu w powiększeniu i udostępniania)
	const hasAlpha = /png|webp|gif/i.test(file.type) && !(wm && !(await hasTransparency(bitmap)));
	const mainType = hasAlpha ? 'image/png' : 'image/jpeg';
	const main = await toBlob(draw(bitmap, W, H), mainType, 0.88);
	const path = `${base}.${hasAlpha ? 'png' : 'jpg'}`;
	files.push({ path, base64: await blobToBase64(main) });
	// lekkie wersje WebP
	const variants = [];
	for (const w of WIDTHS) {
		if (w > W && variants.length) break;
		const ww = Math.min(w, W), hh = Math.round(H * ww / W);
		const blob = await toBlob(draw(bitmap, ww, hh), 'image/webp', 0.82);
		const p = `${base}-${ww}.webp`;
		files.push({ path: p, base64: await blobToBase64(blob) });
		variants.push([ww, p]);
	}
	const prev = draw(bitmap, Math.min(W, 640), Math.round(H * Math.min(W, 640) / W));
	const preview = prev.toDataURL('image/jpeg', 0.8);
	bitmap.close && bitmap.close();
	return { path, entry: { w: W, h: H, variants, ...(wm ? { wm: 1 } : {}) }, files, preview, bytes: files.reduce((a, f) => a + f.base64.length * 0.75, 0) };
}
