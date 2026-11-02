import { expect, test } from 'vitest';
import { makeFakeDevices, startCamera } from './start-camera';

test('a tool takes one photo, and the camera is let go at once', async () => {
  const fake = makeFakeDevices();
  const world = await startCamera(fake.devices);

  const taking = world.photo.takePhoto();
  fake.allow();

  expect(await taking).toBe('data:image/jpeg;base64,AAAA');
  expect(fake.events).toEqual(['asked', 'video closed', 'track stopped']);
});

test('a refused camera gives no photo', async () => {
  const world = await startCamera(makeFakeDevices(false).devices);

  expect(await world.photo.takePhoto()).toBeUndefined();
});

test("a tool's photo leaves the camera that Play opened alone", async () => {
  const fake = makeFakeDevices();
  const world = await startCamera(fake.devices, { b1: { name: 'camera.camera' } });
  const prepared = world.prepare(false);
  fake.allow();
  await prepared;

  const taking = world.photo.takePhoto();
  fake.allow();
  await taking;

  expect(world.camera.snapshot()).toBe('data:image/jpeg;base64,AAAA');
});
