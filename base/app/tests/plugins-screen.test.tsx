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

test('Cancel in a toggle prompt changes nothing', () => {
  const calls = showScreen([]);

  fireEvent.click(pluginSwitch('Rhymes'));
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

  expect(calls.turnedOn).toEqual([]);
  expect(screen.queryByRole('alertdialog')).toBeNull();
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

test('picking a preset card chooses that preset', () => {
  const calls = showScreen([]);

  expect(screen.getByRole('radio', { name: /Small/ })).toHaveProperty('checked', true);
  fireEvent.click(screen.getByRole('radio', { name: /Big/ }));

  expect(calls.presets).toEqual(['big']);
});

test('a preset card is described by who it is for, its tip', () => {
  showScreen([]);

  const big = screen.getByRole('radio', { name: /Big/ });

  expect(document.getElementById(big.getAttribute('aria-describedby') ?? '')?.textContent).toBe(
    'For everything',
  );
});

test("each plugin row starts with its plugin's icon, or the plain plugin icon", () => {
  showScreen([]);

  const rows = screen.getAllByRole('listitem');

  const icons = rows.map((row) => row.querySelector('svg.rbs-icon')?.getAttribute('class'));
  expect(icons).toEqual([
    'rbs-icon rbs-icon-pen',
    'rbs-icon rbs-icon-puzzle',
    'rbs-icon rbs-icon-puzzle',
    'rbs-icon rbs-icon-puzzle',
  ]);
});

test('each preset card shows its icon, and a preset without one shows the bookmark', () => {
  showScreen([]);

  const small = screen.getByRole('radio', { name: /Small/ }).closest('label');
  const big = screen.getByRole('radio', { name: /Big/ }).closest('label');

  expect(small?.querySelector('svg.rbs-icon-blocks')).not.toBeNull();
  expect(big?.querySelector('svg.rbs-icon-bookmark')).not.toBeNull();
});

test('the plugin list goes A to Z by title, whatever order the catalog has', () => {
  showScreen([]);

  const names = screen.getAllByRole('switch').map((toggle) => toggle.getAttribute('aria-label'));

  expect(names).toEqual(['Paint', 'Poems', 'Rhymes', 'Speaker']);
});

test('the search box shows only the plugins whose words match', () => {
  showScreen([]);

  fireEvent.change(screen.getByRole('searchbox', { name: 'Find a plugin' }), {
    target: { value: 'rhyme' },
  });

  expect(screen.getAllByRole('switch')).toHaveLength(1);
  expect(pluginSwitch('Rhymes')).toBeTruthy();
});

test('a search that matches no plugin says so under the plugin icon', () => {
  showScreen([]);

  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzz' } });

  const empty = screen.getByText('No plugins match your search.');
  expect(empty.querySelector('svg.rbs-icon-puzzle')).not.toBeNull();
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

test('Escape in a prompt answers No and keeps the plugin list', () => {
  const calls = showScreen([]);
  fireEvent.click(pluginSwitch('Rhymes'));

  fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });

  expect(calls.turnedOn).toEqual([]);
  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect(pluginSwitch('Rhymes')).toHaveProperty('checked', false);
});

test('the preset cards sit under What you make, with its help line', () => {
  showScreen([]);

  const group = screen.getByRole('group', { name: 'What you make' });
  expect(group.getAttribute('aria-describedby')).toBeTruthy();
  expect(within(group).getByText(/Which blocks and tools show first/)).toBeTruthy();
});

test('the page is not a dialog of its own, so it sits inside Settings', () => {
  showScreen([]);

  expect(screen.queryByRole('dialog')).toBeNull();
});

test('plugins sit under a heading for their group, in a fixed order, with Other last', () => {
  showScreen([]);

  const headings = screen.getAllByRole('heading').map((heading) => heading.textContent);
  expect(headings).toEqual(['Blocks', 'Tools', 'Other']);
  const tools = screen.getByRole('region', { name: 'Tools' });
  const names = within(tools)
    .getAllByRole('switch')
    .map((toggle) => toggle.getAttribute('aria-label'));
  expect(names).toEqual(['Poems', 'Rhymes']);
});

test('a group with no plugin matching the search hides its heading', () => {
  showScreen([]);

  fireEvent.change(screen.getByRole('searchbox', { name: 'Find a plugin' }), {
    target: { value: 'rhyme' },
  });

  expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual(['Tools']);
});

test('a plugin with its own settings section has a button that opens it', () => {
  const calls = showScreen(['paint'], [], ['paint']);

  fireEvent.click(screen.getByRole('button', { name: 'Paint settings' }));

  expect(calls.openedSections).toEqual(['paint']);
  expect(screen.queryByRole('button', { name: 'Poems settings' })).toBeNull();
});

test('the What you make help says what the cards do', () => {
  showScreen([]);

  const group = screen.getByRole('group', { name: 'What you make' });
  expect(within(group).getByText(/^Which blocks and tools show first/)).toBeTruthy();
});

test('the page says how many plugins are on beyond the preset, and nothing when none are', () => {
  const calls: Calls = { turnedOn: [], turnedOff: [], presets: [], resets: 0, openedSections: [] };
  const { rerender } = render(<Harness chosen={['paint']} beyondPreset={42} calls={calls} />);
  expect(screen.getByText('Plugins on beyond this preset: 42')).toBeTruthy();

  rerender(<Harness chosen={['paint']} calls={calls} />);
  expect(screen.queryByText(/beyond this preset/)).toBeNull();
});
