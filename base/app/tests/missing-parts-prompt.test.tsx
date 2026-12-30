// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { TurnedOff } from '@rbs/kernel';
import english from '../text/en.json' with { type: 'json' };
import { makeFindText } from '../src/index';
import { MissingPartsPrompt } from '../src/storage/index';

const TITLE = "Some parts didn't load";
const lostPaint: TurnedOff = { plugin: 'paint', reason: 'notDownloaded', error: null };

afterEach(cleanup);

function prompt(turnedOff: TurnedOff[], reloads: string[] = []) {
  return (
    <MissingPartsPrompt
      turnedOff={turnedOff}
      findText={makeFindText({}, english)}
      announcer={{ announce: () => undefined }}
      onReload={() => reloads.push('reload')}
    />
  );
}

test('plugins that did not download are told, and Reload asks to reload', () => {
  const reloads: string[] = [];
  render(prompt([lostPaint], reloads));

  expect(screen.getByRole('alertdialog', { name: TITLE })).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));

  expect(reloads).toEqual(['reload']);
});

test('Later closes it until another set of plugins fails to download', () => {
  const { rerender } = render(prompt([lostPaint]));

  fireEvent.click(screen.getByRole('button', { name: 'Later' }));
  expect(screen.queryByRole('alertdialog')).toBeNull();

  rerender(prompt([lostPaint]));
  expect(screen.getByRole('alertdialog', { name: TITLE })).toBeDefined();
});

test('a plugin that crashed is not called a lost download', () => {
  render(prompt([{ plugin: 'paint', reason: 'crashed', error: new Error('a bug') }]));

  expect(screen.queryByRole('alertdialog')).toBeNull();
});
