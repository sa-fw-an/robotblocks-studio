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

function drawBlock(shape?: 'start' | 'command' | 'holder', words = 'forward'): string {
  const { container } = render(
    <svg>
      <BlockShape x={0} y={0} words={words} colorName="turtle.graphics" shape={shape} />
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

test("the run slides draw the toolbar's own Play, Stop, Pause, Step and speed icons", () => {
  const picture = showPicture('play');

  for (const name of ['play', 'stop', 'pause', 'step', 'dial'] as const) {
    expect(iconPathIn(picture, name), name).toBe(windowIconPath(name));
  }
});

test('the ask slide shows every mode of Ask', () => {
  const picture = showPicture('ask');

  for (const mode of ['helper', 'builder', 'tuneMaker', 'reflection']) {
    expect(picture.textContent).toContain(`pictureWords.${mode}`);
  }
});

test("the help slide draws the toolbar's own Help and Settings icons, and the tour's in the menu", () => {
  const picture = showPicture('help');

  for (const name of ['help', 'compass', 'settings'] as const) {
    expect(iconPathIn(picture, name), name).toBe(windowIconPath(name));
  }
});

test("the block menu lists the block editor's items for one block, in its order", () => {
  const picture = showPicture('blockMenu');

  const rows = [...picture.querySelectorAll('.tour-menu button')].map((row) => row.textContent);

  expect(rows).toEqual([
    'pictureWords.help',
    'pictureWords.playFromHere',
    'pictureWords.loopThisPart',
    'pictureWords.duplicate',
    'pictureWords.copy',
    'pictureWords.delete',
    'pictureWords.saveToMyBlocks',
  ]);
});

test('the delete slide lights Delete in the block menu', () => {
  const picture = showPicture('delete');

  expect(picture.querySelector('.tour-lit-row')?.textContent).toBe('pictureWords.delete');
});

test("the stage window's header has View and Clear, then minimize and maximize", () => {
  const picture = showPicture('stageButtons');

  const icons = [...picture.querySelectorAll('.rbs-card-buttons .rbs-icon')].map((icon) =>
    icon.getAttribute('class'),
  );

  expect(icons).toEqual([
    'rbs-icon rbs-icon-eye',
    'rbs-icon rbs-icon-eraser',
    'rbs-icon rbs-icon-minimize',
    'rbs-icon rbs-icon-maximize',
  ]);
});

test("the project menu lists the window's items in its order", () => {
  const picture = showPicture('projectMenu');

  const names = [...picture.querySelectorAll('.rbs-project-menu-name')].map(
    (name) => name.textContent,
  );

  expect(names).toEqual([
    'pictureWords.projectMenu.save',
    'pictureWords.projectMenu.saveCopy',
    'pictureWords.projectMenu.open',
    'pictureWords.projectMenu.newProject',
    'pictureWords.projectMenu.examples',
    'pictureWords.projectMenu.savePoints',
    'pictureWords.projectMenu.export',
  ]);
});

test("the workspace menu lists Paste, Tidy up and Collapse all, in the block editor's order", () => {
  const picture = showPicture('workspace');

  const rows = [...picture.querySelectorAll('.tour-menu button')].map((row) => row.textContent);

  expect(rows).toEqual(['pictureWords.paste', 'pictureWords.tidyUp', 'pictureWords.collapseAll']);
});

test("the workspace's corner has Show all blocks with the window's own icon for it", () => {
  const picture = showPicture('workspace');

  const showAll = picture.querySelector('[aria-label="pictureWords.showAll"]');

  expect(showAll?.querySelector('path')?.getAttribute('d')).toBe(windowIconPath('showAll'));
});

test("Settings' sections are General, Look and size, and Plugins", () => {
  const picture = showPicture('settings');

  const sections = [...picture.querySelectorAll('.rbs-settings-group button')].map(
    (section) => section.textContent,
  );

  expect(sections).toEqual(['pictureWords.general', 'pictureWords.look', 'pictureWords.plugins']);
});

test('the picker has Studio picked, as the window picks it at first', () => {
  const picture = showPicture('picker');

  const picked = picture.querySelector('[role="radio"][aria-checked="true"]');

  expect(picked?.textContent).toBe('pictureWords.studio');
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
  for (const file of [
    '../tour-slides.css',
    '../pictures/tour-pictures.css',
    '../pictures/tour-window-pictures.css',
  ]) {
    const css = readFileSync(new URL(file, import.meta.url), 'utf8');
    expect(css.replaceAll('white-space', ''), file).not.toMatch(colorValue);
  }
});

test('a block is drawn wide enough for Japanese words, whose letters are wider', () => {
  const lineEnd = (words: string) =>
    Math.max(...(drawBlock('command', words).match(/\d+(\.\d+)?/g) ?? []).map(Number));

  expect(lineEnd('くりかえし'.repeat(4))).toBeGreaterThan(lineEnd('abcde'.repeat(4)) * 1.5);
});
