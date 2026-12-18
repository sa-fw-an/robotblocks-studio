// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { makeApiStandIns } from '@rbs/kernel';
import type { EditStep, PlainValue, PluginApi, SettingDefinition } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { WrapButton } from '../wrap-button';

afterEach(cleanup);

type ChangeListener = () => void;

// A stand-in base that keeps the turtle's project settings and tells the button after each step, as the Program does.
function makeWorld() {
  const stand = makeApiStandIns();
  const saved: Record<string, PlainValue> = {};
  const listeners = new Set<ChangeListener>();
  const applied: EditStep[] = [];
  const api: PluginApi = {
    ...stand,
    text: { ...stand.text, find: (key) => key },
    settings: {
      ...stand.settings,
      // The store holds plain values, so the cast says each one is the setting's own kind, as the Kernel checks.
      read: <Setting extends SettingDefinition>(setting: Setting) =>
        (saved[setting.name] ?? setting.default) as Setting['default'],
    },
    program: {
      ...stand.program,
      read: () => ({ ...emptyProject(), settings: { turtle: { ...saved } } }),
      apply(step) {
        applied.push(step);
        for (const change of step.changes) {
          if (change.kind === 'setSetting' && change.after !== undefined)
            saved[change.setting] = change.after;
        }
        for (const hear of listeners) hear();
      },
    },
    messages: {
      ...stand.messages,
      on(_name, listener) {
        const hear = () => {
          listener({ name: 'program.changed', data: null });
        };
        listeners.add(hear);
        return () => listeners.delete(hear);
      },
    },
  };
  return { api, applied };
}

function emptyProject() {
  return {
    format: 1,
    id: 'p1',
    title: '',
    created: '',
    modified: '',
    app: '',
    plugins: [],
    settings: {},
    pluginData: {},
    assets: [],
    stacks: [],
    blocks: {},
  };
}

function wrapButton(): HTMLElement {
  return screen.getByRole('button', { name: 'settings.wrapAtEdges.label' });
}

test('the Wrap button shows on in a new project, where turtles wrap', () => {
  const { api } = makeWorld();

  render(<WrapButton api={api} />);

  expect(wrapButton().getAttribute('aria-pressed')).toBe('true');
});

test('pressing Wrap turns wrapping off as one undoable step', () => {
  const { api, applied } = makeWorld();
  render(<WrapButton api={api} />);

  fireEvent.click(wrapButton());

  expect(applied.map((step) => step.changes)).toEqual([
    [
      {
        kind: 'setSetting',
        plugin: 'turtle',
        setting: 'wrapAtEdges',
        before: undefined,
        after: false,
      },
    ],
  ]);
  expect(wrapButton().getAttribute('aria-pressed')).toBe('false');
});
