import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import languageNames from '../base/app/text/languages.json' with { type: 'json' };

const TEMPLATE_FOLDER = join(import.meta.dirname, 'plugin-template');
const PLUGINS_FOLDER = join(import.meta.dirname, '..', 'plugins');
const NAME_PLACEHOLDER = /__name__/g;
const PLUGIN_NAME = /^[a-z][a-z0-9-]*$/;
// These names are the base's own topics on `api`, so a plugin can't use them.
const BASE_TOPIC_NAMES = ['run', 'time', 'program', 'app', 'settings', 'plugins', 'network'];
// A test wants every English key in these two, so they start as English copies to translate.
const COMPLETE_LANGUAGES = ['es', 'ar'];

export function findNameProblem(name: string): string | undefined {
  if (!PLUGIN_NAME.test(name)) {
    return 'use lowercase letters, numbers and dashes, starting with a letter';
  }
  if (BASE_TOPIC_NAMES.includes(name)) return `"${name}" is taken by the base`;
  return undefined;
}

// Every language the app offers needs a words file; the others start empty and fall back to English.
function addLanguageFiles(pluginFolder: string): void {
  const textFolder = join(pluginFolder, 'text');
  const english = readFileSync(join(textFolder, 'en.json'), 'utf8');
  for (const language of Object.keys(languageNames)) {
    if (language === 'en') continue;
    const words = COMPLETE_LANGUAGES.includes(language) ? english : '{}\n';
    writeFileSync(join(textFolder, `${language}.json`), words);
  }
}

export function createPlugin(name: string, pluginsFolder: string): string {
  const pluginFolder = join(pluginsFolder, name);
  if (existsSync(pluginFolder)) throw new Error(`${pluginFolder} already exists`);

  cpSync(TEMPLATE_FOLDER, pluginFolder, { recursive: true });
  const files = readdirSync(pluginFolder, { recursive: true, withFileTypes: true });
  for (const file of files.filter((entry) => entry.isFile())) {
    const path = join(file.parentPath, file.name);
    writeFileSync(path, readFileSync(path, 'utf8').replace(NAME_PLACEHOLDER, name));
  }
  addLanguageFiles(pluginFolder);
  return pluginFolder;
}

function main(): void {
  const name = process.argv[2] ?? '';
  const problem = findNameProblem(name);
  if (problem !== undefined) {
    process.stderr.write(`Usage: pnpm new-plugin <name>. Plugin name "${name}": ${problem}\n`);
    process.exitCode = 1;
    return;
  }
  const pluginFolder = createPlugin(name, PLUGINS_FOLDER);
  execFileSync('pnpm', ['install'], { stdio: 'inherit' });
  process.stdout.write(
    `Made ${pluginFolder}. Next: fill in README.md and text/en.json, then translate text/es.json and text/ar.json.\n`,
  );
}

if (import.meta.main) main();
