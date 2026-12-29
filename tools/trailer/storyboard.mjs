/**
 * Takes one still from every shot of the rendered trailer, and one sheet of them all: the storyboard.
 *
 *   npm run render && node storyboard.mjs     -> out/storyboard/*.jpg and out/storyboard.jpg
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const FPS = 30, BPM = 92;
const at = (beat) => Math.round((beat * 60 * FPS) / BPM);
// [name, beat to show]: keep in step with timeline.ts when shots move.
const STILLS = [
  ['01-deck', 5], ['02-ashcombe', 10], ['03-ashcombe-crane', 15], ['04-cheat', 21], ['05-deadwood', 30],
  ['06-letters', 38], ['07-stranger', 45], ['08-ages-1543', 48.5], ['09-ages-1926', 54.5], ['10-ages-today', 62],
  ['11-play-river', 67], ['12-play-deadwood', 73], ['13-play-vegas', 79], ['14-play-macau', 85.5],
  ['15-today', 94], ['16-title', 102],
];
const out = path.join(here, 'out', 'storyboard');
fs.mkdirSync(out, { recursive: true });
const video = path.join(here, 'out', 'still-ours-trailer.mp4');
for (const [name, beat] of STILLS) {
  const t = (at(beat) / FPS).toFixed(3);
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-ss', t, '-i', video, '-frames:v', '1', '-q:v', '3', path.join(out, name + '.jpg')]);
  console.log(name, 'at', t + ' s');
}
execFileSync('ffmpeg', ['-y', '-v', 'error', '-pattern_type', 'glob', '-i', path.join(out, '*.jpg'), '-vf', 'scale=640:-1,tile=4x4:padding=8:margin=8:color=0x111111', '-frames:v', '1', '-q:v', '3', path.join(here, 'out', 'storyboard.jpg')]);
console.log('out/storyboard.jpg');
