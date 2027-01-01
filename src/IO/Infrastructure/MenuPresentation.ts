import { EventBusInterface } from '../Domain/EventBusInterface';
import { GameEvents } from '../Domain/GameEventsInterface';

export type MenuView =
  'welcome' | 'paused' | 'resolution-warning' | 'hidden' | 'game-over';

type ViewListener = (view: MenuView) => void;

type MenuPresentationState = {
  readonly gameStarted: boolean;
  readonly menuPausedOpen: boolean;
  readonly resolutionWarningOpen: boolean;
  readonly gameDefeated: boolean;
  readonly gameOverDisplayed: boolean;
};

function resolveMenuView(state: MenuPresentationState): MenuView {
  if (state.resolutionWarningOpen) {
    return 'resolution-warning';
  }
  if (state.gameDefeated && state.gameOverDisplayed) {
    return 'game-over';
  }
  if (!state.gameStarted) {
    return 'welcome';
  }
  if (state.menuPausedOpen) {
    return 'paused';
  }
  return 'hidden';
}

export class MenuPresentation {
  private view: MenuView = 'welcome';
  private readonly viewListeners = new Set<ViewListener>();
  private menuPausedOpen: boolean = false;
  private gameStarted: boolean = false;
  private resolutionWarningOpen: boolean = false;
  private gameDefeated: boolean = false;
  private delayTillGameOverMenu: number = 3000;

  constructor(events: EventBusInterface<GameEvents>) {
    events.on('game.started', () => {
      this.gameStarted = true;
      this.menuPausedOpen = false;
      this.resolveView();
    });
    events.on('game.paused', ({ blockers }) => {
      if (blockers.some((blocker) => 'gameplay-hold' !== blocker)) {
        this.menuPausedOpen = true;
      }
      this.resolveView();
    });
    events.on('game.resumed', () => {
      this.menuPausedOpen = false;
      this.resolveView();
    });
    events.on('window.availabilityChanged', ({ meetsMinimumResolution }) => {
      this.resolutionWarningOpen = !meetsMinimumResolution;
      this.resolveView();
    });
    events.on('game.defeated', () => {
      this.gameDefeated = true;
      this.resolveView();
    });
  }

  public onViewChanged(listener: ViewListener): void {
    this.viewListeners.add(listener);
    listener(this.view);
  }

  public animate(millisecondsSinceLastAnimateCall: number): void {
    if (this.gameDefeated && !this.gameOverDisplayed()) {
      this.delayTillGameOverMenu -= millisecondsSinceLastAnimateCall;
    }
    this.resolveView();
  }

  public getView(): MenuView {
    return this.view;
  }

  public gameOverDisplayed(): boolean {
    return 0 >= this.delayTillGameOverMenu;
  }

  private resolveView(): void {
    this.setView(
      resolveMenuView({
        gameStarted: this.gameStarted,
        menuPausedOpen: this.menuPausedOpen,
        resolutionWarningOpen: this.resolutionWarningOpen,
        gameDefeated: this.gameDefeated,
        gameOverDisplayed: this.gameOverDisplayed(),
      }),
    );
  }

  private setView(view: MenuView): void {
    if (this.view === view) {
      return;
    }
    this.view = view;
    this.viewListeners.forEach((listener) => listener(view));
  }
}
