/**
 * Renders the trailer's sound effects to public/sfx/*.wav.
 *
 *   node tools/trailer/make-sfx.cjs
 *
 * The recipes are copied from the game's own src/ui/sound.ts (filtered noise and short
 * tones, made with Web Audio), run in an OfflineAudioContext in headless Chromium, so the
 * trailer's card and chip sounds are the game's. Every file starts on its first sample:
 * the sound's attack is within 5 ms of time zero, which is what keeps it in step with
 * the picture when Trailer.tsx starts it on the frame of a cut.
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const page_fn = async () => {
  const SR = 48000;
  let noise;
  // A fixed seed, so re-rendering gives the same files.
  let seed = 1543;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  function swish(c, out, t, o) {
    const src = c.createBufferSource(); src.buffer = noise;
    const f = c.createBiquadFilter(); f.type = 'bandpass';
    f.frequency.setValueAtTime(o.freq, t);
    if (o.sweepTo) f.frequency.exponentialRampToValueAtTime(o.sweepTo, t + o.dur);
    f.Q.value = o.q;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.gain, t + o.dur * 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    src.connect(f).connect(g).connect(out);
    src.start(t, rnd() * 0.5, o.dur + 0.05);
  }
  function ping(c, out, t, freq, gain, dur = 0.09) {
    const osc = c.createOscillator(); osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.92, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(out); osc.start(t); osc.stop(t + dur + 0.02);
  }
  function clack(c, out, t, gain) {
    ping(c, out, t, 2600 + rnd() * 900, gain * 0.5, 0.06);
    ping(c, out, t + 0.002, 4100 + rnd() * 900, gain * 0.25, 0.04);
    swish(c, out, t, { dur: 0.03, freq: 5200, q: 2, gain: gain * 0.6 });
  }
  function thump(c, out, t, gain) {
    const osc = c.createOscillator(); osc.type = 'sine';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(60, t + 0.12);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    osc.connect(g).connect(out); osc.start(t); osc.stop(t + 0.2);
    swish(c, out, t, { dur: 0.04, freq: 900, q: 1, gain: gain * 0.3 });
  }
  const RECIPES = {
    // The game's "deal": one card sliding off the deck.
    deal: [0.2, (c, o) => swish(c, o, 0, { dur: 0.11, freq: 2400, q: 0.9, gain: 0.32, sweepTo: 1300 })],
    // The game's "chips": a bet pushed in.
    chips: [0.5, (c, o) => { for (let i = 0; i < 6; i++) clack(c, o, i * 0.045 + (i ? rnd() * 0.02 : 0), 0.45 - i * 0.05); }],
    // The game's "win": a pot pulled in.
    win: [0.7, (c, o) => { for (let i = 0; i < 9; i++) clack(c, o, i * 0.04 + (i ? rnd() * 0.02 : 0), 0.4); }],
    // One knuckle on the table (half of the game's "check").
    knock: [0.3, (c, o) => thump(c, o, 0, 0.5)],
  };
  const result = {};
  for (const [name, [dur, recipe]] of Object.entries(RECIPES)) {
    const c = new OfflineAudioContext(1, Math.ceil(SR * dur), SR);
    noise = c.createBuffer(1, SR, SR);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
    recipe(c, c.destination);
    const buf = await c.startRendering();
    result[name] = Array.from(buf.getChannelData(0));
  }
  return result;
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const sounds = await page.evaluate(page_fn);
  await browser.close();
  const out = path.join(__dirname, 'public', 'sfx');
  fs.mkdirSync(out, { recursive: true });
  for (const [name, samples] of Object.entries(sounds)) {
    const n = samples.length;
    const wav = Buffer.alloc(44 + n * 2);
    wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write('WAVEfmt ', 8);
    wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(48000, 24); wav.writeUInt32LE(96000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
    wav.write('data', 36); wav.writeUInt32LE(n * 2, 40);
    let peak = 0, first = -1;
    samples.forEach((s, i) => {
      const a = Math.abs(s); if (a > peak) peak = a; if (first < 0 && a > 0.01) first = i;
      wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), 44 + i * 2);
    });
    fs.writeFileSync(path.join(out, name + '.wav'), wav);
    console.log(name, (n / 48000).toFixed(2) + ' s', 'peak', peak.toFixed(2), 'first sound at', (first / 48).toFixed(1) + ' ms');
  }
})();
