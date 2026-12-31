// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, test } from 'vitest';
import { useToolPlayer } from '../src/index';
import type { StartPreview, ToolPlayer } from '../src/index';

// Lets React know these tests drive it by hand, with act.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

type ShowStep = Parameters<StartPreview>[0];

function showPlayer() {
  const told: string[] = [];
  const shown: { player?: ToolPlayer; showStep?: ShowStep } = {};
  function Tool() {
    shown.player = useToolPlayer();
    return null;
  }
  const root = createRoot(document.createElement('div'));
  act(() => {
    root.render(<Tool />);
  });
  const play = (name: string) => {
    act(() => {
      shown.player?.play((showStep) => {
        told.push(`start ${name}`);
        shown.showStep = showStep;
        return () => {
          told.push(`stop ${name}`);
          showStep(undefined);
        };
      });
    });
  };
  const tellStep = (step: number | undefined) => {
    act(() => {
      shown.showStep?.(step);
    });
  };
  const state = () => [shown.player?.isPlaying, shown.player?.step];
  return { root, told, play, tellStep, state, player: () => shown.player };
}

test('it plays from the press on Play, shows each step, and ends after the last', () => {
  const { play, tellStep, state } = showPlayer();

  play('song');
  expect(state()).toEqual([true, undefined]);
  tellStep(0);
  expect(state()).toEqual([true, 0]);
  tellStep(undefined);
  expect(state()).toEqual([false, undefined]);
});

test('Stop ends the preview before its first step', () => {
  const { play, player, state, told } = showPlayer();
  play('song');

  act(() => {
    player()?.stop();
  });

  expect(told).toEqual(['start song', 'stop song']);
  expect(state()).toEqual([false, undefined]);
});

test('a second preview stops the first and goes on playing', () => {
  const { play, state, told } = showPlayer();

  play('first');
  play('second');

  expect(told).toEqual(['start first', 'stop first', 'start second']);
  expect(state()).toEqual([true, undefined]);
});

test('closing the tool stops its preview', () => {
  const { root, play, told } = showPlayer();
  play('song');

  act(() => {
    root.unmount();
  });

  expect(told).toEqual(['start song', 'stop song']);
});
