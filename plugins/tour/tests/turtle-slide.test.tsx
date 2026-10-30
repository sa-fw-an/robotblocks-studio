// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { definePlugin } from '@rbs/plugin-api';
import type { PluginInfo } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import contents from '../main';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };
import { TourButton } from '../tour-button';

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

const TURTLE_PICTURE = 'data:image/svg+xml,the-real-turtle';

// A stand-in turtle plugin that gives only the turtle's picture.
const turtleInfo: PluginInfo = {
  name: 'turtle',
  version: 1,
  api: 1,
  title: '',
  description: '',
  needs: [],
};
const turtleContents = definePlugin({
  start(api) {
    api.services.provide('turtle', { picture: () => TURTLE_PICTURE });
  },
});

async function showTurtleSlide(isTurtleOn: boolean): Promise<HTMLElement> {
  const tour = { info, load: () => Promise.resolve(contents) };
  const turtle = { info: turtleInfo, load: () => Promise.resolve(turtleContents) };
  const kernel = await startPlugins({
    catalog: [turtle, tour],
    chosen: isTurtleOn ? ['turtle', info.name] : [info.name],
    base: {
      ...makeBaseStandIns(),
      findText: (key) => key,
      readSetting: (_fullName, setting) => setting.default,
      changeUserSetting: () => undefined,
    },
    reportError: (error) => {
      throw error;
    },
  });
  render(<TourButton api={kernel.apiFor(info.name)} />);
  fireEvent.click(screen.getByRole('button', { name: 'tour.start' }));
  fireEvent.click(screen.getByRole('button', { name: 'tour.nextSlide' }));
  return screen.getByRole('dialog', { name: 'tour.slidesTitle' });
}

test("the turtle slide shows the picture the turtle plugin's service gives", async () => {
  const slides = await showTurtleSlide(true);

  expect(slides.textContent).toContain('tour.slides.turtle.title');
  expect(slides.querySelector('image')?.getAttribute('href')).toBe(TURTLE_PICTURE);
});

test('with the turtle plugin off, the turtle slide has no picture', async () => {
  const slides = await showTurtleSlide(false);

  expect(slides.textContent).toContain('tour.slides.turtle.title');
  expect(slides.querySelector('.tour-picture')).toBeNull();
  expect(english.slides.turtle.title).not.toBe('');
});
