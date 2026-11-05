import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type { PieceProps, PluginApi } from '@rbs/plugin-api';
import { readDefaultBackground } from './settings';
import { watchPointer } from './pointer-watch';
import { makeImageFinder } from './sprite-images';
import { findStage } from './stage-booking';
import { makeStagePainter } from './stage-painter';
import type { StagePainter } from './stage-painter';
import { listenToPicture } from './stage-picture';
import { findPointer } from './stage-pointer';
import { STAGE_HEIGHT, STAGE_WIDTH } from './stage-size';
import { startTimedPainting } from './timed-painting';
import type { RunClock } from './timed-painting';

const LAYER_STYLE = { position: 'absolute', inset: 0, width: '100%', height: '100%' } as const;
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

function findContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('This browser cannot draw on a canvas');
  return context;
}

// The canvases get one pixel per device pixel, so lines stay sharp on high-DPI screens.
function fitCanvases(holder: HTMLElement, canvases: HTMLCanvasElement[], painter: StagePainter) {
  const width = Math.round(holder.clientWidth * window.devicePixelRatio);
  const height = Math.round(holder.clientHeight * window.devicePixelRatio);
  for (const canvas of canvases) {
    canvas.width = width;
    canvas.height = height;
  }
  painter.resize(width, height);
}

type Canvases = { holder: HTMLElement; drawing: HTMLCanvasElement; sprites: HTMLCanvasElement };

// The run time now, from the run's clock: blocks book a little ahead of it (07 §4).
function makeRunClock(api: PluginApi): RunClock {
  return {
    isPaused: () => api.engine.status() === 'paused',
    runTimeNow: () => api.time.now() - api.time.toClockTime(0),
  };
}

// Paints the picture after each batch of changes, whenever the card changes size, and on every screen frame while a GIF moves. Gives back a stop.
function startPainting(api: PluginApi, { holder, drawing, sprites }: Canvases) {
  const stage = findStage(api);
  const painter = makeStagePainter({
    picture: stage.picture,
    drawingContext: findContext(drawing),
    spriteContext: findContext(sprites),
    findDefaultBackground: () => readDefaultBackground(api),
    findImage: makeImageFinder(stage.pictures, () => {
      painting.paintNow();
    }),
    isMotionReduced: () => window.matchMedia(REDUCED_MOTION).matches,
  });
  const painting = startTimedPainting(makeRunClock(api), painter);
  const resizeWatch = new ResizeObserver(() => {
    fitCanvases(holder, [drawing, sprites], painter);
    // A GIF already on the stage, as when the card moves, starts moving again from the run time now.
    painting.paintNow();
  });
  resizeWatch.observe(holder);
  const stopListening = listenToPicture(stage.picture, painting.paintNow);
  const stopWatching = watchPointer({
    holder,
    drawing,
    picture: stage.picture,
    pointer: findPointer(api),
  });
  return () => {
    resizeWatch.disconnect();
    stopListening();
    stopWatching();
    painting.stop();
  };
}

/** The stage piece: the drawing with the sprites on top, painted once per batch of due changes (07 §5). */
export function StageView({ api }: PieceProps): ReactNode {
  const holderRef = useRef<HTMLDivElement>(null);
  const drawingRef = useRef<HTMLCanvasElement>(null);
  const spriteRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const [holder, drawing, sprites] = [holderRef.current, drawingRef.current, spriteRef.current];
    if (holder === null || drawing === null || sprites === null) return;
    return startPainting(api, { holder, drawing, sprites });
  }, [api]);

  return (
    <div
      ref={holderRef}
      role="img"
      aria-label={api.text.find('picture')}
      style={{
        position: 'relative',
        width: '100%',
        aspectRatio: `${STAGE_WIDTH} / ${STAGE_HEIGHT}`,
      }}
    >
      <canvas ref={drawingRef} style={LAYER_STYLE} />
      <canvas ref={spriteRef} style={LAYER_STYLE} />
    </div>
  );
}
