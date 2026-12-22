// The finished file is held until it is saved, about 10 MB a minute.
const COMPUTER_LONGEST_SECONDS = 1800;
const TOUCH_LONGEST_SECONDS = 600;

/** A WAV is cut after this many seconds, and so is a `forever` program: 30 minutes on computers, 10 on phones and tablets. */
export function longestSeconds(): number {
  // A finger as the main pointer means a phone or a tablet.
  return matchMedia('(pointer: coarse)').matches ? TOUCH_LONGEST_SECONDS : COMPUTER_LONGEST_SECONDS;
}
