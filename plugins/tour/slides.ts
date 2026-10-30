import type { PictureName } from './pictures/slide-picture';
import { TOUR_STEPS } from './tour-steps';
import type { TourStep } from './tour-steps';

/** One slide of the welcome tour: its words' key under `slides.`, its picture, and the part its "Show me" points at. */
export type Slide = { name: string; picture: PictureName; target?: string; isShowAround?: boolean };

// v3's "Take a tour" slides in v3's order (js/turtledefs.js, HELPCONTENT), told in our words.
// Slides about parts we don't have are left out: the guide, record, statistics, merge, JavaScript and extract.
export const SLIDES: readonly Slide[] = [
  { name: 'welcome', picture: 'stack', isShowAround: true },
  { name: 'turtle', picture: 'turtle' },
  { name: 'play', picture: 'play', target: 'run.controls' },
  { name: 'stop', picture: 'stop', target: 'run.controls' },
  { name: 'fullScreen', picture: 'stageFull', target: 'stage' },
  { name: 'newProject', picture: 'newProject', target: 'base.settings' },
  { name: 'openFile', picture: 'openFile', target: 'base.settings' },
  { name: 'save', picture: 'save', target: 'base.settings' },
  { name: 'examples', picture: 'examples', target: 'base.settings' },
  { name: 'help', picture: 'help' },
  { name: 'slow', picture: 'slow', target: 'run.controls' },
  { name: 'step', picture: 'step', target: 'run.controls' },
  { name: 'plugins', picture: 'plugins', target: 'base.settings' },
  { name: 'theme', picture: 'theme', target: 'base.settings' },
  { name: 'wrap', picture: 'wrap' },
  { name: 'trash', picture: 'trash', target: 'workspace' },
  { name: 'presets', picture: 'presets', target: 'base.settings' },
  { name: 'language', picture: 'language', target: 'base.settings' },
  { name: 'blockMenu', picture: 'blockMenu' },
  { name: 'delete', picture: 'delete' },
  { name: 'copy', picture: 'copy' },
  { name: 'keys', picture: 'keys' },
  { name: 'workspaceMenu', picture: 'workspaceMenu', target: 'workspace' },
  { name: 'grid', picture: 'grid' },
  { name: 'clear', picture: 'clear' },
  { name: 'hideStage', picture: 'stageHide', target: 'stage' },
  { name: 'home', picture: 'home', target: 'workspace' },
  { name: 'hidePalettes', picture: 'hidePalettes', target: 'palette.bar' },
  { name: 'blockSize', picture: 'blockSize', target: 'workspace' },
  { name: 'select', picture: 'select', target: 'workspace' },
  { name: 'palettes', picture: 'palettes', target: 'palette.bar' },
  { name: 'about', picture: 'stack' },
  { name: 'done', picture: 'done' },
];

/** The pointer steps a slide's "Show me" runs: the whole tour, its one target, or none. */
export function listSlideSteps(slide: Slide): readonly TourStep[] {
  if (slide.isShowAround === true) return TOUR_STEPS;
  if (slide.target === undefined) return [];
  return [{ target: slide.target, text: `slides.${slide.name}.text` }];
}
