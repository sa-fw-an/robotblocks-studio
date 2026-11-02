import type { PluginContents, PluginInfo } from '@rbs/plugin-api';
import { makeCatalog } from '../make-catalog';

// The play-only page only plays, so it leaves the exporters out: one of them, the video exporter,
// brings a large library that would otherwise sit inside every exported page (05 §11.4).
const labels = import.meta.glob<PluginInfo>(
  ['../../../../plugins/*/plugin.ts', '!../../../../plugins/export-*/plugin.ts'],
  { eager: true, import: 'default' },
);
const loaders = import.meta.glob<PluginContents>(
  ['../../../../plugins/*/main.ts', '!../../../../plugins/export-*/main.ts'],
  { import: 'default' },
);

/** Every plugin except the exporters, for the play-only page. */
export const playerCatalog = makeCatalog(labels, loaders);
