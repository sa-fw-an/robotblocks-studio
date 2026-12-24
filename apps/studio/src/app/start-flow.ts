import { isIntroSeen } from '@rbs/app';
import type { PlainValue, PluginInfo } from '@rbs/plugin-api';
import { readPresetChoice } from '../presets/preset-choice';

/** The start screen to show over the window now: the intro, then the picker, each only once; then none. */
type StartScreen = 'intro' | 'picker' | 'none';

/** Which start screen shows, from the user's stored values. Home is the window's own and comes on later visits. A link
 * opens straight at what it names, so the start screens wait for the next plain visit. */
export function findStartScreen(
  values: Readonly<Record<string, PlainValue>>,
  isByLink: boolean,
): StartScreen {
  if (isByLink) return 'none';
  if (!isIntroSeen(values)) return 'intro';
  if (readPresetChoice(values).presetId === undefined) return 'picker';
  return 'none';
}

/** True when the address names something to open, like a shared link's `?id=rain-song`. */
export function isLinkVisit(addressSearch: string): boolean {
  const named = [...new URLSearchParams(addressSearch).values()];
  return named.some((value) => value !== '');
}

/** The plugins that open the link in the address, so a shared link works whatever preset the visitor has. */
export function findLinkPlugins(plugins: readonly PluginInfo[], addressSearch: string): string[] {
  const named = [...new URLSearchParams(addressSearch)]
    .filter(([, value]) => value.trim() !== '')
    .map(([name]) => name.toLowerCase());
  return plugins
    .filter(({ linkNames = [] }) => linkNames.some((name) => named.includes(name)))
    .map(({ name }) => name);
}
