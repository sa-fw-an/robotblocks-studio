// @vitest-environment happy-dom
import { useState } from 'react';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { DialogBox, ToolActions } from '@rbs/plugin-api';
import type { ToolDefinition } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { SEA_WITH_PIECES } from './sea-pieces';
import { showWindow } from './window-setup';

afterEach(cleanup);

const LABEL = 'Name';
const KEYS = 'Whistle keys';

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
      <section data-tool-keys tabIndex={-1} aria-label={KEYS} />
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

async function openWhistle() {
  const shown = await showWindow({ contents: { ...SEA_WITH_PIECES, tools: [WHISTLE] } });
  act(() => {
    shown.toolStore.open('sea.whistle', {});
  });
}

test('Alt+Enter plays and stops the tool from anywhere in its window, and the button says so', async () => {
  await openWhistle();

  fireEvent.keyDown(screen.getByRole('dialog', { name: 'Net' }), { key: 'Enter', altKey: true });
  const stop = screen.getByRole('button', { name: 'Stop whistle' });
  expect(stop.dataset.tip).toBe('Alt+Enter');
  expect(stop.getAttribute('aria-keyshortcuts')).toBe('Alt+Enter');

  fireEvent.keyDown(screen.getByRole('textbox', { name: LABEL }), { key: 'Enter', altKey: true });
  expect(screen.getByRole('button', { name: 'Play whistle' })).toBeTruthy();
});

test('a tool that hears keys has the focus as soon as its window opens', async () => {
  await openWhistle();

  expect(document.activeElement).toBe(screen.getByRole('region', { name: KEYS }));
});

const QUESTION = 'Sure?';

function AskingView() {
  return (
    <>
      <WhistleView />
      <DialogBox role="dialog" title={QUESTION} confirm={{ words: 'OK', press: () => undefined }}>
        {null}
      </DialogBox>
    </>
  );
}

test('keys pressed in a dialog box do not reach the tool it opened from', async () => {
  const asking = { ...WHISTLE, view: AskingView };
  const { toolStore } = await showWindow({ contents: { ...SEA_WITH_PIECES, tools: [asking] } });
  act(() => {
    toolStore.open('sea.whistle', {});
  });

  fireEvent.keyDown(screen.getByRole('button', { name: 'OK' }), { key: 'Enter', altKey: true });

  expect(screen.getByRole('button', { name: 'Play whistle' })).toBeTruthy();
});
