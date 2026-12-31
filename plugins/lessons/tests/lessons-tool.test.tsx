// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import type { Project } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { readKept } from '../read-kept';
import { LEVEL_9 } from '../starters/level-9';
import { fromStarter, makeProject } from './checks-projects';
import { findEnglish, showLessons } from './show-lessons';

afterEach(() => {
  cleanup();
});

function press(name: string | RegExp): void {
  fireEvent.click(screen.getByRole('button', { name }));
}

// Lesson 9's starter with a second drum in the loop, so the lamp ticks and tocks.
function solvedLighthouse(): Project {
  const project = fromStarter(LEVEL_9);
  project.blocks.b2 = { ...project.blocks.b2, name: 'music.note', next: 'n2' };
  project.blocks.n2 = { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'd2' } };
  project.blocks.d2 = { name: 'drums.play-drum', slots: { drum: 'kick' } };
  return project;
}

test('opening a lesson over an empty workspace puts it in place of the project, without asking', () => {
  const shown = showLessons();

  press(/The Bridge of Echo Island/);

  expect(shown.opened).toHaveLength(1);
  expect(shown.opened[0]?.title).toBe('The Bridge of Echo Island');
  expect(screen.getByRole('heading', { name: 'The Bridge of Echo Island' })).toBeTruthy();
});

test('with blocks in the workspace, opening a lesson asks first, and Cancel changes nothing', () => {
  const shown = showLessons({ project: fromStarter(LEVEL_9) });

  press(/The Bridge of Echo Island/);
  press('Cancel');

  expect(shown.opened).toHaveLength(0);
});

test('a lesson whose plugins are off says which ones, changes nothing, and can turn them on', () => {
  const shown = showLessons({ isEveryPluginOn: false });

  press(/The Pulse Lighthouse/);

  expect(shown.opened).toHaveLength(0);
  expect(screen.getByRole('status').textContent).toContain('logic');
  press('Turn on');
  expect(shown.turnedOn).toContain('logic');
});

test('once its plugins are on, a lesson asks before replacing blocks, and Cancel leaves Check my work', () => {
  const shown = showLessons({ project: fromStarter(LEVEL_9), isEveryPluginOn: false });
  press(/The Pulse Lighthouse/);

  shown.bringPlugins();
  press('Cancel');

  expect(shown.opened).toHaveLength(0);
  expect(screen.getByRole('button', { name: 'Check my work' })).toBeTruthy();
});

test('Check my work on the starter alone says the lesson is not done yet', () => {
  showLessons();
  press(/The Pulse Lighthouse/);

  press('Check my work');

  expect(screen.getByRole('heading', { name: findEnglish('levels.9.notYet.title') })).toBeTruthy();
});

test('a finished lesson is kept as done, with its badge and a journal page', () => {
  const shown = showLessons({ project: makeProject({}, []) });
  press(/The Pulse Lighthouse/);
  shown.changeProject(solvedLighthouse());

  press('Check my work');

  const kept = readKept(shown.kept.at(-1));
  expect(kept.progress.lessons['9']).toEqual({ isDone: true, badges: ['beaconKeeper'] });
  expect(Object.keys(kept.journal.lessonPages)).toEqual(['9']);
  expect(screen.getByText(findEnglish('levels.9.badges.beaconKeeper.message'))).toBeTruthy();
});

test('a hidden badge is found while building, without pressing Check my work', () => {
  const shown = showLessons();
  press(/The Pulse Lighthouse/);
  const project = solvedLighthouse();
  project.blocks.b0 = { name: 'logic.start', inside: { do: 'tempo' } };
  project.blocks.tempo = { name: 'music.master-tempo', slots: { bpm: 120 }, next: 'b1' };

  shown.changeProject(project);

  expect(readKept(shown.kept.at(-1)).progress.lessons['9']?.badges).toEqual(['tempoMaster']);
});

test('a new note in the journal is kept in this browser', () => {
  const shown = showLessons();
  press('Explorer Journal');
  press('New note');
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Drums' } });

  press('Save note');

  expect(readKept(shown.kept.at(-1)).journal.notePages.map((page) => page.title)).toEqual([
    'Drums',
  ]);
});

test('a lesson that could not open says so, as the old project could not be kept', async () => {
  showLessons({ isDiskFull: true });

  press(/The Bridge of Echo Island/);

  expect(await screen.findByText(/The lesson couldn't open/)).toBeTruthy();
});

test('the main button starts the quest, and continues it at the first lesson not done', () => {
  showLessons();
  expect(screen.getByRole('button', { name: 'Start the quest' })).toBeTruthy();
  cleanup();

  showLessons({ saved: { progress: { lessons: { '1': { isDone: true, badges: [] } } } } });

  expect(screen.getByRole('button', { name: 'Continue the quest' })).toBeTruthy();
  press('Continue the quest');
  expect(screen.getByRole('heading', { name: findEnglish('levels.2.title') })).toBeTruthy();
});

const MEMORY = { id: 't1', text: 'Kick first', changed: '2026-10-01T09:00:00Z' };
const DRUMS = { id: 'n1', title: 'Drums', changed: MEMORY.changed, thoughts: [MEMORY] };

function showDrumsNote() {
  const shown = showLessons({ saved: { journal: { lessonPages: {}, notePages: [DRUMS] } } });
  press('Explorer Journal');
  press(/Drums/);
  const readNotes = () => readKept(shown.kept.at(-1)).journal.notePages;
  return { ...shown, readNotes };
}

test('an edited thought is kept with its new words', () => {
  const { readNotes } = showDrumsNote();
  press('Edit');
  fireEvent.change(screen.getByLabelText('Edit'), { target: { value: 'Snare first ' } });
  press('Save edit');
  expect(readNotes()[0]?.thoughts.map((thought) => thought.text)).toEqual(['Snare first']);
});

test('a renamed note is kept under its new title', () => {
  const { readNotes } = showDrumsNote();
  const title = screen.getByLabelText('Title');
  fireEvent.change(title, { target: { value: ' Loud drums ' } });
  fireEvent.blur(title);
  expect(readNotes().map((note) => note.title)).toEqual(['Loud drums']);
});

test('deleting a thought asks first, and Cancel keeps it', () => {
  const { kept, readNotes } = showDrumsNote();

  press('Delete');
  fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancel' }));
  expect(kept).toEqual([]);

  press('Delete');
  fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }));
  expect(readNotes()[0]?.thoughts).toEqual([]);
});

test('deleting a note asks first', () => {
  const { kept, readNotes } = showDrumsNote();

  press('More actions');
  fireEvent.click(screen.getByRole('menuitem', { name: 'Delete note' }));
  expect(kept).toEqual([]);

  const question = screen.getByRole('alertdialog', { name: 'Delete this note?' });
  fireEvent.click(within(question).getByRole('button', { name: 'Delete' }));
  expect(readNotes()).toEqual([]);
});

test('a thought being written is still there after going back, and after a reload', () => {
  const { kept } = showDrumsNote();
  fireEvent.change(screen.getByLabelText('Add another thought'), { target: { value: 'Snare' } });

  press('My Explorer Journal');
  press(/Drums/);
  expect(screen.getByLabelText('Add another thought')).toHaveProperty('value', 'Snare');

  cleanup();
  showLessons({ saved: kept.at(-1) });
  press('Explorer Journal');
  press(/Drums/);
  expect(screen.getByLabelText('Add another thought')).toHaveProperty('value', 'Snare');
});
