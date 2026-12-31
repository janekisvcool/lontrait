"""Nagrania lektorów do lekcji: public/glos/*.mp3. Robi tylko te, których brakuje.

Potrzebne raz: pip install sherpa-onnx numpy scipy lameenc
oraz katalog z modelami (zmienna LONTRA_MODELE), rozpakowane z wydań projektu k2-fsa/sherpa-onnx:
  sherpa-onnx-supertonic-3-tts-int8-2026-05-11 (synteza) i sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8 (kontrola).
Użycie: node --experimental-strip-types scripts/glos/lista.mjs > lista.json && python scripts/glos/generuj.py lista.json [część/ile]
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import silnik as s

GLOSY = {'ona': 3, 'on': 8, 'ja': 5}
lista = json.load(open(sys.argv[1]))
if len(sys.argv) > 2:
    i, n = map(int, sys.argv[2].split('/')); lista = lista[i - 1::n]
os.makedirs('public/glos', exist_ok=True)

def tekst(t):
    # Kropka na końcu daje naturalną intonację pojedynczych słów.
    t = t.replace('…', '...')
    t = t[0].upper() + t[1:]
    return t if t[-1] in '.!?' else t + '.'

raport = []
for x in lista:
    plik = f"public/glos/{x['name']}.mp3"
    if os.path.exists(plik): continue
    best = None
    for proba in range(4):
        a, sr = s.supertonic(tekst(x['text']), GLOSY[x['speaker']], seed=proba, speed=0.95 - 0.04 * proba)
        if not len(a): continue
        a = s.obrobka(a, sr)
        b = s.blad(x['text'], s.rozpoznaj(a, 24000))
        if best is None or b < best[0]: best = (b, a)
        if b <= 0.08: break
    s.mp3(best[1], plik + '.tmp'); os.replace(plik + '.tmp', plik)
    if best[0] > 0.2: raport.append({**x, 'blad': round(best[0], 2)}); print(best[0], x['text'], flush=True)
json.dump(raport, open(f"/tmp/raport-{sys.argv[2].replace('/', '-') if len(sys.argv) > 2 else 'all'}.json", 'w'), ensure_ascii=False)
print('KONIEC', len(lista), flush=True)
