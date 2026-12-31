// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { PluginInfo } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { BASE_ENGLISH, makeFindText, makeLanguageFiles, PluginsScreen } from '../src/index';

afterEach(cleanup);

function makeInfo(name: string, needs: string[] = []): PluginInfo {
  return {
    name,
    version: 1,
    api: PLUGIN_API_VERSION,
    title: `${name}.title`,
    description: `${name}.description`,
    needs,
  };
}

// Not in A to Z order, so the list's own order shows. Speaker has no group, so it goes under Other.
const CATALOG: PluginInfo[] = [
  makeInfo('speaker'),
  { ...makeInfo('rhymes', ['poems']), group: 'tools' },
  { ...makeInfo('paint'), icon: 'pen', group: 'blocks' },
  { ...makeInfo('poems', ['speaker']), group: 'tools' },
];

const pluginWords = {
  paint: { title: 'Paint', description: 'Brushes and colours' },
  poems: { title: 'Poems', description: 'Verses to read out' },
  rhymes: { title: 'Rhymes', description: 'Words that rhyme' },
  speaker: { title: 'Speaker', description: 'Says words out loud' },
};
const english = makeLanguageFiles(BASE_ENGLISH, pluginWords);
const findText = makeFindText(english, english);

const PRESETS = [
  { id: 'small', title: 'Small', about: 'For first steps', icon: 'blocks' },
  { id: 'big', title: 'Big', about: 'For everything' },
];

type Calls = {
  turnedOn: string[][];
  turnedOff: string[][];
  presets: string[];
  resets: number;
  openedSections: string[];
};

// Preset files are never read in these tests; preset-forms.test.tsx covers them.
const NO_PRESET_FILES = {
  save: () => '',
  open: () => ({ name: '', switchTo: () => undefined }),
};

function withNeeds(chosen: readonly string[]): string[] {
  const on = new Set(chosen);
  for (const name of on) {
    const needs = CATALOG.find((info) => info.name === name)?.needs ?? [];
    for (const need of needs) on.add(need);
  }
  return [...on];
}

// Keeps the chosen plugins like the App does, and adds their needs like the Kernel does.
type HarnessProps = {
  chosen: string[];
  usedByProject?: string[];
  sectionNames?: string[];
  hiddenPlugins?: ReadonlySet<string>;
  beyondPreset?: number;
  calls: Calls;
};

function Harness(props: HarnessProps): ReactNode {
  const [chosen, setChosen] = useState(props.chosen);
  return (
    <PluginsScreen
      catalog={CATALOG}
      on={withNeeds(chosen)}
      chosen={chosen}
      usedByProject={props.usedByProject ?? []}
      hiddenPlugins={props.hiddenPlugins ?? new Set()}
      findText={findText}
      presets={PRESETS}
      chosenPreset="small"
      beyondPreset={props.beyondPreset ?? 0}
      choosePreset={(id) => props.calls.presets.push(id)}
      turnOn={(plugins) => {
        props.calls.turnedOn.push([...plugins]);
        setChosen([...chosen, ...plugins]);
      }}
      turnOff={(plugins) => {
        props.calls.turnedOff.push([...plugins]);
        setChosen(chosen.filter((name) => !plugins.includes(name)));
      }}
      resetToPreset={() => (props.calls.resets += 1)}
      presetFiles={NO_PRESET_FILES}
      sectionNames={props.sectionNames ?? []}
      openSection={(name) => props.calls.openedSections.push(name)}
      closeSettings={() => undefined}
    />
  );
}

function showScreen(chosen: string[], usedByProject: string[] = [], sectionNames: string[] = []) {
  const calls: Calls = { turnedOn: [], turnedOff: [], presets: [], resets: 0, openedSections: [] };
  render(
    <Harness
      chosen={chosen}
      usedByProject={usedByProject}
      sectionNames={sectionNames}
      calls={calls}
    />,
  );
  return calls;
}

function pluginSwitch(name: string): HTMLElement {
  return screen.getByRole('switch', { name });
}

test('every plugin has a row with an on/off switch that says whether it is on', () => {
  showScreen(['paint']);

  expect(pluginSwitch('Paint')).toHaveProperty('checked', true);
  expect(pluginSwitch('Rhymes')).toHaveProperty('checked', false);
  expect(screen.getByText('Words that rhyme')).toBeTruthy();
});

test('a hidden plugin has no row, and Turn all on leaves it as it is', () => {
  const calls: Calls = { turnedOn: [], turnedOff: [], presets: [], resets: 0, openedSections: [] };
  render(<Harness chosen={[]} hiddenPlugins={new Set(['paint'])} calls={calls} />);

  expect(screen.queryByRole('switch', { name: 'Paint' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Turn all on' }));

  expect(calls.turnedOn.flat()).toContain('rhymes');
  expect(calls.turnedOn.flat()).not.toContain('paint');
});

test('turning on a plugin whose needs are on turns it on at once', () => {
  const calls = showScreen([]);

  fireEvent.click(pluginSwitch('Paint'));

  expect(calls.turnedOn).toEqual([['paint']]);
  expect(pluginSwitch('Paint')).toHaveProperty('checked', true);
});

test("A toggle's on prompt lists the needs that are off, and Turn on turns them on", () => {
  const calls = showScreen([]);

  fireEvent.click(pluginSwitch('Rhymes'));
  const question = screen.getByRole('alertdialog', {
    name: 'Turn on plugins?',
    description: 'Rhymes also needs Poems and Speaker. Turn them on too?',
  });
  fireEvent.click(within(question).getByRole('button', { name: 'Turn on' }));

  expect(calls.turnedOn).toEqual([['rhymes']]);
  expect(pluginSwitch('Speaker')).toHaveProperty('checked', true);
});

test.each([
  ['Cancel', () => fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))],
  ['Escape', () => fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' })],
])('%s in a toggle prompt changes nothing and keeps the plugin list', (_way, sayNo) => {
  const calls = showScreen([]);
  fireEvent.click(pluginSwitch('Rhymes'));

  sayNo();

  expect(calls.turnedOn).toEqual([]);
  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect(pluginSwitch('Rhymes')).toHaveProperty('checked', false);
});

test("A toggle's off prompt lists the plugins that need it, and Turn off turns them all off", () => {
  const calls = showScreen(['rhymes', 'speaker']);

  fireEvent.click(pluginSwitch('Speaker'));
  screen.getByRole('alertdialog', {
    name: 'Turn off plugins?',
    description: 'Poems and Rhymes need Speaker. Turn them all off?',
  });
  fireEvent.click(screen.getByRole('button', { name: 'Turn off' }));

  expect(calls.turnedOff).toEqual([['speaker', 'poems', 'rhymes']]);
});

test('turning off a plugin the project uses warns about placeholders', () => {
  showScreen(['paint'], ['paint']);

  fireEvent.click(pluginSwitch('Paint'));

  const question = screen.getByRole('alertdialog');
  expect(within(question).getByText(/grey placeholders/)).toBeTruthy();
});

test('a need that was added by itself is tagged with who needs it', () => {
  showScreen(['poems']);

  expect(screen.getByText('needed by Poems')).toBeTruthy();
  expect(screen.getByText('needs Speaker')).toBeTruthy();
});

test('picking a preset card chooses that preset, and each card says who it is for', () => {
  const calls = showScreen([]);
  const big = screen.getByRole('radio', { name: /Big/ });

  expect(screen.getByRole('radio', { name: /Small/ })).toHaveProperty('checked', true);
  expect(document.getElementById(big.getAttribute('aria-describedby') ?? '')?.textContent).toBe(
    'For everything',
  );
  fireEvent.click(big);

  expect(calls.presets).toEqual(['big']);
});

test('the search shows only the plugins whose words match and their heading, or says none do', () => {
  showScreen([]);
  const box = screen.getByRole('searchbox', { name: 'Find a plugin' });

  fireEvent.change(box, { target: { value: 'rhyme' } });
  expect(screen.getAllByRole('switch')).toEqual([pluginSwitch('Rhymes')]);
  expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual(['Tools']);

  fireEvent.change(box, { target: { value: 'zzz' } });
  expect(screen.getByText('No plugins match your search.')).toBeTruthy();
});

test('Escape in the plugin search empties it first, and an empty box leaves the key to Settings', () => {
  showScreen([]);
  const box = screen.getByRole('searchbox');
  fireEvent.change(box, { target: { value: 'rhyme' } });

  const isFirstLeft = fireEvent.keyDown(box, { key: 'Escape' });
  const isSecondLeft = fireEvent.keyDown(box, { key: 'Escape' });

  expect(box).toHaveProperty('value', '');
  expect([isFirstLeft, isSecondLeft]).toEqual([false, true]);
});

test('Reset to preset asks the App to clear the changes', () => {
  const calls = showScreen([]);

  fireEvent.click(screen.getByRole('button', { name: 'Reset to preset' }));

  expect(calls.resets).toBe(1);
});

test('Turn all on turns every plugin that is off on, in one change', () => {
  const calls = showScreen(['paint']);

  fireEvent.click(screen.getByRole('button', { name: 'Turn all on' }));

  expect(calls.turnedOn).toEqual([['speaker', 'rhymes', 'poems']]);
  for (const name of ['Paint', 'Poems', 'Rhymes', 'Speaker']) {
    expect(pluginSwitch(name)).toHaveProperty('checked', true);
  }
});

test('Turn all off turns every plugin off, in one change', () => {
  const calls = showScreen(['paint', 'rhymes']);

  fireEvent.click(screen.getByRole('button', { name: 'Turn all off' }));

  expect(calls.turnedOff).toEqual([['paint', 'rhymes', 'poems', 'speaker']]);
  for (const name of ['Paint', 'Poems', 'Rhymes', 'Speaker']) {
    expect(pluginSwitch(name)).toHaveProperty('checked', false);
  }
});

test('Turn all off asks first when the project uses a plugin, and Cancel keeps them on', () => {
  const calls = showScreen(['paint'], ['paint']);

  fireEvent.click(screen.getByRole('button', { name: 'Turn all off' }));
  const question = screen.getByRole('alertdialog');
  expect(within(question).getByText(/grey placeholders/)).toBeTruthy();
  fireEvent.click(within(question).getByRole('button', { name: 'Cancel' }));

  expect(calls.turnedOff).toEqual([]);
  expect(pluginSwitch('Paint')).toHaveProperty('checked', true);
});

test('Turn all on is off when every plugin is on, and Turn all off when none is', () => {
  showScreen(['paint', 'rhymes']);
  expect(screen.getByRole('button', { name: 'Turn all on' })).toHaveProperty('disabled', true);
  cleanup();

  showScreen([]);
  expect(screen.getByRole('button', { name: 'Turn all off' })).toHaveProperty('disabled', true);
});

test('plugins sit A to Z under a heading for their group, in a fixed order, with Other last', () => {
  showScreen([]);

  const headings = screen.getAllByRole('heading').map((heading) => heading.textContent);
  expect(headings).toEqual(['Blocks', 'Tools', 'Other']);
  const tools = screen.getByRole('region', { name: 'Tools' });
  const names = within(tools)
    .getAllByRole('switch')
    .map((toggle) => toggle.getAttribute('aria-label'));
  expect(names).toEqual(['Poems', 'Rhymes']);
});

test('a plugin with its own settings section has a button that opens it', () => {
  const calls = showScreen(['paint'], [], ['paint']);

  fireEvent.click(screen.getByRole('button', { name: 'Paint settings' }));

  expect(calls.openedSections).toEqual(['paint']);
  expect(screen.queryByRole('button', { name: 'Poems settings' })).toBeNull();
});

test('the page says how many plugins are on beyond the preset, and nothing when none are', () => {
  const calls: Calls = { turnedOn: [], turnedOff: [], presets: [], resets: 0, openedSections: [] };
  const { rerender } = render(<Harness chosen={['paint']} beyondPreset={42} calls={calls} />);
  expect(screen.getByText('Plugins on beyond this preset: 42')).toBeTruthy();

  rerender(<Harness chosen={['paint']} calls={calls} />);
  expect(screen.queryByText(/beyond this preset/)).toBeNull();
});
