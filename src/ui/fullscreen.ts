/**
 * The "Full screen" link on the chapter select: the game takes the whole
 * screen, with no address bar or tabs, using the browser's Fullscreen API.
 * It is for devices where the game can't be added to the home screen (some
 * Android handhelds and browsers have no such menu entry).
 *
 * `supported` is false where the browser can't do it (an iPhone), and the
 * link is then not shown. Full screen lasts until the player leaves it (the
 * link again, Esc, or the device's back gesture); the browser drops it on a
 * reload, and only allows it to start from a press.
 */
import { useEffect, useState } from 'react';

type FsDocument = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};
type FsElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
type LockableOrientation = ScreenOrientation & { lock?: (orientation: string) => Promise<void> };

function current(): Element | null {
  const d = document as FsDocument;
  return d.fullscreenElement ?? d.webkitFullscreenElement ?? null;
}

function canFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  const d = document as FsDocument;
  const el = document.documentElement as FsElement;
  if (!(d.fullscreenEnabled ?? d.webkitFullscreenEnabled ?? false)) return false;
  return Boolean(el.requestFullscreen ?? el.webkitRequestFullscreen);
}

async function enter(): Promise<void> {
  const el = document.documentElement as FsElement;
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
    else await el.webkitRequestFullscreen?.();
    // The table is a wide painting: hold a phone's screen sideways while full screen, where the device allows it.
    await (screen.orientation as LockableOrientation | undefined)?.lock?.('landscape');
  } catch {
    // Refused (not from a press, or no sideways lock on this device): stay as we are.
  }
}

async function leave(): Promise<void> {
  const d = document as FsDocument;
  try {
    if (d.exitFullscreen) await d.exitFullscreen();
    else await d.webkitExitFullscreen?.();
  } catch {
    // Already left.
  }
}

/** Whether the browser can go full screen, whether it is now, and a switch for it. */
export function useFullscreen(): { supported: boolean; on: boolean; toggle: () => void } {
  const [supported] = useState(canFullscreen);
  const [on, setOn] = useState(() => supported && current() !== null);
  useEffect(() => {
    if (!supported) return;
    const sync = () => setOn(current() !== null);
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, [supported]);
  return { supported, on, toggle: () => void (current() ? leave() : enter()) };
}
