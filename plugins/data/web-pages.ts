import type { PluginApi } from '@rbs/plugin-api';
import type { WebTrip } from './services';

// How long a heap waits for the page to answer before the block fails.
const PAGE_WAIT_MS = 10_000;

// The same rule as the web-links plugin's: only this app's own site or the server's, never another site.
function allowedAddress(api: PluginApi, text: string): string | undefined {
  // Plugins also start in Node for tests, where there is no page address.
  if (typeof location === 'undefined' || !URL.canParse(text, location.href)) return undefined;
  const allowedOrigins = [location.origin];
  const server = api.server.address();
  if (server !== null) allowedOrigins.push(new URL(server).origin);
  const address = new URL(text, location.href);
  return allowedOrigins.includes(address.origin) ? address.href : undefined;
}

async function readPage(address: string): Promise<string> {
  const response = await fetch(address, { signal: AbortSignal.timeout(PAGE_WAIT_MS) });
  if (!response.ok) throw new Error(`The page answered ${response.status}`);
  return response.text();
}

// A plain text body makes a simple request, which the browser sends without asking the other site first.
async function sendPage(address: string, text: string): Promise<undefined> {
  const response = await fetch(address, {
    method: 'POST',
    body: text,
    signal: AbortSignal.timeout(PAGE_WAIT_MS),
  });
  if (!response.ok) throw new Error(`The page answered ${response.status}`);
  return undefined;
}

// The whole run waits for the page, so threads stay in step. Any failure gives the block `failed.failCode`.
function holdRunFor(
  api: PluginApi,
  work: Promise<string | undefined>,
  failed: { failCode: string },
): WebTrip {
  const trip: WebTrip = { isDone: false };
  const finished = work
    .then(
      (text) => {
        trip.text = text;
      },
      () => {
        trip.failCode = failed.failCode;
      },
    )
    .finally(() => {
      trip.isDone = true;
    });
  void api.engine.holdRunUntil(finished);
  return trip;
}

/** Starts reading a page's text. A headless run, like an export, reads nothing. */
export function readWebPage(api: PluginApi, address: string): WebTrip {
  if (api.engine.isRendering()) return { isDone: true };
  const allowed = allowedAddress(api, address);
  if (allowed === undefined) return { isDone: true, failCode: 'otherSite' };
  return holdRunFor(api, readPage(allowed), { failCode: 'pageUnread' });
}

/** Starts sending text to a page. A headless run, like an export, sends nothing, nor does a part of a run nobody hears. */
export function sendToWebPage(api: PluginApi, address: string, text: string): WebTrip {
  if (api.engine.isRendering() || api.time.isSkipped()) return { isDone: true };
  const allowed = allowedAddress(api, address);
  if (allowed === undefined) return { isDone: true, failCode: 'otherSite' };
  return holdRunFor(api, sendPage(allowed, text), { failCode: 'pageUnsent' });
}
