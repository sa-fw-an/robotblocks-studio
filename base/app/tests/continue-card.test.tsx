// @vitest-environment happy-dom
import { act, cleanup, render } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import type { ReactNode } from 'react';
import { afterEach, expect, test } from 'vitest';
import { connectProgram, makeFindText } from '../src/index';
import type { SaveState } from '../src/index';
import { ContinueCard } from '../src/start/ContinueCard';
import english from '../text/en.json' with { type: 'json' };
import { addSwim, makeProgram, messagesDelivered, startSea } from './test-base';

afterEach(() => {
  cleanup();
});

// Stands in for the window's look, which puts the theme's colours on the page in a layout effect.
function PageWithColors(props: { children: ReactNode }): ReactNode {
  useLayoutEffect(() => {
    document.documentElement.dataset.colors = 'on';
  }, []);
  return props.children;
}

function storageWith(state: SaveState) {
  return { appStorage: { onSaveState: () => () => undefined }, readSaveState: () => state };
}

test("the last project's picture is drawn once the theme's colours are on the page", async () => {
  delete document.documentElement.dataset.colors;
  const kernel = await startSea();
  const source = connectProgram(makeProgram(kernel), kernel.messages);
  await act(async () => {
    source.apply(addSwim('b1'));
    await messagesDelivered();
  });
  const blocksPicture = () => `<svg>${document.documentElement.dataset.colors ?? 'none'}</svg>`;

  const { container } = render(
    <PageWithColors>
      <ContinueCard
        project={source}
        findText={makeFindText(english, english)}
        blocksPicture={blocksPicture}
        continueProject={() => undefined}
        projectStorage={storageWith('saved')}
      />
    </PageWithColors>,
  );

  const picture = container.querySelector('img');
  expect(decodeURIComponent(picture?.getAttribute('src') ?? '')).toContain('<svg>on</svg>');
});

test('it says Not saved while the last save failed, never when it changed', async () => {
  const kernel = await startSea();
  const source = connectProgram(makeProgram(kernel), kernel.messages);
  await act(async () => {
    source.apply(addSwim('b1'));
    await messagesDelivered();
  });

  const { container } = render(
    <ContinueCard
      project={source}
      findText={makeFindText(english, english)}
      blocksPicture={() => '<svg></svg>'}
      continueProject={() => undefined}
      projectStorage={storageWith('failed')}
    />,
  );

  expect(container.textContent).toContain('Not saved');
  expect(container.textContent).not.toContain('Saved just now');
});
