import type { DropdownOption, PluginApi } from '@rbs/plugin-api';
import type { Stage } from './stage-booking';
import { GRID_KINDS, setGrid } from './stage-picture';

/** The Grid menu's choices: the stage's own grids first, then each plugin's offer under its heading. */
export function gridMenuOptions(api: PluginApi, stage: Stage): DropdownOption[] {
  const own = GRID_KINDS.map((kind) => ({
    value: kind,
    label: api.text.find(`show-grid.options.${kind}`),
  }));
  const offered = stage.gridOffers.flatMap((offer) => {
    const group = offer.heading();
    return offer.choices.map((choice) => ({ value: choice.name, label: choice.words(), group }));
  });
  return [...own, ...offered];
}

/** The menu's name for the grid on the stage now, or nothing when a block showed a grid the menu doesn't list. */
export function shownGridName(stage: Stage): string {
  const grid = stage.picture.grid;
  if (typeof grid === 'string') return grid;
  return stage.menuGrid?.grid === grid ? stage.menuGrid.name : '';
}

// Shown at once, never booked or saved: it is how this screen looks, until Clear, a block or the menu changes it.
/** Shows the grid chosen in the Grid menu. */
export function chooseGrid(stage: Stage, name: string): void {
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
