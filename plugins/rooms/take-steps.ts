import type { RoomStep } from './read-answers';
import { fetchFiles } from './room-files';
import { hasClosed } from './room-line';
import type { RoomLine } from './room-line';
import { blockInStep, filesInStep } from './step-parts';

// Takes in the steps this app doesn't have yet. False when one is missing or doesn't fit: this app is then out of step.
function takeBatch(line: RoomLine, batch: readonly RoomStep[]): boolean {
  const { shared, events } = line;
  const steps = batch.filter((step) => step.seq > shared.seq());
  if (steps.some((step, index) => step.seq !== shared.seq() + index + 1)) return false;
  try {
    const { dropped } = shared.receive(
      steps.map(({ from, step }) => ({ isMine: line.myIds.has(from), step })),
    );
    if (dropped > 0) events.onDropped();
  } catch {
    // The caller joins again, which gives this app the project the others have.
    return false;
  }
  for (const { from, step } of steps) events.onStep(from, blockInStep(step));
  return true;
}

/** Takes in every step that has arrived, in order. False when this app is out of step with the others. */
export async function takeArrived(line: RoomLine): Promise<boolean> {
  if (line.isTaking) return true;
  line.isTaking = true;
  let isInStep = true;
  while (isInStep && !hasClosed(line) && line.arrived.length > 0) {
    const batch = line.arrived.splice(0);
    // The files come first, so a picture or sound is there when its block shows.
    await fetchFiles(
      line,
      line.seat,
      batch.flatMap(({ step }) => filesInStep(step)),
    );
    if (!hasClosed(line)) isInStep = takeBatch(line, batch);
  }
  line.isTaking = false;
  return isInStep;
}
