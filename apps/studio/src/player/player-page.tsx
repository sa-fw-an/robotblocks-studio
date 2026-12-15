import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { connectRun } from '@rbs/app';
import { baseClock } from '@rbs/engine';
import { ProjectFileError } from '@rbs/program';
import { NO_TOOL_WINDOWS, NO_USER_SETTINGS, startBase } from '../start-base';
import type { Base } from '../start-base';
import { makeEmbeddedAssets } from './embedded-assets';
import { playerCatalog } from './player-catalog';
import { makePageTimer } from './page-timer';
import { PROJECT_ELEMENT_ID, readPlayerData } from './player-file';
import type { PlayerData } from './player-file';
import { makeEnglishFindText } from './player-words';
import { PlayerView } from './PlayerView';
import words from './text/en.json';
import './player.css';

// The project in the page is data from outside the code, so its plugin list is checked here.
function readPluginNames(projectText: string): string[] {
  const data: unknown = JSON.parse(projectText);
  if (typeof data !== 'object' || data === null || !('plugins' in data)) return [];
  if (!Array.isArray(data.plugins)) return [];
  return data.plugins.flatMap((plugin: unknown) => {
    const hasName = typeof plugin === 'object' && plugin !== null && 'name' in plugin;
    return hasName && typeof plugin.name === 'string' ? [plugin.name] : [];
  });
}

function startPlayerBase({ projectText, assetFiles }: PlayerData): Promise<Base> {
  return startBase({
    catalog: playerCatalog,
    chosen: readPluginNames(projectText),
    presetSettings: {},
    ...NO_USER_SETTINGS,
    ...NO_TOOL_WINDOWS,
    clock: baseClock,
    timer: makePageTimer(),
    // The page has no announcer and no notifications, so what plugins say goes nowhere.
    announce: () => undefined,
    notify: () => undefined,
    assets: makeEmbeddedAssets(assetFiles),
    reportError: (error) => {
      window.reportError(error);
    },
  });
}

function showWords(root: HTMLElement, text: string): void {
  const paragraph = document.createElement('p');
  paragraph.textContent = text;
  root.replaceChildren(paragraph);
}

async function startPlayer(root: HTMLElement, data: PlayerData): Promise<void> {
  const base = await startPlayerBase(data);
  base.setWords(makeEnglishFindText());
  try {
    base.program.open(data.projectText);
  } catch (error) {
    if (!(error instanceof ProjectFileError)) throw error;
    showWords(root, words.cantOpen);
    return;
  }
  const run = connectRun({
    engine: base.engine,
    messages: base.kernel.messages,
    readProject: () => base.program.read(),
    findBlock: (fullName) => base.kernel.registry.blocks.get(fullName),
  });
  const title = base.program.read().title || words.untitled;
  document.title = title;
  createRoot(root).render(
    <StrictMode>
      <PlayerView base={base} run={run} title={title} />
    </StrictMode>,
  );
}

const root = document.getElementById('player');
if (root === null) throw new Error('player.html has no #player element');
const elementText = document.getElementById(PROJECT_ELEMENT_ID)?.textContent ?? '';
if (elementText.trim() === '') showWords(root, words.noProject);
else void startPlayer(root, readPlayerData(elementText));
