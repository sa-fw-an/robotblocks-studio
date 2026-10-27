import type { BlockRule } from './v3-block-table.ts';

// v3's `keyboard` gives a key code, like our `key-code` (11 §6.3).
/** The sensors, microphone, media and camera blocks that a plain rule turns into ours, by v3 name. */
export const SENSORS_MEDIA_RULES: Record<string, BlockRule> = {
  keyboard: { name: 'sensors.key-code', isValue: true },
  mousex: { name: 'sensors.mouse-x', isValue: true },
  mousey: { name: 'sensors.mouse-y', isValue: true },
  mousebutton: { name: 'sensors.mouse-down', isValue: true },
  time: { name: 'sensors.time', isValue: true },
  getcolorpixel: { name: 'sensors.pixel-color', isValue: true },
  input: { name: 'sensors.ask', slots: ['question'] },
  inputvalue: { name: 'sensors.answer', isValue: true },
  loudness: { name: 'mic.loudness', isValue: true },
  pitchness: { name: 'mic.pitch-heard', isValue: true },
  media: { name: 'media.image', isValue: true },
  erasemedia: { name: 'media.clear-media' },
  speak: { name: 'media.speak', slots: ['text'] },
  camera: { name: 'camera.camera', isValue: true },
  video: { name: 'camera.video', isValue: true },
  stopvideocam: { name: 'camera.stop-camera' },
};
