# Podglądy map FS25 na stronie — plan i format danych

Pełny model mapy do obracania odpada (miliony trójkątów, z daleka i tak nieczytelny). Zamiast tego podgląd mapy składa się
z warstw, które strona i panel umieją zbudować z plików mapy, plus kilku obrazów z programu do renderów.

## Co strona robi sama (z paczki moda)

| Dane | Skąd | Uwagi |
|---|---|---|
| Rozmiar mapy | `maps/map.xml` → `width`, `height` | metry, środek mapy = (0, 0) |
| Pola: numer, kształt, hektary | `maps/map.i3d` → grupa `fields` → `fieldN` → `polygonPoints` | pozycja = suma `translation` rodziców (z obrotem wokół Y) |
| Działki do kupienia: numer, hektary, środek | `maps/data/infoLayer_farmlands.grle` (+ `farmlands.xml` z ceną) | format GRLE rozpisany w `grle.py` |
| Punkty: sprzedaż, produkcje, gospodarstwa, sklepy | `maps/placeables.xml` → `position` (x, y, z) | rodzaj rozpoznawany po pliku placeable; docelowo z typu w jego XML |
| Rzeźba terenu do lekkiego 3D | `maps/data/map_dem.png` (16 bit) + `heightScale` z terenu w `map.i3d` | zmniejszona do ok. 256×256 → ok. 130 tys. trójkątów |

Sprawdzone na Bjornholm 1.0.6.5: 41 pól (82,2 ha), 73 działki (419,4 ha), 60 punktów; pola idealnie pokrywają się z rzeźbą terenu.

**Obraz z minimapy (`maps/overview.dds`) da się użyć wprost.** W FS22/FS25 obejmuje on dwa razy większy obszar niż mapa
(teren mapy plus otoczenie), więc sam teren gry to **środkowa połowa obrazu** (dla 4096 px: od 1024 do 3072 w obu osiach).
Po takim wycięciu pola z `map.i3d` pasują idealnie (sprawdzone na Bjornholm). Obraz z programu do renderów jest więc
ulepszeniem (wyższa rozdzielczość, ładniejsze światło), a nie warunkiem.

## Co ma wyeksportować program do renderów

Wszystko do jednego folderu `<nazwa_mapy>/`:

1. **`top.jpg` — widok z góry (opcjonalny, lepsza jakość niż minimapa).** Rzut prostokątny (ortograficzny), dokładnie cały teren od −W/2 do +W/2,
   północ (−Z) u góry, kwadrat, min. 4096 px (dla map 4× i większych 8192 px). Dzień, miękkie cienie, bez mgły, bez interfejsu.
   Ten sam obraz posłuży jako tekstura lekkiego 3D terenu.
2. **`shots/*.jpg` + `shots.json` — zdjęcia przypięte do mapy.** 1920×1080 albo większe. Do każdego:
   `{"file": "01.jpg", "x": 123.4, "z": -456.7, "yaw": 90, "pl": "Gospodarstwo", "en": "Farmyard"}` — x/z to pozycja kamery
   w metrach świata (jak w `placeables.xml`), `yaw` w stopniach, opisy opcjonalne.
3. **`fly.mp4` albo link YouTube — przelot nad mapą** (opcjonalnie), 1080p lub 4K, 30–90 s.
4. **`top-night.jpg`** — opcjonalnie, ten sam kadr nocą (przełącznik dzień/noc na stronie).

Nazwy plików i współrzędne w metrach świata to jedyne, czego strona wymaga — resztę (pola, działki, punkty, 3D) liczy sama.
