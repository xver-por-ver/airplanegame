import { TimeSourceInterface } from '../../Domain/TimeSourceInterface';

export class PerformanceTimeSourceDom implements TimeSourceInterface {
  public now(): number {
    return performance.now();
  }
}
