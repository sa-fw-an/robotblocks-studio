import type { PictureName } from './pictures/slide-picture';
import { TOUR_STEPS } from './tour-steps';
import type { TourStep } from './tour-steps';

/** One slide of the welcome tour: its words' key under `slides.`, its picture, and the part its "Show me" points at.
    A slide that `needsServer` is about something the window hides while no server address is set. */
export type Slide = {
  name: string;
  picture: PictureName;
  target?: string;
  isShowAround?: boolean;
  needsServer?: boolean;
};

// The "Take a tour" slides, in the order they are shown.
export const SLIDES: readonly Slide[] = [
  { name: 'welcome', picture: 'stack', isShowAround: true },
  { name: 'turtle', picture: 'turtle' },
  { name: 'picker', picture: 'picker' },
  { name: 'home', picture: 'home', target: 'base.title' },
  { name: 'toolbar', picture: 'toolbar', target: 'toolbar' },
  { name: 'projectMenu', picture: 'projectMenu', target: 'base.title' },
  { name: 'palettes', picture: 'palettes', target: 'palette.bar' },
  { name: 'blockMenu', picture: 'blockMenu' },
  { name: 'delete', picture: 'delete' },
  { name: 'workspace', picture: 'workspace', target: 'workspace' },
  { name: 'play', picture: 'play', target: 'run.controls' },
  { name: 'step', picture: 'step', target: 'run.controls' },
  { name: 'stage', picture: 'stage', target: 'stage' },
  { name: 'stageButtons', picture: 'stageButtons', target: 'stage' },
  { name: 'tools', picture: 'tools' },
  { name: 'ask', picture: 'ask', target: 'ai.ask', needsServer: true },
  { name: 'planet', picture: 'planet', needsServer: true },
  { name: 'lessons', picture: 'lessons' },
  { name: 'settings', picture: 'settings', target: 'base.settings' },
  { name: 'help', picture: 'help', target: 'base.help' },
  { name: 'keys', picture: 'keys' },
  { name: 'done', picture: 'done' },
];

/** The slides to show: without a server, the ones about what needs one are left out. */
export function listSlides(hasServer: boolean): readonly Slide[] {
  return hasServer ? SLIDES : SLIDES.filter((slide) => slide.needsServer !== true);
}

/** The pointer steps a slide's "Show me" runs: the whole tour, its one target, or none. */
export function listSlideSteps(slide: Slide): readonly TourStep[] {
  if (slide.isShowAround === true) return TOUR_STEPS;
  if (slide.target === undefined) return [];
  return [{ target: slide.target, text: `slides.${slide.name}.text` }];
}
