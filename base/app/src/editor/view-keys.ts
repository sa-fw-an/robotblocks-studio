import type { KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';
import type { BlockEditor } from './block-editor';
import { showAllBlocks, goToBottom, panView, resetZoom, zoomStep } from './pan-zoom';

// How far one Alt + arrow press moves the view, in screen px.
const KEY_PAN_STEP = 40;

// Alt + an arrow moves the view the way the arrow points, so what was beyond that edge comes in.
const PAN_ARROWS: Record<string, { x: number; y: number }> = {
  ArrowLeft: { x: KEY_PAN_STEP, y: 0 },
  ArrowRight: { x: -KEY_PAN_STEP, y: 0 },
  ArrowUp: { x: 0, y: KEY_PAN_STEP },
  ArrowDown: { x: 0, y: -KEY_PAN_STEP },
};

// Alt + arrows pan the view without moving focus.
function pressPanKey(editor: BlockEditor, event: KeyboardEvent): boolean {
  if (!event.altKey || event.ctrlKey || event.metaKey) return false;
  const moved = PAN_ARROWS[event.key];
  if (moved === undefined) return false;
  panView(editor, moved);
  return true;
}

// Keys are read by where they sit, so Alt changing the typed letter (as on a Mac) does not matter.
function zoomFor(code: string): 'in' | 'out' | 'reset' | undefined {
  if (code === 'Equal' || code === 'NumpadAdd') return 'in';
  if (code === 'Minus' || code === 'NumpadSubtract') return 'out';
  if (code === 'Digit0' || code === 'Numpad0') return 'reset';
  return undefined;
}

// Ctrl/Cmd Alt + / − / 0. Plain Ctrl/Cmd + / − / 0 stay the browser's own page zoom.
function pressZoomKey(editor: BlockEditor, event: KeyboardEvent): boolean {
  if (!(event.ctrlKey || event.metaKey) || !event.altKey) return false;
  const zoom = zoomFor(event.code);
  if (zoom === undefined) return false;
  if (zoom === 'reset') resetZoom(editor);
  else zoomStep(editor, zoom === 'in');
  return true;
}

// Page Up and Page Down move the view by half the workspace's height; End goes to the lowest stack.
// With a block focused, End is the block tree's key and never gets here.
function pressPageKey(editor: BlockEditor, event: KeyboardEvent): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return false;
  const halfHeight = (editor.elements.workspace?.getBoundingClientRect().height ?? 0) / 2;
  if (event.key === 'PageUp') panView(editor, { x: 0, y: halfHeight });
  else if (event.key === 'PageDown') panView(editor, { x: 0, y: -halfHeight });
  else if (event.key === 'End') goToBottom(editor);
  else return false;
  return true;
}

// The palettes are drawn at once, so what is in them is there to take the focus.
function focusInPalettes(editor: BlockEditor, selector: string): void {
  flushSync(editor.elements.openPalettes);
  editor.elements.palette?.querySelector<HTMLElement>(selector)?.focus();
}

/** Shows the palette bar and goes to its search box. */
export function focusSearch(editor: BlockEditor): void {
  focusInPalettes(editor, 'input[type="search"]');
}

/** Shows the palette bar and goes to its tree. */
export function focusPaletteTree(editor: BlockEditor): void {
  focusInPalettes(editor, '[role="treeitem"][tabindex="0"]');
}

// Keys pressed with no Ctrl, Cmd or Alt: Shift 1 shows all blocks, and / goes to the palette search.
function pressPlainKey(editor: BlockEditor, event: KeyboardEvent): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  if (event.code === 'Digit1' && event.shiftKey) {
    showAllBlocks(editor);
    return true;
  }
  if (event.key === '/') {
    focusSearch(editor);
    return true;
  }
  return false;
}

/** The keys that change the view, not the project: Alt + arrows, the zoom keys, Page Up, Page Down, End, `Shift 1` and `/`. Gives back true when the key was one of them. */
export function pressViewKey(editor: BlockEditor, event: KeyboardEvent): boolean {
  const isOurs =
    pressPanKey(editor, event) ||
    pressZoomKey(editor, event) ||
    pressPageKey(editor, event) ||
    pressPlainKey(editor, event);
  if (isOurs) event.preventDefault();
  return isOurs;
}
