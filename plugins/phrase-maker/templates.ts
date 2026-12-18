import type { TemplateBlock, TemplateDefinition } from '@rbs/plugin-api';

// The scale's eight pitches, top row first, as letters so they sound the same with movable do on or off.
const C_MAJOR = [
  { name: 'C', octave: 5 },
  { name: 'B', octave: 4 },
  { name: 'A', octave: 4 },
  { name: 'G', octave: 4 },
  { name: 'F', octave: 4 },
  { name: 'E', octave: 4 },
  { name: 'D', octave: 4 },
  { name: 'C', octave: 4 },
];
const G_MAJOR = [
  { name: 'G', octave: 5 },
  { name: 'F#', octave: 5 },
  { name: 'E', octave: 5 },
  { name: 'D', octave: 5 },
  { name: 'C', octave: 5 },
  { name: 'B', octave: 4 },
  { name: 'A', octave: 4 },
  { name: 'G', octave: 4 },
];
// Eight 1/4 notes: one bar of four, twice, so a scale fits up and down.
const NOTES: TemplateBlock = { name: 'music.rhythm', slots: { count: 8, value: '1/4' } };

function scaleGrid(pitches: { name: string; octave: number }[]): TemplateBlock {
  const rows = pitches.map((pitch) => ({ name: 'music.pitch', slots: { pitch } }));
  return { name: 'phrase-maker.phrase-maker', inside: { do: [...rows, NOTES] } };
}

/** The palette's ready Phrase Makers: a grid of the C major or G major scale, eight notes long. */
export const scaleTemplates: TemplateDefinition[] = [
  { name: 'c-major', palette: 'tools.tools', block: scaleGrid(C_MAJOR) },
  { name: 'g-major', palette: 'tools.tools', block: scaleGrid(G_MAJOR) },
];
