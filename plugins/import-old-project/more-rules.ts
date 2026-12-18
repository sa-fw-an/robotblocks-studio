import type { BlockRule } from './block-rule';

// Heap and dictionary. Loading a heap and a turtle's own dictionary need special rules (data-blocks.ts).
const DATA_RULES: Record<string, BlockRule> = {
  push: { name: 'data.push', slots: ['value'] },
  pop: { name: 'data.pop', isValue: true },
  indexHeap: { name: 'data.index', slots: ['index'], isValue: true },
  setHeapEntry: { name: 'data.set-entry', slots: ['index', 'value'] },
  heapLength: { name: 'data.length', isValue: true },
  heapEmpty: { name: 'data.is-empty', isValue: true },
  emptyHeap: { name: 'data.empty' },
  reverseHeap: { name: 'data.reverse' },
  heap: { name: 'data.heap', isValue: true },
  showHeap: { name: 'data.show-heap' },
  saveHeap: { name: 'data.save-heap', slots: ['file'] },
  setHeap: { name: 'data.set-heap', slots: ['heap'] },
  setDict: { name: 'data.set', slots: ['name', 'key', 'value'] },
  getDict: { name: 'data.get', slots: ['name', 'key'], isValue: true },
  dictionary: { name: 'data.dictionary', slots: ['name'], isValue: true },
  showDict: { name: 'data.show-dictionary', slots: ['name'] },
  saveDict: { name: 'data.save-dictionary', slots: ['name', 'file'] },
  setDictionary: { name: 'data.set-dictionary', slots: ['name', 'dictionary'] },
};

// The old mice and turtles become ensemble's turtles.
const ENSEMBLE_RULES: Record<string, BlockRule> = {
  turtlename: { name: 'ensemble.name', isValue: true },
  turtlecount: { name: 'ensemble.thread-count', isValue: true },
  nthturtle: { name: 'ensemble.nth-thread', slots: ['number'], isValue: true },
  foundturtle: { name: 'ensemble.thread-exists', slots: ['name'], isValue: true },
  setturtle: { name: 'ensemble.as-thread', slots: ['name'], mouths: ['do'] },
  newturtle: { name: 'ensemble.new-thread', slots: ['name'] },
  startTurtle: { name: 'ensemble.start-thread', slots: ['name'] },
  stopTurtle: { name: 'ensemble.stop-thread', slots: ['name'] },
  turtlesync: { name: 'ensemble.sync', slots: ['name'] },
  xturtle: { name: 'ensemble.thread-x', slots: ['name'], isValue: true },
  yturtle: { name: 'ensemble.thread-y', slots: ['name'], isValue: true },
  turtleheading: { name: 'ensemble.thread-heading', slots: ['name'], isValue: true },
  turtlecolor: { name: 'ensemble.thread-color', slots: ['name'], isValue: true },
  setxyturtle: { name: 'ensemble.set-thread-xy', slots: ['name', 'x', 'y'] },
  setturtlecolor: { name: 'ensemble.set-thread-color', slots: ['color'] },
  turtlepitch: { name: 'ensemble.thread-pitch', slots: ['name'], isValue: true },
  turtleelapsednotes: { name: 'ensemble.thread-notes-played', slots: ['name'], isValue: true },
  // Both old note value blocks read the named turtle's note value, written as 1/4 for a quarter note.
  turtlenote: { name: 'ensemble.thread-note-value', slots: ['name'], isValue: true },
  turtlenote2: { name: 'ensemble.thread-note-value', slots: ['name'], isValue: true },
  turtleheap: { name: 'ensemble.thread-heap', slots: ['name', 'index'], isValue: true },
};

// Blocks that build blocks. Make block and connect blocks need special rules.
const PROGRAM_RULES: Record<string, BlockRule> = {
  runblock: { name: 'program-blocks.run-block', slots: ['block'] },
  deleteblock: { name: 'program-blocks.delete-block', slots: ['block'] },
  moveblock: { name: 'program-blocks.move-block', slots: ['block', 'x', 'y'] },
};

// The old widget blocks become the tools' Start blocks; a click opens the tool.
const TOOL_RULES: Record<string, BlockRule> = {
  matrix: { name: 'phrase-maker.phrase-maker', mouths: ['do'] },
  status: { name: 'status.status', mouths: ['do'] },
  pitchstaircase: { name: 'pitch-staircase.pitch-staircase', mouths: ['do'] },
  pitchslider: { name: 'pitch-slider.pitch-slider', mouths: ['do'] },
  arpeggiomatrix: { name: 'arpeggio.arpeggio', slots: ['columns'], mouths: ['do'] },
  // The old block has no bars; its tool, like ours, opens with 4 bars of 4 beats.
  chordbuilder: { name: 'chord-builder.chord-builder', mouths: ['do'] },
  legobricks: { name: 'lego-scanner.lego-scanner', mouths: ['do'] },
  timbre: { name: 'timbre.timbre', slots: ['name'], mouths: ['do'] },
  meterwidget: { name: 'meter-tool.meter', mouths: ['do'] },
  modewidget: { name: 'mode-wheel.mode-wheel', mouths: ['do'] },
  tempo: { name: 'tempo-tool.tempo', mouths: ['do'] },
  oscilloscope: { name: 'oscilloscope.oscilloscope', mouths: ['do'] },
  pitchdrummatrix: { name: 'pitch-drum-matrix.pitch-drum-matrix', mouths: ['do'] },
  // The two old rhythm makers differ only in the rulers a new one starts with.
  rhythmruler2: { name: 'rhythm-maker.rhythm-maker', mouths: ['do'] },
  rhythmruler3: { name: 'rhythm-maker.rhythm-maker', mouths: ['do'] },
  musickeyboard: { name: 'music-keyboard.music-keyboard', mouths: ['do'] },
  musickeyboard2: { name: 'music-keyboard.music-keyboard', mouths: ['do'] },
  aimusic: { name: 'ai.tune-maker', mouths: ['do'] },
  reflection: { name: 'ai.reflection', mouths: ['do'] },
  aidebugger: { name: 'ai.debugger', mouths: ['do'] },
};

// Sensors, microphone, media and camera. The old keyboard gives a key code, like our key-code.
const SENSORS_MEDIA_RULES: Record<string, BlockRule> = {
  keyboard: { name: 'sensors.key-code', isValue: true },
  mousex: { name: 'sensors.mouse-x', isValue: true },
  mousey: { name: 'sensors.mouse-y', isValue: true },
  mousebutton: { name: 'sensors.mouse-down', isValue: true },
  time: { name: 'sensors.time', isValue: true },
  getcolorpixel: { name: 'sensors.pixel-color', isValue: true },
  getred: { name: 'sensors.pixel-red', isValue: true },
  getgreen: { name: 'sensors.pixel-green', isValue: true },
  getblue: { name: 'sensors.pixel-blue', isValue: true },
  input: { name: 'sensors.ask', slots: ['question'] },
  inputvalue: { name: 'sensors.answer', isValue: true },
  loudness: { name: 'mic.loudness', isValue: true },
  pitchness: { name: 'mic.pitch-heard', isValue: true },
  erasemedia: { name: 'media.clear-media' },
  speak: { name: 'media.speak', slots: ['text'] },
  camera: { name: 'camera.camera', isValue: true },
  video: { name: 'camera.video', isValue: true },
  stopvideocam: { name: 'camera.stop-camera' },
  stopplayback: { name: 'media.stop-sound-file' },
};

/** The data, ensemble, program, tool, sensor and media blocks that become ours by a plain rule, by old block name. */
// The blocks that save the drawing or the music to a file while running. Each takes its file name.
const SAVE_RULES: Record<string, BlockRule> = {
  savesvg: { name: 'export-svg.save-svg', slots: ['file'] },
  nobackground: { name: 'export-svg.no-background' },
  saveabc: { name: 'export-abc.save-abc', slots: ['file'] },
  savelilypond: { name: 'export-lilypond.save-lilypond', slots: ['file'] },
  savemxml: { name: 'export-musicxml.save-musicxml', slots: ['file'] },
  recordnotation: { name: 'score.record-notation' },
};

// The blocks that hand a value back to the page that opened the app, or open another project.
const WEB_RULES: Record<string, BlockRule> = {
  returnToUrl: { name: 'web-links.return-to-url', slots: ['value'] },
  openProject: { name: 'web-links.open-project', slots: ['address'] },
  openpalette: { name: 'web-links.open-palette', slots: ['palette'] },
};

export const MORE_RULES: Readonly<Record<string, BlockRule>> = {
  ...DATA_RULES,
  ...ENSEMBLE_RULES,
  ...PROGRAM_RULES,
  ...TOOL_RULES,
  ...SENSORS_MEDIA_RULES,
  ...SAVE_RULES,
  ...WEB_RULES,
};
