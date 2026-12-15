export const LOUDEST_VOLUME = 100;
const MIDDLE_VOLUME = 50;

// Volumes come from other plugins' blocks, so they are kept inside 0 to 100 here.
/** The fader level, 0 to 1, of a volume from 0 to 100: volume 50 plays at the instrument's default volume. */
export function toLoudness(volume: number, defaultVolume = MIDDLE_VOLUME): number {
  const kept = Math.min(Math.max(volume, 0), LOUDEST_VOLUME);
  const aboveMiddle = (kept - MIDDLE_VOLUME) / MIDDLE_VOLUME;
  const level =
    kept > MIDDLE_VOLUME
      ? defaultVolume + aboveMiddle * (LOUDEST_VOLUME - defaultVolume)
      : (kept / MIDDLE_VOLUME) * defaultVolume;
  return level / LOUDEST_VOLUME;
}
