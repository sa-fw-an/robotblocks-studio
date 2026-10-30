// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { cleanup, render } from '@testing-library/react';
import { Icon } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { BlockShape } from '../pictures/block-shape';
import { SlidePicture } from '../pictures/slide-picture';
import type { PictureName } from '../pictures/slide-picture';
import type { StageLook } from '../pictures/stage-pictures';
import { SLIDES } from '../slides';

afterEach(() => {
  cleanup();
});

const NO_LOOK: StageLook = { turtlePicture: undefined, background: undefined };

function showPicture(name: PictureName, look = NO_LOOK): HTMLElement {
  const { container } = render(<SlidePicture name={name} parts={{ find: (key) => key, look }} />);
  return container;
}

function drawBlock(shape?: 'start' | 'command' | 'holder'): string {
  const { container } = render(
    <svg>
      <BlockShape x={0} y={0} words="forward" colorName="turtle.graphics" shape={shape} />
    </svg>,
  );
  return container.querySelector('path')?.getAttribute('d') ?? '';
}

function windowIconPath(name: IconName): string {
  const { container } = render(<Icon name={name} />);
  return container.querySelector('path')?.getAttribute('d') ?? '';
}

function iconPathIn(picture: HTMLElement, name: IconName): string {
  return picture.querySelector(`.rbs-icon-${name} path`)?.getAttribute('d') ?? '';
}

test('every slide has a picture, hidden from screen readers and inert, since the words say it all', () => {
  for (const slide of SLIDES) {
    const art = showPicture(slide.picture).querySelector('.tour-picture-art');
    expect(art?.getAttribute('aria-hidden'), slide.name).toBe('true');
    expect(art?.hasAttribute('inert'), slide.name).toBe(true);
    expect(art?.children.length, slide.name).toBeGreaterThan(0);
    cleanup();
  }
});

test("the run slides draw the toolbar's own Play, Stop, Step and speed icons", () => {
  const picture = showPicture('play');

  for (const name of ['play', 'stop', 'step', 'dial'] as const) {
    expect(iconPathIn(picture, name), name).toBe(windowIconPath(name));
  }
});

test("the settings slides draw the toolbar's own Settings and tour icons", () => {
  const picture = showPicture('newProject');

  expect(iconPathIn(picture, 'settings')).toBe(windowIconPath('settings'));
  expect(iconPathIn(picture, 'compass')).toBe(windowIconPath('compass'));
});

test("the turtle slide shows the turtle plugin's own picture on the stage's background", () => {
  const look = {
    turtlePicture: 'data:image/svg+xml,turtle',
    background: 'var(--stage-background)',
  };

  const picture = showPicture('turtle', look);

  expect(picture.querySelector('image')?.getAttribute('href')).toBe(look.turtlePicture);
  expect(picture.querySelector<HTMLElement>('.tour-stage-view')?.style.background).toBe(
    look.background,
  );
});

test('a picture block with no shape given is a plain command, with no mouth', () => {
  expect(drawBlock()).toBe(drawBlock('command'));
  expect(drawBlock()).not.toBe(drawBlock('holder'));
});

test("the pictures' styles use only the theme's colours", () => {
  const colorValue = /#[0-9a-f]{3,8}\b|\b(rgb|hsl)a?\(|\b(white|black)\b/i;
  for (const file of ['../tour-slides.css', '../pictures/tour-pictures.css']) {
    const css = readFileSync(new URL(file, import.meta.url), 'utf8');
    expect(css.replaceAll('white-space', ''), file).not.toMatch(colorValue);
  }
});
