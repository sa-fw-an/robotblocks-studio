// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ToolDefinition, ToolGroupDefinition } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { ToolsList } from '../src/tools/ToolsList';

afterEach(cleanup);

const WORDS: Record<string, string> = {
  'sea.groups.catch': 'Catch',
  'sea.groups.look': 'Look',
  'sea.net': 'Net',
  'sea.net.line': 'Pull up fish',
  'sea.rod': 'Rod',
  'sea.crab': 'Crab',
  'sea.lens': 'Lens',
  'window.toolsList.search': 'Find a tool',
  'window.toolsList.noMatches': 'No tools match your search.',
  'window.toolsList.moreTools': 'More tools',
  'window.toolsList.noTools': 'No tools are turned on yet.',
  'window.toolsList.turnOn': 'Turn on tools',
};

function tool(name: string, more: Partial<ToolDefinition> = {}): [string, ToolDefinition] {
  const definition = {
    name,
    title: `sea.${name}`,
    view: () => null,
    minWidth: 200,
    minHeight: 100,
  };
  return [`sea.${name}`, { ...definition, ...more }];
}

function group(name: string): [string, ToolGroupDefinition] {
  return [`sea.${name}`, { name, title: `sea.groups.${name}` }];
}

function showList(opened: string[] = []) {
  const registry = {
    tools: new Map([
      tool('rod', { group: 'sea.catch' }),
      tool('lens', { group: 'sea.look', color: 'sea.water' }),
      tool('crab'),
      tool('net', { group: 'sea.catch', description: 'sea.net.line' }),
    ]),
    toolGroups: new Map([group('look'), group('catch')]),
  };
  const findText = (key: string) => WORDS[key] ?? key;
  render(
    <ToolsList
      registry={registry}
      findText={findText}
      open={(name) => opened.push(name)}
      turnOnTools={() => undefined}
    />,
  );
}

function headings(): string[] {
  return screen.getAllByRole('heading').map((heading) => heading.textContent);
}

test('the tools list shows groups in the order plugins add them, then the rest under More tools', () => {
  showList();

  expect(headings()).toEqual(['Look', 'Catch', 'More tools']);
});

test('the tools in a group show A to Z', () => {
  showList();

  const names = within(screen.getByRole('region', { name: 'Catch' }))
    .getAllByRole('button')
    .map((button) => button.querySelector('.rbs-tools-row-title')?.textContent);

  expect(names).toEqual(['Net', 'Rod']);
});

test("a tool's row shows its one line under its name", () => {
  showList();

  expect(screen.getByRole('button', { name: 'Net Pull up fish' })).toBeTruthy();
});

test("a tool's tile takes its block colour", () => {
  showList();

  const tile = screen.getByRole('button', { name: 'Lens' }).querySelector('.rbs-tools-tile');

  expect(tile?.getAttribute('style')).toContain('--block-sea-water-fill');
});

test('the search finds a tool by its one line too, and hides groups with nothing left', () => {
  showList();

  fireEvent.change(screen.getByRole('searchbox', { name: 'Find a tool' }), {
    target: { value: 'fish' },
  });

  expect(headings()).toEqual(['Catch']);
});

test('a search that finds no tool says so', () => {
  showList();

  fireEvent.change(screen.getByRole('searchbox', { name: 'Find a tool' }), {
    target: { value: 'zzz' },
  });

  expect(screen.getByText('No tools match your search.')).toBeTruthy();
});

test('picking a row opens that tool', () => {
  const opened: string[] = [];
  showList(opened);

  fireEvent.click(screen.getByRole('button', { name: 'Crab' }));

  expect(opened).toEqual(['sea.crab']);
});

function showNoTools(turnOnTools: () => void = () => undefined): void {
  const registry = { tools: new Map<string, ToolDefinition>(), toolGroups: new Map() };
  render(
    <ToolsList
      registry={registry}
      findText={(key) => WORDS[key] ?? key}
      open={() => undefined}
      turnOnTools={turnOnTools}
    />,
  );
}

test('with no tools at all, the list says none are on, not that the search found none', () => {
  showNoTools();

  expect(screen.getByText('No tools are turned on yet.')).toBeTruthy();
});

test('with no tools it offers Turn on tools, which calls turnOnTools', () => {
  let turnOnCount = 0;
  showNoTools(() => {
    turnOnCount += 1;
  });

  fireEvent.click(screen.getByRole('button', { name: 'Turn on tools' }));

  expect(turnOnCount).toBe(1);
});
