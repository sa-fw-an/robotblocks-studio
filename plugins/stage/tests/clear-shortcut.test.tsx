// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import contents from '../main';
import type { StagePen } from '../services';
import { ClearButton } from '../stage-buttons';
import { startStageWorld } from './stage-world';

afterEach(cleanup);

const PEN: StagePen = { color: { hue: 0, shade: 50, grey: 100 }, translucency: 0, size: 5 };
const LINE = { kind: 'line', points: [{ x: 0, y: 0 }], pen: PEN } as const;

test('Alt+E asks the Clear question, and Clear then erases the drawing', async () => {
  const world = await startStageWorld();
  world.service.draw(0, LINE);
  world.showBooked();
  render(<ClearButton api={world.api} />);
  const shortcut = contents.shortcuts?.find((each) => each.keys === 'Alt+E');
  if (shortcut === undefined || !('run' in shortcut)) throw new Error('Alt+E has no run');

  act(() => {
    shortcut.run(world.api);
  });
  fireEvent.click(screen.getByRole('button', { name: 'stage.buttons.clearConfirm' }));

  expect(world.stage.picture.drawings).toEqual([]);
  expect(screen.queryByRole('alertdialog')).toBeNull();
});
