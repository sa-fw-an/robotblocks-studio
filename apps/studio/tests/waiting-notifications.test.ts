import type { WindowNotification } from '@rbs/kernel';
import { expect, test } from 'vitest';
import { waitForWords } from '../src/app/waiting-notifications';

const WORDS: Record<string, string> = {
  'planet.problems.notFound': 'That project is not on Planet any more.',
  'planet.link.play': 'Play',
};

function findWords(fullKey: string): string {
  return WORDS[fullKey] ?? fullKey;
}

test('a notification sent before the words arrive waits, then shows in words', () => {
  const shown: WindowNotification[] = [];
  const notifications = waitForWords((notification) => shown.push(notification));

  notifications.notify({ kind: 'warning', words: 'planet.problems.notFound' });
  expect(shown).toEqual([]);
  notifications.showInWords(findWords);

  expect(shown).toEqual([
    { kind: 'warning', words: 'That project is not on Planet any more.', action: undefined },
  ]);
});

test("a waiting notification's action shows in words too", () => {
  const shown: WindowNotification[] = [];
  const notifications = waitForWords((notification) => shown.push(notification));
  const act = () => undefined;

  notifications.notify({
    kind: 'info',
    words: 'planet.link.play',
    action: { words: 'planet.link.play', act },
  });
  notifications.showInWords(findWords);

  expect(shown[0]?.action).toEqual({ words: 'Play', act });
});

test('once the words have arrived, a notification shows at once, as sent', () => {
  const shown: WindowNotification[] = [];
  const notifications = waitForWords((notification) => shown.push(notification));
  notifications.showInWords(findWords);

  notifications.notify({ kind: 'info', words: 'Saved' });
  notifications.showInWords(() => 'other words');

  expect(shown).toEqual([{ kind: 'info', words: 'Saved' }]);
});
