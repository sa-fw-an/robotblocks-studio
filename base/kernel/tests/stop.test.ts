import { expect, test } from 'vitest';
import { makePlugin, startTestPlugins } from './test-plugins';

test('plugins stop in reverse load order', async () => {
  const stopped: string[] = [];
  const stopRecorder = (name: string) => ({
    stop() {
      stopped.push(name);
    },
  });
  const catalog = [
    makePlugin('sound', { contents: stopRecorder('sound') }),
    makePlugin('mixer', { needs: ['sound'], contents: stopRecorder('mixer') }),
  ];
  const kernel = await startTestPlugins(catalog, ['mixer']);

  kernel.stopPlugins();

  expect(stopped).toEqual(['mixer', 'sound']);
});

test('a stop that throws is reported, and what the plugin added is removed anyway', async () => {
  const errors: Error[] = [];
  const contents = {
    blocks: [{ name: 'wave', palette: 'waves', shape: 'command' as const }],
    stop() {
      throw new Error('broken on purpose');
    },
  };
  const kernel = await startTestPlugins([makePlugin('sea', { contents })], ['sea'], (error) =>
    errors.push(error),
  );

  kernel.stopPlugins();

  expect(errors.map((error) => error.message)).toEqual(['sea failed to stop']);
  expect(kernel.registry.blocks.size).toBe(0);
});

test('stopping a plugin keeps what another plugin with a longer name added', async () => {
  const crashing = {
    blocks: [{ name: 'wave', palette: 'waves', shape: 'command' as const }],
    start() {
      throw new Error('broken on purpose');
    },
  };
  const catalog = [
    makePlugin('sea', { contents: crashing }),
    makePlugin('seaside', { contents: { blocks: crashing.blocks } }),
  ];

  const kernel = await startTestPlugins(catalog, ['sea', 'seaside']);

  expect([...kernel.registry.blocks.keys()]).toEqual(['seaside.wave']);
});

test('a stopped plugin has no api any more', async () => {
  const kernel = await startTestPlugins([makePlugin('sea')], ['sea']);

  kernel.stopPlugins();

  expect(() => kernel.apiFor('sea')).toThrow('sea is not on');
});
