import type { HeadlessRender, PluginApi, Project, RenderOptions } from '@rbs/plugin-api';
import type { ScoreService, SungNote } from '../score/services';
import { startThread } from './sung-run';
import type { SungThread } from './sung-run';

/** The notes a project will play, thread by thread, read before it plays them. `hasWords` when any note of the project has words, also one that plays only by chance. `isCut` when it plays on after them. */
export type SongAhead = { threads: SungThread[]; hasWords: boolean; isCut: boolean };

/** An empty song: no words, and nothing left out. */
export const NO_SONG: SongAhead = { threads: [], hasWords: false, isCut: false };

// Most songs end inside the first render. A longer one, or a `forever`, is rendered again, longer each time.
const FIRST_SECONDS = 120;
const TIMES_LONGER = 4;
// Half an hour and a little more: nothing later than this is read ahead.
const MOST_SECONDS = 1920;
// A program that takes this long to render is not rendered longer, so the page never hangs.
const SLOW_RENDER_MILLISECONDS = 400;
// Runs with different seeds: where they part, the program chose at random. More of them miss fewer choices.
const FIRST_SEED = 1;
const OTHER_SEEDS = [2, 3, 4, 5, 6, 7];
// Past this long, the seeds tried so far are enough.
const MOST_SEEDS_MILLISECONDS = 400;

async function renderSong(
  api: PluginApi,
  project: Project,
  options: RenderOptions,
): Promise<HeadlessRender> {
  let maxTime = FIRST_SECONDS;
  for (;;) {
    const renderStart = performance.now();
    const render = await api.engine.renderHeadless(project, { ...options, maxTime });
    const isSlow = performance.now() - renderStart > SLOW_RENDER_MILLISECONDS;
    if (render.endReason !== 'timeLimit' || isSlow || maxTime >= MOST_SECONDS) return render;
    maxTime *= TIMES_LONGER;
  }
}

function readThreads(api: PluginApi, project: Project, render: HeadlessRender): SungThread[] {
  const readNote = api.services.get<ScoreService>('score').readSungNotes(() => project);
  const threads: SungThread[] = [];
  const notes: SungNote[][] = [];
  for (const message of render.messages) {
    if (message.name === 'run.threadStarted') {
      threads.push(startThread(threads, message));
      notes.push([]);
    }
    const note = readNote(message);
    if (note !== undefined) notes[note.thread - 1]?.push(note);
  }
  return threads.map((thread, index) => ({ ...thread, notes: notes[index] ?? [] }));
}

/** Whether two notes are the same one of the program, whenever each plays. */
export function isSameNote(first: SungNote, second: SungNote | undefined): boolean {
  return (
    first.block === second?.block &&
    first.isRest === second.isRest &&
    first.lyrics.length === second.lyrics.length &&
    first.lyrics.every((lyric, index) => lyric.text === second.lyrics[index]?.text)
  );
}

/** The notes of a thread up to where another run of it played something else. */
export function sharedStart(
  notes: readonly SungNote[],
  others: readonly SungNote[],
): readonly SungNote[] {
  const parting = notes.findIndex((note, index) => !isSameNote(note, others[index]));
  return parting === -1 ? notes : notes.slice(0, parting);
}

// The threads up to where another run of the project sang something else.
async function sharedWithSeed(
  api: PluginApi,
  project: Project,
  threads: SungThread[],
  seed: number,
): Promise<SungThread[]> {
  const others = readThreads(api, project, await renderSong(api, project, { seed }));
  return threads.map((thread) => {
    const same = others.find(({ key }) => key === thread.key);
    return { ...thread, notes: sharedStart(thread.notes, same?.notes ?? []) };
  });
}

async function readSong(api: PluginApi, project: Project): Promise<SongAhead> {
  if (!api.services.get<ScoreService>('score').hasLyrics(project)) return NO_SONG;
  // A project with a seed of its own plays the same every time.
  const hasOwnSeed = typeof project.settings.app?.seed === 'number';
  const readStart = performance.now();
  const render = await renderSong(api, project, hasOwnSeed ? {} : { seed: FIRST_SEED });
  let threads = readThreads(api, project, render);
  const isCut = render.endReason === 'timeLimit' || render.endReason === 'blockLimit';
  if (hasOwnSeed) return { threads, hasWords: true, isCut };
  for (const seed of OTHER_SEEDS) {
    threads = await sharedWithSeed(api, project, threads, seed);
    if (performance.now() - readStart > MOST_SEEDS_MILLISECONDS) break;
  }
  return { threads, hasWords: true, isCut };
}

// Each edit makes a new project, so a window opened again mid-song has its words at once, with no render to hold up the sound.
const songs = new WeakMap<Project, Promise<SongAhead>>();

/** Reads the words a project will sing, by playing it with no sound. Only what every run of it sings is kept. */
export function readSongAhead(api: PluginApi, project: Project): Promise<SongAhead> {
  const known = songs.get(project);
  if (known !== undefined) return known;
  const song = readSong(api, project);
  songs.set(project, song);
  return song;
}
