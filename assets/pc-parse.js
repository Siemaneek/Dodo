// Konfigurator PC: rozpoznawanie sklepu, kategorii i odczyt ceny ze strony produktu.
// Czyste funkcje bez sieci, te same co w aplikacji na Windows. Używa ich strona (assets/konfigurator.js) i serwer (cloudflare/src/pc.js).

const SKLEPY = [
  ['x-kom.pl', 'x-kom'], ['morele.net', 'Morele'], ['komputronik.pl', 'Komputronik'],
  ['ceneo.pl', 'Ceneo'], ['olx.pl', 'OLX'], ['allegrolokalnie.pl', 'Allegro Lokalnie'],
  ['allegro.pl', 'Allegro'], ['amazon.', 'Amazon'], ['mediaexpert.pl', 'Media Expert'],
  ['euro.com.pl', 'RTV Euro AGD'], ['proline.pl', 'Proline'], ['sferis.pl', 'Sferis'],
  ['pcprojekt.pl', 'PC Projekt'], ['oleole.pl', 'OleOle'], ['neonet.pl', 'Neonet']
];

export const KATEGORIE = ['Procesor', 'Chłodzenie CPU', 'Płyta główna', 'Pamięć RAM', 'Karta graficzna',
  'Dysk SSD', 'Dysk HDD', 'Zasilacz', 'Obudowa', 'Wentylator', 'Monitor', 'Klawiatura', 'Mysz', 'Inne'];

export function hostZUrl(url) {
  const m = String(url).match(/^https?:\/\/([^/?#]+)/i);
  return m ? m[1].toLowerCase().replace(/^www\./, '') : '';
}

export function nazwaSklepu(url) {
  const host = hostZUrl(url);
  for (const [fragment, nazwa] of SKLEPY) if (host.includes(fragment)) return nazwa;
  return host;
}

// jedna kropka lub przecinek i dokładnie trzy cyfry po nich ("1.299", "12,499") to w cenach separator tysięcy, nie grosze
const TYSIACE = /^[1-9]\d{0,2}[.,]\d{3}$/;

/** "1 234,56 zł" / "1.234,56" / "1,234.56" / "1.299 zł" / 1234.56 -> liczba w złotych.
 *  zKodu = wartość z danych strony (JSON-LD, meta), gdzie kropka z reguły oddziela grosze: "99.000" to 99, ale "1.299" to nadal 1299. */
export function naLiczbe(v, zKodu = false) {
  if (v == null) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v).replace(/[^\d.,]/g, '');
  if (!s) return null;
  const kropka = s.lastIndexOf('.'), przecinek = s.lastIndexOf(',');
  if (kropka !== -1 && przecinek !== -1) {
    s = przecinek > kropka ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (przecinek !== -1) {
    s = s.indexOf(',') !== przecinek || TYSIACE.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  } else if (kropka !== -1 && (s.indexOf('.') !== kropka || (TYSIACE.test(s) && !(zKodu && /^\d{2,}\..*0$/.test(s))))) {
    s = s.replace(/\./g, '');
  }
  const n = parseFloat(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

// kod znaku spoza Unicode (uszkodzona strona sklepu) pomijamy, zamiast przerywać odczyt całej strony
const znak = kod => { try { return String.fromCodePoint(kod); } catch { return ''; } };

function odkodujHtml(s) {
  return String(s).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => znak(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => znak(Number(d)));
}

function pierwszyObraz(v) {
  if (!v) return null;
  if (typeof v === 'string') return v;
  if (Array.isArray(v)) { for (const x of v) { const o = pierwszyObraz(x); if (o) return o; } return null; }
  if (typeof v === 'object') return pierwszyObraz(v.url || v.contentUrl || v['@id']);
  return null;
}

function szukajWJsonLd(wezel, zebrane, glebokosc) {
  if (!wezel || typeof wezel !== 'object' || glebokosc > 8) return;
  if (Array.isArray(wezel)) { wezel.forEach(x => szukajWJsonLd(x, zebrane, glebokosc + 1)); return; }
  const typ = [].concat(wezel['@type'] || []).join(' ');
  if (/Product/i.test(typ)) {
    if (wezel.name && !zebrane.nazwa) zebrane.nazwa = String(wezel.name);
    if (!zebrane.obraz) zebrane.obraz = pierwszyObraz(wezel.image);
  }
  if (/Offer/i.test(typ)) {
    const spec = wezel.priceSpecification && [].concat(wezel.priceSpecification)[0];
    const surowa = wezel.price != null ? wezel.price : wezel.lowPrice != null ? wezel.lowPrice : spec && spec.price;
    const c = naLiczbe(surowa, true);
    if (c != null && c > 0) zebrane.ceny.push(c);
  }
  for (const k in wezel) {
    if (wezel[k] && typeof wezel[k] === 'object') szukajWJsonLd(wezel[k], zebrane, glebokosc + 1);
  }
}

function meta(html, nazwy) {
  const alt = nazwy.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const a = new RegExp('<meta[^>]+(?:property|name|itemprop)=["\'](?:' + alt + ')["\'][^>]+content=["\']([^"\']+)["\']', 'i');
  const b = new RegExp('<meta[^>]+content=["\']([^"\']+)["\'][^>]+(?:property|name|itemprop)=["\'](?:' + alt + ')["\']', 'i');
  const m = html.match(a) || html.match(b);
  return m ? odkodujHtml(m[1]) : null;
}

export function czyBlokada(html) {
  const p = String(html).slice(0, 20000).toLowerCase();
  return p.includes('captcha-delivery.com') || p.includes('cf-challenge') || p.includes('just a moment...') ||
    p.includes('api-services-support@amazon.com') || p.includes('px-captcha');
}

/** Zwraca {cena, nazwa, obraz} – każde pole może być null. */
export function wyciagnij(html, url) {
  html = String(html || '');
  const host = hostZUrl(url);
  const zebrane = { ceny: [], nazwa: null, obraz: null };
  let m;

  // 1) JSON-LD
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  while ((m = re.exec(html)) !== null) {
    try { szukajWJsonLd(JSON.parse(m[1].trim()), zebrane, 0); } catch (e) { /* uszkodzony JSON */ }
  }
  let cena = zebrane.ceny.length ? zebrane.ceny[0] : null;

  // 2) Reguły dla konkretnych sklepów
  if (cena == null) {
    const reguly = [];
    if (host.includes('morele.net')) {
      reguly.push(/id=["']product_price["'][^>]*data-price=["']([\d.,\s]+)["']/i,
        /data-price=["']([\d.,\s]+)["'][^>]*id=["']product_price["']/i);
    }
    if (host.includes('amazon.')) {
      reguly.push(/"priceAmount"\s*:\s*([\d.]+)/i, /class=["']a-offscreen["'][^>]*>\s*([\d.,\s ]+)/i);
    }
    if (host.includes('x-kom.pl')) {
      reguly.push(/"price"\s*:\s*([\d.]+)\s*,\s*"priceCurrency"/i, /"priceInfo"\s*:\s*\{[^}]*?"price"\s*:\s*([\d.]+)/i);
    }
    if (host.includes('olx.pl')) {
      reguly.push(/"regularPrice"\s*:\s*\{[^}]*?"value"\s*:\s*([\d.]+)/i,
        /\\"regularPrice\\"\s*:\s*\{[^}]*?\\"value\\"\s*:\s*([\d.]+)/i);
    }
    if (host.includes('ceneo.pl')) reguly.push(/"lowPrice"\s*:\s*"?([\d.,]+)/i);
    for (const r of reguly) {
      m = html.match(r);
      if (m) { cena = naLiczbe(m[1], !/offscreen/.test(r.source)); if (cena != null) break; }
    }
  }

  // 3) meta / microdata
  if (cena == null) cena = naLiczbe(meta(html, ['product:price:amount', 'og:price:amount', 'price']), true);
  if (cena == null) {
    m = html.match(/itemprop=["']price["'][^>]*content=["']([^"']+)["']/i);
    if (m) cena = naLiczbe(m[1], true);
  }

  // 4) ostatnia deska ratunku
  if (cena == null) {
    m = html.match(/"price"\s*:\s*"?(\d[\d.,]*)"?/i);
    if (m) cena = naLiczbe(m[1], true);
  }
  if (cena != null && !(cena > 0)) cena = null;

  // Nazwa
  let nazwa = zebrane.nazwa || meta(html, ['og:title']);
  if (!nazwa) { m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i); if (m) nazwa = m[1]; }
  if (nazwa) {
    nazwa = odkodujHtml(nazwa).replace(/\s+/g, ' ').trim()
      .replace(/\s*[-|–•:]\s*(sklep\s+)?(x-kom|morele|ceneo|olx|allegro|amazon|komputronik|media expert)(\.pl|\.net)?\b.*$/i, '')
      .slice(0, 160);
  }

  // Zdjęcie
  let obraz = zebrane.obraz || meta(html, ['og:image', 'og:image:secure_url', 'twitter:image', 'twitter:image:src']);
  if (!obraz && host.includes('amazon.')) {
    m = html.match(/id=["']landingImage["'][^>]*src=["']([^"']+)["']/i) || html.match(/"hiRes"\s*:\s*"([^"]+)"/i);
    if (m) obraz = m[1];
  }
  if (obraz) {
    obraz = odkodujHtml(obraz).trim();
    if (obraz.startsWith('//')) obraz = 'https:' + obraz;
    else if (obraz.startsWith('/')) obraz = 'https://' + hostZUrl(url) + obraz;
    if (!/^https?:\/\//i.test(obraz)) obraz = null;
  }

  return { cena, nazwa: nazwa || null, obraz: obraz || null };
}

/** Zgaduje kategorię po nazwie produktu. */
export function zgadnijKategorie(nazwa, url) {
  // Sklepy wpisują rodzaj produktu na początku adresu (np. /p/123-zasilacz-do-komputera-...).
  const slug = String(url || '').replace(/[?#].*$/, '').replace(/^https?:\/\/[^/]+/i, '').replace(/^\/(p|product)\//, '/')
    .replace(/^\/\d+[-/]/, '').replace(/^\//, '').toLowerCase();
  const zAdresu = [[/^(procesor)-/, 'Procesor'], [/^(chlodzeni|cooler)/, 'Chłodzenie CPU'], [/^plyt[ay]-glown/, 'Płyta główna'],
    [/^pami[ecę]+c?-ram|^pamiec-(ddr|do-kom)/, 'Pamięć RAM'], [/^kart[ay]-graficzn/, 'Karta graficzna'], [/^dysk-ssd|^ssd-/, 'Dysk SSD'],
    [/^dysk-(hdd|twardy)/, 'Dysk HDD'], [/^zasilacz/, 'Zasilacz'], [/^obudow/, 'Obudowa'], [/^wentylator/, 'Wentylator'],
    [/^monitor/, 'Monitor'], [/^klawiatur/, 'Klawiatura'], [/^mysz/, 'Mysz']].find(([rx]) => rx.test(slug));
  if (zAdresu) return zAdresu[1];
  const n = ' ' + (String(nazwa || '') + ' ' + slug.replace(/[-_/.]+/g, ' ')).toLowerCase() + ' ';
  const ma = (...slowa) => slowa.some(s => n.includes(s));
  if (ma('monitor')) return 'Monitor';
  if (ma('klawiatur', 'keyboard')) return 'Klawiatura';
  if (ma('mysz', 'myszka', 'mouse')) return 'Mysz';
  if (ma('zasilacz', ' psu ', '80 plus', '80plus')) return 'Zasilacz';
  if (ma('obudowa', 'midi tower', 'mid tower')) return 'Obudowa';
  if (ma('chłodzenie', 'chlodzenie', 'cooler', ' aio ', 'wodne', 'radiator cpu')) return 'Chłodzenie CPU';
  if (ma('wentylator', ' fan ', ' fans ')) return 'Wentylator';
  if (ma('geforce', ' rtx', ' gtx', 'radeon rx', ' rx ', 'karta graficzna', ' arc a', ' arc b')) return 'Karta graficzna';
  if (ma('płyta główna', 'plyta glowna', 'motherboard', ' b650', ' b550', ' b760', ' b850', ' x670', ' x870', ' z790', ' z890', ' a620', ' h610'))
    return 'Płyta główna';
  if (ma('ssd', 'nvme', ' m.2 ')) return 'Dysk SSD';
  if (ma(' hdd', 'dysk twardy', 'sata iii (st', 'barracuda', 'ironwolf', 'wd red', 'wd blue 3.5')) return 'Dysk HDD';
  if (ma('ddr3', 'ddr4', 'ddr5', 'pamięć ram', 'pamiec ram', ' ram ')) return 'Pamięć RAM';
  if (ma('ryzen', 'core i3', 'core i5', 'core i7', 'core i9', 'core ultra', 'procesor', 'threadripper')) return 'Procesor';
  return 'Inne';
}

