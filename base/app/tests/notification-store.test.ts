import { expect, test } from 'vitest';
import type { Loudness } from '../src/index';
import { makeNotificationStore } from '../src/notifications/notification-store';

function makeStore() {
  const heard: string[] = [];
  const store = makeNotificationStore({
    announce: (words: string, loudness?: Loudness) =>
      heard.push(`${loudness ?? 'polite'}: ${words}`),
  });
  return { store, heard };
}

function wordsOf(store: ReturnType<typeof makeStore>['store']): string[] {
  return store.read().map((notification) => notification.words);
}

test('screen readers hear each new notification, and an error cuts in', () => {
  const { store, heard } = makeStore();

  store.notify({ kind: 'info', words: 'You are offline' });
  store.notify({ kind: 'error', words: 'We could not save' });

  expect(heard).toEqual(['polite: You are offline', 'assertive: We could not save']);
});

test('the same notification sent again counts up in place and is heard once', () => {
  const { store, heard } = makeStore();

  for (let sent = 0; sent < 3; sent += 1) store.notify({ kind: 'info', words: 'Saved' });

  expect(store.read().map((notification) => notification.count)).toEqual([3]);
  expect(heard).toEqual(['polite: Saved']);
});

test('at most 3 toasts show at once, and the oldest leaves first', () => {
  const { store } = makeStore();

  for (const words of ['one', 'two', 'three', 'four']) store.notify({ kind: 'success', words });

  expect(wordsOf(store)).toEqual(['two', 'three', 'four']);
});

test('banners stay when toasts come and go', () => {
  const { store } = makeStore();

  store.notify({ kind: 'warning', words: 'Phrase Maker was turned off' });
  for (const words of ['one', 'two', 'three', 'four']) store.notify({ kind: 'info', words });

  expect(wordsOf(store)).toEqual(['Phrase Maker was turned off', 'two', 'three', 'four']);
});

test('two that wait for an answer never count up together, and never leave to make room', () => {
  const { store } = makeStore();
  const { signal } = new AbortController();
  store.notify({ kind: 'info', words: 'Ben asks', until: signal });
  store.notify({ kind: 'info', words: 'Ben asks', until: signal });

  for (const words of ['one', 'two', 'three', 'four']) store.notify({ kind: 'info', words });

  expect(wordsOf(store)).toEqual(['Ben asks', 'Ben asks', 'two', 'three', 'four']);
});

test('one that waits for an answer goes when there is nothing to answer any more', () => {
  const { store } = makeStore();
  const ben = new AbortController();
  store.notify({ kind: 'info', words: 'Ben asks', until: ben.signal });
  store.notify({ kind: 'info', words: 'Saved' });

  ben.abort();

  expect(wordsOf(store)).toEqual(['Saved']);
});

test('dismiss takes one notification away by its id', () => {
  const { store } = makeStore();
  const first = store.notify({ kind: 'warning', words: 'first' });
  store.notify({ kind: 'warning', words: 'second' });

  store.dismiss(first);

  expect(wordsOf(store)).toEqual(['second']);
});

test('a notification with a bar moves in place and never leaves to make room', () => {
  const { store, heard } = makeStore();
  const working = store.notify({ kind: 'info', words: 'Making the file', progress: 0 });

  store.showProgress(working, 0.5);
  for (const words of ['one', 'two', 'three', 'four']) store.notify({ kind: 'info', words });

  expect(store.read()[0]).toMatchObject({ words: 'Making the file', progress: 0.5 });
  expect(heard[0]).toBe('polite: Making the file');
});
