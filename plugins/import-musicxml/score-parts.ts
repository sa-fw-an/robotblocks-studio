import { childNamed, childNumber, childrenNamed, childText } from './xml-elements';

/** A part as the part list names it: its name, its General MIDI program (0 to 127) if it gives one,
 * whether it plays on MIDI's drum channel, and the drum key of each of its sounds, by instrument id. */
export type PartInfo = {
  id: string;
  name: string;
  program: number | undefined;
  isDrumChannel: boolean;
  drumKeys: Map<string, number>;
};

/** A part's info and its measures, in order. A measure the part has nothing in is undefined. */
export type ScorePart = { info: PartInfo; measures: (Element | undefined)[] };

/** The score's root element, or the text key of what is wrong with the file. */
export type ScoreRoot = { root: Element } | { problem: string };

// MIDI's drum channel is channel 10; MusicXML counts MIDI programs and drum keys from 1.
const DRUM_CHANNEL = 10;

/** Reads XML text as a MusicXML score, partwise or timewise. */
export function readScoreRoot(text: string): ScoreRoot {
  const document = new DOMParser().parseFromString(text, 'application/xml');
  if (document.getElementsByTagName('parsererror').length > 0) return { problem: 'notXml' };
  const root = document.documentElement;
  const isScore = root.tagName === 'score-partwise' || root.tagName === 'score-timewise';
  return isScore ? { root } : { problem: 'notMusicXml' };
}

function readDrumKeys(instruments: readonly Element[]): Map<string, number> {
  const keys = new Map<string, number>();
  for (const instrument of instruments) {
    const key = childNumber(instrument, 'midi-unpitched');
    const id = instrument.getAttribute('id');
    if (key !== undefined && id !== null) keys.set(id, key - 1);
  }
  return keys;
}

function readPartInfo(scorePart: Element): PartInfo {
  const instruments = childrenNamed(scorePart, 'midi-instrument');
  const first = instruments[0];
  const program = first === undefined ? undefined : childNumber(first, 'midi-program');
  const channel = first === undefined ? undefined : childNumber(first, 'midi-channel');
  return {
    id: scorePart.getAttribute('id') ?? '',
    name: childText(scorePart, 'part-name'),
    program: program === undefined ? undefined : program - 1,
    isDrumChannel: channel === DRUM_CHANNEL,
    drumKeys: readDrumKeys(instruments),
  };
}

function hasId(id: string): (element: Element) => boolean {
  return (element) => element.getAttribute('id') === id;
}

// Partwise, a part holds its measures. Timewise, each measure holds a piece of every part.
// A part that leaves out its id is the one at its place in the part list.
function partMeasures(root: Element, id: string, place: number): (Element | undefined)[] {
  if (root.tagName === 'score-timewise') {
    return childrenNamed(root, 'measure').map((measure) =>
      childrenNamed(measure, 'part').find(hasId(id)),
    );
  }
  const parts = childrenNamed(root, 'part');
  const partInPlace = parts[place]?.hasAttribute('id') === false ? parts[place] : undefined;
  const part = parts.find(hasId(id)) ?? partInPlace;
  return part === undefined ? [] : childrenNamed(part, 'measure');
}

/** Each part of the score, in the part list's order, with its measures. */
export function scoreParts(root: Element): ScorePart[] {
  const partList = childNamed(root, 'part-list');
  const scoreList = partList === undefined ? [] : childrenNamed(partList, 'score-part');
  return scoreList.map((scorePart, place) => {
    const info = readPartInfo(scorePart);
    return { info, measures: partMeasures(root, info.id, place) };
  });
}

/** The score's title: its work title, else its movement title, else ''. */
export function scoreTitle(root: Element): string {
  const work = childNamed(root, 'work');
  const workTitle = work === undefined ? '' : childText(work, 'work-title');
  return workTitle !== '' ? workTitle : childText(root, 'movement-title');
}
