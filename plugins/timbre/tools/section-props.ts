import type { BlockId, EditStep, PluginApi, Project } from '@rbs/plugin-api';
import type { SynthDesign } from '../../sound/services';
import type { FilledLink } from '../plugged-values';

/** What each part of the Timbre tool gets: the timbre it edits, what it holds now, and one way to change it. */
export type SectionProps = {
  api: PluginApi;
  top: BlockId;
  // The instrument's full name, like `timbre.bell`, for the preview.
  instrument: string;
  links: FilledLink[];
  design: SynthDesign;
  // Makes one edit step from the project as it is at that moment, and applies it.
  apply(makeStep: (project: Project) => EditStep): void;
};

/** The words under a setting that a plugged block gives: the tool shows its value but can't change it. Undefined for any other setting. */
export function pluggedWords(
  api: PluginApi,
  link: FilledLink | undefined,
  slot: string,
): string | undefined {
  if (link?.pluggedSlots.includes(slot) !== true) return undefined;
  return api.text.find('tool.fromBlocks');
}
