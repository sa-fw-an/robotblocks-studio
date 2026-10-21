import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const PROJECT_FILE = fileURLToPath(new URL('../tests/projects/two-counters.json', import.meta.url));
const TRACE_FILE = new URL('../tests/two-counters.trace', import.meta.url);

// The printed words in the headless run's golden trace, in order.
function printedInTrace(): string[] {
  const lines = readFileSync(TRACE_FILE, 'utf8').trimEnd().split('\n');
  return lines
    .filter((line) => line.includes(' logic.printed '))
    .map((line) => {
      const data: unknown = JSON.parse(line.slice(line.indexOf('{')));
      if (typeof data !== 'object' || data === null || !('text' in data)) return '';
      return typeof data.text === 'string' ? data.text : '';
    });
}

test('A saved project file runs in tests and in the bare page with the same printed output and order.', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/bare.html');

  await page.getByLabel('Project file').setInputFiles(PROJECT_FILE);
  await page.getByRole('button', { name: 'Play' }).click();

  // The page shows Stopped before Play too, so Running must come first.
  await expect(page.getByText('Running')).toBeVisible();
  await expect(page.locator('ol li')).toHaveText(printedInTrace());
  await expect(page.getByText('Stopped')).toBeVisible();
  expect(errors).toEqual([]);
});
