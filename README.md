# Office IT Maps ◫

Nowoczesna, bezpieczna aplikacja webowa do **projektowania rzutów budynków i pięter biurowych (CAD 2D)**, **wizualizacji topologii sieci** oraz **ewidencji infrastruktury IT**.

---

## ✨ Główne możliwości

### 1. Zarządzanie budynkami i piętrami (Dashboard)
- **Hierarchia `Budynek → Piętra / Rzuty`:** tworzenie i edycja wielu lokalizacji/biurowców wraz z przypisanymi piętrami.
- **Miniatury SVG na żywo:** każda karta piętra generuje poglądowy rzut pomieszczeń, ścian i rozmieszczenia sprzętu IT.
- **Statystyki KPI:** łączna liczba budynków, pięter, urządzeń IT (aktywne / w serwisie) oraz połączeń kablowych.
- **Szablony i klonowanie pięter:** start od pustego rzutu, szablonu przykładowego biura IT lub duplikatu istniejącego piętra jednym kliknięciem.
- **Globalna wyszukiwarka międzybudynkowa:** wyszukiwanie pracownika, adresu IP, numeru seryjnego (S/N), MAC lub modelu we wszystkich budynkach naraz z natychmiastowym przejściem i podświetleniem urządzenia na mapie.

### 2. Interaktywny silnik mapy CAD 2D
- **Narzędzia architektoniczne:**
  - `Ściana (W)` — bezpośrednie rysowanie ścian z podglądem długości w metrach (`40 px = 1 m`, przyciąganie co 45°, `Alt` = dowolny kąt).
  - `Pokój (B)` — rysowanie 4 połączonych ścian jednym przeciągnięciem prostokąta z podglądem wymiarów i powierzchni w `m²`.
  - Proceduralne renderowanie ścian (pionowych i poziomych), okien, drzwi z łukiem otwierania oraz stref z automatycznym wyliczaniem metrażu (`m²`).
- **Topologia okablowania (`Kabel — C`):**
  - Prowadzenie **ortogonalne 90° (CAD)** z zaokrąglonymi narożnikami lub **łukowe (krzywe Beziera)**.
  - Typy połączeń: **Ethernet RJ45 (LAN)**, **Światłowód (Fiber)**, **Zasilanie 230V**, **Wideo (HDMI/DP)**.
  - Klikanie i edycja istniejących kabli (zmiana medium, etykieta trasy, rozłączanie) oraz podgląd na żywo podczas łączenia.
- **Precyzyjna edycja:**
  - **Smart Guides** — automatyczne linie wyrównania do środków i krawędzi sąsiednich obiektów.
  - **8-punktowe skalowanie świadome obrotu** z podglądem wymiarów (`m × m`) i kąta (`°`).
  - **Wyrównywanie i rozkładanie grup** (do lewej/prawej/góry/dołu/środka oraz równomierny rozkład poziomy/pionowy).
  - **Schowek `Ctrl+C` / `Ctrl+V`** działający również pomiędzy różnymi piętrami, historia `Undo / Redo` (`Ctrl+Z` / `Ctrl+Y`) oraz blokowanie obiektów (`L`).
  - **Minimapa, dynamiczna linijka skali metrycznej, tooltip podglądu i menu kontekstowe (PPM)**.

### 3. Ewidencja sprzętu IT i eksporty
- Pełna karta urządzenia w Inspektorze: pracownik, dział, status (`Aktywny`, `W naprawie`, `Zapasowy`, `Wycofany`), model, specyfikacja CPU/RAM/Dysk, IP, MAC, S/N, port switcha, gniazda ścienne LAN / Patch Panel.
- Tabela inwentaryzacyjna z filtrowaniem po typie i statusie oraz szybkim centrowaniem na mapie (na ekranach mobilnych automatycznie zamieniająca się w czytelne karty urządzeń).
- **Eksporty:** wysokiej rozdzielczości obraz **PNG (2× HiDPI)**, arkusz **CSV (UTF-8 BOM pod MS Excel)** oraz pełny backup/import **JSON** (z menu `Więcej ▾`).
- **Motyw ciemny (Graphite Studio) i jasny (Warm Alabaster)** z trwałym zapisem preferencji użytkownika.

### 4. Pełna responsywność i obsługa dotykowa (Desktop / Tablet / Smartfon)
- **Adaptacyjny układ (`1240px` / `1024px` / `720px` / `520px`)** oparty na jednostkach `100dvh` (brak zasłaniania interfejsu przez pasek przeglądarki na iOS Safari i Chrome Android).
- **Wysuwane szuflady boczne (Drawery):** na ekranach `< 1024px` panele `Paleta` i `Właściwości` działają jako płynne szuflady z automatycznym chowaniem palety po umieszczeniu obiektu na mapie.
- **Gesty dotykowe na mapie:** przybliżanie dwoma palcami (**pinch-to-zoom**), przesuwanie widoku, powiększone pola trafienia uchwytów skalowania i obrotu dla ekranów dotykowych (`pointer: coarse`), blokada przypadkowego odświeżania strony (`touch-action: none`) oraz **długie przytrzymanie palcem (long-press)** otwierające menu kontekstowe.

---

## 🛠️ Stack technologiczny

| Warstwa | Technologia | Rola w projekcie |
|---|---|---|
| **Frontend UI** | **React 19 + TypeScript 5 + Vite 6** | Komponenty interfejsu, Dashboard budynków, Inspektor, Ewidencja |
| **Silnik graficzny** | **Custom HTML5 Canvas 2D Engine (TS)** | Renderowanie architektoniczne 60 FPS, zoom/pan, Smart Guides, minimapa |
| **Backend API** | **Node.js (≥ 22.5 / 24 LTS) + Express 5 + TS** | REST API, autoryzacja sesyjna, walidacja, serwowanie SPA |
| **Baza danych** | **SQLite (`node:sqlite` w trybie WAL)** | Lokalna baza transakcyjna ACID (`./data/office-maps.db`) |
| **Bezpieczeństwo** | **Helmet (CSP), `crypto.scrypt`, CSRF, Zod 4, Rate Limit** | Ochrona haseł, sesji `HttpOnly`, nagłówków HTTP i walidacji danych |

---

## 🔐 Architektura bezpieczeństwa

1. **Bezpieczne hashowanie haseł (`scrypt`):** hasła są solone indywidualną 16-bajtową solą kryptograficzną i hashowane algorytmem `crypto.scrypt`, a porównywanie odbywa się w stałym czasie (`crypto.timingSafeEqual`) wraz z ochroną przed enumeracją loginów po czasie odpowiedzi (`DUMMY_PASSWORD_HASH`).
2. **Sesje `HttpOnly` + hashowane identyfikatory sesji:** token sesji przesyłany jest wyłącznie w ciasteczku `HttpOnly; SameSite=Lax` (z flagą `Secure` po HTTPS), a w bazie SQLite przechowywany jest wyłącznie jego skrót **SHA-256**.
3. **Ochrona CSRF:** każde żądanie modyfikujące stan (`POST`, `PUT`, `DELETE`) wymaga poprawnego nagłówka `X-CSRF-Token` powiązanego z aktywną sesją.
4. **Rygorystyczna walidacja schematów (Zod 4):** wszystkie dane wejściowe API (logowanie, budynki, piętra, współrzędne i właściwości obiektów) przechodzą walidację typów i limitów rozmiaru.
5. **Parametryzowane zapytania SQL (`Prepared Statements`):** całkowita odporność na SQL Injection.
6. **Nagłówki `Helmet` + `Content-Security-Policy` + Rate Limiting:** blokada osadzania w ramkach (`frame-ancestors 'none'`), ukrycie `X-Powered-By`, ochrona przed XSS, CSV Formula Injection oraz limit prób logowania (anty-brute-force).

---

## 🚀 Szybki start (lokalnie)

### Wymagania
- **Node.js 22.5+** (zalecane **Node.js 24 LTS** ze względu na wbudowany natywny moduł `node:sqlite`).

### Instalacja i uruchomienie produkcyjne
```bash
npm install
npm run build
npm start
```
Aplikacja będzie dostępna pod adresem: **`http://localhost:3000`**.  
Przy pierwszym uruchomieniu kreator poprosi o utworzenie konta administratora.

### Tryb developerski (Hot Reload klienta i serwera)
```bash
npm run dev
```
- Frontend Vite HMR: `http://localhost:5173` (z automatycznym proxy `/api` do `localhost:3000`)
- Backend Express (`tsx watch`): `http://localhost:3000`

---

## ⌨️ Skróty klawiszowe w edytorze mapy

| Skrót | Działanie |
|---|---|
| `V` | Narzędzie Wskaźnik (zaznaczanie i przesuwanie) |
| `H` lub `Spacja + Przeciągnięcie` | Przesuwanie widoku mapy (Pan) |
| `W` | Rysowanie pojedynczej ściany (`Alt` = dowolny kąt) |
| `B` | Rysowanie całego pokoju (4 ściany naraz z metrażem `m²`) |
| `C` | Łączenie urządzeń kablem |
| `F` lub `Ctrl + 0` | Dopasuj cały rzut do ekranu (Fit to Content) |
| `R` / `Shift + R` | Obrót zaznaczonych elementów o `+45°` / `-45°` |
| `L` | Zablokuj / Odblokuj zaznaczone elementy |
| `Ctrl + C` / `Ctrl + V` | Kopiuj / Wklej (działa również między piętrami) |
| `Ctrl + D` | Duplikuj zaznaczone elementy |
| `Ctrl + Z` / `Ctrl + Y` | Cofnij / Ponów |
| `Delete` / `Backspace` | Usuń zaznaczone elementy lub kabel |
| `Escape` | Anuluj bieżące narzędzie / odznacz |
| `Prawy przycisk myszy` / `Long-press (dotyk)` | Otwórz menu kontekstowe elementu, kabla lub mapy |
| `Dwuklik` | Szybka edycja obiektu w Inspektorze (lub dopasowanie widoku na pustym tle) |
| `Kółko myszy` / `Pinch dwoma palcami` | Płynne przybliżanie i oddalanie mapy względem kursora / palców |

---

## ☁️ Wdrożenie na hosting (Cloud / VPS / Netlify)

### Wariant 1 — Bez zmian w kodzie (Railway, Fly.io, Render, VPS / Docker) — **Zalecany**
Ponieważ aplikacja używa serwera Node.js (Express) oraz lokalnego pliku bazy SQLite (`./data/office-maps.db`), najlepiej wdrożyć ją na hostingu wspierającym stały wolumen dyskowy (Persistent Volume):
- **VPS (np. Mikr.us, Hetzner, OVH, DigitalOcean)** z PM2 lub Dockerem,
- **Railway / Fly.io / Render** z zamontowanym trwałym wolumenem w katalogu `/app/data`.

Zmienne środowiskowe (opcjonalne):
- `PORT` — port HTTP (domyślnie `3000`)
- `DB_PATH` — ścieżka do pliku SQLite (domyślnie `./data/office-maps.db`)
- `NODE_ENV=production` — włącza obsługę `trust proxy` i flagę `Secure` dla ciasteczek po HTTPS.

### Wariant 2 — Hosting Serverless (Netlify / Vercel)
Platformy typowo serverless (takie jak **Netlify** czy **Vercel**) uruchamiają backend jako krótkotrwałe funkcje bez trwałego dysku lokalnego — zapis do lokalnego pliku `.db` nie będzie tam zachowywany między wywołaniami. Aby wdrożyć aplikację na Netlify:
1. Zbudowany frontend (`dist/`) publikujesz bezpośrednio na Netlify CDN.
2. Endpointy Express przenosisz do **Netlify Functions**.
3. Lokalny `node:sqlite` podmieniasz w `server/db.ts` na chmurową bazę serverless:
   - **Turso (libSQL)** — chmurowy, rozproszony odpowiednik SQLite (niemal identyczny dialekt SQL), lub
   - **PostgreSQL (Neon / Supabase)** — pełna relacyjna baza chmurowa dla wielu jednoczesnych instancji.

---

## 📁 Struktura projektu

```text
├── public/
│   └── favicon.svg                # Ikona aplikacji (SVG)
├── server/
│   ├── index.ts                   # Serwer Express 5, endpointy REST, CSP, rate limiting
│   ├── db.ts                      # Baza SQLite (WAL) i inicjalizacja schematu
│   ├── security.ts                # Hashowanie scrypt (timing-safe), sesje HttpOnly, CSRF
│   └── schemas.ts                 # Schematy walidacji Zod 4
├── src/
│   ├── components/
│   │   ├── AuthScreen.tsx         # Logowanie i pierwsza konfiguracja konta admina
│   │   ├── BuildingsDashboard.tsx # Strona zarządzania budynkami i piętrami z miniaturami
│   │   ├── Palette.tsx            # Paleta obiektów z wyszukiwarką i siatką kategorii 3×2
│   │   ├── Inspector.tsx          # Panel właściwości obiektów, kabli i wyrównywania
│   │   └── InventoryModal.tsx     # Responsywna tabela / karty ewidencji sprzętu IT i CSV
│   ├── data/
│   │   └── assets.ts              # Definicje ikon SVG, typów kabli, statusów i szablonu
│   ├── engine/
│   │   └── OfficeCanvas.ts        # Silnik mapy CAD 2D (60 FPS, dotyk + mysz)
│   ├── services/
│   │   ├── api.ts                 # Klient HTTP z obsługą ciasteczek i CSRF
│   │   └── exporters.ts           # Eksport PNG (HiDPI), CSV i JSON
│   ├── styles/
│   │   └── global.css             # Responsywny system stylów (Graphite Studio & Warm Alabaster)
│   ├── types/
│   │   └── map.ts                 # Interfejsy TypeScript
│   ├── App.tsx                    # Główny kontroler widoków, nagłówka i edytora
│   └── main.tsx                   # Punkt wejścia React
├── data/
│   └── office-maps.db             # Plik bazy danych SQLite (tworzony automatycznie)
├── index.html                     # Punkt wejścia aplikacji Vite
├── vite.config.ts                 # Konfiguracja bundlera Vite i proxy API
├── tsconfig.json                  # Konfiguracja TypeScript (klient React)
├── tsconfig.server.json           # Konfiguracja TypeScript (serwer Express)
└── package.json                   # Skrypty i zależności projektu
```
