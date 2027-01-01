import { FrameTiming } from './FrameTiming';

export interface FrameProgressionResultInterface {
  readonly elapsedFrameTiming: FrameTiming;
  readonly shouldAdvanceSimulation: boolean;
}

export class FrameProgression {
  private lastFrameTimestamp: number = 0;
  private resetNextFrameTiming: boolean = false;

  public resume(timestamp: number): void {
    this.lastFrameTimestamp = timestamp;
    this.resetNextFrameTiming = true;
  }

  public next(
    timestamp: number,
    isRunning: boolean,
  ): FrameProgressionResultInterface {
    const skipSimulationFrame = this.resetNextFrameTiming;
    this.resetNextFrameTiming = false;

    const elapsedFrameTiming = FrameTiming.between(
      timestamp,
      this.lastFrameTimestamp,
    );
    this.lastFrameTimestamp = timestamp;

    return {
      elapsedFrameTiming,
      shouldAdvanceSimulation: isRunning && !skipSimulationFrame,
    };
  }
}
