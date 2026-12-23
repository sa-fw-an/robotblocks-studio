import { makeCtxStandIns } from '@rbs/kernel';
import type { BlockCtx, BlockDefinition } from '@rbs/plugin-api';
import { expect, test, vi } from 'vitest';
import cameraBlock from '../blocks/camera';
import stopCameraBlock from '../blocks/stop-camera';
import videoBlock from '../blocks/video';
import type { Camera, CameraDevices } from '../camera';
import { makeFakeDevices, startCamera } from './start-camera';

const USES_CAMERA = { b1: { name: 'camera.camera' } };

// The camera blocks use only `ctx.service`, so the rest of the ctx is stand-ins.
function runWithCamera(block: BlockDefinition, camera: Camera): unknown {
  const ctx: BlockCtx = { ...makeCtxStandIns(), service: () => camera as never };
  if (block.shape === 'start' || block.run === undefined)
    throw new Error(`${block.name} has no run`);
  return block.run(ctx, {});
}

async function openCamera() {
  const fake = makeFakeDevices();
  const world = await startCamera(fake.devices, USES_CAMERA);
  const prepared = world.prepare(false);
  fake.allow();
  await prepared;
  return { ...world, events: fake.events };
}

test('Play asks for the camera when the project uses a camera block, and camera gives a picture', async () => {
  const world = await openCamera();

  expect(world.events).toEqual(['asked']);
  expect(runWithCamera(cameraBlock, world.camera)).toEqual({
    picture: 'data:image/jpeg;base64,AAAA',
  });
  expect(runWithCamera(videoBlock, world.camera)).toEqual({
    picture: 'data:image/jpeg;base64,AAAA',
  });
});

test('a closed camera gives no picture', async () => {
  const world = await startCamera(makeFakeDevices().devices);

  expect(runWithCamera(cameraBlock, world.camera)).toEqual({ picture: '' });
});

test('a project without camera blocks, or a headless run, never asks', async () => {
  const fake = makeFakeDevices();
  const world = await startCamera(fake.devices, { b1: { name: 'logic.start' } });
  await world.prepare(false);
  const headless = await startCamera(fake.devices, USES_CAMERA);
  await headless.prepare(true);

  expect(fake.events).toEqual([]);
});

test('a refused camera gives one warning and empty pictures', async () => {
  const world = await startCamera(makeFakeDevices(false).devices, USES_CAMERA);

  await world.prepare(false);

  expect(world.announced).toEqual(['camera.refused']);
  expect(runWithCamera(cameraBlock, world.camera)).toEqual({ picture: '' });
});

test('stop camera and Stop let go of the camera', async () => {
  const world = await openCamera();
  runWithCamera(stopCameraBlock, world.camera);
  expect(world.events).toEqual(['asked', 'track stopped', 'video closed']);

  const again = await openCamera();
  again.pressStop();
  expect(again.events).toEqual(['asked', 'track stopped', 'video closed']);
});

test('"stop() lets go": turning the plugin off lets go of the camera', async () => {
  const world = await openCamera();

  world.kernel.stopPlugins();

  expect(world.events).toEqual(['asked', 'track stopped', 'video closed']);
});

test('a camera allowed after Stop is let go at once', async () => {
  const fake = makeFakeDevices();
  const world = await startCamera(fake.devices, USES_CAMERA);
  const prepared = world.prepare(false);

  world.pressStop();
  fake.allow();
  await prepared;

  expect(fake.events).toEqual(['asked', 'track stopped']);
  expect(runWithCamera(cameraBlock, world.camera)).toEqual({ picture: '' });
});

test('two Plays while the user is still answering open one camera, and Stop lets go of it', async () => {
  const fake = makeFakeDevices();
  const world = await startCamera(fake.devices, USES_CAMERA);
  const first = world.prepare(false);
  const second = world.prepare(false);

  fake.allow();
  await Promise.all([first, second]);
  world.pressStop();

  expect(fake.events).toEqual(['asked', 'track stopped', 'video closed']);
});

test('a camera stopped while its video is starting is let go at once', async () => {
  let pressStop = (): void => undefined;
  const fake = makeFakeDevices(true, () => {
    pressStop();
  });
  const world = await startCamera(fake.devices, USES_CAMERA);
  pressStop = world.pressStop;
  const prepared = world.prepare(false);

  fake.allow();
  await prepared;

  expect(fake.events).toEqual(['asked', 'track stopped', 'video closed']);
  expect(runWithCamera(cameraBlock, world.camera)).toEqual({ picture: '' });
});

test('Stop then Play while the video is starting opens the camera again, and nothing says it was refused', async () => {
  const fake = makeFakeDevices();
  const slowVideos: (() => void)[] = [];
  const watch: CameraDevices['watch'] = async (stream) => {
    await new Promise<void>((resolve) => slowVideos.push(resolve));
    return fake.devices.watch(stream);
  };
  const world = await startCamera({ ...fake.devices, watch }, USES_CAMERA);
  const first = world.prepare(false);
  fake.allow();
  await vi.waitUntil(() => slowVideos.length === 1);

  world.pressStop();
  const second = world.prepare(false);
  fake.allow();
  await vi.waitUntil(() => slowVideos.length === 2);
  for (const start of slowVideos) start();
  await Promise.all([first, second]);

  expect(world.announced).toEqual([]);
  expect(runWithCamera(videoBlock, world.camera)).toEqual({
    picture: 'data:image/jpeg;base64,AAAA',
  });
});

test('a run that finishes by itself lets go of the camera', async () => {
  const world = await openCamera();

  world.kernel.messages.send('run.finished', {});
  await Promise.resolve(); // Messages arrive after the current step.

  expect(world.events).toEqual(['asked', 'track stopped', 'video closed']);
});

test('an open camera gives no picture in a headless render', async () => {
  const world = await openCamera();

  world.render.isRunning = true;

  expect(runWithCamera(cameraBlock, world.camera)).toEqual({ picture: '' });
});
