// @vitest-environment happy-dom
import { strToU8, zipSync } from 'fflate';
import { expect, test } from 'vitest';
import { handedBars, note, notesOf, onePart, readBytes, readSong } from './read-score';

const DIVISIONS = '<attributes><divisions>2</divisions></attributes>';
const AT_START = { at: { top: 0, bottom: 1 } };

function changesOf(text: string): unknown[] {
  return readSong(text).song.changes;
}

test('a score with no tempo plays at 120 quarter notes a minute', () => {
  expect(changesOf(onePart([DIVISIONS + note('C4', 2)]))).toEqual([
    { ...AT_START, kind: 'tempo', quartersPerMinute: 120 },
  ]);
});

test('the key, time and sound tempo become changes at their place', () => {
  const attributes =
    '<attributes><divisions>2</divisions><key><fifths>-2</fifths><mode>minor</mode></key><time><beats>6</beats><beat-type>8</beat-type></time></attributes>';
  const tempo =
    '<direction><direction-type><words>Lively</words></direction-type><sound tempo="96"/></direction>';

  expect(changesOf(onePart([attributes + note('G4', 2) + tempo + note('G4', 2)])).slice(1)).toEqual(
    [
      { ...AT_START, kind: 'key', key: { tonic: 'G', mode: 'minor' } },
      { ...AT_START, kind: 'meter', beats: 6, beatValue: { top: 1, bottom: 8 } },
      { at: { top: 1, bottom: 4 }, kind: 'tempo', quartersPerMinute: 96 },
    ],
  );
});

test('a meter of several parts is their sum, counted in the shortest beat', () => {
  const pair = (beats: string, beatType: number) =>
    `<beats>${beats}</beats><beat-type>${String(beatType)}</beat-type>`;
  const meterOf = (pairs: string) =>
    changesOf(onePart([`<attributes><time>${pairs}</time></attributes>${note('C4', 1)}`]))[1];
  const eighths = (beats: number) => ({
    ...AT_START,
    kind: 'meter',
    beats,
    beatValue: { top: 1, bottom: 8 },
  });

  expect(meterOf(pair('3+2', 8))).toEqual(eighths(5));
  expect(meterOf(pair('3', 8) + pair('2', 8) + pair('3', 4))).toEqual(eighths(11));
  expect(meterOf(pair('5', 2) + pair('1', 8))).toEqual(eighths(21));
  expect(meterOf(pair('0', 4))).toBeUndefined();
  expect(meterOf('<beats>3</beats>')).toBeUndefined();
});

test('a metronome mark with no sound tempo gives the tempo: a dotted quarter at 60 is 90 quarters', () => {
  const metronome =
    '<direction><direction-type><metronome><beat-unit>quarter</beat-unit><beat-unit-dot/><per-minute>60</per-minute></metronome></direction-type></direction>';

  expect(changesOf(onePart([DIVISIONS + metronome + note('C4', 2)]))).toContainEqual({
    ...AT_START,
    kind: 'tempo',
    quartersPerMinute: 90,
  });
});

test('a mode names its tonic by its signature: no sharps in dorian is D dorian', () => {
  const dorian = '<attributes><key><fifths>0</fifths><mode>dorian</mode></key></attributes>';

  expect(changesOf(onePart([dorian + note('D4', 1)]))).toContainEqual({
    ...AT_START,
    kind: 'key',
    key: { tonic: 'D', mode: 'dorian' },
  });
});

test('a key of the lower staff alone does not become the key of the song', () => {
  const key = (staff: number, fifths: number) =>
    `<attributes><key number="${String(staff)}"><fifths>${String(fifths)}</fifths></key></attributes>`;
  const backup = '<backup><duration>1</duration></backup>';
  const measure = key(1, 0) + note('F4', 1) + backup + key(2, 2) + note('B2', 1);

  expect(changesOf(onePart([measure])).slice(1)).toEqual([
    { ...AT_START, kind: 'key', key: { tonic: 'C', mode: 'major' } },
  ]);
});

test('repeat bar lines and endings mark each measure, so the measures can be played in order', () => {
  handedBars.length = 0;
  const forward = '<barline location="left"><repeat direction="forward"/></barline>';
  const firstEnding =
    '<barline location="left"><ending number="1" type="start"/></barline>' +
    '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>';
  const secondEnding =
    '<barline location="left"><ending number="2" type="start"/></barline>' +
    '<barline location="right"><ending number="2" type="discontinue"/></barline>';

  notesOf(
    onePart([
      forward + note('C4', 1),
      firstEnding + note('D4', 1),
      secondEnding + note('E4', 1),
      note('F4', 1),
    ]),
  );

  expect(handedBars[0]).toEqual([
    { startsRepeat: true, endsRepeat: 0, endings: [], isRepeatedAfterJump: false, jumps: [] },
    { startsRepeat: false, endsRepeat: 2, endings: [1], isRepeatedAfterJump: false, jumps: [] },
    { startsRepeat: false, endsRepeat: 0, endings: [2], isRepeatedAfterJump: false, jumps: [] },
    { startsRepeat: false, endsRepeat: 0, endings: [], isRepeatedAfterJump: false, jumps: [] },
  ]);
});

test('endings with no number play one after the other', () => {
  handedBars.length = 0;
  const start = '<barline location="left"><ending number="" type="start"/></barline>';
  const stop = '<barline location="right"><ending number="" type="stop"/></barline>';
  const measures = [start + stop, start, stop, '', start + stop];

  notesOf(onePart(measures.map((marks) => marks + note('C4', 1))));

  expect(handedBars[0]?.map((bar) => bar.endings)).toEqual([[1], [2], [2], [], [1]]);
});

test('unpitched notes make a drum part: a MIDI drum key names the drum, else its staff place and head', () => {
  const instruments =
    '<midi-instrument id="P1-I36"><midi-channel>10</midi-channel><midi-unpitched>37</midi-unpitched></midi-instrument><midi-instrument id="P1-I43"><midi-unpitched>43</midi-unpitched></midi-instrument>';
  const kick =
    '<note><unpitched><display-step>F</display-step><display-octave>4</display-octave></unpitched><duration>2</duration><instrument id="P1-I36"/></note>';
  const cross =
    '<note><unpitched><display-step>G</display-step><display-octave>5</display-octave></unpitched><duration>2</duration><notehead>x</notehead></note>';
  const text = onePart([DIVISIONS + kick + cross], instruments);

  expect(readSong(text).song.parts[0]?.isDrums).toBe(true);
  expect(notesOf(text)).toEqual(['drum key 36 0 1/4', 'x head on G5 1/4 1/4']);
});

test('every part lasts as long as the longest part in each measure, so the parts keep together', () => {
  const twoParts = `<score-partwise>
    <part-list><score-part id="P1"><part-name>A</part-name></score-part><score-part id="P2"><part-name>B</part-name></score-part></part-list>
    <part id="P1"><measure>${DIVISIONS}${note('C4', 4)}</measure><measure>${note('D4', 2)}</measure></part>
    <part id="P2"><measure>${DIVISIONS}</measure><measure>${note('E4', 2)}</measure></part>
  </score-partwise>`;

  expect(notesOf(twoParts, 1)).toEqual(['E4 1/2 1/4']);
});

test('a part longer than the first plays all its measures', () => {
  const twoParts = `<score-partwise>
    <part-list><score-part id="P1"><part-name>A</part-name></score-part><score-part id="P2"><part-name>B</part-name></score-part></part-list>
    <part id="P1"><measure>${DIVISIONS}${note('C4', 2)}</measure></part>
    <part id="P2"><measure>${DIVISIONS}${note('D4', 2)}</measure><measure>${note('E4', 2)}</measure></part>
  </score-partwise>`;

  expect(notesOf(twoParts, 1)).toEqual(['D4 0 1/4', 'E4 1/4 1/4']);
});

test('a timewise score, measures holding parts, is read like a partwise one', () => {
  const timewise = `<score-timewise>
    <part-list><score-part id="P1"><part-name>A</part-name></score-part></part-list>
    <measure number="1"><part id="P1">${DIVISIONS}${note('C4', 2)}</part></measure>
    <measure number="2"><part id="P1">${note('D4', 2)}</part></measure>
  </score-timewise>`;

  expect(notesOf(timewise)).toEqual(['C4 0 1/4', 'D4 1/4 1/4']);
});

test('a part that leaves out its id is the one at its place in the part list', () => {
  const nameless = onePart([DIVISIONS + note('C4', 2)]).replace('<part id="P1">', '<part>');
  const other = nameless.replace('<part>', '<part id="P9">');

  expect(notesOf(nameless)).toEqual(['C4 0 1/4']);
  expect(notesOf(other)).toEqual([]);
});

test('the title is the work title', () => {
  const text = onePart([note('C4', 1)]).replace(
    '<part-list>',
    '<work><work-title>Air</work-title></work><part-list>',
  );

  expect(readSong(text).title).toBe('Air');
});

test('a compressed .mxl file is read from the score its container names', () => {
  const container =
    '<container><rootfiles><rootfile full-path="score/air.musicxml"/></rootfiles></container>';
  const zip = zipSync({
    'META-INF/container.xml': strToU8(container),
    'score/air.musicxml': strToU8(onePart([DIVISIONS + note('A4', 2)])),
  });

  expect(readBytes(zip)).toMatchObject({ songs: [{ song: { parts: [{ name: 'Piano' }] } }] });
});

test('a small .mxl file that says it unpacks to gigabytes is not unpacked', () => {
  const container = '<container><rootfiles><rootfile full-path="a.xml"/></rootfiles></container>';
  const zip = zipSync({
    'META-INF/container.xml': strToU8(container),
    'a.xml': strToU8(onePart([note('A4', 1)])),
  });
  // The zip's list at its end gives each file's unpacked size, 24 bytes after the file's mark "PK", 1, 2.
  const mark = zip.findLastIndex(
    (_byte, at) => zip[at] === 0x50 && zip[at + 1] === 0x4b && zip[at + 2] === 1,
  );
  new DataView(zip.buffer).setUint32(mark + 24, 200_000_000, true);

  expect(readBytes(zip)).toEqual({ problem: 'brokenMxl' });
});

test('files that are not MusicXML say what is wrong, kindly', () => {
  const bytes = (text: string) => new TextEncoder().encode(text);

  expect(readBytes(bytes('not xml at all'))).toEqual({ problem: 'notXml' });
  expect(readBytes(bytes('<html><body/></html>'))).toEqual({ problem: 'notMusicXml' });
  expect(readBytes(Uint8Array.from([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]))).toEqual({
    problem: 'brokenMxl',
  });
});

const THREE_FOUR =
  '<attributes><divisions>2</divisions><time><beats>3</beats><beat-type>4</beat-type></time></attributes>';

// The first measure is marked implicit, as notation programs mark a pickup bar that isn't counted.
function withImplicitFirst(text: string): string {
  return text.replace('<measure number="1">', '<measure number="0" implicit="yes">');
}

test('an implicit first measure shorter than a bar is a pickup; a full, counted or meterless one is not', () => {
  const pickup = { ...AT_START, kind: 'pickup', length: { top: 1, bottom: 4 } };
  const starting = (first: string) => onePart([first, note('C5', 6)]);
  const short = starting(THREE_FOUR + note('G4', 2));
  const full = starting(THREE_FOUR + note('G4', 6));
  const meterless = starting(DIVISIONS + note('G4', 2));
  const isPickup = expect.objectContaining({ kind: 'pickup' }) as unknown;

  expect(changesOf(withImplicitFirst(short))).toContainEqual(pickup);
  expect(changesOf(short)).not.toContainEqual(isPickup);
  expect(changesOf(withImplicitFirst(full))).not.toContainEqual(isPickup);
  expect(changesOf(withImplicitFirst(meterless))).not.toContainEqual(isPickup);
});
