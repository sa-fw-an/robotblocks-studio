// @vitest-environment happy-dom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { makeAnnouncer } from '../../src/access/announcer';
import { LiveRegions } from '../../src/access/live-regions';

afterEach(cleanup);

async function announceAndWait(callback: () => void): Promise<void> {
  await act(async () => {
    callback();
    await Promise.resolve();
  });
}

test('polite words are read from the status region', async () => {
  const announcer = makeAnnouncer();
  render(<LiveRegions announcer={announcer} />);

  await announceAndWait(() => {
    announcer.announce('Moved swim');
  });

  expect(screen.getByRole('status').textContent).toBe('Moved swim');
});

test('assertive words, like errors, are read from the alert region', async () => {
  const announcer = makeAnnouncer();
  render(<LiveRegions announcer={announcer} />);

  await announceAndWait(() => {
    announcer.announce('Problem in swim', 'assertive');
  });

  expect(screen.getByRole('alert').textContent).toBe('Problem in swim');
});

test('words announced in the same moment are merged into one message', async () => {
  const announcer = makeAnnouncer();

  await announceAndWait(() => {
    announcer.announce('Moved swim');
    announcer.announce('after loop 2');
  });

  expect(announcer.read().polite).toBe('Moved swim. after loop 2');
});

test('the same words twice in a row still change the region, so they are read again', async () => {
  const announcer = makeAnnouncer();
  await announceAndWait(() => {
    announcer.announce('new stack here');
  });

  await announceAndWait(() => {
    announcer.announce('new stack here');
  });

  expect(announcer.read().polite).not.toBe('new stack here');
  expect(announcer.read().polite.trim()).toBe('new stack here');
});
