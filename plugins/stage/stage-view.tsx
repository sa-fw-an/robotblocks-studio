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

const LAYER_STYLE = { position: 'absolute', inset: 0, width: '100%', height: '100%' } as const;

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

// Paints the picture after each batch of changes and whenever the card changes size. Gives back a stop.
function startPainting(api: PluginApi, { holder, drawing, sprites }: Canvases) {
  const picture = findStage(api).picture;
  const painter = makeStagePainter({
    picture,
    drawingContext: findContext(drawing),
    spriteContext: findContext(sprites),
    findDefaultBackground: () => readDefaultBackground(api),
    findImage: makeImageFinder(() => {
      painter.paint();
    }),
  });
  const resizeWatch = new ResizeObserver(() => {
    fitCanvases(holder, [drawing, sprites], painter);
  });
  resizeWatch.observe(holder);
  const stopListening = listenToPicture(picture, () => {
    painter.paint();
  });
  const stopWatching = watchPointer({ holder, drawing, picture, pointer: findPointer(api) });
  return () => {
    resizeWatch.disconnect();
    stopListening();
    stopWatching();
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
