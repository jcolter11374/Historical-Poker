/**
 * Draws the shot list in timeline.ts. See docs/TRAILER.md.
 *
 * Sound and picture: every <Sequence> below starts at `at(beat)`, the same sum the music was
 * cut with, and each sound effect sits in a <Sequence> with the same `from` as the picture
 * change it belongs to. Nothing is placed by ear or in seconds.
 */
import React from 'react';
import {
  AbsoluteFill, Audio, Easing, Img, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame,
} from 'remotion';
import {
  ADDRESS, PLACED, TAGLINE, WHERE, at, beatsOf,
  type AgesShot, type PlayShot, type StoryShot, type TitleShot, type View,
} from './timeline';

const W = 1920;
const H = 1080;
const DISPLAY = 'Rye';
const STORY = 'IM Fell English';
const GOLD = '#e6c27a';
const CREAM = '#f4e9d2';
/** Frames a slow shot keeps going under the next one, for the dissolve. */
const DISSOLVE = 14;

const fonts = `
@font-face { font-family: 'Rye'; src: url(${staticFile('fonts/Rye-Regular.woff2')}) format('woff2'); }
@font-face { font-family: 'IM Fell English'; src: url(${staticFile('fonts/IMFellEnglish-Regular.woff2')}) format('woff2'); }
@font-face { font-family: 'IM Fell English'; font-style: italic; src: url(${staticFile('fonts/IMFellEnglish-Italic.woff2')}) format('woff2'); }
`;

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = Easing.inOut(Easing.sin);

/** A painting with the camera moving from one view to another. */
const Painting: React.FC<{ image: string; from: View; to: View; frames: number }> = ({ image, from, to, frames }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [0, frames], [0, 1], { ...clamp, easing: ease });
  const zoom = from.zoom + (to.zoom - from.zoom) * p;
  const x = from.x + (to.x - from.x) * p;
  const y = from.y + (to.y - from.y) * p;
  // Put the looked-at point in the middle of the screen, but never show past an edge.
  const edge = (v: number) => Math.min(1 - 0.5 / zoom, Math.max(0.5 / zoom, v));
  const tx = (0.5 - edge(x)) * W * zoom;
  const ty = (0.5 - edge(y)) * H * zoom;
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#000' }}>
      <Img
        src={staticFile(image)}
        style={{ width: W, height: H, objectFit: 'cover', transform: `translate(${tx}px, ${ty}px) scale(${zoom})`, willChange: 'transform' }}
      />
    </AbsoluteFill>
  );
};

/** The game's own way of showing words: on a shaded strip over the painting, never in a box. */
const Strip: React.FC<{ height?: number }> = ({ height = 420 }) => (
  <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height, background: 'linear-gradient(to top, rgba(8,5,3,0.92), rgba(8,5,3,0.6) 45%, rgba(8,5,3,0))' }} />
);

const shadow = '0 3px 18px rgba(0,0,0,0.9), 0 0 4px rgba(0,0,0,0.9)';

const Line: React.FC<{ children: React.ReactNode; inAt: number; outAt: number; size?: number }> = ({ children, inAt, outAt, size = 62 }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [inAt, inAt + 12, outAt - 8, outAt], [0, 1, 1, 0], clamp);
  const rise = interpolate(f, [inAt, inAt + 16], [14, 0], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <div style={{ fontFamily: STORY, fontSize: size, lineHeight: 1.2, color: CREAM, textShadow: shadow, opacity: o, transform: `translateY(${rise}px)` }}>{children}</div>
  );
};

const Story: React.FC<{ shot: StoryShot; frames: number; first: boolean }> = ({ shot, frames, first }) => {
  const f = useCurrentFrame();
  const total = frames + DISSOLVE;
  // Dissolve in over the shot before; the very first shot comes up from black.
  const o = interpolate(f, [0, first ? 30 : DISSOLVE], [0, 1], clamp);
  const half = Math.round(frames / 2);
  const two = shot.caption.length > 1;
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <Painting image={shot.image} from={shot.from} to={shot.to} frames={total} />
      <Strip />
      <div style={{ position: 'absolute', left: 150, right: 150, bottom: 96, textAlign: 'center' }}>
        {shot.when && (
          <div style={{ fontFamily: STORY, fontStyle: 'italic', fontSize: 40, color: GOLD, textShadow: shadow, marginBottom: 10, opacity: interpolate(f, [8, 20, frames - 8, frames], [0, 1, 1, 0], clamp) }}>{shot.when}</div>
        )}
        <div style={{ position: 'relative', height: 80 }}>
          <div style={{ position: 'absolute', inset: 0 }}><Line inAt={10} outAt={two ? half : frames}>{shot.caption[0]}</Line></div>
          {two && <div style={{ position: 'absolute', inset: 0 }}><Line inAt={half + 2} outAt={frames}>{shot.caption[1]}</Line></div>}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** One picture a beat. Each cut is a hard cut on the beat, with a card dealt on the same frame. */
const Ages: React.FC<{ shot: AgesShot }> = ({ shot }) => {
  const f = useCurrentFrame();
  const end = at(beatsOf(shot));
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {shot.stops.map((stop, i) => {
        const from = at(i);
        const last = i === shot.stops.length - 1;
        const frames = (last ? end : at(i + 1)) - from;
        return (
          <React.Fragment key={stop.year}>
            <Sequence from={from} durationInFrames={frames}>
              <Painting image={stop.image} from={{ x: 0.5, y: 0.5, zoom: 1.04 }} to={{ x: 0.5, y: 0.5, zoom: last ? 1.16 : 1.09 }} frames={frames} />
              <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.45), rgba(0,0,0,0.1) 70%)' }} />
              <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
                <div style={{ fontFamily: DISPLAY, fontSize: 210, color: CREAM, textShadow: '0 6px 30px rgba(0,0,0,0.95), 0 0 6px rgba(0,0,0,1)', lineHeight: 1 }}>{stop.year}</div>
                <div style={{ fontFamily: STORY, fontStyle: 'italic', fontSize: 56, color: GOLD, textShadow: '0 2px 10px rgba(0,0,0,1), 0 0 3px rgba(0,0,0,1)', marginTop: 6 }}>{stop.place}</div>
              </AbsoluteFill>
            </Sequence>
            <Sequence from={from} durationInFrames={8}><Audio src={staticFile('sfx/deal.wav')} volume={0.9} /></Sequence>
          </React.Fragment>
        );
      })}
      <Strip height={300} />
      <div style={{ position: 'absolute', left: 150, right: 150, bottom: 80, textAlign: 'center' }}>
        <Line inAt={at(1)} outAt={end} size={56}>{shot.caption}</Line>
      </div>
      {/* Out to the first play clip. */}
      <AbsoluteFill style={{ background: '#000', opacity: interpolate(f, [end - 6, end], [0, 1], clamp) }} />
    </AbsoluteFill>
  );
};

const Play: React.FC<{ shot: PlayShot; frames: number }> = ({ shot, frames }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <OffthreadVideo src={staticFile(shot.clip)} muted style={{ width: W, height: H }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 260, background: 'linear-gradient(to bottom, rgba(8,5,3,0.9), rgba(8,5,3,0.55) 50%, rgba(8,5,3,0))' }} />
      <div style={{ position: 'absolute', left: 150, right: 150, top: 50, textAlign: 'center' }}>
        <Line inAt={4} outAt={frames} size={64}>{shot.caption}</Line>
      </div>
      <AbsoluteFill style={{ background: '#000', opacity: interpolate(f, [0, 5], [1, 0], clamp) }} />
    </AbsoluteFill>
  );
};

const Title: React.FC<{ shot: TitleShot; frames: number }> = ({ shot, frames }) => {
  const f = useCurrentFrame();
  const up = (a: number, b: number) => interpolate(f, [a, b], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ opacity: up(0, 20) * 0.5 }}>
        <Painting image={shot.image} from={{ x: 0.56, y: 0.56, zoom: 1.12 }} to={{ x: 0.56, y: 0.56, zoom: 1.22 }} frames={frames} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.25), rgba(0,0,0,0.85))' }} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
        <div style={{ fontFamily: DISPLAY, fontSize: 230, lineHeight: 1, color: GOLD, textShadow: '0 8px 40px rgba(0,0,0,0.95)', opacity: up(0, 14), transform: `scale(${interpolate(f, [0, frames], [1, 1.05])})` }}>Still Ours</div>
        <div style={{ fontFamily: STORY, fontStyle: 'italic', fontSize: 58, color: CREAM, textShadow: shadow, marginTop: 34, opacity: up(at(2), at(2) + 16) }}>{TAGLINE}</div>
        <div style={{ marginTop: 90, opacity: up(at(4), at(4) + 16) }}>
          <div style={{ fontFamily: STORY, fontSize: 46, color: CREAM, textShadow: shadow }}>{WHERE}</div>
          <div style={{ fontFamily: STORY, fontStyle: 'italic', fontSize: 40, color: GOLD, textShadow: shadow, marginTop: 8 }}>{ADDRESS}</div>
        </div>
      </AbsoluteFill>
      <div style={{ position: 'absolute', right: 70, bottom: 54, display: 'flex', alignItems: 'center', gap: 14, opacity: up(at(4), at(4) + 16) * 0.9 }}>
        <span style={{ fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 22, color: '#eef1f4' }}>Powered by</span>
        <Img src={staticFile('rsdp-live-wordmark.svg')} style={{ height: 40 }} />
      </div>
      {/* Down to black with the music. */}
      <AbsoluteFill style={{ background: '#000', opacity: interpolate(f, [frames - 30, frames - 4], [0, 1], clamp) }} />
    </AbsoluteFill>
  );
};

export const Trailer: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <style>{fonts}</style>
      {PLACED.map(({ shot, beat }, i) => {
        const from = at(beat);
        const frames = at(beat + beatsOf(shot)) - from;
        const next = PLACED[i + 1]?.shot;
        // A slow shot stays up a little longer, under the next slow shot's dissolve.
        const over = shot.kind === 'story' && next?.kind === 'story' ? DISSOLVE : 0;
        return (
          <Sequence key={shot.id} from={from} durationInFrames={frames + over} name={shot.id}>
            {shot.kind === 'story' && <Story shot={shot} frames={frames} first={i === 0} />}
            {shot.kind === 'ages' && <Ages shot={shot} />}
            {shot.kind === 'play' && <Play shot={shot} frames={frames} />}
            {shot.kind === 'title' && <Title shot={shot} frames={frames} />}
          </Sequence>
        );
      })}
      {/* Sounds, each on the frame of the cut it belongs to. */}
      {PLACED.map(({ shot, beat }) => {
        if (shot.kind === 'play') return <Sequence key={shot.id} from={at(beat)} durationInFrames={20}><Audio src={staticFile('sfx/chips.wav')} volume={0.8} /></Sequence>;
        if (shot.kind === 'title') return <Sequence key={shot.id} from={at(beat)} durationInFrames={24}><Audio src={staticFile('sfx/win.wav')} volume={0.8} /></Sequence>;
        return null;
      })}
      <Audio src={staticFile('music.wav')} volume={interpolate(f, [0, 20], [0.5, 1], clamp)} />
    </AbsoluteFill>
  );
};
