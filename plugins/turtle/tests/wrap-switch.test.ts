import { makeApiStandIns } from '@rbs/kernel';
import type { EditStep, PlainValue, PluginApi, SettingDefinition } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { StageViewMenuService, StageViewSwitch } from '../../stage/services';
import { offerWrapSwitch } from '../wrap-switch';

// A stand-in base that keeps the turtle's project settings and keeps what the turtle offers the stage's View menu.
function makeWorld() {
  const stand = makeApiStandIns();
  const saved: Record<string, PlainValue> = {};
  const offers: StageViewSwitch[] = [];
  const viewMenu: StageViewMenuService = { offerSwitch: (offered) => offers.push(offered) };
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
      },
    },
    services: {
      ...stand.services,
      // Cast: the turtle asks for no other service here.
      get: () => viewMenu as never,
    },
  };
  offerWrapSwitch(api);
  const wrap = offers[0];
  if (wrap === undefined) throw new Error('The turtle offered no switch');
  return { wrap, applied };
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

test("Wrap in the stage's View menu is on in a new project, where turtles wrap", () => {
  const { wrap } = makeWorld();

  expect([wrap.words(), wrap.isOn()]).toEqual(['settings.wrapAtEdges.label', true]);
});

test('pressing Wrap turns wrapping off as one undoable step', () => {
  const { wrap, applied } = makeWorld();

  wrap.press();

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
  expect(wrap.isOn()).toBe(false);
});
