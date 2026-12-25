import { describe, expect, it } from 'vitest';
import { nearest, type Box } from '../src/ui/gamepad';

const box = (left: number, top: number, w = 100, h = 40): Box => ({ left, top, right: left + w, bottom: top + h });

describe('controller: the nearest control in a direction', () => {
  // A row of three chips, a link above the middle one, and a link far off to the upper right.
  const fold = box(100, 800);
  const call = box(300, 800);
  const raise = box(500, 800);
  const less = box(500, 740, 40, 30);
  const rules = box(1400, 50);
  const all = [fold, call, raise, less, rules];

  it('moves along a row', () => {
    expect(all[nearest(call, all, 'right')]).toBe(raise);
    expect(all[nearest(call, all, 'left')]).toBe(fold);
    expect(all[nearest(fold, all, 'right')]).toBe(call);
  });
  it('prefers what is straight ahead to what is nearer but off to the side', () => {
    expect(all[nearest(raise, all, 'up')]).toBe(less);
    expect(all[nearest(less, all, 'down')]).toBe(raise);
  });
  it('still reaches a far corner when nothing else lies that way', () => {
    expect(all[nearest(raise, all, 'right')]).toBe(rules);
    expect(all[nearest(less, all, 'up')]).toBe(rules);
  });
  it('says so when nothing lies that way', () => {
    expect(nearest(fold, all, 'left')).toBe(-1);
    expect(nearest(fold, all, 'down')).toBe(-1);
    expect(nearest(rules, all, 'up')).toBe(-1);
  });
  it('never picks the box it starts from', () => {
    for (const dir of ['up', 'down', 'left', 'right'] as const) expect(all[nearest(call, all, dir)]).not.toBe(call);
  });
});
