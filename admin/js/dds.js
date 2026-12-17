/* Odczyt plików .dds z modów FS25 w przeglądarce (ikony sklepu): BC7, BC1 (DXT1), BC3 (DXT5) i nieskompresowane RGBA/BGRA.
   Zwraca { width, height, data: Uint8ClampedArray RGBA } dla największego poziomu (mip 0). Bez zależności. */

const P2 = [0xcccc, 0x8888, 0xeeee, 0xecc8, 0xc880, 0xfeec, 0xfec8, 0xec80, 0xc800, 0xffec, 0xfe80, 0xe800, 0xffe8, 0xff00, 0xfff0, 0xf000, 0xf710, 0x008e, 0x7100, 0x08ce, 0x008c, 0x7310, 0x3100, 0x8cce, 0x088c, 0x3110, 0x6666, 0x366c, 0x17e8, 0x0ff0, 0x718e, 0x399c,
	0xaaaa, 0xf0f0, 0x5a5a, 0x33cc, 0x3c3c, 0x55aa, 0x9696, 0xa55a, 0x73ce, 0x13c8, 0x324c, 0x3bdc, 0x6996, 0xc33c, 0x9966, 0x0660, 0x0272, 0x04e4, 0x4e40, 0x2720, 0xc936, 0x936c, 0x39c6, 0x639c, 0x9336, 0x9cc6, 0x817e, 0xe718, 0xccf0, 0x0fcc, 0x7744, 0xee22];
const P3 = [0xaa685050, 0x6a5a5040, 0x5a5a4200, 0x5450a0a8, 0xa5a50000, 0xa0a05050, 0x5555a0a0, 0x5a5a5050, 0xaa550000, 0xaa555500, 0xaaaa5500, 0x90909090, 0x94949494, 0xa4a4a4a4, 0xa9a59450, 0x2a0a4250,
	0xa5945040, 0x0a425054, 0xa5a5a500, 0x55a0a0a0, 0xa8a85454, 0x6a6a4040, 0xa4a45000, 0x1a1a0500, 0x0050a4a4, 0xaaa59090, 0x14696914, 0x69691400, 0xa08585a0, 0xaa821414, 0x50a4a450, 0x6a5a0200,
	0xa9a58000, 0x5090a0a8, 0xa8a09050, 0x24242424, 0x00aa5500, 0x24924924, 0x24499224, 0x50a50a50, 0x500aa550, 0xaaaa4444, 0x66660000, 0xa5a0a5a0, 0x50a050a0, 0x69286928, 0x44aaaa44, 0x66666600,
	0xaa444444, 0x54a854a8, 0x95809580, 0x96969600, 0xa85454a8, 0x80959580, 0xaa141414, 0x96960000, 0xaaaa1414, 0xa05050a0, 0xa0a5a5a0, 0x96000000, 0x40804080, 0xa9a8a9a8, 0xaaaaaa44, 0x2a4a5254];
const A2 = [15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 2, 8, 2, 2, 8, 8, 15, 2, 8, 2, 2, 8, 8, 2, 2, 15, 15, 6, 8, 2, 8, 15, 15, 2, 8, 2, 2, 2, 15, 15, 6, 6, 2, 6, 8, 15, 15, 2, 2, 15, 15, 15, 15, 15, 2, 2, 15];
const A3a = [3, 3, 15, 15, 8, 3, 15, 15, 8, 8, 6, 6, 6, 5, 3, 3, 3, 3, 8, 15, 3, 3, 6, 10, 5, 8, 8, 6, 8, 5, 15, 15, 8, 15, 3, 5, 6, 10, 8, 15, 15, 3, 15, 5, 15, 15, 15, 15, 3, 15, 5, 5, 5, 8, 5, 10, 5, 10, 8, 13, 15, 12, 3, 3];
const A3b = [15, 8, 8, 3, 15, 15, 3, 8, 15, 15, 15, 15, 15, 15, 15, 8, 15, 8, 15, 3, 15, 8, 15, 8, 3, 15, 6, 10, 15, 15, 10, 8, 15, 3, 15, 10, 10, 8, 9, 10, 6, 15, 8, 15, 3, 6, 6, 8, 15, 3, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 3, 15, 15, 8];
const W = { 2: [0, 21, 43, 64], 3: [0, 9, 18, 27, 37, 46, 55, 64], 4: [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64] };
// NS, PB, RB, ISB, CB, AB, EPB, SPB, IB, IB2
const MODES = [[3, 4, 0, 0, 4, 0, 1, 0, 3, 0], [2, 6, 0, 0, 6, 0, 0, 1, 3, 0], [3, 6, 0, 0, 5, 0, 0, 0, 2, 0], [2, 6, 0, 0, 7, 0, 1, 0, 2, 0], [1, 0, 2, 1, 5, 6, 0, 0, 2, 3], [1, 0, 2, 0, 7, 8, 0, 0, 2, 2], [1, 0, 0, 0, 7, 7, 1, 0, 4, 0], [2, 6, 0, 0, 5, 5, 1, 0, 2, 0]];

function bc7Block(src, off, out, ox, oy, W8) {
	let pos = 0;
	const bit = () => { const b = (src[off + (pos >> 3)] >> (pos & 7)) & 1; pos++; return b; };
	const bits = n => { let v = 0; for (let i = 0; i < n; i++) v |= bit() << i; return v; };
	let mode = 0; while (mode < 8 && !bit()) mode++;
	const put = (i, r, g, b, a) => { const p = ((oy + (i >> 2)) * W8 + ox + (i & 3)) * 4; if (p >= 0 && out.length > p + 3 && ox + (i & 3) < W8) { out[p] = r; out[p + 1] = g; out[p + 2] = b; out[p + 3] = a; } };
	if (mode === 8) { for (let i = 0; i < 16; i++) put(i, 0, 0, 0, 0); return; }
	const [NS, PB, RB, ISB, CB, AB, EPB, SPB, IB, IB2] = MODES[mode];
	const part = bits(PB), rot = bits(RB), isb = bits(ISB);
	const ep = []; // [endpoint][channel]
	for (let i = 0; i < NS * 2; i++) ep.push([0, 0, 0, 255]);
	for (let c = 0; c < 3; c++) for (let i = 0; i < NS * 2; i++) ep[i][c] = bits(CB);
	if (AB) for (let i = 0; i < NS * 2; i++) ep[i][3] = bits(AB);
	const pb = [];
	if (EPB) for (let i = 0; i < NS * 2; i++) pb.push(bit());
	if (SPB) for (let s = 0; s < NS; s++) { const b = bit(); pb.push(b, b); }
	const expand = (v, n) => { v <<= 8 - n; return v | (v >> n); };
	for (let i = 0; i < NS * 2; i++) {
		for (let c = 0; c < 4; c++) {
			if (c === 3 && !AB) { ep[i][3] = 255; continue; }
			const n = c === 3 ? AB : CB;
			if (pb.length) ep[i][c] = expand((ep[i][c] << 1) | pb[i], n + 1);
			else ep[i][c] = expand(ep[i][c], n);
		}
	}
	const subset = t => NS === 1 ? 0 : NS === 2 ? (P2[part] >> t) & 1 : (P3[part] >>> (t * 2)) & 3;
	const anchor = t => t === 0 || (NS === 2 && t === A2[part]) || (NS === 3 && (t === A3a[part] || t === A3b[part]));
	const idx = new Array(16), idx2 = new Array(16);
	for (let t = 0; t < 16; t++) idx[t] = bits(anchor(t) ? IB - 1 : IB);
	if (IB2) for (let t = 0; t < 16; t++) idx2[t] = bits(t === 0 ? IB2 - 1 : IB2);
	const lerp = (a, b, w) => ((64 - w) * a + w * b + 32) >> 6;
	for (let t = 0; t < 16; t++) {
		const s = subset(t), e0 = ep[s * 2], e1 = ep[s * 2 + 1];
		let ci = idx[t], ai = idx[t], cb = IB, abits = IB;
		if (IB2) { if (isb) { ci = idx2[t]; cb = IB2; ai = idx[t]; abits = IB; } else { ci = idx[t]; cb = IB; ai = idx2[t]; abits = IB2; } }
		const wc = W[cb][ci], wa = W[abits][ai];
		let r = lerp(e0[0], e1[0], wc), g = lerp(e0[1], e1[1], wc), b = lerp(e0[2], e1[2], wc), a = lerp(e0[3], e1[3], wa);
		if (rot === 1) [a, r] = [r, a]; else if (rot === 2) [a, g] = [g, a]; else if (rot === 3) [a, b] = [b, a];
		put(t, r, g, b, a);
	}
}

function bc1Colors(src, off, alpha1) {
	const c0 = src[off] | (src[off + 1] << 8), c1 = src[off + 2] | (src[off + 3] << 8);
	const rgb = c => [((c >> 11) & 31) * 255 / 31 | 0, ((c >> 5) & 63) * 255 / 63 | 0, (c & 31) * 255 / 31 | 0];
	const a = rgb(c0), b = rgb(c1);
	const cols = [[...a, 255], [...b, 255]];
	if (c0 > c1 || !alpha1) { cols.push([(2 * a[0] + b[0]) / 3 | 0, (2 * a[1] + b[1]) / 3 | 0, (2 * a[2] + b[2]) / 3 | 0, 255], [(a[0] + 2 * b[0]) / 3 | 0, (a[1] + 2 * b[1]) / 3 | 0, (a[2] + 2 * b[2]) / 3 | 0, 255]); }
	else cols.push([(a[0] + b[0]) / 2 | 0, (a[1] + b[1]) / 2 | 0, (a[2] + b[2]) / 2 | 0, 255], [0, 0, 0, 0]);
	const idx = src[off + 4] | (src[off + 5] << 8) | (src[off + 6] << 16) | (src[off + 7] << 24);
	return t => cols[(idx >>> (t * 2)) & 3];
}

export function decodeDDS(buf) {
	const u8 = new Uint8Array(buf), dv = new DataView(buf instanceof ArrayBuffer ? buf : u8.buffer, u8.byteOffset);
	if (dv.getUint32(0, true) !== 0x20534444) throw new Error('To nie jest plik DDS.');
	const H = dv.getUint32(12, true), Wd = dv.getUint32(16, true);
	const pfFlags = dv.getUint32(80, true), four = String.fromCharCode(u8[84], u8[85], u8[86], u8[87]);
	let off = 128, fmt = '';
	if (four === 'DX10') {
		const dx = dv.getUint32(128, true); off = 148;
		fmt = { 98: 'bc7', 99: 'bc7', 71: 'bc1', 72: 'bc1', 77: 'bc3', 78: 'bc3', 28: 'rgba', 29: 'rgba', 87: 'bgra', 91: 'bgra' }[dx] || '';
		if (!fmt) throw new Error(`Nieobsługiwany format DDS (DXGI ${dx}).`);
	} else if (four === 'DXT1') fmt = 'bc1';
	else if (four === 'DXT5' || four === 'DXT4') fmt = 'bc3';
	else if (pfFlags & 0x40 && dv.getUint32(88, true) === 32) fmt = dv.getUint32(92, true) === 0xff ? 'rgba' : 'bgra';
	else throw new Error(`Nieobsługiwany format DDS (${four.replace(/\0/g, '') || 'brak'}).`);
	const data = new Uint8ClampedArray(Wd * H * 4);
	if (fmt === 'rgba' || fmt === 'bgra') {
		for (let i = 0; i < Wd * H; i++) { const p = off + i * 4; data[i * 4] = u8[p + (fmt === 'bgra' ? 2 : 0)]; data[i * 4 + 1] = u8[p + 1]; data[i * 4 + 2] = u8[p + (fmt === 'bgra' ? 0 : 2)]; data[i * 4 + 3] = u8[p + 3]; }
		return { width: Wd, height: H, data };
	}
	const bw = Math.ceil(Wd / 4), bh = Math.ceil(H / 4), bs = fmt === 'bc1' ? 8 : 16;
	for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
		const o = off + (by * bw + bx) * bs;
		if (fmt === 'bc7') { bc7Block(u8, o, data, bx * 4, by * 4, Wd); continue; }
		const col = bc1Colors(u8, fmt === 'bc3' ? o + 8 : o, fmt === 'bc1');
		let alpha = null;
		if (fmt === 'bc3') {
			const a0 = u8[o], a1 = u8[o + 1], av = [a0, a1];
			if (a0 > a1) for (let i = 1; i < 7; i++) av.push(((7 - i) * a0 + i * a1) / 7 | 0); else { for (let i = 1; i < 5; i++) av.push(((5 - i) * a0 + i * a1) / 5 | 0); av.push(0, 255); }
			let bitsLo = u8[o + 2] | (u8[o + 3] << 8) | (u8[o + 4] << 16), bitsHi = u8[o + 5] | (u8[o + 6] << 8) | (u8[o + 7] << 16);
			alpha = t => av[t < 8 ? (bitsLo >> (t * 3)) & 7 : (bitsHi >> ((t - 8) * 3)) & 7];
		}
		for (let t = 0; t < 16; t++) {
			const x = bx * 4 + (t & 3), y = by * 4 + (t >> 2); if (x >= Wd || y >= H) continue;
			const c = col(t), p = (y * Wd + x) * 4;
			data[p] = c[0]; data[p + 1] = c[1]; data[p + 2] = c[2]; data[p + 3] = alpha ? alpha(t) : c[3];
		}
	}
	return { width: Wd, height: H, data };
}
