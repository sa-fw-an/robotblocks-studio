import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { withSiteAddress } from '../checks/link-preview';

const APP_PAGE = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test.each(['https://studio.example/art', 'https://studio.example/art/'])(
  'a build for %s names its page and picture by their whole addresses',
  (site) => {
    const page = withSiteAddress(APP_PAGE, site);

    expect(page).toContain('<meta property="og:url" content="https://studio.example/art/" />');
    expect(page).toContain(
      '<meta property="og:image" content="https://studio.example/art/link-preview.png" />',
    );
  },
);

test('a build that knows no address has the words of a preview, and no picture', () => {
  const page = withSiteAddress(APP_PAGE, undefined);

  expect(page).toContain('og:description');
  expect(page).not.toContain('og:image');
});
