import type { JumpMark } from '../import-song/services';
import { childNamed, childrenNamed } from './xml-elements';

// The `<sound>` attributes that say how play jumps, as MusicXML plays a score. `dacapo` is yes or
// no, and the others hold a name, so any value but "no" marks the jump.
const SOUND_JUMPS: [string, JumpMark][] = [
  ['segno', 'segno'],
  ['coda', 'coda'],
  ['tocoda', 'toCoda'],
  ['fine', 'fine'],
  ['dacapo', 'daCapo'],
  ['dalsegno', 'dalSegno'],
];
// The words a score writes for a jump when its `<sound>` doesn't say, like "D.C. al Fine".
const WORD_JUMPS: [RegExp, JumpMark][] = [
  [/^(d\.\s*c\.|da\s+capo)/i, 'daCapo'],
  [/^(d\.\s*s\.|dal\s+segno)/i, 'dalSegno'],
  [/^fine\.?$/i, 'fine'],
  [/^to\s+coda/i, 'toCoda'],
];
// The signs a score draws for the places a jump goes to.
const SIGN_JUMPS: [string, JumpMark][] = [
  ['segno', 'segno'],
  ['coda', 'coda'],
];

function soundJumps(sound: Element | undefined): JumpMark[] {
  if (sound === undefined) return [];
  return SOUND_JUMPS.filter(([attribute]) => {
    const value = sound.getAttribute(attribute);
    return value !== null && value !== 'no';
  }).map(([, jump]) => jump);
}

// The segno and coda signs in a `<direction-type>` or a `<barline>`.
function signJumps(element: Element): JumpMark[] {
  return SIGN_JUMPS.filter(([name]) => childNamed(element, name) !== undefined).map(
    ([, jump]) => jump,
  );
}

function wordJumps(directionType: Element): JumpMark[] {
  return childrenNamed(directionType, 'words').flatMap((words) => {
    const text = words.textContent.trim();
    return WORD_JUMPS.filter(([pattern]) => pattern.test(text)).map(([, jump]) => jump);
  });
}

// A direction's `<sound>` says how it plays; only a direction without one is read by its signs and words.
function directionJumps(direction: Element): JumpMark[] {
  const played = soundJumps(childNamed(direction, 'sound'));
  if (played.length > 0) return played;
  const types = childrenNamed(direction, 'direction-type');
  return types.flatMap((type) => [...signJumps(type), ...wordJumps(type)]);
}

function jumpsIn(measure: Element): JumpMark[] {
  return [
    ...childrenNamed(measure, 'direction').flatMap(directionJumps),
    ...childrenNamed(measure, 'sound').flatMap(soundJumps),
    ...childrenNamed(measure, 'barline').flatMap(signJumps),
  ];
}

/** The jump marks of one measure in every part, each once, since a score may write a D.C. in one
 * part only and all parts must jump together. */
export function measureJumps(column: readonly (Element | undefined)[]): JumpMark[] {
  const marks = new Set<JumpMark>();
  for (const measure of column) {
    for (const jump of measure === undefined ? [] : jumpsIn(measure)) marks.add(jump);
  }
  return [...marks];
}
