import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { GameEvents } from '../../../../src/IO/Domain/GameEventsInterface';
import { FrameProgression } from '../../../../src/FrameProgression';
import { EventBus } from '../../../../src/IO/Infrastructure/EventBus';
import { GameLifecycle } from '../../../../src/IO/Infrastructure/GameLifecycle';

describe('GameLifecycle', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('starts running when unblocked and publishes transitions only on change', () => {
    const events = new EventBus<GameEvents>();
    const lifecycle = new GameLifecycle(events, new FrameProgression(), {
      now: () => 0,
    });
    const transitions: string[] = [];
    events.on('game.started', () => transitions.push('started'));
    events.on('game.paused', () => transitions.push('paused'));
    events.on('game.resumed', () => transitions.push('resumed'));

    lifecycle.start();
    lifecycle.start();
    events.emit('game.userPauseChanged', { paused: true });
    events.emit('game.userPauseChanged', { paused: true });
    events.emit('game.userPauseChanged', { paused: false });

    expect(transitions).toEqual(['started', 'paused', 'resumed']);
  });

  test('is running when the started event is published without blockers', () => {
    const events = new EventBus<GameEvents>();
    const lifecycle = new GameLifecycle(events, new FrameProgression(), {
      now: () => 0,
    });
    const runningWhenStarted: boolean[] = [];
    events.on('game.started', () =>
      runningWhenStarted.push(lifecycle.isRunning()),
    );

    lifecycle.start();

    expect(runningWhenStarted).toEqual([true]);
  });

  test('does not publish pause after defeat during the started event', () => {
    const events = new EventBus<GameEvents>();
    const lifecycle = new GameLifecycle(events, new FrameProgression(), {
      now: () => 0,
    });
    const transitions: string[] = [];
    events.emit('window.availabilityChanged', {
      focused: true,
      meetsMinimumResolution: false,
    });
    events.on('game.started', () => {
      transitions.push('started');
      lifecycle.markDefeated();
    });
    events.on('game.paused', () => transitions.push('paused'));
    events.on('game.resumed', () => transitions.push('resumed'));
    events.on('game.defeated', () => transitions.push('defeated'));

    lifecycle.start();

    expect(transitions).toEqual(['started', 'defeated']);
  });

  test('uses current blockers after started listeners change availability', () => {
    const events = new EventBus<GameEvents>();
    const lifecycle = new GameLifecycle(events, new FrameProgression(), {
      now: () => 0,
    });
    const transitions: string[] = [];
    events.emit('window.availabilityChanged', {
      focused: true,
      meetsMinimumResolution: false,
    });
    events.on('game.started', () => {
      transitions.push('started');
      events.emit('window.availabilityChanged', {
        focused: true,
        meetsMinimumResolution: true,
      });
    });
    events.on('game.paused', ({ blockers }) =>
      transitions.push(`paused:${blockers.join(',')}`),
    );
    events.on('game.resumed', () => transitions.push('resumed'));

    lifecycle.start();

    expect(transitions).toEqual(['started']);
    expect(lifecycle.isRunning()).toBe(true);
  });

  test('publishes defeat once and ignores later lifecycle changes', () => {
    const events = new EventBus<GameEvents>();
    const lifecycle = new GameLifecycle(events, new FrameProgression(), {
      now: () => 0,
    });
    const transitions: string[] = [];
    events.on('game.started', () => transitions.push('started'));
    events.on('game.paused', () => transitions.push('paused'));
    events.on('game.resumed', () => transitions.push('resumed'));
    events.on('game.defeated', () => transitions.push('defeated'));

    lifecycle.start();
    lifecycle.markDefeated();
    lifecycle.markDefeated();
    events.emit('game.userPauseChanged', { paused: true });
    events.emit('window.availabilityChanged', {
      focused: false,
      meetsMinimumResolution: false,
    });
    events.emit('gameplay.holdChanged', { active: true, reason: 'base-hit' });
    lifecycle.start();

    expect(transitions).toEqual(['started', 'defeated']);
    expect(lifecycle.isRunning()).toBe(false);
  });

  test('publishes updated blockers while already paused', () => {
    const events = new EventBus<GameEvents>();
    const lifecycle = new GameLifecycle(events, new FrameProgression(), {
      now: () => 0,
    });
    const pauses: string[][] = [];
    events.on('game.paused', ({ blockers }) => pauses.push(blockers));

    lifecycle.start();
    events.emit('gameplay.holdChanged', { active: true, reason: 'base-hit' });
    events.emit('game.userPauseChanged', { paused: true });
    events.emit('window.availabilityChanged', {
      focused: true,
      meetsMinimumResolution: false,
    });

    expect(pauses).toEqual([
      ['gameplay-hold'],
      ['user-pause', 'gameplay-hold'],
      ['user-pause', 'minimum-resolution', 'gameplay-hold'],
    ]);
  });

  test('resets frame progression when lifecycle resumes', () => {
    const now = jest.fn(() => 40);
    const events = new EventBus<GameEvents>();
    const frameProgression = new FrameProgression();
    const lifecycle = new GameLifecycle(events, frameProgression, { now });
    let shouldAdvanceWhenResumed: boolean | undefined;
    events.on('game.resumed', () => {
      shouldAdvanceWhenResumed = frameProgression.next(
        48,
        true,
      ).shouldAdvanceSimulation;
    });

    lifecycle.start();
    events.emit('game.userPauseChanged', { paused: true });
    events.emit('game.userPauseChanged', { paused: false });

    expect(shouldAdvanceWhenResumed).toBe(false);
    expect(now).toHaveBeenCalledTimes(1);
  });

  test('starts paused and resumes only after every blocker clears', () => {
    const events = new EventBus<GameEvents>();
    const lifecycle = new GameLifecycle(events, new FrameProgression(), {
      now: () => 0,
    });
    const transitions: string[] = [];
    events.on('game.started', () => transitions.push('started'));
    events.on('game.paused', ({ blockers }) =>
      transitions.push(`paused:${blockers.join(',')}`),
    );
    events.on('game.resumed', () => transitions.push('resumed'));

    events.emit('window.availabilityChanged', {
      focused: false,
      meetsMinimumResolution: false,
    });
    lifecycle.start();
    events.emit('window.availabilityChanged', {
      focused: true,
      meetsMinimumResolution: false,
    });
    events.emit('window.availabilityChanged', {
      focused: true,
      meetsMinimumResolution: true,
    });

    expect(transitions).toEqual([
      'started',
      'paused:window-blur,minimum-resolution',
      'paused:minimum-resolution',
      'resumed',
    ]);
  });
});
