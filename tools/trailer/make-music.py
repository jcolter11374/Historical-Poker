"""Cuts the trailer's music out of the game's Macau tune, "Cotai Lights" (public/music/last-table.mp3).

    python3 tools/trailer/make-music.py        (needs ffmpeg and numpy)

The tune is 32 bars at 92 beats a minute (tools/music/pieces.py, last_table). The trailer
uses bars 9 to 32 (the tune, its middle part, the tune again) and then bars 1 and 2 again,
which land on the home chord under the title, fading out. The cut is made on exact sample
positions so that beat N of the trailer is at N * 60 / 92 seconds: Trailer.tsx puts every
cut on a beat with the same sum. Prints how far the notes really sit from that grid, as a check.
"""
import subprocess, os, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SR, BPM = 48000, 92
BEAT = 60 / BPM
BAR = 4 * BEAT
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(HERE, '..', '..', 'public', 'music', 'last-table.mp3'),
                      '-f', 's16le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
a = np.frombuffer(raw, dtype=np.int16).reshape(-1, 2).astype(np.float64) / 32768

start = 0   # the loop is cut to start on beat 1 (its echo wraps round), and the check below confirms it

def bars(first, count):
    s = start + int(round((first - 1) * BAR * SR))
    return a[s:s + int(round(count * BAR * SR))].copy()

body = bars(9, 24)
tail = bars(1, 2.5)
fade = np.linspace(1, 0, int(1.5 * BAR * SR)) ** 1.5
tail[-len(fade):] *= fade[:, None]
out = np.concatenate([body, tail])
k = int(0.004 * SR)                       # 4 ms fade-in so the cut-in does not click
out[:k] *= np.linspace(0, 1, k)[:, None]
out *= 0.9 / np.abs(out).max()

with wave.open(os.path.join(HERE, 'public', 'music.wav'), 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((out * 32767).astype(np.int16).tobytes())
print('music.wav: %.2f s, %.1f bars' % (len(out) / SR, len(out) / SR / BAR))

# Check: do the notes really start on the beat grid? Measures how sharply the sound changes
# every 2 ms (spectral flux), then finds the shift of an eighth-note grid that catches the most
# of it. 0 ms means beat N is at N * 60 / 92 seconds, to within about 10 ms (a video frame is 33).
mono = out.mean(axis=1)
hop, win = 96, 1024
frames = np.lib.stride_tricks.sliding_window_view(mono, win)[::hop]
spec = np.abs(np.fft.rfft(frames * np.hanning(win), axis=1))
flux = np.maximum(0, np.diff(np.log1p(50 * spec), axis=0)).sum(axis=1)
t = (np.arange(len(flux)) + 1) * hop / SR + win / 2 / SR
for name, step in (('eighth notes', BEAT / 2), ('beats', BEAT), ('bars', BAR)):
    best = None
    for off in np.arange(-0.15, 0.15, 0.002):
        idx = np.searchsorted(t, np.arange(0, 62, step) + off)
        score = flux[idx[(idx > 0) & (idx < len(flux))]].sum()
        if best is None or score > best[0]:
            best = (score, off)
    print('%s: note starts sit %+.0f ms from the grid' % (name, best[1] * 1000))
