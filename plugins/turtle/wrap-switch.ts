import type { EditStep, PluginApi } from '@rbs/plugin-api';
import info from './plugin';
import { wrapAtEdgesSetting } from './settings';

/** The edit step that turns wrapping at the edges the other way: a project setting changes only by an edit step. */
export function switchWrapStep(api: PluginApi): EditStep {
  const saved = api.program.read().settings[info.name]?.[wrapAtEdgesSetting.name];
  const isOn = api.settings.read(wrapAtEdgesSetting);
  return {
    label: 'turtle.edits.switchWrap',
    source: 'tool',
    changes: [
      {
        kind: 'setSetting',
        plugin: info.name,
        setting: wrapAtEdgesSetting.name,
        before: saved,
        after: !isOn,
      },
    ],
    focus: [],
  };
}
