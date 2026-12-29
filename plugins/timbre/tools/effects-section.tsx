import { useState } from 'react';
import type { ReactNode } from 'react';
import { ToolChoices } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { EFFECTS, effectStarts, VIBRATO_RATES } from '../effect-parts';
import type { TimbreEffect } from '../effect-parts';
import { readSlot } from '../read-designs';
import { addBlockStep, setSettingStep } from '../timbre-edits';
import { RemoveButton } from './list-sections';
import { pluggedWords } from './section-props';
import type { SectionProps } from './section-props';
import { SettingChoice, SettingSlider } from './setting-slider';
import { playSol } from './use-preview-player';

// Each change plays a sol at once, so every slider move is heard.
function makeSetter(props: SectionProps, effect: TimbreEffect, slot: string) {
  return (value: PlainValue): void => {
    const setting = { block: effect.block, slot, value };
    props.apply((project) => setSettingStep(project, props.top, setting));
    playSol(props.api, props.instrument);
  };
}

function EffectSettings({ props, effect }: { props: SectionProps; effect: TimbreEffect }) {
  const word = (key: string) => props.api.text.find(key);
  const link = props.links.findLast((each) => each.block.name === effect.block);
  const block = link?.block ?? { name: effect.block, slots: effectStarts(effect.block) };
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
          pluggedWords={pluggedWords(props.api, link, setting.slot)}
          onCommit={makeSetter(props, effect, setting.slot)}
        />
      ))}
      {effect.kind === 'vibrato' && (
        <SettingChoice
          label={word('tool.effectSettings.rate')}
          value={String(readSlot(block, 'rate'))}
          choices={rates}
          pluggedWords={pluggedWords(props.api, link, 'rate')}
          onCommit={makeSetter(props, effect, 'rate')}
        />
      )}
      {link !== undefined && <RemoveButton props={props} id={link.id} />}
    </>
  );
}

/** The effects every note of the timbre plays through: pick one to add it, then set it. */
export function EffectsSection(props: SectionProps): ReactNode {
  const { api, links, top } = props;
  const [picked, setPicked] = useState<string | undefined>(undefined);
  const hasEffect = (effect: TimbreEffect) =>
    links.some((link) => link.block.name === effect.block);
  const shown = EFFECTS.find((effect) => effect.kind === picked) ?? EFFECTS.find(hasEffect);
  const title = api.text.find('tool.effects');
  const pick = (kind: string) => {
    const effect = EFFECTS.find((each) => each.kind === kind);
    if (effect === undefined) return;
    setPicked(kind);
    if (hasEffect(effect)) return;
    props.apply((project) => addBlockStep(project, top, effect.block));
  };
  return (
    <section role="group" aria-label={title} className="rbs-tool-card">
      <h3 className="rbs-tool-heading">{title}</h3>
      <ToolChoices
        label={title}
        choices={EFFECTS.map(({ kind }) => ({
          value: kind,
          label: api.text.find(`tool.effectKinds.${kind}`),
        }))}
        chosen={shown?.kind ?? ''}
        onChoose={pick}
      />
      {shown === undefined ? (
        <p className="timbre-hint">{api.text.find('tool.pickEffect')}</p>
      ) : (
        <EffectSettings props={props} effect={shown} />
      )}
    </section>
  );
}
