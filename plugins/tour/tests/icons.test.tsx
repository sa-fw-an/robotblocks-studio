// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { Icon } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import english from '../text/en.json' with { type: 'json' };
import { showTourButton, slidesWindow, startButton } from './show-tour';

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

function windowIconPath(name: IconName): string {
  const { container } = render(<Icon name={name} />);
  const path = container.querySelector('path')?.getAttribute('d') ?? '';
  container.remove();
  return path;
}

function iconPathIn(element: Element): string {
  return element.querySelector('svg path')?.getAttribute('d') ?? '';
}

test("the tour button draws the window's own compass icon", async () => {
  await showTourButton();

  expect(iconPathIn(startButton())).toBe(windowIconPath('compass'));
});

test("the slides' close and arrow buttons draw the window's own icons", async () => {
  await showTourButton();
  fireEvent.click(startButton());
  const find = (label: string) => slidesWindow().querySelector(`[aria-label="${label}"]`);
  // Closing looks the same everywhere, so the tour uses the window's own icon button.
  expect(find(english.close)?.className).toBe('rbs-icon-button');

  expect(iconPathIn(find(english.close) ?? document.body)).toBe(windowIconPath('close'));
  expect(iconPathIn(find(english.nextSlide) ?? document.body)).toBe(windowIconPath('next'));
  expect(iconPathIn(find(english.previousSlide) ?? document.body)).toBe(windowIconPath('previous'));
});
