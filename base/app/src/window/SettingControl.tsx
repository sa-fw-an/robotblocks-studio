import type { PlainValue, SettingDefinition } from '@rbs/plugin-api';
import type { ChangeEvent, ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { settingValue } from './setting-value';
import { revealTheme } from './theme-reveal';

// The design shows up to four choices as a row of buttons; more become a dropdown.
const MOST_CHOICE_BUTTONS = 4;

/** What a setting's control needs: its value, its words, and how to change it. */
export type SettingControlProps = {
  fullName: string;
  definition: SettingDefinition;
  value: PlainValue;
  label: string;
  choiceWords: (choice: string) => string;
  isDisabled: boolean;
  change: (value: PlainValue) => void;
};

type ChoiceProps = SettingControlProps & { choices: readonly string[] };

// A new theme grows as a circle from the button that chose it; the swap must happen inside the reveal.
function chooseTheme(
  event: ChangeEvent<HTMLInputElement>,
  choice: string,
  change: (value: PlainValue) => void,
) {
  const origin = event.currentTarget.closest('label') ?? event.currentTarget;
  void revealTheme(origin, choice, () => {
    flushSync(() => {
      change(choice);
    });
  });
}

function ChoiceButtons({
  fullName,
  choices,
  value,
  label,
  choiceWords,
  isDisabled,
  change,
}: ChoiceProps) {
  return (
    <fieldset className="rbs-choice-buttons" disabled={isDisabled}>
      <legend className="rbs-hidden">{label}</legend>
      {choices.map((choice) => (
        <label key={choice}>
          <input
            type="radio"
            name={fullName}
            checked={value === choice}
            onChange={(event) => {
              if (fullName === 'app.theme') chooseTheme(event, choice, change);
              else change(choice);
            }}
          />
          <span>{choiceWords(choice)}</span>
        </label>
      ))}
    </fieldset>
  );
}

// The wrapper draws the arrow, since a select can't hold one of its own (settings.css).
function ChoiceList({ choices, value, label, choiceWords, isDisabled, change }: ChoiceProps) {
  return (
    <span className="rbs-select">
      <select
        aria-label={label}
        value={typeof value === 'string' ? value : ''}
        disabled={isDisabled}
        onChange={(event) => {
          change(event.target.value);
        }}
      >
        {choices.map((choice) => (
          <option key={choice} value={choice}>
            {choiceWords(choice)}
          </option>
        ))}
      </select>
    </span>
  );
}

// A number that breaks the setting's rules, like a slow speed of 9 s, is not kept (03 §12).
function NumberField(props: SettingControlProps): ReactNode {
  const { definition, value, label, isDisabled, change } = props;
  const rules = definition.type === 'number' ? definition.rules : undefined;
  return (
    <input
      type="number"
      aria-label={label}
      defaultValue={typeof value === 'number' ? value : undefined}
      min={rules?.min}
      max={rules?.max}
      step="any"
      disabled={isDisabled}
      onChange={(event) => {
        const typed = event.target.valueAsNumber;
        if (settingValue(definition, typed) === typed) change(typed);
      }}
    />
  );
}

/** The control for one setting: a switch, a row of buttons, a dropdown, or a box to type in (09 §12). */
export function SettingControl(props: SettingControlProps): ReactNode {
  const { definition, value, label, isDisabled, change } = props;
  switch (definition.type) {
    case 'yes-no':
      return (
        <input
          type="checkbox"
          role="switch"
          aria-label={label}
          checked={value === true}
          disabled={isDisabled}
          onChange={(event) => {
            change(event.target.checked);
          }}
        />
      );
    case 'choice':
      // The design shows Language as a dropdown, however few languages there are.
      return definition.choices.length > MOST_CHOICE_BUTTONS ||
        props.fullName === 'app.language' ? (
        <ChoiceList {...props} choices={definition.choices} />
      ) : (
        <ChoiceButtons {...props} choices={definition.choices} />
      );
    case 'number':
      return <NumberField {...props} />;
    case 'text':
      return (
        <input
          type="text"
          aria-label={label}
          value={typeof value === 'string' ? value : ''}
          disabled={isDisabled}
          onChange={(event) => {
            change(event.target.value);
          }}
        />
      );
  }
}
