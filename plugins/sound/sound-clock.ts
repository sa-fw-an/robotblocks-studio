import type { PreviewParts } from './preview';
import type { SoundClockService } from './services';
import type { SoundOutput } from './sound-output';

/** Makes the `sound.clock` service from the parts a tool's preview books with. */
export function makeSoundClock(
  output: Pick<SoundOutput, 'ready' | 'outputDelay'>,
  preview: PreviewParts,
): SoundClockService {
  return {
    turnOn: () => output.ready(),
    now: () => preview.now(),
    outputDelay: () => output.outputDelay(),
    book: ({ notes, hits }, at) => {
      const start = Math.max(at, preview.now());
      for (const note of notes) preview.bookNote(note, start);
      for (const hit of hits) preview.bookHit(hit, start);
    },
    cancelBooked: (channels) => {
      preview.cancelAfter(channels, preview.now());
    },
  };
}
