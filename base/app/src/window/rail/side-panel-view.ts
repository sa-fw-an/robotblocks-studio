import type { PlainValue } from '@rbs/plugin-api';

/** What the side panel shows: the blocks, the tools list, or the plugins to add. */
export type SidePanelView = 'blocks' | 'tools' | 'add';

/** The view the side panel showed last is kept per user, not in the project. */
export const VIEW_SETTING = 'app.sidePanel';

const VIEWS: readonly SidePanelView[] = ['blocks', 'tools', 'add'];

/** The stored view. Stored data may be old or broken, so anything else starts on the blocks. */
export function readSidePanelView(stored: PlainValue | undefined): SidePanelView {
  return VIEWS.find((view) => view === stored) ?? 'blocks';
}
