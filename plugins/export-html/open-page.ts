import { isList, isPlainObject } from '@rbs/plugin-api';
import type {
  AddedFile,
  OpenedFile,
  OpenerResult,
  PlainValue,
  ProjectAsset,
} from '@rbs/plugin-api';

/** Keeps a file's bytes in this browser and gives back its project entry: `api.assets.store`. */
export type StoreFile = (file: AddedFile) => Promise<ProjectAsset>;

// The page this plugin exports holds the project and its files as JSON in this element.
const PROJECT_ELEMENT = /<script type="application\/json" id="rbs-project">([\s\S]*?)<\/script>/;

// Only JSON.parse reads the text: nothing in it is ever run. A checked boundary.
function parseJson(text: string): PlainValue | undefined {
  try {
    return JSON.parse(text) as PlainValue;
  } catch {
    return undefined;
  }
}

function bytesFromBase64(text: string): Uint8Array {
  return Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));
}

// The asset store gives each file its id by its bytes, so the project's own entries find them again.
async function keepFiles(project: PlainValue, files: PlainValue, store: StoreFile): Promise<void> {
  if (!isPlainObject(project) || !isPlainObject(files) || !isList(project.assets)) return;
  for (const asset of project.assets) {
    if (!isPlainObject(asset)) continue;
    const { id, name, type } = asset;
    const base64 = typeof id === 'string' ? files[id] : undefined;
    if (typeof base64 !== 'string' || typeof name !== 'string' || typeof type !== 'string')
      continue;
    await store({ name, type, bytes: bytesFromBase64(base64) });
  }
}

/** Reads a page this plugin exported back into its project, keeping its pictures and sounds with `store`. A page without one is a problem, so another opener may read it. */
export async function openPlayerPage(file: OpenedFile, store: StoreFile): Promise<OpenerResult> {
  const elementText = PROJECT_ELEMENT.exec(new TextDecoder().decode(file.bytes))?.[1];
  const data = elementText === undefined ? undefined : parseJson(elementText);
  if (!isPlainObject(data) || !isPlainObject(data.project)) {
    return { kind: 'problem', key: 'notOurPage' };
  }
  await keepFiles(data.project, data.assets ?? {}, store);
  return { kind: 'project', text: JSON.stringify(data.project) };
}
