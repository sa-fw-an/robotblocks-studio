import { useState } from 'react';
import type { ReactNode } from 'react';
import { DialogBox, Icon } from '@rbs/plugin-api';
import type { IconName, PluginApi } from '@rbs/plugin-api';

// Each step: its words under `tutorial`, and a picture from the base's icons.
const STEPS: readonly { name: string; icon: IconName }[] = [
  { name: 'track', icon: 'bookmark' },
  { name: 'moment', icon: 'save' },
  { name: 'travel', icon: 'undo' },
  { name: 'remix', icon: 'loop' },
];

type StepProps = { api: PluginApi; step: (typeof STEPS)[number]; counter: string };

function TutorialStep({ api, step, counter }: StepProps): ReactNode {
  const find = (key: string) => api.text.find(`tutorial.${key}`);
  return (
    <div className="planet-tutorial" aria-live="polite">
      <span className="planet-tutorial-picture" aria-hidden="true">
        <Icon name={step.icon} />
      </span>
      <p className="planet-quiet">{counter}</p>
      <h3>{find(`${step.name}Title`)}</h3>
      <p>{find(`${step.name}Text`)}</p>
    </div>
  );
}

type TutorialProps = { api: PluginApi; close: () => void };

/** How it works: four short steps, from Track my project to Remix, one at a time with Back and Next. */
export function TutorialDialog({ api, close }: TutorialProps): ReactNode {
  const [index, setIndex] = useState(0);
  const find = (key: string) => api.text.find(`tutorial.${key}`);
  const step = STEPS[index];
  const isLast = index === STEPS.length - 1;
  const counter = find('step')
    .replace('{number}', String(index + 1))
    .replace('{count}', String(STEPS.length));
  const back =
    index === 0
      ? undefined
      : {
          words: find('previous'),
          press: () => {
            setIndex(index - 1);
          },
        };
  return (
    <DialogBox
      role="dialog"
      title={find('title')}
      confirm={{
        words: find(isLast ? 'done' : 'next'),
        press: () => {
          if (isLast) close();
          else setIndex(index + 1);
        },
      }}
      cancel={{ words: find('close'), press: close }}
      other={back}
    >
      {step !== undefined && <TutorialStep api={api} step={step} counter={counter} />}
    </DialogBox>
  );
}
