import { Dropdown } from '@rbs/plugin-api';
import type { DropdownOption, PlainValue, SettingDefinition } from '@rbs/plugin-api';
import type { ChangeEvent, ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { DraftBox } from './DraftBox';
import { settingValue } from './setting-value';
import { revealTheme } from './theme-reveal';

// Up to four choices show as a row of buttons; more become a dropdown.
const MOST_CHOICE_BUTTONS = 4;

/** What a setting's control needs: its value, its words, and how to change it. */
export type SettingControlProps = {
  fullName: string;
  definition: SettingDefinition;
  value: PlainValue;
  label: string;
  choiceWords: (choice: string) => string;
  // The values a text setting offers in a dropdown, when its plugin gives them.
  valueOptions: readonly DropdownOption[] | undefined;
  // A project text's box keeps what is typed once, so each value is one undo step.
  isProject: boolean;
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

function ChoiceButtons({ fullName, choices, value, label, choiceWords, change }: ChoiceProps) {
  return (
    <fieldset className="rbs-choice-buttons">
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

function ChoiceList({ choices, value, label, choiceWords, change }: ChoiceProps) {
  return (
    <Dropdown
      label={label}
      options={choices.map((choice) => ({ value: choice, label: choiceWords(choice) }))}
      value={typeof value === 'string' ? value : ''}
      onChange={change}
    />
  );
}

function isAllowedNumber(definition: SettingDefinition, typed: number): boolean {
  return settingValue(definition, typed) === typed;
}

// A number that breaks the setting's rules, like a slow speed of 9 s, is not kept, and its box says so.
function NumberField({ definition, value, label, change }: SettingControlProps): ReactNode {
  return (
    <DraftBox
      type="number"
      label={label}
      kept={typeof value === 'number' ? String(value) : ''}
      isAllowed={(typed) => typed !== '' && isAllowedNumber(definition, Number(typed))}
      keep={(typed) => {
        change(Number(typed));
      }}
    />
  );
}

// A value stored by another plugin, like a sound that isn't in the list, still shows as itself.
function withValue(options: readonly DropdownOption[], value: string): readonly DropdownOption[] {
  if (options.some((option) => option.value === value)) return options;
  return [...options, { value, label: value }];
}

type TextProps = SettingControlProps & {
  definition: Extract<SettingDefinition, { type: 'text' }>;
};

// A text with values to pick from is a dropdown; a project text is kept once it is typed; a user's text as typed.
function TextField(props: TextProps): ReactNode {
  const { definition, value, label, change } = props;
  const text = typeof value === 'string' ? value : '';
  if (props.valueOptions !== undefined) {
    return (
      <Dropdown
        label={label}
        options={withValue(props.valueOptions, text)}
        value={text}
        onChange={change}
      />
    );
  }
  if (props.isProject) {
    return (
      <DraftBox
        type="text"
        label={label}
        kept={text}
        isAllowed={(typed) => definition.isReadable?.(typed) ?? true}
        keep={change}
      />
    );
  }
  return (
    <input
      type="text"
      aria-label={label}
      value={text}
      onChange={(event) => {
        change(event.target.value);
      }}
    />
  );
}

/** The control for one setting: a switch, a row of buttons, a dropdown, or a box to type in. */
export function SettingControl(props: SettingControlProps): ReactNode {
  const { definition, value, label, change } = props;
  switch (definition.type) {
    case 'yes-no':
      return (
        <input
          type="checkbox"
          role="switch"
          aria-label={label}
          checked={value === true}
          onChange={(event) => {
            change(event.target.checked);
          }}
        />
      );
    case 'choice':
      // Language is a dropdown, however few languages there are.
      return definition.choices.length > MOST_CHOICE_BUTTONS ||
        props.fullName === 'app.language' ? (
        <ChoiceList {...props} choices={definition.choices} />
      ) : (
        <ChoiceButtons {...props} choices={definition.choices} />
      );
    case 'number':
      return <NumberField {...props} />;
    case 'text':
      return <TextField {...props} definition={definition} />;
  }
}
