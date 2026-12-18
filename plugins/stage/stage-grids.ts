import type { PluginApi } from '@rbs/plugin-api';
import type { StageGridsService } from './services';
import { findStage, makeBook } from './stage-booking';
import { setGrid } from './stage-picture';

/** Gives the `stage.grids` service, for plugins that make their own grids, like music's staffs, and offer them in the Grid menu. Call it in `start`, after `startStage`. */
export function startGrids(api: PluginApi): void {
  const stage = findStage(api);
  const book = makeBook(api);
  const service: StageGridsService = {
    showRowGrid: (at, grid) => {
      book(at, ['stage.rowGrid', grid], () => {
        setGrid(stage.picture, grid);
      });
    },
    offerGrids: (offer) => {
      stage.gridOffers.push(offer);
    },
  };
  api.services.provide('stage.grids', service);
}
