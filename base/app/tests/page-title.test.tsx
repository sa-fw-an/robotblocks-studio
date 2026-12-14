// @vitest-environment happy-dom
import { cleanup, waitFor } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { showWindow } from './window-setup';

afterEach(cleanup);

test('the browser tab shows the project title, and follows a rename', async () => {
  const shown = await showWindow();
  await shown.projectStorage.openLastProject();

  await shown.projectStorage.renameProject(shown.program.read().id, 'Rain song');

  await waitFor(() => {
    expect(document.title).toBe('Rain song – RobotBlocks Studio');
  });
});

test('the browser tab says Untitled project for a project with no title', async () => {
  await showWindow();

  expect(document.title).toBe('Untitled project – RobotBlocks Studio');
});
