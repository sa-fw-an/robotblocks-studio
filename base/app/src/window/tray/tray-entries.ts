import type { FindText } from '../../find-text';
import type { ToolStore } from '../../tools/tool-store';
import type { PlacedTool } from '../../tools/ToolWindows';

/** One chip in the tray: the minimized window it stands for, and how to bring that window back. */
export type TrayEntry = {
  name: string;
  title: string;
  // The `data-rbs-target` of the window, so focus can go back to it.
  target: string;
  icon: string | undefined;
  color: string | undefined;
  restore: () => void;
};

/** The name and target of the stage's chip. */
export const STAGE_ENTRY = 'stage';

/** A chip for each minimized tool window, in the order the windows were last brought to the front. */
export function toolEntries(
  tools: PlacedTool[],
  findText: FindText,
  store: ToolStore,
): TrayEntry[] {
  return tools.map(({ tool }) => ({
    name: tool.open.tool,
    title: findText(tool.definition.title),
    target: `tool.${tool.open.tool}`,
    icon: tool.definition.icon,
    color: tool.definition.color,
    restore: () => {
      store.restore(tool.open.tool);
    },
  }));
}
