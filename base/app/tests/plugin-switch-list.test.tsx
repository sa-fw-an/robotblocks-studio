// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { PaletteDefinition, PluginGroup, PluginInfo } from '@rbs/plugin-api';
import english from '../text/en.json' with { type: 'json' };
import { makeFindText } from '../src/index';
import { PluginSwitchList } from '../src/window/rail/PluginSwitchList';

afterEach(cleanup);

const findText = makeFindText({}, english);

function info(name: string, title: string, group: PluginGroup = 'blocks'): PluginInfo {
  return { name, version: 1, api: 2, title, description: `${title} things.`, needs: [], group };
}

const PALETTES = new Map<string, PaletteDefinition>([
  ['media.pictures', { name: 'pictures', color: 'pictures' }],
]);

function showList(
  list: { info: PluginInfo; isOn: boolean; isInPreset: boolean }[],
  shows: 'blocks' | 'tools' = 'blocks',
  hiddenPlugins: ReadonlySet<string> = new Set(),
) {
  const turned: string[] = [];
  render(
    <PluginSwitchList
      shows={shows}
      switches={{
        list,
        turnOn: (plugins) => turned.push(`on ${plugins.join()}`),
        turnOff: (plugins) => turned.push(`off ${plugins.join()}`),
      }}
      hiddenPlugins={hiddenPlugins}
      registry={{ palettes: PALETTES }}
      findText={findText}
    />,
  );
  return turned;
}

test('More blocks lists only the plugins the preset leaves out, A to Z, each with its one line', () => {
  showList([
    { info: info('logic', 'Logic'), isOn: true, isInPreset: true },
    { info: info('media', 'Media'), isOn: true, isInPreset: false },
    { info: info('data', 'Data'), isOn: false, isInPreset: false },
  ]);

  const switches = screen.getAllByRole('switch');
  expect(switches.map((each) => each.getAttribute('aria-label'))).toEqual(['Data', 'Media']);
  expect(screen.getByRole('switch', { name: 'Data' })).toHaveProperty('checked', false);
  expect(screen.getByRole('switch', { name: 'Media' })).toHaveProperty('checked', true);
  expect(screen.getByText('Media things.')).toBeTruthy();
});

test('a switch turns its plugin on or off', () => {
  const turned = showList([
    { info: info('media', 'Media'), isOn: true, isInPreset: false },
    { info: info('data', 'Data'), isOn: false, isInPreset: false },
  ]);

  fireEvent.click(screen.getByRole('switch', { name: 'Data' }));
  fireEvent.click(screen.getByRole('switch', { name: 'Media' }));

  expect(turned).toEqual(['on data', 'off media']);
});

test('a plugin that is on shows its palette’s colour; one that is off has none yet', () => {
  showList([
    { info: info('media', 'Media'), isOn: true, isInPreset: false },
    { info: info('data', 'Data'), isOn: false, isInPreset: false },
  ]);

  const tiles = [...document.querySelectorAll('.rbs-palette-tile')];
  expect(tiles[0]?.getAttribute('style')).toBeNull();
  expect(tiles[1]?.getAttribute('style')).toContain('var(--block-media-pictures-fill)');
});

test('a plugin that is hidden, as it needs a server and none is set, is not offered', () => {
  showList(
    [
      { info: info('media', 'Media'), isOn: false, isInPreset: false },
      { info: info('data', 'Data'), isOn: false, isInPreset: false },
    ],
    'blocks',
    new Set(['media']),
  );

  expect(screen.queryByRole('switch', { name: 'Media' })).toBeNull();
  expect(screen.getByRole('switch', { name: 'Data' })).toBeTruthy();
});

test('with nothing left to add, the list says so', () => {
  showList([{ info: info('logic', 'Logic'), isOn: true, isInPreset: true }]);

  expect(screen.getByText('Everything here is already in your set')).toBeTruthy();
});

test('More blocks lists the plugins that add blocks, and More tools all the others under headings', () => {
  const list = [
    { info: info('media', 'Media'), isOn: false, isInPreset: false },
    { info: info('oscilloscope', 'Oscilloscope', 'tools'), isOn: false, isInPreset: false },
    { info: info('export-wav', 'WAV export', 'files'), isOn: false, isInPreset: false },
  ];
  showList(list, 'tools');

  const titles = screen.getAllByRole('heading').map((heading) => heading.textContent);
  expect(titles).toEqual(['Tools', 'Files']);
  expect(screen.queryByRole('switch', { name: 'Media' })).toBeNull();
  cleanup();
  showList(list, 'blocks');

  expect(screen.getAllByRole('switch').map((each) => each.getAttribute('aria-label'))).toEqual([
    'Media',
  ]);
  // One group alone needs no heading: the panel's own title says it.
  expect(screen.queryByRole('heading')).toBeNull();
});
