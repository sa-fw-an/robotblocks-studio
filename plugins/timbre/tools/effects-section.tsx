import { useState } from 'react';
import type { ReactNode } from 'react';
import type { PlainValue } from '@rbs/plugin-api';
import { EFFECTS, VIBRATO_RATES } from '../effect-parts';
import type { TimbreEffect } from '../effect-parts';
import { readSlot } from '../read-designs';
import { addBlockStep, setSettingStep } from '../timbre-edits';
import { RemoveButton } from './list-sections';
import { playPreview } from './play-preview';
import type { SectionProps } from './section-props';
import { SettingChoice, SettingSlider } from './setting-slider';

// Each change plays the preview at once, as v3's Effects tab plays G4 after every slider move.
function makeSetter(props: SectionProps, effect: TimbreEffect, slot: string) {
  return (value: PlainValue): void => {
    const setting = { block: effect.block, slot, value };
    props.apply((project) => setSettingStep(project, props.top, setting));
    playPreview(props.api, props.instrument);
  };
}

function EffectSettings({ props, effect }: { props: SectionProps; effect: TimbreEffect }) {
  const word = (key: string) => props.api.text.find(key);
  const link = props.links.findLast((each) => each.block.name === effect.block);
  const block = link?.block ?? { name: effect.block };
  const rates = VIBRATO_RATES.map((rate) => ({ value: rate, word: rate }));
  return (
    <>
      {effect.settings.map((setting) => (
        <SettingSlider
          key={setting.slot}
          label={word(`tool.effectSettings.${setting.slot}`)}
          value={Number(readSlot(block, setting.slot))}
          min={setting.min}
          max={setting.max}
          step={setting.step}
          onCommit={makeSetter(props, effect, setting.slot)}
        />
      ))}
      {effect.kind === 'vibrato' && (
        <SettingChoice
          label={word('tool.effectSettings.rate')}
          value={String(readSlot(block, 'rate'))}
          choices={rates}
          onCommit={makeSetter(props, effect, 'rate')}
        />
      )}
      {link !== undefined && <RemoveButton props={props} id={link.id} />}
    </>
  );
}

/** The effects every note of the timbre plays through, as v3's Effects tab: pick one to add it, then set it. */
export function EffectsSection(props: SectionProps): ReactNode {
  const { api, links, top } = props;
  const [picked, setPicked] = useState<string | undefined>(undefined);
  const hasEffect = (effect: TimbreEffect) =>
    links.some((link) => link.block.name === effect.block);
  const shown = EFFECTS.find((effect) => effect.kind === picked) ?? EFFECTS.find(hasEffect);
  return (
    <fieldset className="timbre-section rbs-tool-box">
      <legend>{api.text.find('tool.effects')}</legend>
      <div className="timbre-kinds">
        {EFFECTS.map((effect) => (
          <label key={effect.kind} className="timbre-kind">
            <input
              type="radio"
              name={`timbre-effect-${top}`}
              checked={shown === effect}
              onChange={() => {
                setPicked(effect.kind);
                if (hasEffect(effect)) return;
                props.apply((project) => addBlockStep(project, top, effect.block));
              }}
            />
            {api.text.find(`tool.effectKinds.${effect.kind}`)}
          </label>
        ))}
      </div>
      {shown === undefined ? (
        <p className="timbre-hint">{api.text.find('tool.pickEffect')}</p>
      ) : (
        <EffectSettings props={props} effect={shown} />
      )}
    </fieldset>
  );
}
