import { PlayerControlsDom } from './IO/Infrastructure/Dom/PlayerControlsDom';
import { ScreenDom } from './IO/Infrastructure/Dom/ScreenDom';
import { DashboardDom } from './IO/Infrastructure/Dom/Dashboard/DashboardDom';
import { EnemyDom } from './Enemy/Infrastructure/Dom/EnemyDom';
import { PlayerDom } from './Player/Infrastructure/Dom/PlayerDom';
import { HitDom } from './Hit/Infrastructure/Dom/HitDom';
import { MenuDom } from './IO/Infrastructure/Dom/MenuDom';
import { EventBus } from './IO/Infrastructure/EventBus';
import { EventBusInterface } from './IO/Domain/EventBusInterface';
import { GameEvents } from './IO/Domain/GameEventsInterface';
import { GameLifecycle } from './IO/Infrastructure/GameLifecycle';
import { WindowAvailabilityDom } from './IO/Infrastructure/Dom/WindowAvailabilityDom';
import { PerformanceTimeSourceDom } from './IO/Infrastructure/Dom/PerformanceTimeSourceDom';
import { FrameProgression } from './FrameProgression';

export default class Game {
  private readonly player: PlayerDom;
  private readonly enemy: EnemyDom;
  private readonly screen: ScreenDom;
  private readonly dashboard: DashboardDom;
  private readonly menu: MenuDom;
  private readonly events: EventBusInterface<GameEvents>;
  private readonly lifecycle: GameLifecycle;
  private readonly frameProgression: FrameProgression = new FrameProgression();

  constructor() {
    this.events = new EventBus<GameEvents>();
    this.lifecycle = new GameLifecycle(
      this.events,
      this.frameProgression,
      new PerformanceTimeSourceDom(),
    );
    this.events.on('game.startRequested', () => this.startGame());
    this.player = new PlayerDom();
    this.enemy = new EnemyDom();

    this.dashboard = new DashboardDom(this.player, this.enemy, this.events);
    this.menu = new MenuDom(this.events);
    new WindowAvailabilityDom(this.events);
    this.screen = new ScreenDom(
      this.player,
      this.enemy,
      new HitDom(this.player, this.enemy),
    );

    new PlayerControlsDom(
      this.screen,
      this.player,
      this.events,
      this.lifecycle,
    );

    this.requestAnimation();
  }

  private animate(timestamp: number): void {
    this.updateDefeatedState();
    const frame = this.frameProgression.next(
      timestamp,
      this.lifecycle.isRunning(),
    );
    this.screen.animate(
      frame.shouldAdvanceSimulation,
      frame.elapsedFrameTiming,
      this.dashboard.getRadarAnouncementDisplayTime(),
    );
    this.dashboard.animate(
      frame.shouldAdvanceSimulation,
      frame.elapsedFrameTiming.millisecondsSincePreviousFrame,
    );
    this.updateDefeatedState();
    this.menu.animate(frame.elapsedFrameTiming.millisecondsSincePreviousFrame);

    if (false === this.menu.gameOverDisplayed()) {
      this.requestAnimation();
    }
  }

  private startGame(): void {
    if (this.player.defeated()) {
      return;
    }

    this.lifecycle.start();
  }

  private updateDefeatedState(): void {
    if (this.player.defeated()) {
      this.lifecycle.markDefeated();
    }
  }

  private requestAnimation() {
    window.requestAnimationFrame(this.animate.bind(this));
  }
}
