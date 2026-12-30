# Lontra: zasady projektu

Aplikacja PWA do nauki włoskiego (A0 → B1) dla osoby polskojęzycznej, 15 minut dziennie. Właściciel nie jest programistą: decyzje tłumacz prostym językiem, po polsku.

## Komendy
- `npm run dev`: podgląd na komputerze
- `npm test`: wszystkie testy
- `npm run validate`: sprawdzenie samych lekcji
- `npm run build`: sprawdzenie typów i lekcji, potem gotowa aplikacja w `dist/`
- `node scripts/e2e.mjs`: przejście aplikacji w przeglądarce (najpierw `npm run build`; szybciej w częściach naraz: `E2E_PART=1/2` i `E2E_PART=2/2`)
- `node scripts/podglad.mjs`: wersja próbna do pokazania w Claude (bez mikrofonu, kopii i trybu offline)
- `node scripts/icons.mjs`: ikony PNG z `public/icon.svg`

## Zasady
- Bez konta i serwera. Postępy są tylko w IndexedDB, nagrania głosu tylko w pamięci.
- Trzy równe filary: słownictwo, gramatyka, mówienie.
- Nie dodawaj funkcji spoza ustalonego zakresu. Pomysły zapisuj w `IDEAS.md`.
- Interfejs po polsku. O uczącym się po włosku w formie męskiej („sono polacco”).
- Włoski tekst zawsze przez komponent `It` (krój szeryfowy, `lang="it"`).
- Literówka lub brak akcentu to ostrzeżenie. Zły rodzajnik, końcówka albo akcent zmieniający znaczenie (e/è) to błąd. Zawsze poprawna forma i „dlaczego”.
- Rozpoznawanie mowy to dodatek; nic nie może od niego zależeć.
- Spokojny wygląd, duże przyciski, tryb jasny i ciemny. Kolory tylko ze zmiennych w `src/index.css`.

## Lekcje
- Jeden plik JSON na lekcję w `src/content/lessons/`, schemat w `src/content/schema.ts`.
- Nowa lekcja: skopiuj istniejącą, zmień `id` i `order`, uruchom `npm run validate`.
- Nie zmieniaj `id` lekcji, słów ani ćwiczeń: to klucze zapisanych postępów.
- Rzeczowniki z rodzajnikiem. W `it` podawaj wszystkie naturalne warianty tłumaczenia.

## Budowa
- `src/lib/check.ts` sprawdzanie odpowiedzi, `srs.ts` FSRS, `session.ts` układanie sesji, `progress.ts` zapis wyniku kroku, `state.ts` kształt danych, `mistakes.ts` powroty błędów, `backup.ts` kopia, `store.ts` stan i zapis.
- `src/steps/` pojedyncze kroki sesji, `src/screens/` ekrany.
- Zmiana kształtu danych wymaga nowej `VERSION` w `backup.ts` i migracji starych plików.
- Commit po każdym etapie.
