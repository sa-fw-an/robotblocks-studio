import type { BlockId } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import type { NotificationStore } from '../notifications/notification-store';
import type { RunSource } from './run-source';

type PlayFromParts = {
  run: Pick<RunSource, 'playFrom'>;
  notifications: Pick<NotificationStore, 'notify'>;
  findText: FindText;
};

/** The block menu's Play from here and Loop this part. When nothing can play, it says why. */
export async function playFromBlock(
  { run, notifications, findText }: PlayFromParts,
  block: BlockId,
  isLooping: boolean,
): Promise<void> {
  const answer = await run.playFrom(block, isLooping);
  if (answer === 'notReached') {
    notifications.notify({ kind: 'info', words: findText('window.blockNotReached') });
  }
  if (answer === 'takesNoTime') {
    notifications.notify({ kind: 'info', words: findText('window.blockTakesNoTime') });
  }
}
