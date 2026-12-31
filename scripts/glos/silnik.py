"""Wspólne funkcje: synteza, rozpoznawanie do kontroli, obróbka i zapis MP3. Wymagania: patrz generuj.py."""
import glob, os, re, unicodedata
import numpy as np

MODELE = os.environ.get('LONTRA_MODELE', 'modele')
_m = {}

def supertonic(text, sid, seed=0, speed=0.95, steps=10):
    import sherpa_onnx as s
    if 'st' not in _m:
        d = glob.glob(f'{MODELE}/**/duration_predictor.int8.onnx', recursive=True)[0].rsplit('/', 1)[0] + '/'
        _m['st'] = s.OfflineTts(s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(num_threads=1, supertonic=s.OfflineTtsSupertonicModelConfig(
            duration_predictor=d + 'duration_predictor.int8.onnx', text_encoder=d + 'text_encoder.int8.onnx', vector_estimator=d + 'vector_estimator.int8.onnx',
            vocoder=d + 'vocoder.int8.onnx', tts_json=d + 'tts.json', unicode_indexer=d + 'unicode_indexer.bin', voice_style=d + 'voice.bin'))))
    g = s.GenerationConfig(); g.sid = sid; g.speed = speed; g.num_steps = steps; g.extra = {'lang': 'it', 'seed': str(seed)}
    r = _m['st'].generate(text, g)
    return np.array(r.samples, np.float32), r.sample_rate

def kokoro(text, voice, speed=0.92):
    if 'ko' not in _m:
        from kokoro_onnx import Kokoro
        _m['ko'] = Kokoro(f'{MODELE}/kokoro-v1.0.onnx', f'{MODELE}/voices-v1.0.bin')
    return _m['ko'].create(text, voice=voice, speed=speed, lang='it')

def rozpoznaj(a, sr):
    import sherpa_onnx as s
    if 'asr' not in _m:
        d = glob.glob(f'{MODELE}/**/*parakeet*/encoder.int8.onnx', recursive=True)[0].rsplit('/', 1)[0] + '/'
        _m['asr'] = s.OfflineRecognizer.from_transducer(encoder=d + 'encoder.int8.onnx', decoder=d + 'decoder.int8.onnx', joiner=d + 'joiner.int8.onnx', tokens=d + 'tokens.txt', num_threads=1, model_type='nemo_transducer')
    pad = np.zeros(sr // 2, np.float32)
    st = _m['asr'].create_stream(); st.accept_waveform(sr, np.concatenate([pad, a, pad])); _m['asr'].decode_stream(st)
    return st.result.text

# Rozpoznawanie czasem zapisuje włoskie słowo cyrylicą lub po hiszpańsku; liczy się brzmienie, nie pisownia.
CYR = dict(zip('абвгдежзийклмнопрстуфхцчшщыэюяіїєґ', 'a b v g d e g s i i c l m n o p r s t u f c z c s s i e u a i i e g'.split()))

def litery(t):
    t = ''.join(CYR.get(c, c) for c in t.lower())
    t = unicodedata.normalize('NFD', t.lower())
    t = re.sub('[^a-z]', '', ''.join(c for c in t if not unicodedata.combining(c)))
    return re.sub(r'(.)\1', r'\1', t.replace('k', 'c').replace('ch', 'c').replace('q', 'c').replace('w', 'u').replace('y', 'i').replace('h', '').replace('j', 'i'))

def blad(ref, hyp):
    """Odległość edycyjna liter w stosunku do długości wzorca."""
    # Liczby zapisane cyframi porównujemy tylko w pozostałej części zdania.
    if re.search(r'\d', hyp): return 0.0
    a, b = litery(ref), litery(hyp)
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[-1] / max(1, len(a))

def obrobka(a, sr, cel=24000):
    from scipy.signal import resample_poly
    from math import gcd
    a = a - a.mean()
    e = np.convolve(np.abs(a), np.ones(sr // 100) / (sr // 100), 'same')
    ok = np.flatnonzero(e > max(0.004, e.max() * 0.02))
    if len(ok): a = a[max(0, ok[0] - sr // 25):ok[-1] + sr // 8]
    if sr != cel: g = gcd(sr, cel); a = resample_poly(a, cel // g, sr // g)
    act = a[np.abs(a) > np.abs(a).max() * 0.05]
    a = a * min(0.1 / (np.sqrt((act ** 2).mean()) + 1e-9), 0.97 / (np.abs(a).max() + 1e-9))
    n = cel // 100; a[:n] *= np.linspace(0, 1, n); a[-n * 3:] *= np.linspace(1, 0, n * 3)
    return a.astype(np.float32)

def mp3(a, path, sr=24000, kbps=40):
    import lameenc
    e = lameenc.Encoder(); e.set_bit_rate(kbps); e.set_in_sample_rate(sr); e.set_channels(1); e.set_quality(2); e.silence()
    with open(path, 'wb') as f: f.write(e.encode((a * 32767).astype(np.int16).tobytes()) + e.flush())
