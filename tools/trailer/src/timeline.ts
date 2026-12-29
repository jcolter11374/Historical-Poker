/**
 * The trailer's shot list. This file is the storyboard: change a caption, a picture, a
 * camera move or a length here, and Trailer.tsx draws it.
 *
 * Everything is timed in BEATS of the music (92 a minute, four to a bar), never in seconds
 * or frames, and every cut and every sound effect is placed with `at(beat)`. The music file
 * (make-music.py) is cut so that beat N is at N * 60 / 92 seconds. That is what keeps the
 * sound in step with the picture: a cut, its card sound and the drum all come from one sum.
 */
export const FPS = 30;
export const BPM = 92;
/** The frame a beat starts on. */
export const at = (beat: number): number => Math.round((beat * 60 * FPS) / BPM);
export const BAR = 4;

/** Where the camera looks: x and y are a point in the picture (0 to 1), zoom is how far in. */
export interface View { x: number; y: number; zoom: number }

export interface StoryShot {
  kind: 'story';
  id: string;
  beats: number;
  image: string;
  from: View;
  to: View;
  /** Small line over the caption: when and where. */
  when?: string;
  /** One or two lines. The second comes in halfway through the shot. */
  caption: string[];
}
export interface AgesShot {
  kind: 'ages';
  id: string;
  /** One picture a beat; the last one holds for `holdBeats`. */
  holdBeats: number;
  stops: { image: string; year: string; place: string }[];
  caption: string;
}
export interface PlayShot {
  kind: 'play';
  id: string;
  beats: number;
  /** A clip of real play in public/clips/. */
  clip: string;
  caption: string;
}
export interface TitleShot { kind: 'title'; id: string; beats: number; image: string }
export type Shot = StoryShot | AgesShot | PlayShot | TitleShot;

export const SHOTS: Shot[] = [
  // Bars 1 to 8: the feud, slowly.
  {
    kind: 'story', id: 'deck', beats: 2 * BAR, image: 'art/title-screen.jpg',
    from: { x: 0.62, y: 0.62, zoom: 1.45 }, to: { x: 0.56, y: 0.56, zoom: 1.12 },
    caption: ['One painted deck of cards.'],
  },
  {
    kind: 'story', id: 'ashcombe', beats: 2 * BAR, image: 'art/montage-opening-1-ashcombe.jpg',
    from: { x: 0.3, y: 0.55, zoom: 1.5 }, to: { x: 0.82, y: 0.42, zoom: 1.5 },
    when: 'Ashcombe Hall, 1543',
    caption: ['An Avery wins it at the table.', '“A Crane does not forget.”'],
  },
  {
    kind: 'story', id: 'cheat', beats: 2 * BAR, image: 'art/montage-opening-2-cheat.jpg',
    from: { x: 0.5, y: 0.45, zoom: 1.08 }, to: { x: 0.58, y: 0.58, zoom: 1.5 },
    when: 'The Mississippi, 1836',
    caption: ['A Crane cheats an Avery out of it. Smiling.'],
  },
  {
    kind: 'story', id: 'deadwood', beats: 2 * BAR, image: 'art/montage-opening-3-deadwood.jpg',
    from: { x: 0.34, y: 0.52, zoom: 1.45 }, to: { x: 0.62, y: 0.5, zoom: 1.45 },
    when: 'Deadwood, 1876',
    caption: ['Crane’s grandson rides in for it.', 'An Avery is waiting for him.'],
  },
  // Bars 9 to 12: the feud goes quiet and strange.
  {
    kind: 'story', id: 'letters', beats: 2 * BAR, image: 'art/montage-opening-4-letters.jpg',
    from: { x: 0.45, y: 0.45, zoom: 1.1 }, to: { x: 0.66, y: 0.6, zoom: 1.4 },
    when: 'Chicago, Las Vegas, Paris: 1926 to 1992',
    caption: ['Then the letters begin.', 'No Avery answers.'],
  },
  {
    kind: 'story', id: 'stranger', beats: 2 * BAR, image: 'art/montage-opening-5-stranger.jpg',
    from: { x: 0.4, y: 0.5, zoom: 1.1 }, to: { x: 0.66, y: 0.45, zoom: 1.55 },
    when: 'Las Vegas, 2005',
    caption: ['A stranger sits down and plays as if the deck were already theirs.'],
  },
  // Bars 13 to 16: every age of the game, a picture a beat, a card dealt on each.
  {
    kind: 'ages', id: 'ages', holdBeats: 4,
    caption: 'Fourteen chapters. Five hundred years of poker.',
    stops: [
      { image: 'art/painted-deck-title.jpg', year: '1543', place: 'Ashcombe Hall' },
      { image: 'art/north-road-title.jpg', year: '1763', place: 'The Great North Road' },
      { image: 'art/gaming-house-title.jpg', year: '1817', place: 'New Orleans' },
      { image: 'art/riverboat-title.jpg', year: '1836', place: 'The Mississippi' },
      { image: 'art/camp-title.jpg', year: '1863', place: 'Tennessee' },
      { image: 'art/last-hand-title.jpg', year: '1876', place: 'Deadwood' },
      { image: 'art/back-room-title.jpg', year: '1926', place: 'Chicago' },
      { image: 'art/desert-classic-title.jpg', year: '1972', place: 'Las Vegas' },
      { image: 'art/cercle-title.jpg', year: '1992', place: 'Paris' },
      { image: 'art/boardwalk-title.jpg', year: '1995', place: 'Atlantic City' },
      { image: 'art/boom-title.jpg', year: '2005', place: 'Online' },
      { image: 'art/big-o-title.jpg', year: '2019', place: 'The English Midlands' },
      { image: 'art/last-table-title.jpg', year: 'Today', place: 'Macau' },
    ],
  },
  // Bars 17 to 22: real hands, recorded from the game (record-clips.cjs).
  { kind: 'play', id: 'play-river', beats: 6, clip: 'clips/riverboat.mp4', caption: 'Play the real games of every age' },
  { kind: 'play', id: 'play-deadwood', beats: 6, clip: 'clips/last-hand.mp4', caption: 'By the rules of the year you are in' },
  { kind: 'play', id: 'play-vegas', beats: 6, clip: 'clips/desert-classic.mp4', caption: 'Against rivals with tells to read' },
  { kind: 'play', id: 'play-macau', beats: 6, clip: 'clips/last-table.mp4', caption: 'With hints that teach you as you go' },
  // Bars 23 and 24: today.
  {
    kind: 'story', id: 'today', beats: 2 * BAR, image: 'art/montage-opening-6-today.jpg',
    from: { x: 0.5, y: 0.45, zoom: 1.06 }, to: { x: 0.5, y: 0.62, zoom: 1.5 },
    when: 'Macau, today',
    caption: ['Two families. One deck.', 'Somebody has to end it.'],
  },
  // Bar 25 on: the music comes home and the title holds while it fades.
  { kind: 'title', id: 'title', beats: 2.5 * BAR, image: 'art/title-screen.jpg' },
];

export const TAGLINE = 'Five hundred years, two families, one deck of cards.';
export const WHERE = 'Play free in your browser';
export const ADDRESS = 'jcolter11374.github.io/Historical-Poker';

export const beatsOf = (s: Shot): number => (s.kind === 'ages' ? s.stops.length - 1 + s.holdBeats : s.beats);

/** Each shot with the beat it starts on. */
export const PLACED = SHOTS.reduce<{ shot: Shot; beat: number }[]>((acc, shot) => {
  const last = acc[acc.length - 1];
  return [...acc, { shot, beat: last ? last.beat + beatsOf(last.shot) : 0 }];
}, []);

export const TOTAL_BEATS = PLACED[PLACED.length - 1].beat + beatsOf(SHOTS[SHOTS.length - 1]);
export const TOTAL_FRAMES = at(TOTAL_BEATS);
