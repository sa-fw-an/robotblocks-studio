import { expect, test } from 'vitest';
import { EXAMPLE_TUNE, exampleStack } from '../example-song';
import arabic from '../text/ar.json' with { type: 'json' };
import english from '../text/en.json' with { type: 'json' };
import spanish from '../text/es.json' with { type: 'json' };

test.each([
  ['English', english],
  ['Spanish', spanish],
  ['Arabic', arabic],
])('the example song has a note for each syllable in %s', (_language, text) => {
  expect(text.example.words.split(' ')).toHaveLength(EXAMPLE_TUNE.length);
});

test('each note of the example holds its pitch, then a print block with its syllable', () => {
  const notes = exampleStack(english.example.words).inside?.do ?? [];

  expect(notes).toHaveLength(EXAMPLE_TUNE.length);
  expect(notes[0]?.inside?.do).toEqual([
    { name: 'music.pitch', slots: { pitch: { name: 'do', octave: 4 } } },
    { name: 'logic.print', slots: { value: 'Sing' } },
  ]);
});
