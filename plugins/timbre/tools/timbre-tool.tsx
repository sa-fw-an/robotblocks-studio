import type { ReactNode } from 'react';
import { useRedrawOnProjectChange } from '@rbs/plugin-api';
import type { BlockId, EditStep, PluginApi, Project, ToolProps } from '@rbs/plugin-api';
import { findStackTops, listMouth } from '../mouth-chain';
import { instrumentOf, readDesign } from '../read-designs';
import { addTimbreStep } from '../timbre-edits';
import { EffectsSection } from './effects-section';
import { EnvelopeSection } from './envelope-section';
import { FilterSection, PartialSection } from './list-sections';
import { playPreview } from './play-preview';
import type { SectionProps } from './section-props';
import { SynthSection } from './synth-section';
import './timbre-tool.css';

// The tool edits the timbre block that opened it; opened from the Tools list, the first one in the project.
function pickTimbre(project: Project, openedFrom: BlockId | undefined): BlockId | undefined {
  if (openedFrom !== undefined && project.blocks[openedFrom]?.name === 'timbre.timbre') {
    return openedFrom;
  }
  return findStackTops(project, 'timbre.timbre')[0];
}

function makeApply(api: PluginApi) {
  return (makeStep: (project: Project) => EditStep): void => {
    api.program.apply(makeStep(api.program.read()));
  };
}

function NoTimbre({ api }: { api: PluginApi }): ReactNode {
  return (
    <div className="rbs-tool-stack">
      <p>{api.text.find('tool.noTimbre')}</p>
      <button
        type="button"
        onClick={() => {
          api.program.apply(addTimbreStep(api.program.read()));
        }}
      >
        {api.text.find('tool.addTimbre')}
      </button>
    </div>
  );
}

function InstrumentLine({ api, instrument }: { api: PluginApi; instrument: string }): ReactNode {
  return (
    <div className="timbre-instrument">
      <p>{api.text.find('tool.useIt').replace('{name}', instrument)}</p>
      <button
        type="button"
        onClick={() => {
          playPreview(api, instrument);
        }}
      >
        {api.text.find('tool.play')}
      </button>
    </div>
  );
}

/** The Timbre tool: design an instrument by changing the blocks inside a timbre block. */
export function TimbreTool({ api, toolWindow }: ToolProps): ReactNode {
  useRedrawOnProjectChange(api);
  const project = api.program.read();
  const top = pickTimbre(project, toolWindow.openedFrom);
  if (top === undefined) return <NoTimbre api={api} />;
  const links = listMouth(project, top);
  const design = readDesign(links.map((link) => link.block));
  const timbre = project.blocks[top] ?? { name: 'timbre.timbre' };
  const instrument = instrumentOf(timbre);
  const props: SectionProps = { api, top, instrument, links, design, apply: makeApply(api) };
  return (
    <div className="rbs-tool-stack">
      <InstrumentLine api={api} instrument={instrument} />
      <SynthSection {...props} />
      <EnvelopeSection {...props} />
      <EffectsSection {...props} />
      <FilterSection {...props} />
      <PartialSection {...props} />
    </div>
  );
}
