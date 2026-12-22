// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { HelpPageDefinition } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { Guide } from '../src/editor/guide';
import { listPalettes } from '../src/index';
import type { BlockEditor } from '../src/index';
import { mountEditor } from './editor-mount';
import { makeToyProject } from './editor-test-base';

afterEach(cleanup);

const PAGES: HelpPageDefinition[] = [
  {
    name: 'walking',
    words: 'toy.walking',
    parts: [
      { words: 'toy.walking.far', isSteps: true },
      {
        words: 'toy.walking.often',
        example: { name: 'toy.repeat', inside: { do: [{ name: 'toy.step' }] } },
      },
    ],
  },
  { name: 'talking', words: 'toy.talking', parts: [{ words: 'toy.talking.loud' }] },
];

const WORDS: Record<string, string> = {
  'toy.walking.title': 'Walking',
  'toy.walking.about': 'One step at a time.',
  'toy.walking.far.title': 'Go far',
  'toy.walking.far.text': 'Take a {toy.step.label}.\nTake another.',
  'toy.walking.often.title': 'Go often',
  'toy.walking.often.text': 'Walk every day.',
  'toy.talking.title': 'Talking',
  'toy.talking.about': 'Say things.',
  'toy.talking.loud.title': 'Loud',
  'toy.talking.loud.text': 'Shout at the sea.',
};

async function showGuide(isShown: (fullName: string) => boolean = () => true) {
  const mounted = await mountEditor(makeToyProject({}, []));
  const findText = (key: string) => WORDS[key] ?? mounted.editor.findText(key);
  const madeWay: string[] = [];
  const editor: BlockEditor = {
    ...mounted.editor,
    findText,
    registry: {
      ...mounted.editor.registry,
      helpPages: new Map(PAGES.map((page) => [`toy.${page.name}`, page])),
    },
    palettes: listPalettes(mounted.kernel, findText, isShown),
  };
  const guide = <Guide editor={editor} showBlocks={() => madeWay.push('blocks')} />;
  const { unmount } = render(guide);
  return { mounted, madeWay, guide, unmount };
}

function search(words: string): void {
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search the Guide' }), {
    target: { value: words },
  });
}

test('a page shows its steps as a numbered list, with a named block in the block’s own words', async () => {
  await showGuide();

  fireEvent.click(screen.getByRole('button', { name: /^Walking/ }));

  const steps = screen.getAllByRole('listitem').map((step) => step.textContent);
  expect(steps).toEqual(['Take a step.', 'Take another.']);
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Walking' }));
});

test('the search finds words inside a page and shows the line they are in', async () => {
  await showGuide();

  search('sea');

  expect(screen.getAllByRole('listitem').map((row) => row.textContent)).toEqual([
    'TalkingShout at the sea.',
  ]);
});

test('a search that matches nothing says so', async () => {
  await showGuide();

  search('zebra');

  expect(screen.getByText('No pages match your search.')).toBeTruthy();
});

test('Next turns the page, and All pages goes back to the list with the focus on that page', async () => {
  await showGuide();
  fireEvent.click(screen.getByRole('button', { name: /^Walking/ }));

  fireEvent.click(screen.getByRole('button', { name: /^Next/ }));
  expect(screen.getByRole('heading', { name: 'Talking' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'All pages' }));

  expect(document.activeElement).toBe(screen.getByRole('button', { name: /^Talking/ }));
});

test('a tap on a page’s blocks adds them and the Guide makes way, then opens again at the same page', async () => {
  const { mounted, madeWay, guide, unmount } = await showGuide();
  fireEvent.click(screen.getByRole('button', { name: /^Walking/ }));

  fireEvent.click(screen.getByRole('button', { name: /^Add the example for Go often/ }));
  expect(mounted.source.read().stacks).toHaveLength(1);
  expect(madeWay).toEqual(['blocks']);

  unmount();
  render(guide);
  expect(screen.getByRole('heading', { name: 'Walking' })).toBeTruthy();
});

test('blocks the preset hides are only a picture, with words on how to get them', async () => {
  await showGuide((fullName) => fullName !== 'toy.step');

  fireEvent.click(screen.getByRole('button', { name: /^Walking/ }));

  expect(screen.queryByRole('button', { name: /^Add the example/ })).toBeNull();
  expect(screen.getByRole('img', { name: /^repeat/ })).toBeTruthy();
  expect(screen.getByText(/choose something else in/)).toBeTruthy();
});
