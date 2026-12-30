import { useState } from 'react';
import { showMade, useRedrawOnProjectChange } from '@rbs/plugin-api';
import type { EditStep, ToolProps } from '@rbs/plugin-api';
import { readStepChoice } from './frequencies';
import { restoreWork, workToSave } from './saved-sliders';
import type { SliderWork } from './saved-sliders';
import {
  findRecordingBlocks,
  readStartingFrequencies,
  saveActionStep,
  writeRecordingStep,
} from './slider-blocks';
import type { SlideStep } from './slide-path';

/** What the last press wrote: the sliders' action, or the recording as new blocks or over the ones there. */
export type Written = 'made' | 'slidesMade' | 'slidesUpdated';

/** The sliders and the recording, kept in the project, and what writes them as blocks. */
export function usePitchSlider({ api, toolWindow }: ToolProps) {
  // The recording's blocks may be deleted while the tool is open.
  useRedrawOnProjectChange(api);
  const { openedFrom, savedWork } = toolWindow;
  const [setup] = useState(() => readStartingFrequencies(api, openedFrom));
  const [work, setWork] = useState(() => restoreWork(savedWork, setup));
  const [stepsPerOctave, setStepsPerOctave] = useState(() => readStepChoice(toolWindow.saved));
  const [written, setWritten] = useState<Written>();
  const { frequencies, recording } = work;
  const madeBlocks = findRecordingBlocks(api, work.made);

  const change = (changed: Partial<SliderWork>, step?: EditStep) => {
    const next = { ...work, ...changed };
    setWork(next);
    setWritten(undefined);
    toolWindow.saveWork(workToSave(next), step);
    if (step !== undefined) showMade(api, step.focus);
  };
  return {
    ...{ setup, frequencies, recording, stepsPerOctave, written },
    isUpdate: madeBlocks.length > 0,
    setFrequency: (index: number, hz: number) => {
      change({ frequencies: frequencies.map((old, place) => (place === index ? hz : old)) });
    },
    // Another person may have changed the rest of the work while it recorded.
    keepRecording: (steps: SlideStep[]) => {
      change({ ...restoreWork(toolWindow.savedWork, setup), recording: steps });
    },
    chooseSteps: (steps: number) => {
      setStepsPerOctave(steps);
      toolWindow.save(steps);
    },
    saveAsAction: () => {
      change({}, saveActionStep(api, frequencies, openedFrom));
      setWritten('made');
    },
    makeSlides: () => {
      const { step, made } = writeRecordingStep(api, recording, madeBlocks, openedFrom);
      change({ made }, step);
      setWritten(madeBlocks.length > 0 ? 'slidesUpdated' : 'slidesMade');
    },
  };
}

export type PitchSlider = ReturnType<typeof usePitchSlider>;
