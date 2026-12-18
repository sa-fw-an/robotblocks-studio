import { expect, test } from 'vitest';
import type { ProjectBlock } from '@rbs/plugin-api';
import contents from '../main';
import { readSetup } from '../read-setup';
import en from '../text/en.json' with { type: 'json' };
import { makeToolProject } from './projects';

// The grid a palette template opens: its blocks put in a Phrase Maker block, read as the tool reads them.
function gridOf(templateName: string) {
  const template = contents.templates?.find((found) => found.name === templateName);
  const inside: ProjectBlock[] = (template?.block.inside?.do ?? []).map((block) => ({
    name: block.name,
    slots: block.slots,
  }));
  return readSetup(makeToolProject(inside), 't1', { hasDrums: false, hasTurtle: false });
}

function rowNames(templateName: string): string[] {
  return gridOf(templateName).rows.map((row) =>
    row.kind === 'pitch' ? `${row.pitch.name}${String(row.pitch.octave)}` : row.kind,
  );
}

test('the C major template opens a grid of the C major scale, top row first, eight notes long', () => {
  expect(rowNames('c-major')).toEqual(['C5', 'B4', 'A4', 'G4', 'F4', 'E4', 'D4', 'C4']);
  expect(gridOf('c-major').columns).toHaveLength(8);
});

test('the G major template opens a grid of the G major scale, with F sharp', () => {
  expect(rowNames('g-major')).toEqual(['G5', 'F#5', 'E5', 'D5', 'C5', 'B4', 'A4', 'G4']);
});

test('each scale template has its words on the palette', () => {
  expect(en.templates).toEqual({
    'c-major': 'C major phrase maker',
    'g-major': 'G major phrase maker',
  });
});
