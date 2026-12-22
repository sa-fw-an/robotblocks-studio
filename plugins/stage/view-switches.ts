import type { PluginApi } from '@rbs/plugin-api';
import type { StageViewMenuService } from './services';
import { findStage } from './stage-booking';

/** Gives the `stage.viewMenu` service, for plugins with an on/off choice about the stage, like the turtle's Wrap. Call it in `start`, after `startStage`. */
export function startViewSwitches(api: PluginApi): void {
  const stage = findStage(api);
  const service: StageViewMenuService = {
    offerSwitch: (offered) => {
      stage.viewSwitches.push(offered);
    },
  };
  api.services.provide('stage.viewMenu', service);
}
