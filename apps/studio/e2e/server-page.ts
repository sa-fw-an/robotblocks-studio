import type { Page } from '@playwright/test';

/** An address where no server answers. With `fakeConnection` the app still hears what the fake server offers. */
export const SILENT_SERVER = 'http://127.0.0.1:9';

/** Stands in for the app's connection to the server, an EventSource: a route can't hold a stream open. It says hello
 * with these features and stays open. Call it before the page opens. */
export async function fakeConnection(page: Page, features: readonly string[]): Promise<void> {
  await page.addInitScript((offered) => {
    const helloWith = (names: readonly string[]) =>
      new MessageEvent('hello', { data: JSON.stringify({ features: names }) });
    class OpenEventSource extends EventTarget {
      constructor() {
        super();
        queueMicrotask(() => this.dispatchEvent(helloWith(offered)));
        window.addEventListener('test-server-offers', (event) => {
          if (event instanceof CustomEvent) this.dispatchEvent(helloWith(event.detail as string[]));
        });
        document.documentElement.dataset.testServer = 'open';
        window.addEventListener('test-server-lost', () => this.dispatchEvent(new Event('error')));
      }
      close = (): void => undefined;
    }
    Object.assign(window, { EventSource: OpenEventSource });
  }, features);
}

/** The fake server says hello again, now with these features, once the app has opened its connection. */
export async function changeOffer(page: Page, features: readonly string[]): Promise<void> {
  await page.waitForSelector('html[data-test-server="open"]');
  await page.evaluate((detail) => {
    window.dispatchEvent(new CustomEvent('test-server-offers', { detail }));
  }, features);
}

/** The fake server goes away. */
export async function loseServer(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.dispatchEvent(new Event('test-server-lost'));
  });
}
