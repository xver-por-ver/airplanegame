import { FrameProgression } from '../../FrameProgression';
import { EventBusInterface } from '../Domain/EventBusInterface';
import { TimeSourceInterface } from '../Domain/TimeSourceInterface';
import { GameEvents, GamePauseBlocker } from '../Domain/GameEventsInterface';

type GameLifecycleState = {
  readonly gameStarted: boolean;
  readonly userPaused: boolean;
  readonly windowFocused: boolean;
  readonly meetsMinimumResolution: boolean;
  readonly gameplayHoldActive: boolean;
  readonly gameDefeated: boolean;
};

function getPauseBlockers(state: GameLifecycleState): GamePauseBlocker[] {
  const blockers: GamePauseBlocker[] = [];
  if (state.userPaused) {
    blockers.push('user-pause');
  }
  if (!state.windowFocused) {
    blockers.push('window-blur');
  }
  if (!state.meetsMinimumResolution) {
    blockers.push('minimum-resolution');
  }
  if (state.gameplayHoldActive) {
    blockers.push('gameplay-hold');
  }
  return blockers;
}

export class GameLifecycle {
  private state: GameLifecycleState = {
    gameStarted: false,
    userPaused: false,
    windowFocused: true,
    meetsMinimumResolution: true,
    gameplayHoldActive: false,
    gameDefeated: false,
  };
  private startEventInProgress: boolean = false;

  constructor(
    private readonly events: EventBusInterface<GameEvents>,
    private readonly frameProgression: FrameProgression,
    private readonly timeSource: TimeSourceInterface,
  ) {
    this.events.on('game.userPauseChanged', ({ paused }) => {
      this.updateLifecycle({ userPaused: paused });
    });
    this.events.on(
      'window.availabilityChanged',
      ({ focused, meetsMinimumResolution }) => {
        this.updateLifecycle({
          windowFocused: focused,
          meetsMinimumResolution,
        });
      },
    );
    this.events.on('gameplay.holdChanged', ({ active }) => {
      this.updateLifecycle({ gameplayHoldActive: active });
    });
  }

  public start(): void {
    if (this.state.gameStarted || this.state.gameDefeated) {
      return;
    }

    this.state = { ...this.state, gameStarted: true };
    this.startEventInProgress = true;
    try {
      this.events.emit('game.started', undefined);
    } finally {
      this.startEventInProgress = false;
    }

    if (this.state.gameDefeated) {
      return;
    }

    const blockers = getPauseBlockers(this.state);
    if (0 < blockers.length) {
      this.events.emit('game.paused', { blockers });
    }
  }

  public isRunning(): boolean {
    return (
      this.state.gameStarted &&
      !this.state.gameDefeated &&
      0 === getPauseBlockers(this.state).length
    );
  }

  public markDefeated(): void {
    if (this.state.gameDefeated) {
      return;
    }

    this.state = { ...this.state, gameDefeated: true };
    this.events.emit('game.defeated', undefined);
  }

  private updateLifecycle(changes: Partial<GameLifecycleState>): void {
    const previousState = this.state;
    const previousBlockers = getPauseBlockers(previousState);
    const wasRunning =
      previousState.gameStarted &&
      !previousState.gameDefeated &&
      0 === previousBlockers.length;
    this.state = { ...previousState, ...changes };

    if (!this.state.gameStarted || this.state.gameDefeated) {
      return;
    }

    const blockers = getPauseBlockers(this.state);
    const blockersChanged =
      blockers.length !== previousBlockers.length ||
      blockers.some((blocker, index) => blocker !== previousBlockers[index]);
    const shouldRun = 0 === blockers.length;
    if (this.startEventInProgress) {
      return;
    }

    if (wasRunning === shouldRun) {
      if (!shouldRun && blockersChanged) {
        this.events.emit('game.paused', { blockers });
      }
      return;
    }

    if (shouldRun) {
      this.frameProgression.resume(this.timeSource.now());
      this.events.emit('game.resumed', undefined);
    } else {
      this.events.emit('game.paused', { blockers });
    }
  }
}
