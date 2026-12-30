// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import english from '../text/en.json' with { type: 'json' };
import { makeFindText } from '../src/index';
import { ExampleCards } from '../src/window/ExampleCards';

afterEach(cleanup);

test('an example whose picture can not load shows the plain examples icon', () => {
  const example = {
    title: 'Swim',
    group: 'songs' as const,
    isStarter: false,
    picture: '/pictures/swim.webp',
    hasMissingBlocks: false,
    read: () => Promise.resolve(''),
    readAssetFile: () => Promise.resolve(undefined),
  };
  const { container } = render(
    <ExampleCards
      title={english.window.examples.title}
      examples={[example]}
      findText={makeFindText({}, english)}
      isAsked={false}
      openingTitle={undefined}
      open={() => undefined}
    />,
  );

  fireEvent.error(container.querySelector('img') ?? container);

  expect(container.querySelector('img')).toBeNull();
  expect(container.querySelector('.rbs-icon-examples')).not.toBeNull();
});
