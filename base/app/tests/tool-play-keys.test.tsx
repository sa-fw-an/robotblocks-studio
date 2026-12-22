// @vitest-environment happy-dom
import { useState } from 'react';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { ToolActions } from '@rbs/plugin-api';
import type { ToolDefinition } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { SEA_WITH_PIECES } from './sea-pieces';
import { showWindow } from './window-setup';

afterEach(cleanup);

const LABEL = 'Name';

function WhistleView() {
  const [isPlaying, setIsPlaying] = useState(false);
  const toggle = () => {
    setIsPlaying(!isPlaying);
  };
  const label = isPlaying ? 'Stop whistle' : 'Play whistle';
  return (
    <>
      <ToolActions main={{ name: 'play', label, icon: isPlaying ? 'stop' : 'play', act: toggle }} />
      <input aria-label={LABEL} />
    </>
  );
}

const WHISTLE: ToolDefinition = {
  name: 'whistle',
  title: 'sea.net',
  icon: 'grid',
  view: WhistleView,
  minWidth: 200,
  minHeight: 120,
};

test('Alt+Enter plays and stops the tool from anywhere in its window, and the button says so', async () => {
  const shown = await showWindow({ contents: { ...SEA_WITH_PIECES, tools: [WHISTLE] } });
  act(() => {
    shown.toolStore.open('sea.whistle', {});
  });

  fireEvent.keyDown(screen.getByRole('dialog', { name: 'Net' }), { key: 'Enter', altKey: true });
  const stop = screen.getByRole('button', { name: 'Stop whistle' });
  expect(stop.dataset.tip).toBe('Alt+Enter');
  expect(stop.getAttribute('aria-keyshortcuts')).toBe('Alt+Enter');

  fireEvent.keyDown(screen.getByRole('textbox', { name: LABEL }), { key: 'Enter', altKey: true });
  expect(screen.getByRole('button', { name: 'Play whistle' })).toBeTruthy();
});
