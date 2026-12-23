// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { showStartFailure } from '../src/app/start-failure';

test('an app that can not start says so and offers Reload, in place of the splash', () => {
  const root = document.createElement('div');
  root.innerHTML = '<div class="rbs-splash"><p>RobotBlocks Studio</p></div>';

  showStartFailure(root);

  expect(root.querySelector('p')?.textContent).toContain('Something went wrong');
  expect(root.querySelector('button')?.textContent).toBe('Reload');
});
