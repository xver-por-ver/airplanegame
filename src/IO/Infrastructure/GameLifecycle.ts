import { EventBusInterface } from '../Domain/EventBusInterface';
import { GameEvents, GamePauseBlocker } from '../Domain/GameEventsInterface';

export class GameLifecycle {
  private gameStarted: boolean = false;
  private gameRunning: boolean = false;
  private userPaused: boolean = false;
  private windowFocused: boolean = true;
  private meetsMinimumResolution: boolean = true;
  private gameplayHoldActive: boolean = false;
  private gameDefeated: boolean = false;
  private pauseBlockers: GamePauseBlocker[] = [];

  constructor(private readonly events: EventBusInterface<GameEvents>) {
    this.events.on('game.userPauseChanged', ({ paused }) => {
      this.userPaused = paused;
      this.updateLifecycle();
    });
    this.events.on(
      'window.availabilityChanged',
      ({ focused, meetsMinimumResolution }) => {
        this.windowFocused = focused;
        this.meetsMinimumResolution = meetsMinimumResolution;
        this.updateLifecycle();
      },
    );
    this.events.on('gameplay.holdChanged', ({ active }) => {
      this.gameplayHoldActive = active;
      this.updateLifecycle();
    });
  }

  public start(): void {
    if (this.gameStarted || this.gameDefeated) {
      return;
    }

    const blockers = this.getPauseBlockers();
    const shouldRun = 0 === blockers.length;
    this.gameStarted = true;
    this.gameRunning = shouldRun;
    this.pauseBlockers = blockers;
    this.events.emit('game.started', undefined);
    if (!shouldRun) {
      this.events.emit('game.paused', { blockers });
    }
  }

  public isRunning(): boolean {
    return this.gameRunning;
  }

  public markDefeated(): void {
    if (this.gameDefeated) {
      return;
    }

    this.gameDefeated = true;
    this.gameRunning = false;
    this.events.emit('game.defeated', undefined);
  }

  private updateLifecycle(): void {
    if (!this.gameStarted || this.gameDefeated) {
      return;
    }

    const blockers = this.getPauseBlockers();
    const blockersChanged =
      blockers.length !== this.pauseBlockers.length ||
      blockers.some((blocker, index) => blocker !== this.pauseBlockers[index]);
    this.pauseBlockers = blockers;
    const shouldRun = 0 === blockers.length;
    if (this.gameRunning === shouldRun) {
      if (!shouldRun && blockersChanged) {
        this.events.emit('game.paused', { blockers });
      }
      return;
    }

    this.gameRunning = shouldRun;
    if (shouldRun) {
      this.events.emit('game.resumed', undefined);
    } else {
      this.events.emit('game.paused', { blockers });
    }
  }

  private getPauseBlockers(): GamePauseBlocker[] {
    const blockers: GamePauseBlocker[] = [];
    if (this.userPaused) {
      blockers.push('user-pause');
    }
    if (!this.windowFocused) {
      blockers.push('window-blur');
    }
    if (!this.meetsMinimumResolution) {
      blockers.push('minimum-resolution');
    }
    if (this.gameplayHoldActive) {
      blockers.push('gameplay-hold');
    }
    return blockers;
  }
}
