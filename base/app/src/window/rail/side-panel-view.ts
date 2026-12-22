import type { PlainValue } from '@rbs/plugin-api';

/** What the side panel shows: the blocks, the tools list, or the plugins that add more blocks or more tools. */
export type SidePanelView = 'blocks' | 'tools' | 'moreBlocks' | 'moreTools';

/** The view the side panel showed last is kept per user, not in the project. */
export const VIEW_SETTING = 'app.sidePanel';

const VIEWS: readonly SidePanelView[] = ['blocks', 'tools', 'moreBlocks', 'moreTools'];

/** The stored view. Stored data may be old or broken, so anything else starts on the blocks. */
export function readSidePanelView(stored: PlainValue | undefined): SidePanelView {
  return VIEWS.find((view) => view === stored) ?? 'blocks';
}
