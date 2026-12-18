import { runHeadless } from '@rbs/engine';
import { afterEach, expect, test, vi } from 'vitest';
import { block, projectText, withPlug } from './music-rhythm-project';
import { NO_TOOL_WINDOWS } from '../src/start-base';
import { openProject, printedLines, startTestBase } from './test-base';

afterEach(() => {
  vi.unstubAllGlobals();
});

const LESSON = 'https://rbs.example/?inurl=/lesson.json&outurl=/back';

// The app opened by a link: its page address, the inurl page answering with a number, and its tabs.
function openedByLink() {
  const sent: unknown[] = [];
  const tabs: unknown[] = [];
  vi.stubGlobal('location', new URL(LESSON));
  vi.stubGlobal('fetch', (_address: string, options?: RequestInit) => {
    sent.push(options?.body);
    return Promise.resolve(Response.json({ arg: 7 }));
  });
  // The browser stops each tab here, as it may when a run opens one.
  const open = (address: string) => {
    tabs.push(address);
    return null;
  };
  vi.stubGlobal('window', { open });
  return { sent, tabs };
}

async function run(...stacks: Parameters<typeof projectText>[0]) {
  const base = await startTestBase(['logic', 'web-links']);
  openProject(base, projectText(stacks));
  return runHeadless(base.runParts, { seed: 1 });
}

test("a program reads the link's number and hands a result back, with no screen", async () => {
  const { sent, tabs } = openedByLink();

  const result = await run([
    withPlug(block('logic.print'), 'value', block('web-links.link-input')),
    block('web-links.return-to-url', { value: 14 }),
    block('web-links.open-project', { address: '/?id=rain-song' }),
  ]);

  expect(result.errors).toEqual([]);
  expect(printedLines(result.messages)).toEqual(['7']);
  expect(sent).toEqual([undefined, '{"result":14}']);
  expect(tabs).toEqual(['https://rbs.example/?id=rain-song']);
});

test('link input fails kindly when no link gave a number', async () => {
  const result = await run([
    withPlug(block('logic.print'), 'value', block('web-links.link-input')),
  ]);

  expect(result.errors).toMatchObject([{ data: { code: 'noLinkInput' } }]);
});

test('return to URL fails kindly when no link said where to send it', async () => {
  const result = await run([block('web-links.return-to-url', { value: 14 })]);

  expect(result.errors).toMatchObject([{ data: { code: 'noReturnAddress' } }]);
});

test('open project fails kindly for a page on another site', async () => {
  openedByLink();

  const result = await run([
    block('web-links.open-project', { address: 'https://elsewhere.example/' }),
  ]);

  expect(result.errors).toMatchObject([{ data: { code: 'otherSite' } }]);
});

test('open palette shows a palette by its name, and fails kindly for one that is not here', async () => {
  const shown: string[] = [];
  const toolWindows = { ...NO_TOOL_WINDOWS, showPalette: (palette: string) => shown.push(palette) };
  const base = await startTestBase(['logic', 'web-links'], [], { toolWindows });
  openProject(
    base,
    projectText([
      [
        block('web-links.open-palette', { palette: 'Flow' }),
        block('web-links.open-palette', { palette: 'rhythm' }),
      ],
    ]),
  );

  const result = await runHeadless(base.runParts, { seed: 1 });

  expect(shown).toEqual(['logic.flow']);
  expect(result.errors).toMatchObject([{ data: { code: 'unknownPalette' } }]);
});
