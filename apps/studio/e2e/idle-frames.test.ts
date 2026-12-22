import { expect, test } from '@playwright/test';
import { openApp } from './app-page';

declare global {
  interface Window {
    framesAsked: number;
  }
}

test('an app with nothing running asks for no screen frames, so it saves the battery', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const askForFrame = window.requestAnimationFrame.bind(window);
    window.framesAsked = 0;
    window.requestAnimationFrame = (showFrame) => {
      window.framesAsked += 1;
      return askForFrame(showFrame);
    };
  });
  await openApp(page);

  await expect
    .poll(async () => {
      const before = await page.evaluate(() => window.framesAsked);
      await page.waitForTimeout(500);
      return (await page.evaluate(() => window.framesAsked)) - before;
    })
    .toBe(0);
});
