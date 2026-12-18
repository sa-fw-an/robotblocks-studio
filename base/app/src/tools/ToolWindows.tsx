import { useEffect, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { Kernel } from '@rbs/kernel';
import { pluginOfName } from '@rbs/plugin-api';
import type { ToolDefinition, ToolWindowMode } from '@rbs/plugin-api';
import { useLayoutSize } from '../window/layout-size';
import { WindowTray } from '../window/tray/WindowTray';
import { ToolFrame } from './ToolFrame';
import type { ShownTool, ToolFrameParts } from './ToolFrame';
import { firstPlace, readToolMemory, toolWindowsSetting, withToolMemory } from './tool-place';
import type { ToolMemory } from './tool-place';
import './tool-windows.css';
import './tool-parts.css';

/** What the tool windows need from the App: the store, the words, the user's settings and the plugins' tools. */
export type ToolParts = ToolFrameParts & { kernel: Pick<Kernel, 'registry' | 'apiFor'> };

/** One open tool as its space shows it: docked, floating or a sheet, and what the window remembers of it. */
export type PlacedTool = { tool: ShownTool; mode: ToolWindowMode; memory: ToolMemory };

// Only tools of plugins that are on show; a window whose plugin was turned off closes.
function useShownTools({ store, kernel }: ToolParts): ShownTool[] {
  const open = useSyncExternalStore(store.subscribe, store.read);
  const tools = kernel.registry.tools;
  const isAnyOff = open.some((opened) => !tools.has(opened.tool));
  useEffect(() => {
    if (isAnyOff) store.closeAllBut(new Set(tools.keys()));
  }, [isAnyOff, store, tools]);
  return open.flatMap((opened) => {
    const definition = tools.get(opened.tool);
    if (definition === undefined) return [];
    return [{ open: opened, definition, api: kernel.apiFor(pluginOfName(opened.tool)) }];
  });
}

/** Where each tool's window is, for this layout size, and a way to change one. */
function useToolMemory({ userSettings }: ToolParts) {
  const values = useSyncExternalStore(userSettings.subscribe, userSettings.read);
  const setting = toolWindowsSetting(useLayoutSize());
  return {
    read: (tool: string) => readToolMemory(values[setting], tool),
    remember: (tool: string, memory: ToolMemory) => {
      void userSettings.change(setting, withToolMemory(userSettings.read()[setting], tool, memory));
    },
  };
}

function smallestOf({ definition }: ShownTool) {
  return { width: definition.minWidth, height: definition.minHeight };
}

// A phone shows every tool as a sheet. Elsewhere a tool opens as the user last chose, or the first time as its
// definition says.
function modeOf(memory: ToolMemory, definition: ToolDefinition, isPhone: boolean): ToolWindowMode {
  if (isPhone) return 'sheet';
  return (memory.isDocked ?? definition.opensDocked) === true ? 'docked' : 'floating';
}

// Every open tool with its mode, in the order they were brought to the front.
function usePlacedTools(parts: ToolParts): PlacedTool[] {
  const shown = useShownTools(parts);
  const memories = useToolMemory(parts);
  const isPhone = useLayoutSize() === 'phone';
  return shown.map((tool) => {
    const memory = memories.read(tool.open.tool);
    return { tool, memory, mode: modeOf(memory, tool.definition, isPhone) };
  });
}

/** Whether a tool is in the tray. Only a floating window minimizes. */
function isInTray({ tool, mode }: PlacedTool): boolean {
  return mode === 'floating' && tool.open.isMinimized;
}

type FrameSpot = { layer: number; isTop: boolean; remember: (memory: ToolMemory) => void };

function frameOf(parts: ToolParts, placed: PlacedTool, spot: FrameSpot): ReactNode {
  const { tool, mode, memory } = placed;
  return (
    <ToolFrame
      key={tool.open.tool}
      {...parts}
      shown={tool}
      mode={mode}
      layer={spot.layer}
      isHidden={mode === 'sheet' && !spot.isTop}
      isMinimized={isInTray(placed)}
      memory={memory}
      place={memory.place ?? firstPlace(tool.open.openBefore, smallestOf(tool))}
      remember={spot.remember}
    />
  );
}

// The frames of one space: the docked ones, or the floating ones and phone sheets.
function useToolFrames(
  parts: ToolParts,
  placed: PlacedTool[],
  isDockedSpace: boolean,
): ReactNode[] {
  const memories = useToolMemory(parts);
  const top = placed.at(-1);
  // Drawn in a fixed order, by name, so a window brought to the front never moves in the page.
  const byName = placed.toSorted((first, second) =>
    first.tool.open.tool.localeCompare(second.tool.open.tool),
  );
  return byName.flatMap((one) => {
    if ((one.mode === 'docked') !== isDockedSpace) return [];
    const remember = (next: ToolMemory) => {
      memories.remember(one.tool.open.tool, next);
    };
    return [frameOf(parts, one, { layer: placed.indexOf(one) + 1, isTop: one === top, remember })];
  });
}

/** The floating tool windows over the workspace, and the tray of minimized windows; on a phone, the sheets
    over every tab. */
export function FloatingTools({ parts }: { parts: ToolParts }): ReactNode {
  const placed = usePlacedTools(parts);
  const frames = useToolFrames(parts, placed, false);
  return (
    <div className="rbs-tool-layer">
      {frames}
      <WindowTray parts={parts} tools={placed.filter(isInTray)} layer={placed.length + 1} />
    </div>
  );
}

/** The docked tool windows, stacked in their own panel beside the side panels. */
export function DockedTools({ parts }: { parts: ToolParts }): ReactNode {
  const frames = useToolFrames(parts, usePlacedTools(parts), true);
  if (frames.length === 0) return null;
  return (
    <aside className="rbs-docked-tools" aria-label={parts.findText('window.tools.docked')}>
      {frames}
    </aside>
  );
}
