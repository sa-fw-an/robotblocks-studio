import type { PlainValue, PluginApi } from '@rbs/plugin-api';
import { allowedAddress } from './page-addresses';
import { findPalette } from './palette-names';
import type { WebLinksService } from './services';

// A plain text body makes a simple request, which the browser sends without asking the other site first.
async function sendBack(api: PluginApi, address: string, value: PlainValue): Promise<void> {
  const body = JSON.stringify({ result: value });
  const response = await fetch(address, { method: 'POST', body }).catch(() => undefined);
  if (response?.ok === true) api.notify('done.returned', { kind: 'success' });
  else api.notify('problems.returnFailed', { kind: 'warning' });
}

// The new tab can't reach back into this one.
function openTab(address: string): Window | null {
  const tab = window.open(address, '_blank');
  if (tab !== null) tab.opener = null;
  return tab;
}

// A browser lets a page open a tab only soon after a press, so a blocked one is offered as a button.
function openOrOffer(api: PluginApi, address: string): void {
  if (openTab(address) !== null) return;
  const action = { label: 'open', act: () => void openTab(address) };
  api.notify('problems.tabBlocked', { kind: 'warning', action });
}

/** What the service needs: the plugin's api, the page's address, the number its link gave, and where to send a result back. */
export type ServiceParts = {
  api: PluginApi;
  page: string | undefined;
  readInput: () => number | undefined;
  returnAddress: string | undefined;
};

/** Makes the service. In a headless render, as for an export, or before a run is heard, it sends and opens nothing. */
export function makeWebLinksService(parts: ServiceParts): WebLinksService {
  const { api, page, readInput, returnAddress } = parts;
  const isQuiet = () => api.engine.isRendering() || api.time.isSkipped();
  return {
    linkInput: readInput,
    returnValue(value) {
      if (returnAddress === undefined) return false;
      if (!isQuiet()) void sendBack(api, returnAddress, value);
      return true;
    },
    openPage(address) {
      if (page === undefined) return false;
      const opened = allowedAddress(address, page, [new URL(page).origin]);
      if (opened === undefined) return false;
      if (!isQuiet()) openOrOffer(api, opened);
      return true;
    },
    showPalette(name) {
      const palette = findPalette(name, api.blocks.list());
      if (palette === undefined) return false;
      if (!isQuiet()) api.tools.showPalette(palette);
      return true;
    },
  };
}
