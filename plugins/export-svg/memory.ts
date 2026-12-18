import type { PluginMemory } from '@rbs/plugin-api';

type ExportSvgSharedMemory = { hasBackground: boolean };

const memory: PluginMemory<Record<string, never>, ExportSvgSharedMemory> = {
  shared: { hasBackground: true },
};

export default memory;
