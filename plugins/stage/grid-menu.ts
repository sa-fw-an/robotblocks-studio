import type { MenuChoiceGroup, PluginApi } from '@rbs/plugin-api';
import type { Stage } from './stage-booking';
import { GRID_KINDS, setGrid } from './stage-picture';

/** The View menu's grids: the stage's own first, then each plugin's offer under its heading. Only one shows at a time. */
export function gridChoices(api: PluginApi, stage: Stage): MenuChoiceGroup[] {
  const shown = shownGridName(stage);
  const toChoice = (name: string, words: string) => ({
    name,
    words,
    isOn: name === shown,
    choose: () => {
      chooseGrid(stage, name);
    },
  });
  const own = {
    heading: api.text.find('buttons.grid'),
    isOneOf: true,
    choices: GRID_KINDS.map((kind) => toChoice(kind, api.text.find(`show-grid.options.${kind}`))),
  };
  const offered = stage.gridOffers.map((offer) => ({
    heading: offer.heading(),
    isOneOf: true,
    choices: offer.choices.map((choice) => toChoice(choice.name, choice.words())),
  }));
  return [own, ...offered];
}

/** The menu's name for the grid on the stage now, or nothing when a block showed a grid the menu doesn't list. */
export function shownGridName(stage: Stage): string {
  const grid = stage.picture.grid;
  if (typeof grid === 'string') return grid;
  return stage.menuGrid?.grid === grid ? stage.menuGrid.name : '';
}

// Shown at once, never booked or saved: it is how this screen looks, until Clear, a block or the View menu changes it.
function chooseGrid(stage: Stage, name: string): void {
  const kind = GRID_KINDS.find((known) => known === name);
  if (kind !== undefined) {
    setGrid(stage.picture, kind);
    return;
  }
  const choice = stage.gridOffers
    .flatMap((offer) => offer.choices)
    .find((offered) => offered.name === name);
  if (choice === undefined) return;
  const grid = choice.grid();
  stage.menuGrid = { name, grid };
  setGrid(stage.picture, grid);
}
