/* JS is on: enable entrance animations (content stays visible without JS) */
document.documentElement.classList.add('js');

/* Tryb jasny / ciemny — cała strona. Domyślnie wg ustawienia przeglądarki lub systemu (prefers-color-scheme) i zmienia się razem z nim;
   po użyciu przełącznika w pasku wybór gościa jest zapisany w jego przeglądarce (localStorage 'dodo-mode': light | dark).
   Ustawiane tutaj, przed stylami, żeby strona nie mignęła złym trybem. */
(function () {
	var root = document.documentElement, KEY = 'dodo-mode', mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
	function saved() { try { var v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : null; } catch (e) { return null; } }
	function current() { return saved() || (mq && mq.matches ? 'light' : 'dark'); }
	function apply() {
		var m = current();
		root.dataset.mode = m;
		var t = document.querySelector('meta[name="theme-color"]');
		if (t) t.setAttribute('content', m === 'light' ? '#eef0f6' : '#05060a');
		try { window.dispatchEvent(new Event('dodo-mode')); } catch (e) { }
	}
	function set(v) { try { if (v === 'light' || v === 'dark') localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) { } apply(); }
	window.dodoMode = { get: current, saved: saved, set: set }; // set(null) = znów wg przeglądarki
	apply();
	if (mq) { if (mq.addEventListener) mq.addEventListener('change', apply); else if (mq.addListener) mq.addListener(apply); }
	window.addEventListener('storage', function (e) { if (e.key === KEY) apply(); });
})();

/* Cienkie krawędzie szkła: dokładnie 1 piksel ekranu także przy skalowaniu 110/125/150% (inaczej „1px” wypada między pikselami i krawędź się strzępi). */
(function () {
	var root = document.documentElement;
	function hair() { var d = window.devicePixelRatio || 1, px = Math.max(1, Math.round(d)) / d; if (Math.abs(px - 1) > .01) root.style.setProperty('--hair', px.toFixed(4) + 'px'); else root.style.removeProperty('--hair'); }
	hair(); window.addEventListener('resize', hair);
})();

/* Wygląd strony (motyw, własne kolory, poświata, animacje) — wybór gościa zapisany w jego przeglądarce, wspólny dla strony firmowej i modderskiej.
   Wczytywany tutaj, przed stylami, żeby strona nie mignęła domyślnymi kolorami. Motyw startowy z panelu (data-look) ma tylko część modderska. */
(function () {
	var root = document.documentElement;
	var KEY = 'dodo-mods-look', THEMES = ['aurora', 'farma', 'zachod', 'ocean', 'karmazyn', 'korupcja', 'czern', 'custom'];
	// motyw startowy ustawiony w panelu strony (html[data-look]); czytany na bieżąco, bo panel administratora poznaje go dopiero po wczytaniu ustawień
	function def() { return THEMES.indexOf(root.dataset.look) > 0 && root.dataset.look !== 'custom' ? root.dataset.look : 'aurora'; }
	var VARS = ['--accent', '--acc', '--accent-2', '--acc2', '--au1', '--au2', '--au3'];
	var GLASS = ['--gt', '--gso', '--gov', '--gbf'];
	// suwak 0–100, środek (50) = ustawienie fabryczne
	function lvl(v) { return typeof v === 'number' && v >= 0 && v <= 100 ? v : 50; }
	function rgb(hex) { var m = /^#([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return null; var n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
	function dim(c, k) { return c.map(function (v) { return Math.round(v * k); }).join(', '); }
	function read() { try { var s = JSON.parse(localStorage.getItem(KEY)); return s && typeof s === 'object' ? s : {}; } catch (e) { return {}; } }
	function save(s) { try { Object.keys(s).length ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch (e) { } }
	function flag(name, on) { if (on) root.dataset[name] = 'off'; else delete root.dataset[name]; }
	function apply(s) {
		s = s || {};
		var st = root.style, DEF = def(), theme = THEMES.indexOf(s.theme) >= 0 ? s.theme : DEF;
		VARS.forEach(function (v) { st.removeProperty(v); });
		var a = rgb(s.a), b = rgb(s.b);
		if (theme === 'custom' && !a) theme = DEF;
		if (theme !== 'aurora') root.dataset.theme = theme; else delete root.dataset.theme;
		if (theme === 'custom') {
			b = b || a;
			st.setProperty('--accent', s.a); st.setProperty('--acc', a.join(', '));
			st.setProperty('--accent-2', rgb(s.b) ? s.b : s.a); st.setProperty('--acc2', b.join(', '));
			// poświata tła: te same barwy, przyciemnione, żeby tekst zostawał czytelny
			st.setProperty('--au1', dim(a, .72)); st.setProperty('--au2', dim(b, .72));
			st.setProperty('--au3', dim(a.map(function (v, i) { return (v + b[i]) / 2; }), .6));
		}
		// szkło: przezroczystość (gt) i jasność (gb) to zmienne CSS; załamanie (gr) czyta assets/glass.js
		GLASS.forEach(function (v) { st.removeProperty(v); });
		var t = lvl(s.gt), l = lvl(s.gb);
		// tryb jasny: tekst jest ciemny, więc suwak „Jasność” przyciemnia taflę tylko lekko (inaczej ciemny tekst znikałby na ciemnym szkle)
		if (root.dataset.mode === 'light' && l < 50) l = 50 - (50 - l) * .3;
		if (t > 50) st.setProperty('--gt', (1 - (t - 50) / 50 * .88).toFixed(3));
		if (t < 50) st.setProperty('--gso', ((50 - t) / 50 * .86).toFixed(3));
		if (l > 50) st.setProperty('--gov', 'rgba(255, 255, 255, ' + ((l - 50) / 50 * .13).toFixed(3) + ')');
		if (l < 50) st.setProperty('--gov', 'rgba(0, 0, 0, ' + ((50 - l) / 50 * .5).toFixed(3) + ')');
		if (l !== 50) st.setProperty('--gbf', (1 + (l - 50) / 50 * .5).toFixed(3));
		if (lvl(s.gr) !== 50) root.dataset.refract = String(lvl(s.gr)); else delete root.dataset.refract;
		if (t !== 50) root.dataset.clear = String(t); else delete root.dataset.clear; // w materiale „szkło” steruje też mgiełką (assets/glass.js)
		if (s.mat === 'akryl') root.dataset.mat = 'akryl'; else delete root.dataset.mat; // materiał: szkło (domyślny) albo akryl
		try { window.dispatchEvent(new Event('dodo-look')); } catch (e) { }
		flag('glow', s.glow === 0); flag('motion', s.motion === 0);
		if (s.dense === 1) root.dataset.dense = 'on'; else delete root.dataset.dense;
	}
	window.dodoLook = { themes: THEMES, def: def(), read: read, save: save, apply: apply };
	window.addEventListener('storage', function (e) { if (e.key === KEY) apply(read()); }); // motyw zmieniony w innej karcie (np. na stronie przy otwartym panelu)
	apply(read());
	window.addEventListener('dodo-mode', function () { apply(read()); }); // zmiana trybu jasny/ciemny przelicza suwaki szkła
})();
