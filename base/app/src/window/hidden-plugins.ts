import { useMemo, useSyncExternalStore } from 'react';
import type { Registry } from '@rbs/kernel';
import { pluginOfName } from '@rbs/plugin-api';
import type { PluginInfo, ServerApi } from '@rbs/plugin-api';

/** What the window's lists of buttons, tiles and tools read. */
export type ShownRegistry = Pick<Registry, 'pieces' | 'tools' | 'toolGroups' | 'palettes'>;

/** The plugins that need a server, by name, while no server address is set. A server that only doesn't answer hides none, so they can say why. */
export function useHiddenPlugins(
  plugins: readonly PluginInfo[],
  server: Pick<ServerApi, 'connection' | 'watchConnection'>,
): ReadonlySet<string> {
  const hasNoServer = useSyncExternalStore(
    server.watchConnection,
    () => server.connection().kind === 'off',
  );
  return useMemo(() => {
    const needServer = plugins.filter((info) => info.serverFeature !== undefined);
    return new Set(hasNoServer ? needServer.map((info) => info.name) : []);
  }, [plugins, hasNoServer]);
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
