# Panel Dodo (Android)

Aplikacja otwiera `https://dodoscompany.com/admin/` na pełnym ekranie (Trusted Web Activity) i pokazuje powiadomienia z czatu. Działa na silniku Chrome.
Zmiany w panelu (`admin/`) widać w niej od razu, nowy APK jest potrzebny tylko przy zmianie tego katalogu.

Budowanie: `PANEL_KLUCZ=/ścieżka/panel.p12 PANEL_HASLO=… gradle :app:assembleRelease` (Java 17+, Android SDK 36).
Przed wydaniem podnieś `versionCode` i `versionName` w `app/build.gradle`.

Klucz podpisu nie jest i nie może być w repozytorium. Jego jawny odcisk jest w `cloudflare/src/index.js` (`ASSETLINKS`); inny klucz wymaga zmiany odcisku
i ponownej instalacji aplikacji.
