/** Says which clock time is heard at a page time, in seconds, so a key press and a drawn frame are placed on the same clock. */
export type SteadyClock = {
  /** Compares the two clocks once more. Call it on each frame. */
  update(pageTime: number, heard: number): void;
  heardAt(pageTime: number): number;
};

// The sound clock moves on in small steps, so each reading is a few milliseconds off. Following it slowly evens that out.
const FOLLOW_SHARE = 0.05;
// Further apart than this, the sound stopped or jumped, as after a pause of the whole computer.
const JUMP_SECONDS = 0.05;

/** A clock that runs as evenly as the page's and stays with the sound clock. */
export function makeSteadyClock(pageTime: number, heard: number): SteadyClock {
  let offset = heard - pageTime;
  return {
    update(page, heardNow) {
      const drift = heardNow - page - offset;
      offset += Math.abs(drift) > JUMP_SECONDS ? drift : drift * FOLLOW_SHARE;
    },
    heardAt: (page) => page + offset,
  };
}
