import type { Booking } from '@rbs/plugin-api';
import { Offline } from 'tone';
import type { RenderedSound, SoundBookings, SoundRenderService, SoundService } from './services';
import { makeSoundService } from './sound-service';
import type { FullSoundService } from './sound-service';
import { makeToneOutput } from './tone-output';

// Left and right, like live play.
const CHANNEL_COUNT = 2;

// An offline render's clock starts at 0 when it starts rendering, so run time is clock time.
const OFFLINE_TIME = {
  now: () => 0,
  toClockTime: (runTime: number) => runTime,
  startedAt: () => 0,
  isSkipped: () => false,
};

// Every instrument loads before booking starts and nothing is recorded, so the run is never held.
const OFFLINE_ENGINE = {
  isRendering: () => false,
  record: () => undefined,
  holdRunUntil: (ready: Promise<unknown>) => ready.then(() => undefined),
};

function instrumentsIn(bookings: readonly Booking[]): string[] {
  return bookings.flatMap((booking) => {
    if (booking.name !== 'sound.note' && booking.name !== 'sound.hit') return [];
    // The sound plugin records exactly these types under these names.
    const booked = booking.data as SoundBookings['sound.note' | 'sound.hit'];
    return [booked.instrument];
  });
}

// Books one recorded booking, just as live play booked it. Other bookings are skipped.
function bookAgain(sound: SoundService, booking: Booking): void {
  // The sound plugin records exactly SoundBookings under these names.
  if (booking.name === 'sound.note') sound.play(booking.data as SoundBookings['sound.note']);
  if (booking.name === 'sound.hit') sound.hit(booking.data as SoundBookings['sound.hit']);
  if (booking.name === 'sound.stopInstrument') {
    const { instrument } = booking.data as SoundBookings['sound.stopInstrument'];
    sound.stopInstrument(instrument, booking.runTime);
  }
  if (booking.name === 'sound.masterVolume') {
    const { volume } = booking.data as SoundBookings['sound.masterVolume'];
    sound.setMasterVolume(volume, booking.runTime);
  }
}

// Inside `Offline`, every Tone part is made in the offline audio graph, so this is live play's own code.
async function bookOffline(live: FullSoundService, bookings: readonly Booking[]): Promise<void> {
  const sound = makeSoundService(OFFLINE_TIME, OFFLINE_ENGINE, makeToneOutput());
  for (const [name, source] of live.instrumentSources()) sound.registerInstrument(name, source);
  await sound.load(instrumentsIn(bookings));
  for (const booking of bookings) bookAgain(sound, booking);
}

/** The `sound.render` service: plays a render's bookings into an offline audio graph, through the same instruments, effects and limiter as live play. */
export function makeSoundRender(live: FullSoundService): SoundRenderService {
  return {
    async renderOffline(bookings, seconds, sampleRate): Promise<RenderedSound> {
      const rendered = await Offline(
        () => bookOffline(live, bookings),
        seconds,
        CHANNEL_COUNT,
        sampleRate,
      );
      const channels = [rendered.getChannelData(0), rendered.getChannelData(1)];
      return { sampleRate, channels };
    },
  };
}
