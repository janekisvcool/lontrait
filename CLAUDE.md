# Lontra: zasady projektu

Aplikacja PWA do nauki włoskiego (A0 → C1) dla osoby polskojęzycznej, 15 minut dziennie. Właściciel nie jest programistą: decyzje tłumacz prostym językiem, po polsku.

## Komendy
- `npm run dev`: podgląd na komputerze
- `npm test`: wszystkie testy
- `npm run validate`: sprawdzenie samych lekcji
- `npm run build`: sprawdzenie typów i lekcji, potem gotowa aplikacja w `dist/`
- `node scripts/e2e.mjs`: przejście aplikacji w przeglądarce (najpierw `npm run build`; szybciej w częściach naraz: `E2E_PART=1/2` i `E2E_PART=2/2`)
- `node --experimental-strip-types scripts/glos/lista.mjs > lista.json`, potem `python scripts/glos/generuj.py lista.json`: nagrania lektorów, tylko brakujące (wymagania w nagłówku skryptu)
- `node scripts/icons.mjs`: ikony PNG z `public/icon.svg`

## Zasady
- Bez konta i serwera. Postępy są tylko w IndexedDB, nagrania głosu tylko w pamięci.
- Trzy równe filary: słownictwo, gramatyka, mówienie.
- Nie dodawaj funkcji spoza ustalonego zakresu. Pomysły zapisuj w `IDEAS.md`.
- Interfejs po polsku. O uczącym się po włosku w formie męskiej („sono polacco”).
- Włoski tekst zawsze przez komponent `It` (krój szeryfowy, `lang="it"`).
- Literówka lub brak akcentu to ostrzeżenie. Zły rodzajnik, końcówka albo akcent zmieniający znaczenie (e/è) to błąd. Zawsze poprawna forma i „dlaczego”.
- Lektor to nagrania w `public/glos/`; głos urządzenia tylko, gdy nagrania brakuje.
- Ocena wymowy działa w całości na urządzeniu. To pomoc: niczego nie zalicza ani nie blokuje. Nagranie ucznia nigdzie nie jest wysyłane.
- Minimalistyczny wygląd: biel, jeden niebieski akcent, cienkie linie zamiast ramek, włoski dużą szeryfową czcionką. Duże przyciski, tryb jasny i ciemny. Kolory tylko ze zmiennych w `src/index.css`.

## Lekcje
- Jeden plik JSON na lekcję w `src/content/lessons/`, schemat w `src/content/schema.ts`.
- Nowa lekcja: skopiuj istniejącą, zmień `id` i `order`, uruchom `npm run validate`, a potem wygeneruj nagrania. Po każdej zmianie czytanego włoskiego tekstu też (pilnuje tego `npm test`).
- Nie zmieniaj `id` lekcji, słów ani ćwiczeń: to klucze zapisanych postępów.
- Od A2 lekcja ma tekst (`reading`) z pytaniami; na B2–C1 pytania są po włosku.
- Rzeczowniki z rodzajnikiem. W `it` podawaj wszystkie naturalne warianty tłumaczenia.

## Budowa
- `src/lib/check.ts` sprawdzanie odpowiedzi, `srs.ts` FSRS, `session.ts` układanie sesji, `progress.ts` zapis wyniku kroku, `state.ts` kształt danych, `mistakes.ts` powroty błędów, `backup.ts` kopia, `store.ts` stan i zapis.
- `src/content/spoken.ts` co i jakim głosem jest czytane, `src/lib/audio.ts` odtwarzanie i zapis nagrań na później.
- `src/lib/pron/` ocena wymowy: `dsp` dźwięk, `net` model głosek (`public/wymowa/model.bin`), `g2p` pisownia → głoski, `score` porównanie z typowymi pomyłkami, `assess` progi i wskazówki. Progi pochodzą z nagrań rodowitych Włochów.
- `src/steps/` pojedyncze kroki sesji, `src/screens/` ekrany.
- Zmiana kształtu danych wymaga nowej `VERSION` w `backup.ts` i migracji starych plików.
- Commit po każdym etapie.
