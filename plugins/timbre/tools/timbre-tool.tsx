import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  applyAndShow,
  Icon,
  ToolActions,
  ToolStatusLine,
  useRedrawOnProjectChange,
} from '@rbs/plugin-api';
import type { BlockId, EditStep, PluginApi, Project, ToolProps } from '@rbs/plugin-api';
import { findStackTops, listMouth } from '../mouth-chain';
import { fillPlugged, readDefinitions } from '../plugged-values';
import type { PreviewedTimbre } from '../preview-steps';
import { instrumentOf, readDesign } from '../read-designs';
import { addTimbreStep } from '../timbre-edits';
import { EffectsSection } from './effects-section';
import { EnvelopeSection } from './envelope-section';
import { FilterSection, PartialSection } from './list-sections';
import type { SectionProps } from './section-props';
import { SynthSection } from './synth-section';
import { usePluggedValues } from './use-plugged-values';
import { usePreviewPlayer } from './use-preview-player';
import './timbre-tool.css';

// The tool edits the timbre block that opened it; opened from the Tools list, the first one in the project.
function pickTimbre(project: Project, openedFrom: BlockId | undefined): BlockId | undefined {
  if (openedFrom !== undefined && project.blocks[openedFrom]?.name === 'timbre.timbre') {
    return openedFrom;
  }
  return findStackTops(project, 'timbre.timbre')[0];
}

// Every change the sections make goes through here, so a change also ends the "made" words.
function makeApply(api: PluginApi, clearMade: () => void) {
  return (makeStep: (project: Project) => EditStep): void => {
    api.program.apply(makeStep(api.program.read()));
    clearMade();
  };
}

function NoTimbre({ api, addTimbre }: { api: PluginApi; addTimbre: () => void }): ReactNode {
  return (
    <div className="rbs-tool-recipe">
      <ToolActions
        main={{ name: 'add', label: api.text.find('tool.addTimbre'), icon: 'plus', act: addTimbre }}
      />
      <div className="rbs-tool-recipe-body rbs-tool-empty">
        <Icon name="wave" />
        <p>{api.text.find('tool.noTimbre')}</p>
      </div>
      <ToolStatusLine words={api.text.find('tool.noInstrument')} />
    </div>
  );
}

function PlayAction({ api, timbre }: { api: PluginApi; timbre: PreviewedTimbre }): ReactNode {
  const { isPlaying, play, stop } = usePreviewPlayer(api);
  const name = isPlaying ? 'stop' : 'play';
  const act = () => {
    if (isPlaying) stop();
    else void play(timbre);
  };
  return (
    <ToolActions main={{ name: 'play', label: api.text.find(`tool.${name}`), icon: name, act }} />
  );
}

function statusWords(api: PluginApi, isMade: boolean, instrument: string): string {
  if (isMade) return api.text.find('tool.made');
  return api.text.find('tool.useIt').replace('{name}', instrument);
}

// Whether this window just made the timbre block. It lives in the whole tool, not its parts,
// so it lasts while the tool swaps to the new block.
function useAddTimbre(api: PluginApi) {
  const [isMade, setIsMade] = useState(false);
  return {
    isMade,
    addTimbre: () => {
      applyAndShow(api, addTimbreStep(api.program.read()));
      setIsMade(true);
    },
    clearMade: () => {
      setIsMade(false);
    },
  };
}

/** The Timbre tool: design an instrument by changing the blocks inside a timbre block. */
export function TimbreTool({ api, toolWindow }: ToolProps): ReactNode {
  useRedrawOnProjectChange(api);
  const { isMade, addTimbre, clearMade } = useAddTimbre(api);
  const pluggedValues = usePluggedValues(api);
  const project = api.program.read();
  const top = pickTimbre(project, toolWindow.openedFrom);
  if (top === undefined) return <NoTimbre api={api} addTimbre={addTimbre} />;
  const definitions = readDefinitions(api);
  const links = listMouth(project, top).map((link) =>
    fillPlugged(link, pluggedValues, definitions),
  );
  const design = readDesign(links.map((link) => link.block));
  const instrument = instrumentOf(project.blocks[top] ?? { name: 'timbre.timbre' });
  const props: SectionProps = {
    api,
    top,
    instrument,
    links,
    design,
    apply: makeApply(api, clearMade),
  };
  return (
    <div className="rbs-tool-recipe">
      <PlayAction api={api} timbre={{ top, instrument }} />
      <div className="rbs-tool-recipe-body timbre-columns">
        <div className="timbre-column">
          <SynthSection {...props} />
          <EnvelopeSection {...props} />
        </div>
        <div className="timbre-column">
          <EffectsSection {...props} />
          <FilterSection {...props} />
          <PartialSection {...props} />
        </div>
      </div>
      <ToolStatusLine words={statusWords(api, isMade, instrument)} />
    </div>
  );
}
