import { getContext, getDestination } from 'tone';
import type { SoundOutputService } from './services';

/** The `sound.output` service on Tone: the sound going to the speakers, also sent into a stream. */
export const soundOutputService: SoundOutputService = {
  captureStream() {
    const streamEnd = getContext().createMediaStreamDestination();
    const speakers = getDestination();
    // After the master volume and limiter, so the stream sounds just like the speakers.
    speakers.connect(streamEnd);
    return {
      stream: streamEnd.stream,
      release: () => {
        speakers.disconnect(streamEnd);
        for (const track of streamEnd.stream.getTracks()) track.stop();
      },
    };
  },
};
