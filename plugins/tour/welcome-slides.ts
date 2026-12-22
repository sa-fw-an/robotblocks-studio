/** One slide of the short welcome: the keys of its words, and the window part it puts a ring around. */
export type WelcomeSlide = { title: string; text: string; target?: string };

// What a new user does first, in order: snap, play, change a value, find blocks, and keep going.
export const WELCOME_SLIDES: readonly WelcomeSlide[] = [
  { title: 'slides.welcome.title', text: 'welcome.snap' },
  { title: 'slides.play.title', text: 'steps.play', target: 'run.controls' },
  { title: 'welcome.changeTitle', text: 'welcome.change' },
  { title: 'slides.palettes.title', text: 'welcome.findBlocks', target: 'palette.bar' },
  { title: 'welcome.keepTitle', text: 'welcome.keep', target: 'base.title' },
];
