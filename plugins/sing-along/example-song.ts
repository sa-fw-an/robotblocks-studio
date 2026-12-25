import { clearProjectChanges, isUntouchedProject } from '@rbs/plugin-api';
import type { EditStep, NewBlock, PluginApi, Project } from '@rbs/plugin-api';
import type { ToolsService } from '../tools/services';

type ExampleNote = { name: string; value: string };

const QUARTER = '1/4';
const HALF = '1/2';

function bar(...names: string[]): ExampleNote[] {
  // The last note of a bar with three is held.
  const last = names.length - 1;
  return names.map((name, index) => ({
    name,
    value: names.length === 3 && index === last ? HALF : QUARTER,
  }));
}

/** The tune of the example song: one note for each syllable of its words. */
export const EXAMPLE_TUNE: readonly ExampleNote[] = [
  ...bar('do', 'mi', 'sol'),
  ...bar('do', 'mi', 'sol'),
  ...bar('la', 'la', 'sol', 'fa'),
  ...bar('mi', 're', 'do'),
  ...bar('re', 'mi', 'fa'),
  ...bar('mi', 'fa', 'sol'),
  ...bar('la', 'sol', 'fa', 'mi'),
  ...bar('re', 're', 'do'),
];

function noteBlock({ name, value }: ExampleNote, syllable: string): NewBlock {
  return {
    name: 'music.note',
    slots: { value },
    inside: {
      do: [
        { name: 'music.pitch', slots: { pitch: { name, octave: 4 } } },
        { name: 'logic.print', slots: { value: syllable } },
      ],
    },
  };
}

/** The example song as one Start stack. `words` holds its syllables with spaces between, each `-` where a word goes on. */
export function exampleStack(words: string): NewBlock {
  const syllables = words.split(' ');
  const notes = EXAMPLE_TUNE.map((note, index) => noteBlock(note, syllables[index] ?? ''));
  return { name: 'logic.start', inside: { do: notes } };
}

function exampleStep(api: PluginApi, project: Project): EditStep {
  const tools = api.services.get<ToolsService>('tools');
  const stack = [exampleStack(api.text.find('example.words'))];
  const label = 'sing-along.steps.example';
  if (!isUntouchedProject(project)) return tools.addStackStep(project, stack, label);
  // A new project's first blocks would play over the song, so it takes their place.
  const step = tools.addStackStep({ ...project, stacks: [], blocks: {} }, stack, label);
  return { ...step, changes: [...clearProjectChanges(project), ...step.changes] };
}

/** Adds the example song to the project, as one undo step. */
export function addExampleSong(api: PluginApi): void {
  api.program.apply(exampleStep(api, api.program.read()));
}
