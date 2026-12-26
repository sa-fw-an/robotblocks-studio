import type { BlockId, EditStep, PlainValue, PluginApi } from '@rbs/plugin-api';
import type { PreviewStep } from '../sound/services';
import type { ToolsService, WrittenBlocks } from '../tools/services';
import { readSetupFrequencies } from './frequencies';
import { noteBlock, recordingBlocks } from './slide-blocks';
import type { SlideStep } from './slide-path';
import { beatSeconds, toneFor } from './slider-tones';

// Each slider is saved as a 1/8 note. A beat is a quarter note, so that is half a beat.
const SAVED_NOTE_VALUE = '1/8';
const SAVED_NOTE_BEATS = 0.5;

/** The sliders' starting frequencies, from the tool block that opened the tool; none when it opens from the tools list. */
export function readStartingFrequencies(api: PluginApi, toolBlock: BlockId | undefined): number[] {
  const tools = api.services.get<ToolsService>('tools');
  return readSetupFrequencies(tools.listSetup(api.program.read(), toolBlock));
}

/** What Play sounds: each slider's frequency in turn, as long as the 1/8 note Save as action writes. */
export function slidersPreview(api: PluginApi, frequencies: readonly number[]): PreviewStep[] {
  const seconds = beatSeconds(api, SAVED_NOTE_BEATS);
  return frequencies.map((hz) => ({
    seconds,
    notes: [{ ...toneFor(hz), length: seconds }],
    hits: [],
  }));
}

/** The edit step that writes an action holding a 1/8 note of each slider's frequency, in order. */
export function saveActionStep(
  api: PluginApi,
  frequencies: readonly number[],
  toolBlock: BlockId | undefined,
): EditStep {
  const tools = api.services.get<ToolsService>('tools');
  const word = api.text.find('actionName');
  const blocks = frequencies.map((hz) => noteBlock(hz, SAVED_NOTE_VALUE));
  const label = 'pitch-slider.steps.save';
  return tools.addActionStep(api.program.read(), { word, blocks }, label, toolBlock);
}

/** The edit step that writes the recording over the blocks made of it before, or as a new stack when those are gone. */
export function writeRecordingStep(
  api: PluginApi,
  steps: readonly SlideStep[],
  made: readonly BlockId[],
  toolBlock: BlockId | undefined,
): WrittenBlocks {
  const tools = api.services.get<ToolsService>('tools');
  const label = 'pitch-slider.steps.makeSlides';
  const blocks = recordingBlocks(steps);
  return tools.writeAgainStep(api.program.read(), { blocks, made, label, toolBlock });
}

/** The blocks made of the recording that are still there. */
export function findRecordingBlocks(api: PluginApi, made: PlainValue | undefined): BlockId[] {
  const tools = api.services.get<ToolsService>('tools');
  return tools.stillMade(api.program.read(), made);
}
