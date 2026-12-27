// @vitest-environment happy-dom
import { makeBaseStandIns } from '@rbs/kernel';
import type { WindowNotification } from '@rbs/kernel';
import { afterEach, expect, test, vi } from 'vitest';
import { startWithBase } from '../../../base/kernel/tests/test-plugins';
import contents from '../main';
import info from '../plugin';
import type { WebLinksService } from '../services';
import english from '../text/en.json' with { type: 'json' };

afterEach(() => {
  vi.unstubAllGlobals();
  history.replaceState(null, '', '/');
});

// Starts the plugin at a page address, with the page's fetch answering `answer`, and keeps what it notifies.
async function startAt(
  search: string,
  answer: unknown = {},
  isRendering = false,
  isSkipped = false,
) {
  history.replaceState(null, '', `/${search}`);
  const sent: { address: string; body: unknown }[] = [];
  vi.stubGlobal('fetch', (address: string, options?: RequestInit) => {
    sent.push({ address, body: options?.body });
    return Promise.resolve(Response.json(answer));
  });
  const notes: WindowNotification[] = [];
  const shownPalettes: string[] = [];
  const standIns = makeBaseStandIns();
  const kernel = await startWithBase(
    [{ info, load: () => Promise.resolve(contents) }],
    [info.name],
    {
      ...standIns,
      findText: (key) => key,
      notify: (note) => notes.push(note),
      engine: { ...standIns.engine, isRendering: () => isRendering },
      time: { ...standIns.time, isSkipped: () => isSkipped },
      tools: { ...standIns.tools, showPalette: (palette) => shownPalettes.push(palette) },
    },
  );
  const api = kernel.apiFor(info.name);
  await contents.run?.prepare?.(api, { isHeadless: false });
  return { service: api.services.get<WebLinksService>('web-links'), sent, notes, shownPalettes };
}

test("a link's inurl page gives the number, read before the run starts", async () => {
  const { service, sent } = await startAt('?inurl=/lesson.json', { arg: 7 });

  expect(service.linkInput()).toBe(7);
  expect(sent.map((call) => call.address)).toEqual([`${location.origin}/lesson.json`]);
});

test('a page with no number says so, and the run goes on without it', async () => {
  const { service, notes } = await startAt('?inurl=/lesson.json', { nothing: true });

  expect(service.linkInput()).toBeUndefined();
  expect(notes.map((note) => note.words)).toEqual(['web-links.problems.inputUnread']);
});

test('return to URL sends the value to the outurl address as {"result": value}', async () => {
  const { service, sent, notes } = await startAt('?outurl=/back');

  expect(service.returnValue(42)).toBe(true);

  await vi.waitFor(() => {
    expect(notes.map((note) => note.words)).toEqual(['web-links.done.returned']);
  });
  expect(sent).toEqual([{ address: `${location.origin}/back`, body: '{"result":42}' }]);
});

test('return to URL sends nothing in a headless render, as for an export', async () => {
  const { service, sent } = await startAt('?outurl=/back', {}, true);

  expect(service.returnValue(42)).toBe(true);
  expect(sent).toEqual([]);
});

test('return to URL has nowhere to send without an outurl on this site', async () => {
  const { service } = await startAt('?outurl=https://elsewhere.example/steal');

  expect(service.returnValue(42)).toBe(false);
});

test('open project opens a page of this app in a new tab, and never another site', async () => {
  const tab = { opener: window } as unknown as Window;
  const open = vi.fn(() => tab);
  vi.stubGlobal('open', open);
  const { service } = await startAt('');

  expect(service.openPage('https://elsewhere.example/')).toBe(false);
  expect(service.openPage('/?id=rain-song&run=true')).toBe(true);
  expect(open).toHaveBeenCalledExactlyOnceWith(
    `${location.origin}/?id=rain-song&run=true`,
    '_blank',
  );
  expect(tab.opener).toBeNull();
});

test('a tab the browser stops is offered as an Open button', async () => {
  const open = vi.fn(() => null);
  vi.stubGlobal('open', open);
  const { service, notes } = await startAt('');

  service.openPage('/?id=rain-song');
  notes[0]?.action?.act();

  expect(notes.map((note) => [note.words, note.action?.words])).toEqual([
    ['web-links.problems.tabBlocked', 'web-links.open'],
  ]);
  expect(open).toHaveBeenCalledTimes(2);
});

test('open palette asks the window to show a palette that holds a block now', async () => {
  const { service, shownPalettes } = await startAt('');

  expect(service.showPalette('links')).toBe(true);
  expect(service.showPalette('nowhere')).toBe(false);
  expect(shownPalettes).toEqual(['web-links.links']);
});

test('open palette shows nothing in a headless render', async () => {
  const { service, shownPalettes } = await startAt('', {}, true);

  expect(service.showPalette('links')).toBe(true);
  expect(shownPalettes).toEqual([]);
});

test('every block has English words', () => {
  for (const block of contents.blocks ?? []) expect(english).toHaveProperty([block.name, 'label']);
});

test('a run on its way to a later block sends and opens nothing', async () => {
  const { service, sent, shownPalettes } = await startAt('?outurl=/back', {}, false, true);
  const open = vi.spyOn(window, 'open');

  service.returnValue(42);
  service.openPage('https://example.com/');
  service.showPalette('music');

  expect(sent).toEqual([]);
  expect(open).not.toHaveBeenCalled();
  expect(shownPalettes).toEqual([]);
});
