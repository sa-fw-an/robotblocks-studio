// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { PaletteDefinition, PluginInfo } from '@rbs/plugin-api';
import english from '../text/en.json' with { type: 'json' };
import { makeFindText } from '../src/index';
import { PluginSwitchList } from '../src/window/rail/PluginSwitchList';

afterEach(cleanup);

const findText = makeFindText({}, english);

function info(name: string, title: string): PluginInfo {
  return { name, version: 1, api: 2, title, description: `${title} things.`, needs: [] };
}

const PALETTES = new Map<string, PaletteDefinition>([
  ['media.pictures', { name: 'pictures', color: 'pictures' }],
]);

function showList(list: { info: PluginInfo; isOn: boolean; isInPreset: boolean }[]) {
  const turned: string[] = [];
  render(
    <PluginSwitchList
      switches={{
        list,
        turnOn: (plugins) => turned.push(`on ${plugins.join()}`),
        turnOff: (plugins) => turned.push(`off ${plugins.join()}`),
      }}
      registry={{ palettes: PALETTES }}
      findText={findText}
    />,
  );
  return turned;
}

test('Add lists only the plugins the preset leaves out, A to Z, each with its one line', () => {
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

  const shapes = [...document.querySelectorAll('.rbs-family-shape')];
  expect(shapes[0]?.getAttribute('style')).toBeNull();
  expect(shapes[1]?.getAttribute('style')).toContain('var(--block-media-pictures-fill)');
});

test('with nothing left to add, Add says so', () => {
  showList([{ info: info('logic', 'Logic'), isOn: true, isInPreset: true }]);

  expect(screen.getByText('Every plugin is already in your set')).toBeTruthy();
});
