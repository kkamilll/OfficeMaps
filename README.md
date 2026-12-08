# Office IT Maps

Aplikacja webowa do projektowania rzutów budynków i pięter (CAD 2D), dokumentowania okablowania sieciowego oraz ewidencji sprzętu IT.

## Funkcjonalności
- **Budynki i piętra:** wielobudynkowa struktura, miniatury SVG rzutów, klonowanie pięter, wyszukiwanie sprzętu między budynkami.
- **Edytor CAD 2D:** 45 gotowych obiektów (IT, sieć, meble, architektura, strefy), rysowanie ścian i pokoi z metrażem (`m²`), Smart Guides, grupowe wyrównywanie, minimapa, `Undo/Redo`, obsługa urządzeń mobilnych i dotykowych.
- **Sieć i inwentaryzacja:** trasy kablowe (`LAN`, `Fiber`, `230V`, `HDMI`), karty urządzeń IT (pracownik, model, IP, MAC, S/N, port switcha) oraz filtrowana ewidencja.
- **Eksport:** wielostronicowy raport **PDF A4** (rzut + legenda + tabela sprzętu), **PNG**, **CSV** i **JSON**.
- **Konta i uprawnienia:** role `Admin`, `Edytor` i `Podgląd` (tylko odczyt i eksport).

## Architektura i bezpieczeństwo
- **Stack:** React 19, TypeScript 5, Vite 6, HTML5 Canvas 2D · Node.js (≥ 22.5), Express 5, natywne SQLite (`node:sqlite`, tryb WAL).
- **Bezpieczeństwo:** hashowanie haseł `scrypt` (`timing-safe`), sesje `HttpOnly` (SHA-256 w bazie), ochrona CSRF, walidacja `Zod 4`, `Helmet` (CSP), rate limiting, prepared statements oraz opcjonalny `SETUP_TOKEN` przy pierwszej konfiguracji.

## Uruchomienie

```bash
npm install
npm run build
npm start
```

Aplikacja uruchamia się pod adresem `http://localhost:3000`. Przy pierwszym wejściu tworzone jest konto administratora.

| Komenda | Opis |
| --- | --- |
| `npm run dev` | Tryb developerski (`localhost:5173` + API `localhost:3000`) |
| `npm run build` | Kompilacja frontendu (`dist/`) i serwera (`dist-server/`) |
| `npm run reset-auth` | Reset kont i sesji bez usuwania zapisanych map |

## Konfiguracja i wdrożenie
Zmienne środowiskowe (wzór w `.env.example`): `PORT`, `DB_PATH`, `TRUST_PROXY`, `COOKIE_SECURE`, `SETUP_TOKEN`.  
Dane zapisywane są w pliku SQLite (`./data/office-maps.db`) — do hostingu wystarczy VPS lub platforma z trwałym wolumenem (Railway, Render, Fly.io).
