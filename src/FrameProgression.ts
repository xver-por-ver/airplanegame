import { FrameTiming } from './FrameTiming';

export interface FrameProgressionResultInterface {
  readonly frameTiming: FrameTiming;
  readonly shouldAdvance: boolean;
}

export class FrameProgression {
  private lastFrameTimestamp: number = 0;
  private resetNextFrameTiming: boolean = false;

  public resume(): void {
    this.resetNextFrameTiming = true;
  }

  public next(
    timestamp: number,
    isRunning: boolean,
  ): FrameProgressionResultInterface {
    const skipFrame = this.resetNextFrameTiming;
    if (skipFrame) {
      this.lastFrameTimestamp = timestamp;
      this.resetNextFrameTiming = false;
    }

    const frameTiming = FrameTiming.between(timestamp, this.lastFrameTimestamp);
    this.lastFrameTimestamp = timestamp;

    return {
      frameTiming,
      shouldAdvance: isRunning && !skipFrame,
    };
  }
}
