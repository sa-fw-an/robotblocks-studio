import type { EditStep, PluginApi } from '@rbs/plugin-api';
import type { StageViewMenuService } from '../stage/services';
import info from './plugin';
import { wrapAtEdgesSetting } from './settings';

// The edit step that turns wrapping at the edges the other way: a project setting changes only by an edit step.
function switchWrapStep(api: PluginApi): EditStep {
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

/** Adds Wrap to the stage window's View menu: it switches the project's wrap at the edges, as one undoable step. */
export function offerWrapSwitch(api: PluginApi): void {
  api.services.get<StageViewMenuService>('stage.viewMenu').offerSwitch({
    name: 'turtle.wrap',
    words: () => api.text.find('settings.wrapAtEdges.label'),
    isOn: () => api.settings.read(wrapAtEdgesSetting),
    press: () => {
      api.program.apply(switchWrapStep(api));
    },
  });
}
