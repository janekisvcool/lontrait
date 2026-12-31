# Cudze elementy w aplikacji

- **Model oceny wymowy** (`public/wymowa/model.bin`): Allosaurus, model `uni2005`, https://github.com/xinjli/allosaurus, licencja GPL-3.0 (https://www.gnu.org/licenses/gpl-3.0.html). Zmiana: wagi przekształcone do zapisu 8-bitowego, 2026. Kod odczytu w `src/lib/pron/` napisany od nowa.
- **Nagrania lektorów** (`public/glos/`): mowa syntetyczna z modelu Supertonic 3 (Supertone Inc.), model na licencji OpenRAIL-M, https://github.com/supertone-inc/supertonic. To nie są nagrania prawdziwych osób.
- **Progi oceny wymowy** wyznaczono na nagraniach ze zbioru FLEURS (Google, CC BY 4.0). Samych nagrań nie ma w repozytorium.
- **Czcionka Newsreader**: SIL Open Font License 1.1.
