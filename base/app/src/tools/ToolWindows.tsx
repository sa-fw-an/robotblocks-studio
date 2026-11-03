import { useEffect, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { Kernel } from '@rbs/kernel';
import type { ToolWindowMode } from '@rbs/plugin-api';
import { useLayoutSize } from '../window/layout-size';
import { ToolFrame } from './ToolFrame';
import type { ShownTool, ToolFrameParts } from './ToolFrame';
import { firstPlace, readToolMemory, toolWindowsSetting, withToolMemory } from './tool-place';
import type { ToolMemory } from './tool-place';
import './tool-windows.css';

/** What the tool windows need from the App: the store, the words, the user's settings and the plugins' tools. */
export type ToolParts = ToolFrameParts & { kernel: Pick<Kernel, 'registry' | 'apiFor'> };

function pluginOf(tool: string): string {
  return tool.split('.')[0] ?? tool;
}

// Only tools of plugins that are on show; a window whose plugin was turned off closes (09 §14).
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
    return [{ open: opened, definition, api: kernel.apiFor(pluginOf(opened.tool)) }];
  });
}

/** Where each tool's window is, for this layout size, and a way to change one (09 §6.2). */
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

// A phone shows every tool as a sheet; elsewhere a tool floats unless the user docked it (09 §6.1).
function modeOf(memory: ToolMemory, isPhone: boolean): ToolWindowMode {
  if (isPhone) return 'sheet';
  return memory.isDocked ? 'docked' : 'floating';
}

// The frames of one space: the docked ones, or the floating ones and phone sheets.
function useToolFrames(parts: ToolParts, isDockedSpace: boolean): ReactNode[] {
  const shown = useShownTools(parts);
  const memories = useToolMemory(parts);
  const isPhone = useLayoutSize() === 'phone';
  const top = shown.at(-1);
  // Drawn in a fixed order, by name, so a window brought to the front never moves in the page.
  const byName = shown.toSorted((first, second) => first.open.tool.localeCompare(second.open.tool));
  return byName.flatMap((tool) => {
    const memory = memories.read(tool.open.tool);
    const mode = modeOf(memory, isPhone);
    if ((mode === 'docked') !== isDockedSpace) return [];
    const layer = shown.indexOf(tool);
    return [
      <ToolFrame
        key={tool.open.tool}
        {...parts}
        shown={tool}
        mode={mode}
        layer={layer + 1}
        isHidden={mode === 'sheet' && tool !== top}
        memory={memory}
        place={memory.place ?? firstPlace(tool.open.openBefore, smallestOf(tool))}
        remember={(next) => {
          memories.remember(tool.open.tool, next);
        }}
      />,
    ];
  });
}

/** The floating tool windows, over the workspace; on a phone, the sheets over every tab (09 §6.1). */
export function FloatingTools({ parts }: { parts: ToolParts }): ReactNode {
  return <div className="rbs-tool-layer">{useToolFrames(parts, false)}</div>;
}

/** The docked tool windows, stacked in their own panel beside the side panels (09 §6.1). */
export function DockedTools({ parts }: { parts: ToolParts }): ReactNode {
  const frames = useToolFrames(parts, true);
  if (frames.length === 0) return null;
  return (
    <aside className="rbs-docked-tools" aria-label={parts.findText('window.tools.docked')}>
      {frames}
    </aside>
  );
}
