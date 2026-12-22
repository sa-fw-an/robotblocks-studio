import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { ChoiceMenu, useRedrawOnProjectChange } from '@rbs/plugin-api';
import type { PieceProps } from '@rbs/plugin-api';
import { gridChoices, shownGridName } from './grid-menu';
import { findStage } from './stage-booking';
import { listenToPicture } from './stage-picture';

/** The stage window's View button: a menu of how the stage looks, with what is on ticked. Other plugins' switches come first, then every grid. */
export function ViewMenu({ api }: PieceProps): ReactNode {
  const stage = findStage(api);
  useSyncExternalStore(
    (changed) => listenToPicture(stage.picture, changed),
    () => shownGridName(stage),
  );
  // Undo, redo and Settings can change a switch too, so the ticks follow every change to the project.
  useRedrawOnProjectChange(api);
  const switches = stage.viewSwitches.map((offered) => ({
    name: offered.name,
    words: offered.words(),
    isOn: offered.isOn(),
    choose: offered.press,
  }));
  const switchGroup = switches.length === 0 ? [] : [{ isOneOf: false, choices: switches }];
  return (
    <ChoiceMenu
      label={api.text.find('buttons.view')}
      icon="eye"
      groups={[...switchGroup, ...gridChoices(api, stage)]}
    />
  );
}
