import type { BlockId, EditStep, PluginApi, Project } from '@rbs/plugin-api';
import type { SynthDesign } from '../../sound/services';
import type { ChainLink } from '../mouth-chain';

/** What each part of the Timbre tool gets: the timbre it edits, what it holds now, and one way to change it. */
export type SectionProps = {
  api: PluginApi;
  top: BlockId;
  // The instrument's full name, like `timbre.bell`, for the preview.
  instrument: string;
  links: ChainLink[];
  design: SynthDesign;
  // Makes one edit step from the project as it is at that moment, and applies it.
  apply(makeStep: (project: Project) => EditStep): void;
};
