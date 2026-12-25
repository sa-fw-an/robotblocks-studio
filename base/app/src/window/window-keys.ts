import { commandLetter } from '../command-letter';

/** What a key press asks the window to do, from the base's reserved shortcuts. */
export type WindowKeyAction =
  | 'playOrStop'
  | 'play'
  | 'stop'
  | 'escape'
  | 'undo'
  | 'redo'
  | 'save'
  | 'open'
  | 'nextSpace'
  | 'previousSpace'
  | 'togglePalettes'
  | 'growOrShrinkStage'
  | 'hideOrShowBlocks';

/** The parts of a key press the window looks at. A browser `KeyboardEvent` has all of them. */
export type KeyPress = Pick<
  KeyboardEvent,
  'key' | 'code' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'target' | 'defaultPrevented'
>;

const TYPING_FIELDS = 'input, textarea, select, [contenteditable="true"]';
const SLIDER = 'input[type="range"]';
// Space presses a focused control, so it only plays when the focus is on no control.
const CONTROLS = `${TYPING_FIELDS}, button, a[href], [role="button"], [role="tab"], [role="switch"], [role="radio"]`;

function isInside(target: EventTarget | null, selector: string): boolean {
  return target instanceof Element && target.closest(selector) !== null;
}

/** True while a text box, picker or search box has focus, or holds the key press: keys are left to it then. */
export function isTyping(target: EventTarget | null): boolean {
  return isInside(target, TYPING_FIELDS);
}

function findCommandAction(press: KeyPress): WindowKeyAction | undefined {
  const key = commandLetter(press);
  if (key === 'enter') return 'play';
  if (key === 'z') return press.shiftKey ? 'redo' : 'undo';
  if (key === 'y' && press.ctrlKey) return 'redo';
  if (key === 'b') return 'togglePalettes';
  // Ctrl/Cmd+S and Ctrl/Cmd+O save and open project files, not the page itself.
  if (key === 's') return 'save';
  if (key === 'o') return 'open';
  return undefined;
}

// Read by where the key sits, because on a Mac Alt turns the typed letter into another character.
const ALT_ACTIONS: Readonly<Record<string, WindowKeyAction>> = {
  KeyR: 'play',
  KeyS: 'stop',
  KeyH: 'hideOrShowBlocks',
};

/** True for a key the base uses with Alt, with or without Shift, so no plugin shortcut may take it. */
export function isBaseAltKey(code: string): boolean {
  return code in ALT_ACTIONS;
}

function findAltAction(press: KeyPress): WindowKeyAction | undefined {
  return ALT_ACTIONS[press.code];
}

// Space presses a focused control, and Shift Space does too, so neither plays or resizes then.
function findSpaceAction(press: KeyPress): WindowKeyAction | undefined {
  if (isInside(press.target, CONTROLS)) return undefined;
  return press.shiftKey ? 'growOrShrinkStage' : 'playOrStop';
}

// A slider holds no text of its own to undo, so Ctrl/Cmd+Z right after a drag is the window's.
function isCommand({ ctrlKey, metaKey, target }: KeyPress): boolean {
  return (ctrlKey || metaKey) && (isInside(target, SLIDER) || !isTyping(target));
}

/** The action for a key press, or undefined. A press another part already used, or one made while typing, does nothing. */
export function findWindowKeyAction(press: KeyPress): WindowKeyAction | undefined {
  if (press.defaultPrevented) return undefined;
  if (press.key === 'F6') return press.shiftKey ? 'previousSpace' : 'nextSpace';
  if (isCommand(press)) return findCommandAction(press);
  if (isTyping(press.target)) return undefined;
  if (press.key === 'Escape') return 'escape';
  if (press.altKey) return findAltAction(press);
  return press.key === ' ' ? findSpaceAction(press) : undefined;
}

/** Whether a key press goes on to plugins as `app.keyPressed`: only one nothing else used, made while not typing, with no Ctrl or Cmd. */
export function isKeyForPlugins(press: KeyPress): boolean {
  if (press.defaultPrevented || press.ctrlKey || press.metaKey) return false;
  return !isInside(press.target, TYPING_FIELDS);
}

/** Whether Space goes to the running program instead of Play or Stop: only while a program that reads keys runs. */
export function isSpaceForProgram(press: KeyPress, isReadingKeys: () => boolean): boolean {
  // Asked last, because it looks at every block of the project.
  return press.key === ' ' && isKeyForPlugins(press) && isReadingKeys();
}
