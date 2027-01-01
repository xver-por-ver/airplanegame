import { describe, expect, test } from '@jest/globals';
import { FrameProgression } from '../../src/FrameProgression';

describe('FrameProgression', () => {
  test('reports elapsed frame time separately from simulation advancement', () => {
    const progression = new FrameProgression();

    expect(progression.next(16, false)).toEqual({
      elapsedFrameTiming: {
        millisecondsSincePreviousFrame: 16,
        framesPerSecond: 63,
      },
      shouldAdvanceSimulation: false,
    });
    expect(progression.next(32, true)).toEqual({
      elapsedFrameTiming: {
        millisecondsSincePreviousFrame: 16,
        framesPerSecond: 63,
      },
      shouldAdvanceSimulation: true,
    });
  });

  test('keeps elapsed time since resume but skips the first simulation frame', () => {
    const progression = new FrameProgression();
    progression.next(16, true);

    progression.resume(40);

    expect(progression.next(48, true)).toEqual({
      elapsedFrameTiming: {
        millisecondsSincePreviousFrame: 8,
        framesPerSecond: 125,
      },
      shouldAdvanceSimulation: false,
    });
    expect(progression.next(64, true)).toEqual({
      elapsedFrameTiming: {
        millisecondsSincePreviousFrame: 16,
        framesPerSecond: 63,
      },
      shouldAdvanceSimulation: true,
    });
  });

  test('coalesces repeated resume notifications into one skipped simulation frame', () => {
    const progression = new FrameProgression();
    progression.next(16, true);

    progression.resume(24);
    progression.resume(24);

    expect(progression.next(32, true).shouldAdvanceSimulation).toBe(false);
    expect(progression.next(48, true).shouldAdvanceSimulation).toBe(true);
  });
});
