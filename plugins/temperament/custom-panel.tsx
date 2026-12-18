import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { EqualDivisionForm } from './equal-division-form';
import { OctaveForm } from './octave-form';
import { StackRatioForm } from './stack-ratio-form';
import { PreviewRow } from './preview-row';
import type { ShownTemperament } from './temperament-steps';
import type { CustomEdits } from './use-custom-edits';
import type { Preview } from './use-preview';

type CustomPanelProps = {
  api: PluginApi;
  shown: ShownTemperament;
  pickedStep: number | undefined;
  edit: CustomEdits;
  preview: Preview;
  // The words over the panel, naming the temperament it changes.
  heading: string;
};

function AddAndRemoveButtons({ api, pickedStep, edit }: CustomPanelProps): ReactNode {
  const canRemove = pickedStep !== undefined && pickedStep > 0;
  return (
    <div className="rbs-tool-row">
      <button type="button" onClick={edit.addStep}>
        {api.text.find('addStep')}
      </button>
      <button
        type="button"
        disabled={!canRemove}
        onClick={() => {
          if (canRemove) edit.removeStep(pickedStep);
        }}
      >
        {api.text.find('removeStep')}
      </button>
    </div>
  );
}

/** The changes to the custom temperament or a named one: hear them first, add or remove a step, divide equally, stack a ratio, and change the octave. */
export function CustomPanel(props: CustomPanelProps): ReactNode {
  const { api, shown, edit, preview, heading } = props;
  return (
    <section className="rbs-tool-section temperament-custom">
      <h3 className="rbs-tool-heading">{heading}</h3>
      <PreviewRow api={api} preview={preview} />
      <AddAndRemoveButtons {...props} />
      <EqualDivisionForm api={api} stepCount={shown.steps.length} divide={edit.divideEqually} />
      <StackRatioForm api={api} octaveCents={shown.octave.cents} stack={edit.stackRatio} />
      <OctaveForm
        key={shown.octave.ratioText}
        api={api}
        octave={shown.octave}
        changeOctave={edit.changeOctave}
      />
    </section>
  );
}
