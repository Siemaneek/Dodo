/* Opis sekcji panelu: co da się edytować, jak nazywają się pola i jakie mają podpowiedzi.
   Typy pól: text, area, i18n (PL+EN), i18nArea, i18nTitle, number, date, url, image, select, check, i18nList, list, modCategory, icon, color */

export const ICON_CHOICES = [['person', 'Osoba'], 
	['bolt', 'Błyskawica (automatyzacja)'], ['play', 'Odtwarzacz (video)'], ['globe', 'Glob (strony WWW)'], ['cart', 'Koszyk (sklep)'],
	['code', 'Kod (programowanie)'], ['tractor', 'Ciągnik'], ['cube', 'Kostka (3D)'], ['pen', 'Pióro (grafika)'], ['camera', 'Aparat (foto)'],
	['car', 'Samochód'], ['spark', 'Iskra (ogólne)'], ['users', 'Ludzie (zespół)'], ['map', 'Mapa'], ['mail', 'Koperta'],
];
export const COLOR_CHOICES = [['blue', 'Niebieski'], ['violet', 'Fioletowy'], ['pink', 'Różowy'], ['orange', 'Pomarańczowy'], ['green', 'Zielony'], ['teal', 'Turkusowy']];
export const BADGES = [['', 'Brak'], ['new', '🟢 Nowość'], ['upd', '🔵 Aktualizacja']];
// mody współtwórców: puste = bot sam ocenia po datach z KingMods (nowy mod / nowa wersja w ostatnich 30 dniach)
export const PARTNER_BADGES = [['', 'Automatycznie (wg dat z KingMods)'], ['new', '🟢 Nowość'], ['upd', '🔵 Aktualizacja'], ['none', 'Bez oznaczenia']];
export const STATUSES = [['new', '🟢 Nowe / wydane'], ['upd', '🔵 Aktualizacja'], ['soon', '🟠 W trakcie prac / wkrótce']];
export const MOD_CATEGORIES = [
	{ pl: 'Małe ciągniki', en: 'Small tractors', filter: 'tractor' },
	{ pl: 'Średnie ciągniki', en: 'Medium tractors', filter: 'tractor' },
	{ pl: 'Duże ciągniki', en: 'Large tractors', filter: 'tractor' },
	{ pl: 'Małe i średnie ciągniki', en: 'Small & medium tractors', filter: 'tractor' },
	{ pl: 'Kombajny', en: 'Combines', filter: 'tractor' },
	{ pl: 'Maszyny i narzędzia', en: 'Implements', filter: 'tractor' },
	{ pl: 'Przyczepy', en: 'Trailers', filter: 'tractor' },
	{ pl: 'Obciążniki', en: 'Weights', filter: 'tractor' },
	{ pl: 'Skrypty', en: 'Scripts', filter: 'script' },
	{ pl: 'Narzędzia i3D', en: 'i3D tools', filter: 'script' },
	{ pl: 'Mapy', en: 'Maps', filter: 'map' },
	{ pl: 'Budynki', en: 'Buildings', filter: 'map' },
	{ pl: 'Dekoracje', en: 'Decorations', filter: 'map' },
];
export const FILTERS = [['tractor', 'Ciągniki i maszyny'], ['script', 'Skrypty i narzędzia'], ['map', 'Budynki, mapy i dekoracje']];

const today = () => new Date().toISOString().slice(0, 10);
const T = (pl = '', en = '') => ({ pl, en });

/* pozycja moda współtwórcy (sekcja „Mody” → „Mody współtwórców” → „Edytuj”): formularz otwiera się z aktualnymi danymi z KingMods,
   a do pliku strony trafia tylko to, co się od nich różni */
export const PARTNER_MOD_FIELDS = [
	{ k: 'title', t: 'text', label: 'Nazwa moda', hint: 'Widzisz nazwę z KingMods — możesz ją zmienić. Puste pole = wraca nazwa z KingMods.' },
	{ k: 'image', t: 'image', label: 'Miniaturka', hint: 'Teraz: miniaturka z KingMods, chyba że wgrasz własną albo wkleisz inny link. „Usuń zdjęcie” = wraca ta z KingMods.' },
	{ k: '_cat', t: 'modCategory', auto: true, label: 'Kategoria i filtr', hint: '„Automatycznie” = kategoria z KingMods. Własna zastępuje ją u nas: nazwę na karcie, filtr i grupę w katalogu modów.' },
	{ k: 'badge', t: 'select', label: 'Oznaczenie na miniaturce', options: PARTNER_BADGES },
	{ k: 'description', t: 'i18nArea', label: 'Krótki opis na kartach (1–2 zdania)', hint: 'To, co widać pod nazwą moda na listach. Bez własnego opisu jest tu początek pełnego opisu. Puste pole = wraca automatyczny.' },
	{ k: 'pinned', t: 'check', off: true, label: 'Wyróżniony na karcie twórcy', hint: 'Wyróżnione mody są na karcie twórcy zawsze. Resztę miejsc (do 6) wypełniają najnowsze.' },
	{ k: 'visible', t: 'check', label: 'Widoczny na stronie', hint: 'Odznacz, żeby ukryć mod bez usuwania.' },
];

/* ---------------------------------------------------------------- sekcje */
export const SECTIONS = [
	{
		id: 'mods', icon: 'tractor', group: 'Modding FS25', label: 'Mody', path: 'modding.mods', kind: 'list',
		desc: 'Lista modów na stronie „Modding FS25”. Kolejność tutaj = kolejność na stronie (najnowsze na górze).',
		page: 'modding-fs25.html', addLabel: 'Dodaj mod', searchable: true,
		itemTitle: m => m.title || '(bez nazwy)', itemThumb: m => m.image,
		itemMeta: (m, live) => [m.category?.pl, fmtDate(live?.date ? live.date.slice(0, 10) : m.date), `⬇ ${fmtNum(live?.downloads ?? m.downloads)}`, live?.rating != null ? `★ ${live.rating}` : '', live?.version ? `v${live.version}` : '', live ? '🔄 na żywo z KingMods' : '', m.auto ? '✨ dodany automatycznie' : '', m.badge === 'new' ? '🟢 Nowość' : m.badge === 'upd' ? '🔵 Aktualizacja' : '', m.visible === false ? '🙈 ukryty' : ''].filter(Boolean),
		newItem: () => ({ title: '', category: T('Średnie ciągniki', 'Medium tractors'), filter: 'tractor', date: today(), downloads: 0, url: '', image: '', description: T(), badge: 'new', visible: true }),
		sorters: [['date', 'Sortuj od najnowszych', (a, b) => String(b.date).localeCompare(String(a.date))], ['downloads', 'Sortuj wg pobrań', (a, b) => (b.downloads || 0) - (a.downloads || 0)]],
		fields: [
			{ k: 'title', t: 'text', label: 'Nazwa moda', required: true, placeholder: 'np. Ursus 1614', hint: 'Tak jak na KingMods. Nazwa jest ta sama w obu językach.' },
			{ k: 'url', t: 'url', label: 'Link do moda', required: true, placeholder: 'https://www.kingmods.net/en/fs25/mods/…', hint: 'Skopiuj adres strony moda z KingMods (albo ModsFire).' },
			{ k: 'image', t: 'image', label: 'Miniaturka', required: true, kmOptional: true, hint: 'Miniaturka z KingMods zmienia się sama po aktualizacji moda. Żeby na stałe mieć inną, wgraj zdjęcie z komputera.' },
			{ k: 'game', t: 'select', label: 'Wersja gry', options: [['', 'Sama z linku (KingMods) / FS25'], ['fs25', 'Farming Simulator 25'], ['fs22', 'Farming Simulator 22'], ['fs19', 'Farming Simulator 19'], ['fs17', 'Farming Simulator 17'], ['fs15', 'Farming Simulator 15'], ['fs13', 'Farming Simulator 13']], hint: 'Każda odsłona ma na stronie własną listę modów. Lista pojawia się sama, gdy dodasz do niej pierwszy mod.' },
			{ k: '_cat', t: 'modCategory', label: 'Kategoria', hint: 'Decyduje też, pod którym filtrem mod się pokaże.' },
			{ k: 'date', t: 'date', label: 'Data dodania / aktualizacji', required: true, kmOptional: true },
			{ k: 'downloads', t: 'number', label: 'Liczba pobrań', min: 0, hint: 'Dla modów z KingMods uzupełnia się automatycznie (co ok. 30 min) — tak samo ocena, wersja i data. Dla linków spoza KingMods wpisz liczbę startową: kliknięcia „Pobierz” z naszej strony doliczą się same.' },
			{ k: 'badge', t: 'select', label: 'Oznaczenie na miniaturce', options: BADGES },
			{ k: 'description', t: 'i18nArea', label: 'Krótki opis (1–2 zdania)', required: 'pl', kmOptional: true, hint: 'Przy modach z KingMods możesz zostawić puste. Wersja angielska jest opcjonalna — jeśli ją pominiesz, na angielskiej stronie pokaże się polski opis.' },
			{ k: 'visible', t: 'check', label: 'Widoczny na stronie', hint: 'Odznacz, żeby ukryć mod bez usuwania.' },
		],
	},
	{
		id: 'bundles', icon: 'cube', group: 'Modding FS25', label: 'Zestawy modów', path: 'modding.bundles', kind: 'list',
		desc: 'Kilka modów, które tworzą jedną całość (np. Bjornholm: mapa + RCS + dom + budynki + drzewa). Na stronie widać jeden mod główny z dopiskiem „Zestaw · N części”, a pozostałe są w jego środku — dalej mają własne strony i da się je wyszukać.',
		page: 'mody-fs25.html', addLabel: 'Dodaj zestaw', quickHide: true,
		itemTitle: b => b.name || '(bez nazwy)', itemThumb: () => '',
		itemMeta: b => [`${(b.parts || []).length + 1} części`, b.wip ? 'artykuł: ' + b.wip : '', b.visible === false ? '🙈 wyłączony' : ''].filter(Boolean),
		newItem: () => ({ name: '', main: '', parts: [], wip: '', visible: true }),
		fields: [
			{ k: 'name', t: 'text', label: 'Nazwa (tylko w panelu)', required: true, placeholder: 'np. Bjornholm FS15 Remake' },
			{ k: 'main', t: 'url', label: 'Mod główny (link do moda na KingMods)', required: true, placeholder: 'https://www.kingmods.net/en/fs25/mods/86085/…', hint: 'Ten mod pokazuje się na listach i w „Co nowego”. Na jego stronie jest lista wszystkich części.' },
			{ k: 'parts', t: 'list', label: 'Pozostałe części', addLabel: 'Dodaj część', itemTitle: x => (x.url || '').replace(/^.*\/mods\/\d+\//, '') || '(nowa)', newItem: () => ({ url: '' }), fields: [
				{ k: 'url', t: 'url', label: 'Link do moda na KingMods', required: true, placeholder: 'https://www.kingmods.net/en/fs25/mods/…' },
			] },
			{ k: 'wip', t: 'url', page: true, label: 'Artykuł o projekcie (opcjonalnie)', placeholder: 'np. wip-fs25-bjornholm.html', hint: 'Link „Stan prac i plany projektu” na stronie zestawu.' },
			{ k: 'visible', t: 'check', label: 'Zestaw włączony' },
		],
	},
	{
		id: 'projects', icon: 'spark', group: 'Modding FS25', label: 'Najnowsze projekty', path: 'modding.projects', kind: 'list',
		desc: 'Duże wyróżnione kafelki w sekcji „Co nowego na farmie” (np. nowa mapa, paczka, zapowiedź).',
		page: 'modding-fs25.html', addLabel: 'Dodaj projekt',
		itemTitle: p => p.title?.pl || '(bez nazwy)', itemThumb: p => p.image,
		itemMeta: p => [STATUSES.find(s => s[0] === p.status)?.[1], p.tag?.pl, p.visible === false ? '🙈 ukryty' : ''].filter(Boolean),
		newItem: () => ({ status: 'new', tag: T(), title: T(), text: T(), image: '', imageLabel: T(), chip: T(), button: T('Zobacz', 'View'), url: '', primary: true, visible: true }),
		fields: [
			{ k: 'title', t: 'i18n', label: 'Tytuł', required: 'pl', placeholder: 'np. Mapa Bjornholm' },
			{ k: 'status', t: 'select', label: 'Status (kolor oznaczenia)', options: STATUSES },
			{ k: 'tag', t: 'i18n', label: 'Napis nad tytułem', placeholder: 'np. 17.12.2026 · ModsFire', hint: 'Krótka informacja: data, platforma albo „W trakcie prac”.' },
			{ k: 'text', t: 'i18nArea', label: 'Opis', required: 'pl' },
			{ k: 'image', t: 'image', label: 'Zdjęcie', required: true },
			{ k: 'chip', t: 'i18n', label: 'Szklana etykieta na zdjęciu (lewy górny róg)', placeholder: 'np. v2.0.0.0', hint: 'Zostaw puste, żeby nie pokazywać.' },
			{ k: 'imageLabel', t: 'i18n', label: 'Podpis na zdjęciu (lewy dolny róg)', placeholder: 'np. Ursus 1224' },
			{ k: 'url', t: 'url', label: 'Link przycisku', placeholder: 'https://modsfire.com/… albo strona u nas, np. wip-fs25-bjornholm.html', hint: 'Zostaw puste, jeśli nie ma jeszcze gdzie odesłać. Może to być też nasza podstrona (sama nazwa pliku, np. wip-fs25-bjornholm.html) — wtedy przycisk otworzy ją w tej samej karcie.', page: true },
			{ k: 'button', t: 'i18n', label: 'Napis na przycisku', placeholder: 'np. Pobierz z ModsFire' },
			{ k: 'primary', t: 'check', label: 'Przycisk wyróżniony (biały)' },
			{ k: 'visible', t: 'check', label: 'Widoczny na stronie' },
		],
	},
	{
		id: 'wip', icon: 'bolt', group: 'Modding FS25', label: 'W budowie', path: 'modding.wip', kind: 'list', quickHide: true, fixed: true,
		desc: 'Projekty na stronie „W budowie”. Work in progress z Twojego profilu KingMods dochodzą tu same i same się odświeżają. Przełącznik „Widoczny” zdejmuje projekt ze strony, np. gdy mod już wyszedł. Strzałkami ustawisz kolejność.',
		page: 'w-budowie.html', fields: [],
		itemTitle: w => w.name || '(bez nazwy)', itemThumb: w => { const i = (w.images || [])[0], s = typeof i === 'string' ? i : i?.src; return !s || /^https?:/.test(s) ? s || '' : s + '-320.webp'; },
		itemMeta: w => [w.auto ? '✨ z KingMods' : 'opisany ręcznie', w.visible === false ? '🙈 ukryty' : ''].filter(Boolean),
	},
	{
		id: 'gallery', icon: 'camera', group: 'Modding FS25', label: 'Galeria', path: 'modding.gallery', kind: 'list', grid: true,
		desc: 'Zdjęcia galerii. Na stronie „Modding FS25” widać 9 najnowszych, a wszystkie są na podstronie „Galeria”. Kolejność ustala się sama: od najnowszego pliku (data modyfikacji zdjęcia na komputerze).',
		page: 'modding-fs25.html', addLabel: 'Dodaj zdjęcie', multiUpload: true,
		itemTitle: g => g.caption || '(bez podpisu)', itemThumb: g => g.image, itemMeta: g => [g.taken ? fmtDate(g.taken.slice(0, 10)) : 'bez daty pliku'],
		newItem: () => ({ image: '', caption: '' }),
		fields: [
			{ k: 'image', t: 'image', label: 'Zdjęcie', required: true },
			{ k: 'caption', t: 'text', label: 'Podpis', required: true, placeholder: 'np. Ursus 1614', hint: 'Pokazuje się na zdjęciu i w powiększeniu.' },
			{ k: 'taken', t: 'text', label: 'Data zdjęcia (do sortowania)', placeholder: '2026-12-17T14:00:00Z', hint: 'Uzupełnia się sama z daty modyfikacji pliku przy wgrywaniu. Nowsze zdjęcia są wyżej.' },
		],
	},
	{
		id: 'vehicles', icon: 'tractor', group: 'Modding FS25', label: 'Pojazdy i 3D', path: 'modding.vehicles', kind: 'vehicles', fields: [],
		desc: 'Pojazdy w modach (odczytane z plików XML modów) pokazują się w podglądzie moda na stronie. Tu zmienisz nazwę, ukryjesz pojazd, wgrasz obrót 3D albo dodasz pojazdy z nowego moda.',
		page: 'modding-fs25.html',
	},
	{
		id: 'partners', icon: 'users', group: 'Modding FS25', label: 'Współpraca', path: 'modding.partners', kind: 'partners',
		desc: 'Twórcy, z którymi współpracujemy. Przy każdym widzisz to, co jest teraz na stronie: awatar i liczby z profilu KingMods, ile jego modów pokazujemy i które nie przechodzą progu dat. „Edytuj dane” zmienia profil twórcy, a po rozwinięciu „Mody twórcy” edytujesz, ukrywasz, łączysz i dodajesz jego mody. Przełącznik „Widoczny” od razu ukrywa wszystko, co dotyczy danego twórcy (np. gdy się wycofa).',
		page: 'wspolpraca-fs25.html', addLabel: 'Dodaj twórcę', quickHide: true,
		itemTitle: p => p.name || '(bez nazwy)', itemThumb: p => p.avatar || '',
		itemMeta: (p, live) => [`${(p.mods || []).length} modów`, (p.mods || []).some(m => m.pinned) ? `📌 ${(p.mods || []).filter(m => m.pinned).length} wyróżnionych` : '', p.support ? '💛 link wsparcia' : '', p.visible === false ? '🙈 ukryty' : ''].filter(Boolean),
		newItem: () => ({ name: '', profile: '', youtube: '', support: '', intro: T(), links: [], mods: [], visible: true }),
		fields: [
			{ k: 'name', t: 'text', label: 'Nazwa twórcy', required: true, placeholder: 'np. Agro Kamilos' },
			{ k: 'avatar', t: 'image', label: 'Zdjęcie profilowe', hint: 'Widzisz awatar z profilu KingMods — możesz wgrać własny albo wkleić inny link. „Usuń zdjęcie” = wraca ten z KingMods.' },
			{ k: 'profile', t: 'url', label: 'Profil KingMods', required: true, placeholder: 'https://www.kingmods.net/en/profile/…', hint: 'Z profilu pobierają się automatycznie: awatar, subskrybenci, liczba modów i link do YouTube.' },
			{ k: 'intro', t: 'i18nArea', label: 'Krótki opis twórcy', hint: 'Np. czym się zajmuje. Wersja angielska opcjonalna.' },
			{ k: 'youtube', t: 'url', label: 'YouTube', hint: 'Widzisz kanał z profilu KingMods (jeśli twórca go tam podał) — możesz wpisać inny. Puste pole = wraca ten z KingMods.' },
			{ k: 'support', t: 'url', label: 'Link do wsparcia od fanów', placeholder: 'https://www.paypal.com/paypalme/… albo buycoffee / patronite', hint: 'Przycisk „Wesprzyj twórcę”. Zostaw puste, żeby go ukryć.' },
			{ k: 'links', t: 'list', label: 'Reflinki i inne linki twórcy', addLabel: 'Dodaj link', itemTitle: r => r.label?.pl || r.url, newItem: () => ({ label: T(), url: '' }), fields: [
				{ k: 'label', t: 'i18n', label: 'Napis na przycisku', required: 'pl', placeholder: 'np. Discord' },
				{ k: 'url', t: 'url', label: 'Adres', required: true },
			] },
			{ k: 'onlyMaps', t: 'check', off: true, label: 'Pokazuj tylko mapy', hint: 'Umowa z twórcą obejmuje tylko mapy — jego pojazdy i inne mody nie pokażą się na stronie (także te, które bot doda sam).' },
			{ k: 'since', t: 'url', label: 'Pokazuj tylko mody od… (link do moda na KingMods)', placeholder: 'https://www.kingmods.net/en/fs25/mods/75472/amazone-d1', hint: 'Prośba twórcy: pokażą się tylko mody nowsze od tego albo takie, które dostały nową wersję po jego ostatniej wersji (np. Farmtrac V2.0.0.0). Starsze, nieaktualizowane mody się nie pokażą, nawet jeśli są na liście twórcy — w panelu mają wtedy dopisek „poza progiem dat”. Zostaw puste, żeby pokazywać wszystkie.' },
			{ k: 'sinceUpdated', t: 'date', label: 'Starsze mody pokazuj dopiero po aktualizacji po dniu…', hint: 'Starszy mod (sprzed moda z pola wyżej) pojawi się sam, gdy twórca wyda jego nową wersję po tym dniu. Puste = liczy się ostatnia wersja moda z pola wyżej.' },
			{ k: 'visible', t: 'check', label: 'Karta widoczna na stronie' },
		],
	},
	{
		id: 'modsettings', icon: 'map', group: 'Modding FS25', label: 'Statystyki i teksty', path: 'modding', kind: 'object',
		desc: 'Liczby i teksty na stronie „Modding FS25”. Liczba modów i suma pobrań z KingMods liczą się same z listy modów.',
		page: 'modding-fs25.html',
		fields: [
			{ k: '_stats', t: 'statsInfo', label: 'Liczone automatycznie' },
			{ k: 'subscribers', t: 'number', label: 'Subskrybenci na KingMods', min: 0, hint: 'Aktualizuje się automatycznie z profilu KingMods. Ta wartość jest tylko zapasowa.' },
			{ k: 'updated', t: 'date', label: 'Data „Stan na…” pod listą modów', hint: 'Ustaw na dzisiaj, gdy aktualizujesz liczby pobrań.', today: true },
			{ k: 'lead', t: 'i18nArea', label: 'Opis pod logo Siemanek × Dodos', required: 'pl', hint: '**tekst** = pogrubienie.' },
			{ k: 'subline', t: 'text', label: 'Mały napis pod przyciskami', placeholder: 'Farming Simulator 25 · Modding · 2026' },
			{ k: 'projectsTitle', t: 'i18nTitle', label: 'Nagłówek sekcji projektów' },
			{ k: 'galleryTitle', t: 'i18nTitle', label: 'Nagłówek galerii' },
			{ k: 'orders', t: 'group', label: 'Sekcja „Zlecenia na mody”', fields: [
				{ k: 'title', t: 'i18nTitle', label: 'Nagłówek', hint: 'Puste = sekcja i przycisk „Zamów mod” znikają.' }, { k: 'text', t: 'i18nArea', label: 'Tekst' }] },
			{ k: 'seoDescription', t: 'i18nArea', label: 'Opis dla Google i podglądu linku', hint: '{mody} i {pobrania} wstawią się same.' },
		],
	},
	{
		id: 'home', icon: 'globe', group: 'Strony', label: 'Strona główna', path: 'home', kind: 'object', page: 'index.html',
		desc: 'Teksty i kafelki strony głównej.',
		fields: [
			{ k: 'eyebrow', t: 'i18n', label: 'Mały napis nad tytułem' },
			{ k: 'title', t: 'i18nTitle', label: 'Główny tytuł', required: 'pl' },
			{ k: 'lead', t: 'i18nArea', label: 'Tekst pod tytułem' },
			{ k: 'buttonPrimary', t: 'i18n', label: 'Przycisk 1 (do oferty)' },
			{ k: 'buttonSecondary', t: 'i18n', label: 'Przycisk 2 (do kontaktu)' },
			{ k: 'marquee', t: 'i18nList', label: 'Przewijany pasek haseł', addLabel: 'Dodaj hasło' },
			{ k: 'servicesEyebrow', t: 'i18n', label: 'Usługi — mały napis' },
			{ k: 'servicesTitle', t: 'i18nTitle', label: 'Usługi — nagłówek' },
			{ k: 'servicesLead', t: 'i18nArea', label: 'Usługi — tekst pod nagłówkiem' },
			{ k: 'services', t: 'list', label: 'Kafelki usług', addLabel: 'Dodaj kafelek', itemTitle: s => s.title?.pl, newItem: () => ({ icon: 'spark', color: 'blue', size: 'small', title: T(), text: T() }), fields: [
				{ k: 'title', t: 'i18n', label: 'Tytuł', required: 'pl' }, { k: 'text', t: 'i18nArea', label: 'Opis' },
				{ k: 'icon', t: 'icon', label: 'Ikona' }, { k: 'color', t: 'color', label: 'Kolor ikony' },
				{ k: 'size', t: 'select', label: 'Rozmiar', options: [['large', 'Duży (2 w rzędzie)'], ['small', 'Mały (3 w rzędzie)']] },
				{ k: 'link', t: 'select', label: 'Po kliknięciu prowadzi do', options: [['', 'Oferty'], ['aplikacje', 'Aplikacji na zamówienie']] }] },
			{ k: 'studioTitle', t: 'i18nTitle', label: 'Studio — nagłówek' },
			{ k: 'moddingCard', t: 'group', label: 'Duży kafelek „Modding FS25”', fields: [
				{ k: 'tag', t: 'i18n', label: 'Oznaczenie (np. data aktualizacji)' }, { k: 'title', t: 'i18n', label: 'Tytuł' },
				{ k: 'text', t: 'i18nArea', label: 'Opis', hint: '{mody} i {pobrania} wstawią się same.' }, { k: 'image', t: 'image', label: 'Zdjęcie' }, { k: 'imageLight', t: 'image', label: 'Zdjęcie w trybie jasnym', hint: 'Jaśniejsza wersja tej samej grafiki. Puste = w obu trybach pokaże się zdjęcie powyżej.' }] },
			{ k: 'studio', t: 'list', label: 'Kafelki studia (3D, grafika, foto…)', addLabel: 'Dodaj kafelek', itemTitle: s => s.title?.pl, newItem: () => ({ image: '', icon: 'spark', color: 'blue', title: T(), text: T(), tag: '', link: '' }), fields: [
				{ k: 'title', t: 'i18n', label: 'Tytuł', required: 'pl' }, { k: 'text', t: 'i18nArea', label: 'Opis' },
				{ k: 'image', t: 'image', label: 'Zdjęcie', hint: 'Bez zdjęcia pokaże się ikona.' }, { k: 'icon', t: 'icon', label: 'Ikona (gdy brak zdjęcia)' }, { k: 'color', t: 'color', label: 'Kolor ikony' },
				{ k: 'tag', t: 'select', label: 'Oznaczenie', options: [['', 'Brak'], ['new', 'Nowość'], ['soon', 'Wkrótce']] },
				{ k: 'link', t: 'select', label: 'Po kliknięciu prowadzi do', options: [['', 'Nigdzie'], ['oferta', 'Oferty'], ['modding', 'Moddingu FS25'], ['detailing', 'Detailingu'], ['fotografia', 'Fotografii']] }] },
			{ k: 'team', t: 'group', label: 'Sekcja „Kto za tym stoi”', fields: [
				{ k: 'eyebrow', t: 'i18n', label: 'Mały napis' }, { k: 'name', t: 'i18n', label: 'Imię i nazwisko', hint: 'Puste = sekcja znika ze strony głównej i z kontaktu.' },
				{ k: 'text', t: 'i18nArea', label: 'Tekst' }, { k: 'image', t: 'image', label: 'Zdjęcie', hint: 'Bez zdjęcia pokaże się logo.' }] },
			{ k: 'cta', t: 'group', label: 'Sekcja „Nie wiesz, czego potrzebujesz?”', fields: [
				{ k: 'title', t: 'i18nTitle', label: 'Nagłówek' }, { k: 'text', t: 'i18nArea', label: 'Tekst' }, { k: 'button', t: 'i18n', label: 'Przycisk' }] },
			{ k: 'seoTitle', t: 'i18n', label: 'Tytuł w Google / na karcie przeglądarki' },
			{ k: 'seoDescription', t: 'i18nArea', label: 'Opis dla Google i podglądu linku' },
		],
	},
	{
		id: 'photos', icon: 'camera', group: 'Strony', label: 'Fotografia', path: 'photos', kind: 'list', grid: true,
		desc: 'Zdjęcia na podstronie „Fotografia”, w tej kolejności. Przy wgrywaniu panel sam nakłada znak „© Dodos Company”.',
		page: 'fotografia.html', addLabel: 'Dodaj zdjęcie', multiUpload: true,
		itemTitle: g => g.caption?.pl || '(bez podpisu)', itemThumb: g => g.image, itemMeta: () => [],
		newItem: () => ({ image: '', caption: T() }),
		fields: [
			{ k: 'image', t: 'image', label: 'Zdjęcie', required: true },
			{ k: 'caption', t: 'i18n', label: 'Podpis', hint: 'Pokazuje się w powiększeniu.' },
		],
	},
	{
		id: 'offer', icon: 'bolt', group: 'Strony', label: 'Oferta', path: 'offer', kind: 'object', page: 'oferta.html',
		desc: 'Strona „Oferta”: usługi dla firm, proces współpracy i zespół.',
		fields: [
			{ k: 'title', t: 'i18nTitle', label: 'Tytuł strony', required: 'pl' },
			{ k: 'lead', t: 'i18nArea', label: 'Tekst pod tytułem' },
			{ k: 'services', t: 'list', label: 'Usługi', addLabel: 'Dodaj usługę', itemTitle: s => s.title?.pl, newItem: () => ({ icon: 'spark', color: 'blue', size: 'small', title: T(), text: T(), chips: [], bullets: [] }), fields: [
				{ k: 'title', t: 'i18n', label: 'Nazwa usługi', required: 'pl' }, { k: 'text', t: 'i18nArea', label: 'Opis' },
				{ k: 'bullets', t: 'i18nList', label: 'Lista punktów (opcjonalnie)', addLabel: 'Dodaj punkt' },
				{ k: 'chips', t: 'i18nList', label: 'Plakietki (opcjonalnie)', addLabel: 'Dodaj plakietkę' },
				{ k: 'icon', t: 'icon', label: 'Ikona' }, { k: 'color', t: 'color', label: 'Kolor' },
				{ k: 'size', t: 'select', label: 'Rozmiar', options: [['large', 'Duży (2 w rzędzie)'], ['small', 'Mały (3 w rzędzie)']] }] },
			{ k: 'stepsTitle', t: 'i18nTitle', label: 'Proces — nagłówek' },
			{ k: 'steps', t: 'list', label: 'Kroki współpracy (numerują się same)', addLabel: 'Dodaj krok', itemTitle: s => s.title?.pl, newItem: () => ({ title: T(), text: T() }), fields: [
				{ k: 'title', t: 'i18n', label: 'Nazwa kroku', required: 'pl' }, { k: 'text', t: 'i18nArea', label: 'Opis' }] },
			{ k: 'ctaTitle', t: 'i18nTitle', label: 'Ramka „Nie wiesz…” — nagłówek' },
			{ k: 'ctaText', t: 'i18nArea', label: 'Ramka — tekst' },
			{ k: 'quotes', t: 'i18nList', label: 'Ramka — przykładowe wypowiedzi klientów', addLabel: 'Dodaj wypowiedź' },
			{ k: 'ctaAfter', t: 'i18nArea', label: 'Ramka — tekst pod wypowiedziami' },
			{ k: 'teamTitle', t: 'i18nTitle', label: 'Zespół — nagłówek' },
			{ k: 'teamText', t: 'i18nArea', label: 'Zespół — tekst' },
			{ k: 'teamSkills', t: 'i18nList', label: 'Zespół — kompetencje', addLabel: 'Dodaj kompetencję' },
			{ k: 'seoDescription', t: 'i18nArea', label: 'Opis dla Google i podglądu linku' },
		],
	},
	{
		id: 'detailing', icon: 'car', group: 'Strony', label: 'Detailing', path: 'detailing', kind: 'object', page: 'detailing.html',
		desc: 'Strona „Detailing samochodowy”.',
		fields: [
			{ k: 'status', t: 'i18n', label: 'Mały napis nad tytułem', placeholder: 'np. Wkrótce' },
			{ k: 'title', t: 'i18nTitle', label: 'Tytuł', required: 'pl' },
			{ k: 'lead', t: 'i18nArea', label: 'Tekst pod tytułem' },
			{ k: 'button', t: 'i18n', label: 'Przycisk' },
			{ k: 'services', t: 'list', label: 'Usługi detailingu', addLabel: 'Dodaj usługę', itemTitle: s => s.title?.pl, newItem: () => ({ icon: 'car', color: 'blue', title: T(), text: T() }), fields: [
				{ k: 'title', t: 'i18n', label: 'Nazwa', required: 'pl' }, { k: 'text', t: 'i18nArea', label: 'Opis' }, { k: 'icon', t: 'icon', label: 'Ikona' }, { k: 'color', t: 'color', label: 'Kolor' }] },
			{ k: 'seoDescription', t: 'i18nArea', label: 'Opis dla Google i podglądu linku' },
		],
	},
	{
		id: 'pcapp', icon: 'cart', group: 'Strony', label: 'Konfigurator PC', path: 'pcapp', kind: 'object', page: 'konfigurator-pc.html',
		desc: 'Strona „Konfigurator PC”: teksty i linki do pobrania aplikacji na każdy system.',
		fields: [
			{ k: 'downloads', t: 'list', label: 'Wersje do pobrania', addLabel: 'Dodaj wersję', itemTitle: d => ({ windows: 'Windows', linux: 'Linux', mac: 'macOS', android: 'Android' }[d.os] || d.os) + (d.url ? '' : ' (wkrótce)'), newItem: () => ({ os: 'windows', url: '', version: '', size: '', note: T() }), fields: [
				{ k: 'os', t: 'select', label: 'System', options: [['windows', 'Windows'], ['linux', 'Linux'], ['mac', 'macOS'], ['android', 'Android']] },
				{ k: 'url', t: 'url', label: 'Link do pobrania', placeholder: 'https://…', hint: 'Puste = na stronie pokaże się „Wkrótce”.' },
				{ k: 'version', t: 'text', label: 'Wersja', placeholder: 'np. 3.0.0' }, { k: 'size', t: 'text', label: 'Rozmiar pliku', placeholder: 'np. 97 MB' },
				{ k: 'note', t: 'i18nArea', label: 'Dopisek pod nazwą systemu' },
				{ k: 'installerUrl', t: 'url', label: 'Link do instalatora (tylko Windows)', placeholder: 'https://…', hint: 'Gdy jest wpisany, przycisk „Pobierz” pyta: portable czy instalator. Link wyżej to wersja portable.' }, { k: 'installerSize', t: 'text', label: 'Rozmiar instalatora (tylko Windows)', placeholder: 'np. 107 MB' }] },
			{ k: 'title', t: 'i18nTitle', label: 'Tytuł strony', required: 'pl' },
			{ k: 'lead', t: 'i18nArea', label: 'Tekst pod tytułem (także na stronie głównej)' },
			{ k: 'appLead', t: 'i18nArea', label: 'Tekst nad wersjami do pobrania' },
			{ k: 'seoDescription', t: 'i18nArea', label: 'Opis dla Google i podglądu linku' },
		],
	},
	{
		id: 'settings', icon: 'mail', group: 'Ustawienia', label: 'Kontakt i linki', path: 'settings', kind: 'object', page: 'index.html',
		desc: 'Dane kontaktowe (stopka każdej strony) i linki do profili.',
		fields: [
			{ k: 'email', t: 'text', label: 'E-mail', required: true, type: 'email' },
			{ k: 'phone', t: 'text', label: 'Telefon', required: true, placeholder: '+48 …' },
			{ k: 'address', t: 'text', label: 'Adres', required: true },
			{ k: 'instagram', t: 'url', label: 'Instagram' },
			{ k: 'github', t: 'url', label: 'GitHub' },
			{ k: 'kingmodsProfile', t: 'url', label: 'Profil KingMods' },
			{ k: 'modsfireProfile', t: 'url', label: 'Profil ModsFire' },
			{ k: 'paypal', t: 'url', label: 'Wsparcie przez PayPal', placeholder: 'https://www.paypal.com/paypalme/…', hint: 'Przycisk „Wesprzyj” na stronie Modding FS25. Zostaw puste, żeby go ukryć.' },
			{ k: 'modsTheme', t: 'select', label: 'Motyw startowy strony Modding FS25', options: [['', 'Aurora — niebiesko-fioletowy (domyślny)'], ['farma', 'Farma — zielony'], ['zachod', 'Zachód słońca — pomarańczowy'], ['ocean', 'Ocean — morski'], ['karmazyn', 'Karmazyn — czerwony'], ['korupcja', 'Korupcja — fioletowy'], ['czern', 'Czerń — bez poświaty']], hint: 'Tak wygląda część modderska dla nowych gości. Każdy może potem wybrać własny motyw przyciskiem palety w nagłówku — jego wybór zostaje w jego przeglądarce.' },
			{ k: 'statsUrl', t: 'url', label: 'Licznik ruchu (adres Workera na Cloudflare)', placeholder: 'https://dodos-stats.….workers.dev', hint: 'Po włączeniu licznika wklej tu adres z Cloudflare. Puste = strona nie zlicza odwiedzin.' },
			{ k: 'formspree', t: 'url', label: 'Adres formularza kontaktowego (Formspree)', hint: 'Nie zmieniaj, jeśli nie wiesz, co to jest — tu trafiają wiadomości z formularza.' },
		],
	},
];

/* ---------------------------------------------------------------- formaty */
export const fmtNum = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
export const fmtDate = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? `${m[3]}.${m[2]}.${m[1]}` : (iso || ''); };
export const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
export const setPath = (o, p, v) => { const ks = p.split('.'); const last = ks.pop(); const t = ks.reduce((a, k) => (a[k] ??= {}), o); t[last] = v; };

/* walidacja pojedynczego obiektu wg pól; zwraca listę { k, msg } */
// mod z linkiem do KingMods: miniaturka i data są stamtąd, a krótki opis można pominąć
const fromKm = m => /kingmods\.net\/.*\/mods\/\d+/.test(m?.url || '');
export function validate(obj, fields) {
	const errs = [];
	for (const f of fields) {
		const v = f.k.startsWith('_') ? null : obj[f.k];
		if (f.required && !(f.kmOptional && fromKm(obj))) {
			const empty = f.t.startsWith('i18n') ? !(v && (f.required === 'pl' ? (v.pl || '').trim() : ((v.pl || '').trim() || (v.en || '').trim()))) : (v == null || String(v).trim() === '');
			if (empty) errs.push({ k: f.k, msg: f.required === 'pl' && f.t.startsWith('i18n') ? 'Uzupełnij wersję polską.' : 'To pole jest wymagane.' });
		}
		if ((f.t === 'url') && v && !/^https?:\/\/[^\s]+\.[^\s]+/i.test(v) && !(f.page && /^[a-z0-9-]+\.html(#[a-z0-9-]*)?$/i.test(v))) errs.push({ k: f.k, msg: 'Link musi zaczynać się od https:// (skopiuj go z paska adresu).' });
		if (f.t === 'image' && v && !/^(https?:\/\/|images\/)/i.test(v)) errs.push({ k: f.k, msg: 'Wgraj zdjęcie albo wklej link zaczynający się od https://' });
		if (f.type === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) errs.push({ k: f.k, msg: 'To nie wygląda na adres e-mail.' });
		if (f.t === 'number' && v !== '' && v != null && (isNaN(Number(v)) || Number(v) < (f.min ?? -Infinity))) errs.push({ k: f.k, msg: 'Wpisz liczbę (bez spacji).' });
		if (f.t === 'date' && v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) errs.push({ k: f.k, msg: 'Wybierz datę z kalendarza.' });
	}
	return errs;
}

/* czytelny podpis zdjęcia z nazwy pliku (np. „fsScreen_2026_11_16_05_11_38_ScreenshotMode_CLAAS-XERION-4500” → „CLAAS Xerion 4500”) */
const KNOWN = [[/bjornholm/i, 'Bjornholm'], [/lamborghini\s*r6\s*vrt/i, 'Lamborghini R6 VRT'], [/deutz\s*fahr\s*7\s*ttv/i, 'Deutz-Fahr 7 TTV'], [/xerion\s*12\s*590/i, 'CLAAS Xerion 12.590'], [/xerion\s*(\d{4})/i, m => `CLAAS Xerion ${m[1]}`], [/perkins|\bp10\b/i, 'Ursus'], [/\b(1[0-9]{3})\b/, m => `Ursus ${m[1]}`]];
export const looksLikeFileName = s => /\d{4}[ _-]\d{2}[ _-]\d{2}|\d{6}|screenshot|fsscreen|kadr|_/i.test(String(s || ''));
export function niceCaption(name) {
	let s = String(name || '').replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[_-]+/g, ' ')
		.replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/\s+/g, ' ').trim();
	const raw = s;
	s = s.replace(/\b20\d{2}\s?\d{2}\s?\d{2}\b/g, ' ').replace(/\b20\d{2} \d{1,2} \d{1,2}\b/g, ' ').replace(/\b\d{1,2} \d{2} \d{2}\b/g, ' ').replace(/\b\d{6}\b/g, ' ')
		.replace(/\b(fs ?screen|screenshot ?mode|cycles|bodycam|promo|mapa|kadr ?\d*|rzut ?\d*|przod|tyl|lewy|prawy|bok|P\d+|RCS)\b/gi, ' ').replace(/\s+/g, ' ').trim();
	for (const [re, out] of KNOWN) { const m = re.exec(raw); if (m) return typeof out === 'function' ? out(m) : out; }
	return s && !/^\d+$/.test(s) ? s.slice(0, 60) : 'Farming Simulator 25';
}
