import { definePlugin } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import linkInputBlock from './blocks/link-input';
import openPaletteBlock from './blocks/open-palette';
import openProjectBlock from './blocks/open-project';
import returnToUrlBlock from './blocks/return-to-url';
import colors from './colors';
import { readLinkInput } from './link-input';
import { makeWebLinksService } from './link-service';
import { readPageAddresses } from './page-addresses';

// The run hooks get the plugin's `api`, so they find the link's number being read for it.
const inputOfApi = new WeakMap<PluginApi, Promise<unknown>>();

// A link may name an address on this app's own site or on the server's, never another site.
function allowedOrigins(api: PluginApi, page: string): string[] {
  const server = api.server.address();
  const pageOrigin = new URL(page).origin;
  return server === null ? [pageOrigin] : [pageOrigin, new URL(server).origin];
}

// Plugins also start in Node for tests, where there is no page address to read.
function readPage(): string | undefined {
  return typeof location === 'undefined' ? undefined : location.href;
}

function startReading(api: PluginApi, address: string | undefined): Promise<number | undefined> {
  return address === undefined ? Promise.resolve(undefined) : readLinkInput(api, address);
}

export default definePlugin({
  privacy: 'web-links.privacy',
  blocks: [returnToUrlBlock, linkInputBlock, openProjectBlock, openPaletteBlock],
  palettes: [{ name: 'links', color: 'links', icon: 'link', area: 'none' }],
  colors,
  start(api) {
    const page = readPage();
    const addresses = page === undefined ? {} : readPageAddresses(page, allowedOrigins(api, page));
    let input: number | undefined;
    const inputRead = startReading(api, addresses.inputAddress).then((read) => {
      input = read;
    });
    inputOfApi.set(api, inputRead);
    const parts = { api, page, readInput: () => input, returnAddress: addresses.returnAddress };
    api.services.provide('web-links', makeWebLinksService(parts));
  },
  run: {
    // A run waits for the link's number, so the first block that asks for it finds it.
    prepare: async (api) => {
      await inputOfApi.get(api);
    },
  },
});
