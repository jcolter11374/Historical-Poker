/**
 * Playing with a controller: the sticks, D-pad and buttons of a gaming
 * handheld (John plays on a Retroid Pocket 5) or any gamepad, read with the
 * browser's Gamepad API. The arrow keys of a keyboard work the same way.
 *
 * Nothing in the game knows about controllers. Every control is already a
 * real button, so this module only moves the keyboard focus between the
 * buttons on screen (to the nearest one in the direction pressed) and
 * clicks the focused one:
 *
 *   D-pad, left stick, arrow keys   move the highlight
 *   choose button (see below)       press the highlighted control
 *   back button                     press the control marked data-pad="back"
 *   the other two face buttons      data-pad="rules" and data-pad="hint"
 *   shoulder buttons (L1, R1)       data-pad="less" and data-pad="more"
 *   right stick                     scroll a story card or the rules sheet
 *
 * A screen opts in to the shortcuts by putting `data-pad="..."` on a button;
 * `data-pad="go"` marks something the choose button presses when nothing is
 * highlighted (the opening pictures: any press moves on). While a dialog is
 * open (`aria-modal="true"`, the rules sheet) only its buttons can be reached.
 *
 * Which face button chooses: the browser numbers them by place, 0 at the
 * bottom and 1 on the right, but handhelds with Nintendo-style labels differ
 * on what they report, so the two can be swapped (`swapChoose`, a link on
 * the chapter select, kept per device in local storage).
 *
 * The browser does not count a controller press as a "real" press, so it
 * cannot start sound or full screen: those still need one tap or key.
 */
import { useEffect, useState } from 'react';

export type Dir = 'up' | 'down' | 'left' | 'right';
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * The nearest box in a direction: the index in `boxes` to move to from
 * `from`, or -1 if nothing lies that way. A box counts if its centre is
 * further that way than ours; the nearest is the one with the smallest gap
 * along the direction, with sideways drift costing three times as much (so
 * "right" prefers the next thing on the same row to something closer but a
 * row up). Boxes that overlap ours sideways have no drift at all.
 */
export function nearest(from: Box, boxes: Box[], dir: Dir): number {
  const horizontal = dir === 'left' || dir === 'right';
  const sign = dir === 'right' || dir === 'down' ? 1 : -1;
  const mid = (b: Box, h: boolean) => (h ? (b.left + b.right) / 2 : (b.top + b.bottom) / 2);
  let best = -1;
  let bestScore = Infinity;
  boxes.forEach((b, i) => {
    const ahead = (mid(b, horizontal) - mid(from, horizontal)) * sign;
    if (ahead < 4) return;
    // The gap between the facing edges (0 if they overlap), and how far the box is off to the side.
    const gap = horizontal ? (sign > 0 ? b.left - from.right : from.left - b.right) : sign > 0 ? b.top - from.bottom : from.top - b.bottom;
    const [a0, a1, b0, b1] = horizontal ? [from.top, from.bottom, b.top, b.bottom] : [from.left, from.right, b.left, b.right];
    const drift = Math.max(0, b0 - a1, a0 - b1);
    // Among boxes level with ours, the centre distance breaks ties.
    const score = Math.max(0, gap) + 3 * drift + ahead / 1000;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

const SWAP_KEY = 'historical-poker/pad-swap';
const FOCUSABLE = 'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
/** Stick travel that counts as a push. */
const PUSH = 0.5;
/** Holding a direction repeats: first after this long, then this often (ms). */
const REPEAT_FIRST = 380;
const REPEAT_NEXT = 150;
/** A controller that also sends key presses for the same button: presses this close together are one press (ms). */
const SAME_PRESS = 120;

let swapped = false;
let seen = false;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((f) => f());

function loadSwap(): boolean {
  try {
    return localStorage.getItem(SWAP_KEY) === '1';
  } catch {
    return false;
  }
}

/** Swap which of the two main face buttons chooses and which goes back, and remember it on this device. */
export function swapChoose(): void {
  swapped = !swapped;
  try {
    if (swapped) localStorage.setItem(SWAP_KEY, '1');
    else localStorage.removeItem(SWAP_KEY);
  } catch {
    // No storage: the swap lasts until the page is closed.
  }
  tell();
}

/** Whether a controller has been used since the page opened (to offer the swap link), and whether its buttons are swapped. */
export function usePad(): { seen: boolean; swapped: boolean } {
  const [, redraw] = useState(0);
  useEffect(() => {
    const f = () => redraw((n) => n + 1);
    listeners.add(f);
    return () => void listeners.delete(f);
  }, []);
  return { seen, swapped };
}

/** The part of the page the controller can reach: the open dialog if there is one, else everything. */
function scope(): HTMLElement {
  const dialogs = document.querySelectorAll<HTMLElement>('[aria-modal="true"]');
  return dialogs.length ? dialogs[dialogs.length - 1] : document.body;
}

function usable(el: HTMLElement): boolean {
  if ((el as HTMLButtonElement).disabled) return false;
  const visible = el.checkVisibility ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : el.offsetParent !== null;
  if (!visible) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

function targets(): HTMLElement[] {
  return [...scope().querySelectorAll<HTMLElement>(FOCUSABLE)].filter(usable);
}

/** A checkbox is tiny: steer by its whole label ("Sound", "Music"). */
function boxOf(el: HTMLElement): Box {
  return (el.closest('label') ?? el).getBoundingClientRect();
}

function focused(): HTMLElement | null {
  const el = document.activeElement as HTMLElement | null;
  return el && el !== document.body && scope().contains(el) && usable(el) ? el : null;
}

function scroller(from: HTMLElement | null): HTMLElement | null {
  const scrolls = (el: HTMLElement) => {
    const { overflowY } = getComputedStyle(el);
    return (overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1;
  };
  for (let el = from; el && el !== document.body; el = el.parentElement) if (scrolls(el)) return el;
  return [scope(), ...scope().querySelectorAll<HTMLElement>('*')].find((el) => scrolls(el) && usable(el)) ?? null;
}

/** Where the highlight was last, so a direction still means something after its button has gone. */
let lastBox: Box | null = null;

function focus(el: HTMLElement): void {
  el.focus({ preventScroll: true });
  lastBox = boxOf(el);
  // Inside a scrolling card, bring the button into view (the stage itself never scrolls).
  const card = scroller(el.parentElement);
  if (card?.contains(el)) {
    const r = el.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    if (r.bottom > c.bottom) card.scrollTop += r.bottom - c.bottom + 12;
    else if (r.top < c.top) card.scrollTop -= c.top - r.top + 12;
  }
}

/** With nothing highlighted, the control a player most likely wants: the one wide chip (Continue, Next hand, Begin), else check or call, then any other chip. Never Fold. */
function mainChip(): HTMLElement | null {
  const root = scope();
  for (const pick of ['.chip-wide', '.chip-call', '.chip-raise', '.chip']) {
    const el = [...root.querySelectorAll<HTMLElement>(pick)].find(usable);
    if (el) return el;
  }
  return null;
}

function marked(name: string): HTMLElement | null {
  return [...scope().querySelectorAll<HTMLElement>(`[data-pad="${name}"]`)].find(usable) ?? null;
}

function setPadMode(on: boolean): void {
  document.documentElement.classList.toggle('pad-mode', on);
}

function move(dir: Dir): void {
  setPadMode(true);
  const all = targets();
  const at = focused();
  if (!at) {
    // Nothing highlighted yet: start on the main chip, or carry on from where the highlight last was.
    const start = mainChip();
    if (start) return focus(start);
    const i = lastBox ? nearest(lastBox, all.map(boxOf), dir) : -1;
    const el = all[i] ?? all[0];
    if (el) focus(el);
    return;
  }
  const others = all.filter((el) => el !== at);
  const i = nearest(boxOf(at), others.map(boxOf), dir);
  if (i >= 0) return focus(others[i]);
  // Nothing further that way: scroll the card instead, if it scrolls.
  if (dir === 'up' || dir === 'down') scroller(at)?.scrollBy({ top: dir === 'down' ? 140 : -140 });
}

function press(el: HTMLElement | null): void {
  if (!el) return;
  setPadMode(true);
  if (el.matches('input:not([type="checkbox"]):not([type="radio"]), textarea, select')) el.focus();
  else el.click();
}

/** Last presses from each source, to tell one press reported twice from two. */
const last = { padMove: 0, keyMove: 0, padPress: 0, keyPress: 0 };

function onKey(e: KeyboardEvent): void {
  const dir = ({ ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' } as const)[e.key];
  const now = performance.now();
  if (dir) {
    const el = e.target as HTMLElement | null;
    // Typing a name: left and right move the caret.
    if (el?.matches?.('input:not([type="checkbox"]), textarea') && (dir === 'left' || dir === 'right')) return;
    // The opening pictures use the right arrow to move on.
    if (dir === 'right' && marked('go')) return;
    e.preventDefault();
    // A handheld's D-pad can arrive as arrow keys as well as controller buttons: act once.
    if (holding !== null || now - last.padMove < SAME_PRESS) return;
    last.keyMove = now;
    move(dir);
  } else if (e.key === 'Enter' || e.key === ' ') {
    if (now - last.padPress < SAME_PRESS) {
      e.preventDefault();
      e.stopPropagation();
    } else last.keyPress = now;
  }
}

let holding: Dir | null = null;
let nextRepeat = 0;
let down: boolean[] = [];

function direction(pad: Gamepad): Dir | null {
  const b = (i: number) => pad.buttons[i]?.pressed ?? false;
  const [x = 0, y = 0] = pad.axes;
  if (b(12) || y < -PUSH) return 'up';
  if (b(13) || y > PUSH) return 'down';
  if (b(14) || x < -PUSH) return 'left';
  if (b(15) || x > PUSH) return 'right';
  return null;
}

function poll(now: number): void {
  const pad = [...(navigator.getGamepads?.() ?? [])].find((p) => p && p.connected);
  if (!pad) {
    holding = null;
    return;
  }
  // Directions, repeating while held.
  const dir = direction(pad);
  if (dir !== holding) {
    holding = dir;
    nextRepeat = now + REPEAT_FIRST;
    if (dir && now - last.keyMove >= SAME_PRESS) {
      last.padMove = now;
      move(dir);
    }
  } else if (dir && now >= nextRepeat) {
    nextRepeat = now + REPEAT_NEXT;
    last.padMove = now;
    move(dir);
  }
  // The right stick scrolls a story card or the rules sheet.
  const tilt = pad.axes[3] ?? 0;
  if (Math.abs(tilt) > 0.25) scroller(focused())?.scrollBy({ top: tilt * 22 });

  // Buttons act once, when first pressed.
  const was = down;
  down = pad.buttons.map((b) => b.pressed);
  const hit = (i: number) => down[i] && !was[i];
  if (down.some((d, i) => d && !was[i]) || dir) {
    if (!seen) {
      seen = true;
      tell();
    }
  }
  const [choose, back] = swapped ? [1, 0] : [0, 1];
  if (hit(choose) && now - last.keyPress >= SAME_PRESS) {
    last.padPress = now;
    press(focused() ?? marked('go'));
  }
  if (hit(back)) press(marked('back'));
  if (hit(2)) press(marked('rules'));
  if (hit(3)) press(marked('hint'));
  if (hit(4)) press(marked('less'));
  if (hit(5)) press(marked('more'));

  // In controller play, a new set of chips gets the highlight straight away (never over the opening pictures).
  if (document.documentElement.classList.contains('pad-mode') && !focused() && !marked('go')) {
    const chip = mainChip();
    if (chip) focus(chip);
  }
}

/** Start listening for a controller and the arrow keys. Call once; returns the function that stops it. */
export function startPad(): () => void {
  swapped = loadSwap();
  let frame = 0;
  const loop = (now: number) => {
    poll(now);
    frame = requestAnimationFrame(loop);
  };
  frame = requestAnimationFrame(loop);
  // A touch or a click puts the highlight away again.
  const touch = () => setPadMode(false);
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('pointerdown', touch, true);
  return () => {
    cancelAnimationFrame(frame);
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('pointerdown', touch, true);
  };
}
