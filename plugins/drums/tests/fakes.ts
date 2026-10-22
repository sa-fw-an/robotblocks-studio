import type { HitBooking, InstrumentSource, SoundService } from '../../sound/services';

function notInThisFake(): never {
  throw new Error('The drums tests should not need this part of the sound service');
}

/** Everything a fake `sound` service was asked, so tests can check it. */
export type SoundRecord = {
  registered: { name: string; source: InstrumentSource }[];
  loads: string[][];
  hits: HitBooking[];
};

/** A fake `sound` service that records what it was asked. Loading always works. */
export function makeFakeSound(): { sound: SoundService; record: SoundRecord } {
  const record: SoundRecord = { registered: [], loads: [], hits: [] };
  const sound: SoundService = {
    registerInstrument(name, source) {
      record.registered.push({ name, source });
    },
    listInstruments: () => record.registered.map((instrument) => instrument.name),
    load(instruments) {
      record.loads.push([...instruments]);
      return Promise.resolve({ failed: [] });
    },
    hit(hit) {
      record.hits.push(hit);
    },
    play: notInThisFake,
    setMasterVolume: notInThisFake,
    silence: notInThisFake,
  };
  return { sound, record };
}
