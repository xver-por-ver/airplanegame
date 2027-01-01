import { describe, expect, test } from '@jest/globals';
import { FrameProgression } from '../../src/FrameProgression';

describe('FrameProgression', () => {
  test('measures the first frame from zero and follows running state', () => {
    const progression = new FrameProgression();

    expect(progression.next(16, false)).toEqual({
      frameTiming: { millisecondsSincePreviousFrame: 16, framesPerSecond: 63 },
      shouldAdvance: false,
    });
    expect(progression.next(32, true)).toEqual({
      frameTiming: { millisecondsSincePreviousFrame: 16, framesPerSecond: 63 },
      shouldAdvance: true,
    });
  });

  test('discards elapsed time and skips the first frame after resume', () => {
    const progression = new FrameProgression();
    progression.next(16, true);

    progression.resume();

    expect(progression.next(60_000, true)).toEqual({
      frameTiming: { millisecondsSincePreviousFrame: 0, framesPerSecond: 0 },
      shouldAdvance: false,
    });
    expect(progression.next(60_016, true)).toEqual({
      frameTiming: { millisecondsSincePreviousFrame: 16, framesPerSecond: 63 },
      shouldAdvance: true,
    });
  });

  test('coalesces repeated resume notifications into one skipped frame', () => {
    const progression = new FrameProgression();
    progression.next(16, true);

    progression.resume();
    progression.resume();

    expect(progression.next(32, true).shouldAdvance).toBe(false);
    expect(progression.next(48, true).shouldAdvance).toBe(true);
  });
});
