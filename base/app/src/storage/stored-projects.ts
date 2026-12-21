import { ProjectFileError, readProjectFile } from '@rbs/program';
import type { Project } from '@rbs/plugin-api';
import type { Database } from './database';
import { fileNameFor, makeSaveFile, newProjectId } from './project-files';
import { assetsOf, projectWrites, readProjectText, summaryOf, withField } from './project-store';

async function storedText(database: Database, id: string): Promise<string> {
  const text = await readProjectText(database, id);
  if (text === undefined) throw new Error(`Project ${id} is not stored`);
  return text;
}

/** A stored project as a save file named after its title, made without opening it. */
export async function storedProjectFile(
  database: Database,
  id: string,
  untitled: string,
): Promise<{ fileName: string; bytes: Uint8Array }> {
  const text = await storedText(database, id);
  const bytes = await makeSaveFile(database, text, assetsOf(text));
  return { fileName: fileNameFor(summaryOf(text)?.title ?? '', untitled, 'rbs'), bytes };
}

/** Stores a copy of a stored project under a new id and title. Its files are kept by hash, so the copy shares them. */
export async function duplicateStoredProject(
  database: Database,
  id: string,
  title: string,
): Promise<void> {
  const text = await storedText(database, id);
  const withId = withField(text, 'id', newProjectId());
  const withTitle = withField(withId, 'title', title);
  await database.write(projectWrites(withField(withTitle, 'modified', new Date().toISOString())));
}

/** A stored project read without opening it, or undefined if it can't be read, like one saved by a newer app. */
export async function readStoredProject(
  database: Database,
  id: string,
): Promise<Project | undefined> {
  const text = await readProjectText(database, id);
  if (text === undefined) return undefined;
  try {
    return readProjectFile(text).project;
  } catch (error) {
    if (error instanceof ProjectFileError) return undefined;
    throw error;
  }
}
