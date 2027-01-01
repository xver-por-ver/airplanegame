import { describe, expect, jest, test } from '@jest/globals';
import { FrameProgression } from '../../../../src/FrameProgression';
import { PlayerDom } from '../../../../src/Player/Infrastructure/Dom/PlayerDom';
import { EventBus } from '../../../../src/IO/Infrastructure/EventBus';
import { GameEvents } from '../../../../src/IO/Domain/GameEventsInterface';
import { PlayerControlPolicy } from '../../../../src/IO/Infrastructure/PlayerControlPolicy';
import { GameLifecycle } from '../../../../src/IO/Infrastructure/GameLifecycle';

describe('PlayerControlPolicy', () => {
  test('centers the player and gates actions on lifecycle transitions', () => {
    const player = {
      fly: jest.fn(),
      fire: jest.fn(),
    } as unknown as PlayerDom;
    const events = new EventBus<GameEvents>();
    const lifecycle = new GameLifecycle(events, new FrameProgression(), {
      now: () => 0,
    });
    const policy = new PlayerControlPolicy(
      player,
      events,
      lifecycle,
      1024,
      658,
    );

    expect(player.fly).toHaveBeenCalledWith(1024, 329, 658);
    policy.steer(200);
    policy.fire();
    expect(player.fly).toHaveBeenCalledTimes(1);
    expect(player.fire).not.toHaveBeenCalled();

    lifecycle.start();
    policy.steer(200);
    policy.fire();
    events.emit('game.userPauseChanged', { paused: true });
    policy.steer(250);
    policy.fire();
    events.emit('game.userPauseChanged', { paused: false });
    policy.fire();
    lifecycle.markDefeated();
    policy.fire();

    expect(player.fly).toHaveBeenLastCalledWith(1024, 200, 658);
    expect(player.fire).toHaveBeenCalledTimes(2);
  });

  test('gates controls from lifecycle state during and after start', () => {
    const player = { fly: jest.fn(), fire: jest.fn() } as unknown as PlayerDom;
    const events = new EventBus<GameEvents>();
    const lifecycle = new GameLifecycle(events, new FrameProgression(), {
      now: () => 0,
    });
    const policy = new PlayerControlPolicy(
      player,
      events,
      lifecycle,
      1024,
      658,
    );
    events.on('game.started', () => policy.fire());

    lifecycle.start();
    expect(player.fire).toHaveBeenCalledTimes(1);

    policy.fire();
    expect(player.fire).toHaveBeenCalledTimes(2);
  });

  test('publishes only changed pause intent and toggles from local user state', () => {
    const player = { fly: jest.fn(), fire: jest.fn() } as unknown as PlayerDom;
    const events = new EventBus<GameEvents>();
    const lifecycle = new GameLifecycle(events, new FrameProgression(), {
      now: () => 0,
    });
    const policy = new PlayerControlPolicy(
      player,
      events,
      lifecycle,
      1024,
      658,
    );
    const pauseChanges: boolean[] = [];
    events.on('game.userPauseChanged', ({ paused }) =>
      pauseChanges.push(paused),
    );

    policy.setUserPause(true);
    policy.setUserPause(true);
    policy.toggleUserPause();
    policy.toggleUserPause();

    expect(pauseChanges).toEqual([true, false, true]);
  });
});
