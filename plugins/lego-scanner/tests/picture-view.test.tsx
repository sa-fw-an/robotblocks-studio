// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { Picture } from '../scan-picture';
import { fakeLiveCamera } from './fake-live-camera';
import { showScanner } from './show-scanner';

const LIVE_SCAN_MILLISECONDS = 500;
const CAPTURED = 'data:image/jpeg;base64,BBBB';

// A frame of 16 by 8 cells, two pixels each, of green base plate with one red brick at the bottom left: do 4, column 1.
function brickFrame(): Picture {
  const width = 32;
  const height = 16;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const isBrick = x < 2 && y >= height - 2;
      data.set(isBrick ? [200, 30, 30, 255] : [40, 150, 60, 255], (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

// The browser draws video frames on a canvas, which happy-dom can't, so the frame reading is stood in for.
vi.mock('../read-picture', () => ({
  readFileAsUrl: () => Promise.resolve(''),
  readPicture: () => Promise.resolve(brickFrame()),
  readVideoFrame: () => brickFrame(),
  videoFrameUrl: () => CAPTURED,
}));

// Drawing a PNG needs a real canvas, so the download is stood in for; drawScan has its own tests.
const { downloadScan } = vi.hoisted(() => ({
  downloadScan: vi.fn((drawing: unknown, element: Element, fileName: string) =>
    Promise.resolve([drawing, element, fileName]),
  ),
}));
vi.mock('../scan-image', () => ({ downloadScan }));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function cellState(name: string): string | null {
  return screen
    .getByRole('button', { name: new RegExp(`^${name}, `) })
    .getAttribute('aria-pressed');
}

async function goLive() {
  vi.useFakeTimers();
  const camera = fakeLiveCamera();
  const record = await showScanner(camera.service);
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Live camera' }));
    await Promise.resolve();
  });
  return { ...record, camera };
}

async function chooseFile() {
  const picker = screen.getByLabelText('Choose a picture', { selector: 'input' });
  await act(async () => {
    fireEvent.change(picker, { target: { files: [new File([''], 'bricks.png')] } });
    await Promise.resolve();
  });
}

test('Live camera shows the live picture, and the grid reads a new frame every half second', async () => {
  await goLive();
  expect(screen.getByLabelText("The camera's live picture").tagName).toBe('VIDEO');
  expect(cellState('do 4, column 1')).toBe('false');

  act(() => {
    vi.advanceTimersByTime(LIVE_SCAN_MILLISECONDS);
  });

  expect(cellState('do 4, column 1')).toBe('true');
  expect(cellState('re 4, column 1')).toBe('false');
});

test('the eye dropper makes a cell’s colour the background, and the next live frames keep it', async () => {
  await goLive();
  act(() => {
    vi.advanceTimersByTime(LIVE_SCAN_MILLISECONDS);
  });

  fireEvent.click(screen.getByRole('button', { name: 'Pick the background' }));
  fireEvent.click(screen.getByRole('button', { name: /^do 4, column 1, / }));
  act(() => {
    vi.advanceTimersByTime(LIVE_SCAN_MILLISECONDS);
  });

  expect(cellState('do 4, column 1')).toBe('false');
  expect(cellState('re 4, column 1')).toBe('true');
});

test('Capture keeps the frame as the picture, lets go of the camera and says so', async () => {
  const world = await goLive();

  fireEvent.click(screen.getByRole('button', { name: 'Capture' }));

  expect(screen.getByRole('img', { name: 'The scanned picture' }).getAttribute('src')).toBe(
    CAPTURED,
  );
  expect(screen.queryByLabelText("The camera's live picture")).toBeNull();
  expect(cellState('do 4, column 1')).toBe('true');
  expect(world.camera.events).toEqual(['start', 'stop']);
  expect(screen.getByRole('status').textContent).toBe('Picture captured. Click a cell to fix it.');
});

test('Capture before the video has a picture keeps the camera live', async () => {
  const world = await goLive();
  Object.defineProperty(screen.getByLabelText("The camera's live picture"), 'videoWidth', {
    value: 0,
  });

  fireEvent.click(screen.getByRole('button', { name: 'Capture' }));

  expect(world.camera.events).toEqual(['start']);
  expect(screen.getByLabelText("The camera's live picture")).toBeDefined();
});

test('choosing a file while the browser still asks never says the camera was refused', async () => {
  const camera = fakeLiveCamera();
  let answer = (): void => undefined;
  const start = () =>
    new Promise<undefined>((resolve) => {
      answer = () => {
        resolve(undefined);
      };
    });
  await showScanner({ ...camera.service, start });
  fireEvent.click(screen.getByRole('button', { name: 'Live camera' }));
  await chooseFile();
  const said = screen.getByRole('status').textContent;

  await act(async () => {
    answer();
    await Promise.resolve();
  });

  expect(screen.getByRole('status').textContent).toBe(said);
});

test('closing the tool lets go of the live camera', async () => {
  const world = await goLive();

  world.close();

  expect(world.camera.events).toEqual(['start', 'stop']);
});

test('a refused camera says so, and nothing goes live', async () => {
  const camera = fakeLiveCamera(false);
  const record = await showScanner(camera.service);

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Live camera' }));
    await Promise.resolve();
  });

  expect(screen.getByRole('status').textContent).toBe(
    'No photo: the camera was not allowed, or there is no camera.',
  );
  // The status line is read out by itself, so the words are not announced a second time.
  expect(record.announced).toEqual([]);
  expect(screen.queryByLabelText("The camera's live picture")).toBeNull();
});

test('a camera turned off elsewhere, like its plugin, takes the live picture away', async () => {
  const world = await goLive();

  act(world.camera.turnOff);

  expect(screen.queryByLabelText("The camera's live picture")).toBeNull();
  expect(screen.getByRole('button', { name: 'Live camera' })).toBeDefined();
});

test("choosing a file takes the live camera's place", async () => {
  const world = await goLive();

  await chooseFile();

  expect(world.camera.events).toEqual(['start', 'stop']);
});

test('zoom in makes the picture 10% bigger and shows the zoom in percent', async () => {
  await showScanner();
  await chooseFile();

  fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));

  expect(screen.getByText('110%')).toBeDefined();
  const picture = screen.getByRole('img', { name: 'The scanned picture' });
  expect(picture.style.transform).toBe('scale(1.1)');
});

test('zoomed out, the grid reads what the board shows: the brick at the edge is off the picture', async () => {
  await showScanner();
  await chooseFile();
  expect(cellState('do 4, column 1')).toBe('true');

  fireEvent.change(screen.getByRole('slider', { name: 'Zoom' }), { target: { value: '50' } });

  expect(screen.getByText('50%')).toBeDefined();
  expect(cellState('do 4, column 1')).toBe('false');
});

test('Save as .png file in the ⋯ menu draws the grid with its row names, and says so', async () => {
  await showScanner();
  fireEvent.click(screen.getByRole('button', { name: /^mi 4, column 2, / }));

  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  await act(async () => {
    fireEvent.click(screen.getByRole('menuitem', { name: 'Save as .png file' }));
    await Promise.resolve();
  });

  const [drawing, , fileName] = downloadScan.mock.calls[0] ?? [];
  expect(drawing).toMatchObject({
    rowNames: ['do 5', 'ti 4', 'la 4', 'sol 4', 'fa 4', 'mi 4', 're 4', 'do 4'],
  });
  expect(fileName).toBe('bricks.png');
  expect(screen.getByRole('status').textContent).toBe('The grid is saved as a PNG picture.');
});
