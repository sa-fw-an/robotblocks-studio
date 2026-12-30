// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { PluginInfo } from '@rbs/plugin-api';
import { makeFindText } from '../src/index';
import { BASE_ENGLISH, makeLanguageFiles } from '../src/window/language-files';
import { PrivacyPage } from '../src/window/PrivacyPage';
import { showWindow } from './window-setup';

afterEach(cleanup);

function info(name: string, serverFeature: string): PluginInfo {
  const title = `${name}.title`;
  return { name, version: 1, api: 2, title, description: '', needs: [], serverFeature };
}

const WORDS = {
  sea: { title: 'Sea', privacy: 'The sea keeps shells.\nIt gives them back.' },
  sky: { title: 'Sky', privacy: 'The sky keeps clouds.' },
};
const ENGLISH = makeLanguageFiles(BASE_ENGLISH, WORDS);
const CATALOG = [info('sea', 'waves'), info('sky', 'wind')];

function showPage(hidden: readonly string[]): string[] {
  const parts = {
    plugins: CATALOG.map((plugin) => ({ info: plugin, contents: {} })),
    registry: {
      privacy: new Map([
        ['sea', 'sea.privacy'],
        ['sky', 'sky.privacy'],
      ]),
    },
    hiddenPlugins: new Set(hidden),
    catalog: CATALOG,
  };
  const findText = makeFindText(ENGLISH, ENGLISH);
  render(<PrivacyPage findText={findText} parts={parts} back={() => undefined} />);
  return screen.getAllByRole('heading', { level: 4 }).map((title) => title.textContent);
}

test("Privacy has each plugin's own words, but none for one the server does not offer", () => {
  expect(showPage(['sky'])).toEqual(['In this browser', 'The server', 'Sea']);
  expect(screen.getByText('It gives them back.')).toBeTruthy();
});

test('with nothing offered by a server, Privacy says nothing of one', () => {
  expect(showPage(['sea', 'sky'])).toEqual(['In this browser']);
});

test('About opens Privacy, and the way back gives the focus to its button again', async () => {
  await showWindow();
  fireEvent.click(screen.getByRole('button', { name: 'Help' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'About' }));
  const dialog = within(screen.getByRole('dialog', { name: 'About RobotBlocks Studio' }));

  fireEvent.click(dialog.getByRole('button', { name: 'Read about privacy' }));
  expect(document.activeElement).toBe(dialog.getByRole('heading', { name: 'Privacy' }));

  fireEvent.click(dialog.getByRole('button', { name: 'About' }));
  expect(document.activeElement).toBe(dialog.getByRole('button', { name: 'Read about privacy' }));
});
