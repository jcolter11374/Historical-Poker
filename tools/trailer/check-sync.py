"""Checks that the finished trailer's sound is in step with its picture.

    python3 tools/trailer/check-sync.py        (after `npm run render`; needs ffmpeg and numpy)

1. Picture: finds the hard cuts in out/still-ours-trailer.mp4 by comparing each frame with the one before.
2. Sound: takes the file's own sound track, finds where the music's beats sit, and finds each
   card and chip sound by taking the music away and looking for what is left.
3. Prints, for each cut, how far the cut, the beat and the sound effect are from each other.
One video frame is 33 ms; anything inside one frame cannot be seen or heard as out of step.
"""
import subprocess, os, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
VIDEO = os.path.join(HERE, 'out', 'still-ours-trailer.mp4')
SR, FPS, BPM = 48000, 30, 92
BEAT = 60 / BPM

def run(args):
    return subprocess.run(args, capture_output=True, check=True).stdout

# --- picture: mean change between frames, on a small grey copy
w, h = 96, 54
raw = np.frombuffer(run(['ffmpeg', '-v', 'error', '-i', VIDEO, '-vf', f'scale={w}:{h},format=gray', '-f', 'rawvideo', '-']), dtype=np.uint8)
frames = raw.reshape(-1, h * w).astype(np.float32)
diff = np.abs(np.diff(frames, axis=0)).mean(axis=1)          # diff[i]: frame i -> i+1
cuts = [i + 1 for i in range(len(diff)) if diff[i] > 18 and diff[i] > 4 * np.median(diff[max(0, i - 6):i + 7])]

# --- sound
audio = np.frombuffer(run(['ffmpeg', '-v', 'error', '-i', VIDEO, '-f', 's16le', '-ac', '1', '-ar', str(SR), '-']), dtype=np.int16) / 32768
with wave.open(os.path.join(HERE, 'public', 'music.wav')) as f:
    music = np.frombuffer(f.readframes(f.getnframes()), dtype=np.int16).reshape(-1, 2).mean(axis=1) / 32768
# where the music sits in the file: best match of a 10 s stretch
seg = music[SR * 20:SR * 30]
best = max(range(-4800, 4801, 8), key=lambda lag: float(np.dot(seg, audio[SR * 20 + lag:SR * 30 + lag])))
print('music in the finished file is %+.1f ms from where it was placed' % (best / SR * 1000))
n = min(len(audio), len(music) + best) - max(0, best)
a = audio[max(0, best):max(0, best) + n]
m = music[max(0, -best):max(0, -best) + n]
gain = float(np.dot(a[SR * 5:], m[SR * 5:]) / np.dot(m[SR * 5:], m[SR * 5:]))
left = a - gain * m                                            # what is not music: the effects
env = np.convolve(np.abs(left), np.ones(96) / 96, mode='same')
floor = np.median(env) + 1e-6

def effect_near(t):
    """Start of the loudest non-music sound within 150 ms of time t, in seconds, or None."""
    i0 = int((t - 0.15) * SR) - max(0, best)
    win = env[max(0, i0):i0 + int(0.3 * SR)]
    if len(win) == 0 or win.max() < 12 * floor:
        return None
    first = int(np.argmax(win > 0.3 * win.max()))
    return (max(0, i0) + first + max(0, best)) / SR

print('\n   cut at     beat   cut vs beat   sound vs cut')
worst = 0.0
for c in cuts:
    t = c / FPS
    beat = round(t / BEAT * 2) / 2
    d_beat = (t - beat * BEAT) * 1000
    e = effect_near(t)
    d_fx = None if e is None else (e - t) * 1000
    if d_fx is not None:
        worst = max(worst, abs(d_fx))
    worst = max(worst, abs(d_beat))
    print('%8.3f s  %6.1f   %+8.1f ms   %s' % (t, beat, d_beat, 'no effect here' if d_fx is None else '%+.1f ms' % d_fx))
print('\nlargest gap: %.1f ms (one frame is %.1f ms)' % (worst, 1000 / FPS))
