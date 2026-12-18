// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest';
import type { DataService, WebTrip } from '../services';
import { startData } from './start-data';

const SERVER = 'http://localhost:8787';

afterEach(() => {
  vi.unstubAllGlobals();
});

// Starts data with the page's fetch answering `status` and `body`, and keeps each call it gets.
async function startWithPage(status: number, body = '', isRendering = false) {
  const calls: { address: string; options?: RequestInit }[] = [];
  vi.stubGlobal('fetch', (address: string, options?: RequestInit) => {
    calls.push({ address, options });
    return Promise.resolve(new Response(body, { status }));
  });
  const kernel = await startData(isRendering, [], SERVER);
  return { service: kernel.apiFor('data').services.get<DataService>('data'), calls };
}

async function finish(trip: WebTrip): Promise<WebTrip> {
  await vi.waitFor(() => {
    expect(trip.isDone).toBe(true);
  });
  return trip;
}

test("a page on the app's own site is read as text", async () => {
  const { service, calls } = await startWithPage(200, '[1, 2]');

  const trip = await finish(service.readWebPage('/heap.json'));

  expect(trip.text).toBe('[1, 2]');
  expect(calls.map((call) => call.address)).toEqual([`${location.origin}/heap.json`]);
});

test("a page on the server's site may be read too", async () => {
  const { service, calls } = await startWithPage(200, '[3]');

  const trip = await finish(service.readWebPage(`${SERVER}/heap`));

  expect(trip.text).toBe('[3]');
  expect(calls.map((call) => call.address)).toEqual([`${SERVER}/heap`]);
});

test('a page on another site is never fetched, and the block learns why', async () => {
  const { service, calls } = await startWithPage(200, '[1]');

  const trip = service.readWebPage('https://example.com/heap.json');

  expect(trip).toEqual({ isDone: true, failCode: 'otherSite' });
  expect(calls).toEqual([]);
});

test('a page that answers with an error gives "page unread"', async () => {
  const { service } = await startWithPage(404);

  const trip = await finish(service.readWebPage('/heap.json'));

  expect(trip.failCode).toBe('pageUnread');
});

test('sending posts the text to the page, and a failed answer gives "page unsent"', async () => {
  const { service, calls } = await startWithPage(500);

  const trip = await finish(service.sendToWebPage('/answer', '[1,"do"]'));

  expect(trip.failCode).toBe('pageUnsent');
  expect(calls[0]?.options).toMatchObject({ method: 'POST', body: '[1,"do"]' });
});

test('a headless run, like an export, reads and sends nothing', async () => {
  const { service, calls } = await startWithPage(200, '[1]', true);

  expect(service.readWebPage('/heap.json')).toEqual({ isDone: true });
  expect(service.sendToWebPage('/answer', '[1]')).toEqual({ isDone: true });
  expect(calls).toEqual([]);
});
