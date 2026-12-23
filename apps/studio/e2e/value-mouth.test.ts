import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { inWorkspace, workspace } from './workspace-page';
import { choosePalette, cornerOf, dragBlock } from './palette-page';

test.use({ viewport: { width: 1024, height: 768 } });

// A Value's mouth starts after its plug and its arm, one row down from its corner.
const VALUE_MOUTH = { x: 24, y: 32 };

test('a block dragged under the top row of a measuring Value snaps into its mouth', async ({
  page,
}) => {
  await openApp(page);
  await choosePalette(page, 'Meter');
  await dragBlock(page, 'note count inside', await inWorkspace(page, { x: 200, y: 80 }));
  const count = workspace(page).getByRole('treeitem', { name: /^note count inside,/ });
  await expect(count).toHaveCount(1);

  await choosePalette(page, 'Graphics');
  const corner = await cornerOf(count);
  await dragBlock(page, 'forward 100', {
    x: corner.x + VALUE_MOUTH.x,
    y: corner.y + VALUE_MOUTH.y,
  });

  const forward = workspace(page).getByRole('treeitem', { name: /^forward 100,/ });
  await expect(forward).toHaveAccessibleName(/inside note count inside/);
});
