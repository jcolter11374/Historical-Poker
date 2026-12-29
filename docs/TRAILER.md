# The trailer

A 69-second trailer for *Still Ours*, built from the game's own paintings, music, sounds and real recorded play. It is made with [Remotion](https://www.remotion.dev/), which builds a video from React code, so every shot, caption and cut is a line of code you can change and render again.

Everything is in `tools/trailer/`. It is its own small project with its own `package.json`; the game does not depend on it and it is not part of the site build.

## What is in it

| Bars of music | Shot | What you see |
| --- | --- | --- |
| 1 to 12 | The feud | Six paintings from the opening montage, with slow camera moves and short captions: the deck, 1543, 1836, 1876, the letters, the stranger of 2005 |
| 13 to 16 | The ages | Thirteen chapter title paintings, one a beat, each with its year and place, and a card dealt on every cut |
| 17 to 22 | Real play | Four clips recorded from the game: the riverboat, Deadwood, Las Vegas, Macau |
| 23 and 24 | Today | The empty table in Macau: "Somebody has to end it." |
| 25 on | Title | *Still Ours*, the tagline, where to play, and the "Powered by RSDP Live!" credit |

The trailer stops at Macau. It does not show the wedding or say who the stranger is, the same rule the game's opening montage follows.

## The files

| What | Where |
| --- | --- |
| **The shot list (the storyboard): pictures, captions, camera moves, lengths** | `tools/trailer/src/timeline.ts` |
| How each kind of shot is drawn | `tools/trailer/src/Trailer.tsx` |
| Paintings, sized for video | `tools/trailer/public/art/` (made by `prepare-art.py` from the 2752 px originals) |
| Clips of real play | `tools/trailer/public/clips/` (made by `record-clips.cjs`, then `cut-clips.sh`) |
| Music | `tools/trailer/public/music.wav` (made by `make-music.py` from `public/music/last-table.mp3`) |
| Card and chip sounds | `tools/trailer/public/sfx/` (made by `make-sfx.cjs` from the game's sound recipes) |
| Fonts (Rye, IM Fell English, the game's own; SIL Open Font License) | `tools/trailer/public/fonts/` |

## Rendering it

```bash
cd tools/trailer
npm install
python3 make-music.py   # once: cuts public/music.wav from the game's Macau tune (13 MB, not kept in git)
npm run studio        # opens Remotion's editor in the browser: scrub, play, see changes live
npm run render        # writes out/still-ours-trailer.mp4 (about two and a half minutes)
npm run storyboard    # one still from each shot, and out/storyboard.jpg with all of them
python3 check-sync.py # measures sound against picture in the rendered file
```

Remotion downloads its own headless browser the first time. Where it cannot (a locked-down machine), point it at a Chromium you have: `TRAILER_CHROMIUM=/path/to/chrome-headless-shell npm run render`.

## How the sound stays in step with the picture

The music is "Cotai Lights", the Macau tune, at 92 beats a minute. Everything in the trailer is timed in **beats**, not seconds:

- `make-music.py` cuts the tune on exact sample positions, so beat N of the trailer's music is at N × 60 / 92 seconds. It uses bars 9 to 32, then bars 1 and 2 again under the title (the tune's home chord), fading out.
- `timeline.ts` gives every shot a length in beats, and `at(beat)` turns a beat into a frame with the same sum.
- Each sound effect is started in `Trailer.tsx` on the same frame as the cut it belongs to (a card on each year, chips on each play clip and on the title). Each sound file starts on its first sample.
- The video is rendered in one piece, never joined from parts.

`check-sync.py` then measures the finished file: it finds the picture's hard cuts, the music's beats and each sound effect, and prints the gaps. On the first cut every gap was under 18 ms; one frame is 33 ms.

## Changing things

- **A caption, a picture, a camera move, a shot's length:** edit `src/timeline.ts`. Keep lengths in whole beats (four to a bar) so cuts stay on the music. If the total length changes, change the bar counts in `make-music.py` to match and run it.
- **Other seconds of play:** run the game (`npm run dev -- --port 5199` in the repo root), then `node tools/trailer/record-clips.cjs <chapter-id> 40` (add `HINT=1` to have it ask for hints). It plays the chapter for real, in real time, and saves `/tmp/trailer-clips/<chapter-id>.mp4`. Pick your seconds, set the start times in `cut-clips.sh` and run it. The clips are real play: fair deals and the game's own bots, nothing staged.
- **Other music:** change the file name, tempo and bars in `make-music.py`, and `BPM` in `src/timeline.ts`.
- **A new painting:** add its name to `prepare-art.py` and run it on the folder of originals.

## Licence note

Remotion is free for individuals and for companies of up to three people; larger companies need a paid licence (see remotion.dev/license). Nothing of Remotion's ships in the game.
