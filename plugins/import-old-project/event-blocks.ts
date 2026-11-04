import type { PlainValue } from '@rbs/plugin-api';
import { placeholder, slotValue } from './convert-blocks';
import { addBlock, docksOf, findBlock, ourId, startTurtleName } from './conversion';
import type { Conversion, Made } from './conversion';
import { fixedText, literalAt } from './fixed-text';
import { lookUp } from './look-up';
import type { OldBlock } from './old-block';

// The old events on a turtle, given by these value blocks, and the sensors Start block for each.
const TURTLE_EVENT_STARTS: Record<string, string> = {
  myclick: 'sensors.when-turtle-clicked',
  mycursorover: 'sensors.when-cursor-over',
  mycursorout: 'sensors.when-cursor-out',
  mycursordown: 'sensors.when-cursor-down',
  mycursorup: 'sensors.when-cursor-up',
};

// A new stack for the listen block: this Start block, with a `do` of the action inside, where the listen was.
function addEventStack(
  conversion: Conversion,
  listen: OldBlock,
  start: { name: string; slots: Record<string, PlainValue> },
  action: string,
): void {
  addBlock(conversion, ourId(listen, 'w'), { ...start, inside: { do: ourId(listen, 'd') } });
  addBlock(conversion, ourId(listen, 'd'), {
    name: 'logic.do',
    slots: { name: action, inputs: [] },
  });
  conversion.stacks.push({ top: ourId(listen, 'w'), x: listen.x, y: listen.y });
}

// A turtle's click or cursor event becomes a sensors Start block that does the action.
function listenToTurtle(conversion: Conversion, block: OldBlock): Made | undefined {
  const [eventDock = null, actionDock = null, nextDock = null] = docksOf(block);
  const startName = lookUp(TURTLE_EVENT_STARTS, findBlock(conversion, eventDock)?.name ?? '');
  const action = literalAt(conversion, actionDock);
  if (startName === undefined || action === undefined) return undefined;
  // The turtle is the one whose start stack listens; any turtle when that stack has no name.
  const start = { name: startName, slots: { turtle: startTurtleName(conversion) ?? '' } };
  addEventStack(conversion, block, start, action);
  return { id: undefined, nextDock };
}

/** The old "on event do action" belongs to the turtle whose stack runs it, so it stays in place as
 * logic's listen, which runs the action as that turtle. */
export function listen(conversion: Conversion, block: OldBlock): Made {
  const turtleEvent = listenToTurtle(conversion, block);
  if (turtleEvent !== undefined) return turtleEvent;
  const [eventDock = null, actionDock = null, nextDock = null] = docksOf(block);
  const event = fixedText(conversion, eventDock) ?? slotValue(conversion, eventDock, '');
  const action = fixedText(conversion, actionDock);
  if (event === undefined || action === undefined) return placeholder(conversion, block, true);
  addBlock(conversion, ourId(block), { name: 'logic.listen', slots: { event, action } });
  return { id: ourId(block), nextDock };
}
