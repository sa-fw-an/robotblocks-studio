/** The MIDI program and channel a voice plays on, as `%%MIDI` lines set them. */
export type VoiceMidi = { program: number | undefined; isDrumChannel: boolean };

// General MIDI programs are 0 to 127, as abc2midi counts them; the drums play on channel 10.
const LARGEST_PROGRAM = 127;
const DRUM_CHANNEL = 10;
const MIDI_LINE = /^%%MIDI\s/;

/** Whether a line is a `%%MIDI` directive, like `%%MIDI program 40`. */
export function isMidiLine(line: string): boolean {
  return MIDI_LINE.test(line);
}

function isProgram(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= LARGEST_PROGRAM;
}

/** What a `%%MIDI program 40` (or `program 2 40`, with its channel first) or `%%MIDI channel 10`
 * line changes. Any other `%%MIDI` line, or a number that can't be, changes nothing. */
export function readMidiLine(midi: VoiceMidi, line: string): VoiceMidi {
  const comment = line.indexOf('%', 2);
  const words = (comment === -1 ? line : line.slice(0, comment)).trim().split(/\s+/);
  const [, setting = '', ...numbers] = words;
  const value = Number(numbers.at(-1));
  if (setting === 'program' && isProgram(value)) return { ...midi, program: value };
  if (setting === 'channel' && Number.isInteger(value)) {
    return { ...midi, isDrumChannel: value === DRUM_CHANNEL };
  }
  return midi;
}
