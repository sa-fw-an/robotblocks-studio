import { useMemo, useSyncExternalStore } from 'react';
import type { Registry } from '@rbs/kernel';
import { offeredFeatures, pluginOfName } from '@rbs/plugin-api';
import type { PluginInfo, ServerApi } from '@rbs/plugin-api';

/** What the window's lists of buttons, tiles and tools read. */
export type ShownRegistry = Pick<Registry, 'pieces' | 'tools' | 'toolGroups' | 'palettes'>;

/** The plugins whose server feature isn't offered, by name: no address is set, the server hasn't answered yet,
 * or the feature is off there. Once offered they stay when the connection is lost, so they can say why they stopped. */
export function useHiddenPlugins(
  plugins: readonly PluginInfo[],
  server: Pick<ServerApi, 'connection' | 'watchConnection'>,
): ReadonlySet<string> {
  // The connection is a new object only when it changed, so React can compare it.
  const connection = useSyncExternalStore(server.watchConnection, server.connection);
  return useMemo(() => {
    const offered = offeredFeatures(connection);
    const isHidden = ({ serverFeature }: PluginInfo) =>
      serverFeature !== undefined && !offered.includes(serverFeature);
    return new Set(plugins.filter(isHidden).map((info) => info.name));
  }, [plugins, connection]);
}

/** The registry without the hidden plugins' tools, buttons and tiles. */
export function shownRegistry(registry: ShownRegistry, hidden: ReadonlySet<string>): ShownRegistry {
  const isShown = (fullName: string) => !hidden.has(pluginOfName(fullName));
  return {
    toolGroups: registry.toolGroups,
    palettes: registry.palettes,
    tools: new Map([...registry.tools].filter(([fullName]) => isShown(fullName))),
    // A piece with no `act` has no button to hide, and may still draw a dialog, like one that says a server is needed.
    pieces: new Map(
      [...registry.pieces].filter(
        ([fullName, piece]) => piece.act === undefined || isShown(fullName),
      ),
    ),
  };
}
