import { expect, test } from 'vitest';
import { makeFakeDevices, startCamera } from './start-camera';

async function startLive() {
  const fake = makeFakeDevices();
  const world = await startCamera(fake.devices);
  const starting = world.stream.start();
  fake.allow();
  const video = await starting;
  return { ...world, fake, video };
}

test('a tool starts live video: it is asking, then live', async () => {
  const fake = makeFakeDevices();
  const world = await startCamera(fake.devices);

  const starting = world.stream.start();
  expect(world.stream.state()).toBe('asking');
  fake.allow();

  expect(await starting).toBeDefined();
  expect(world.stream.state()).toBe('live');
});

test('a refused camera gives no live video and says refused', async () => {
  const world = await startCamera(makeFakeDevices(false).devices);

  expect(await world.stream.start()).toBeUndefined();
  expect(world.stream.state()).toBe('refused');
});

test('stop lets go of every track, and the state is off', async () => {
  const world = await startLive();

  world.stream.stop();

  expect(world.fake.events).toEqual(['asked', 'track stopped']);
  expect(world.stream.state()).toBe('off');
});

test('a second start while live gives the same video and asks no more', async () => {
  const world = await startLive();

  expect(await world.stream.start()).toBe(world.video);
  expect(world.fake.events).toEqual(['asked']);
});

test('a camera allowed after stop is let go at once', async () => {
  const fake = makeFakeDevices();
  const world = await startCamera(fake.devices);
  const starting = world.stream.start();

  world.stream.stop();
  fake.allow();

  expect(await starting).toBeUndefined();
  expect(fake.events).toEqual(['asked', 'track stopped']);
  expect(world.stream.state()).toBe('off');
});

test('each change of state is told to the listeners, until they stop listening', async () => {
  const fake = makeFakeDevices();
  const world = await startCamera(fake.devices);
  const seen: string[] = [];
  const stopListening = world.stream.listen(() => seen.push(world.stream.state()));

  const starting = world.stream.start();
  fake.allow();
  await starting;
  stopListening();
  world.stream.stop();

  expect(seen).toEqual(['asking', 'live']);
});

test('turning the plugin off lets go of the live video', async () => {
  const world = await startLive();

  world.kernel.stopPlugins();

  expect(world.fake.events).toEqual(['asked', 'track stopped']);
});

test('live video leaves the camera that Play opened alone', async () => {
  const fake = makeFakeDevices();
  const world = await startCamera(fake.devices, { b1: { name: 'camera.camera' } });
  const prepared = world.prepare(false);
  fake.allow();
  await prepared;
  const starting = world.stream.start();
  fake.allow();
  await starting;

  world.stream.stop();

  expect(world.camera.snapshot()).toBe('data:image/jpeg;base64,AAAA');
});
