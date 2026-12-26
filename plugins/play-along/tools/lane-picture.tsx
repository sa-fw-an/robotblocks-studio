import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { laneView, secondsSeen } from '../lane';
import type { Piano } from '../piano';
import { countShown, pause, tick } from '../player';
import type { Player } from '../player';
import { drawLane } from './draw-lane';
import type { LaneLook } from './draw-lane';
import { readLaneLook } from './lane-look';
import { showNextNote } from './show-next-note';

type LaneProps = {
  player: Player;
  piano: Piano;
  nameOf: (key: number) => string;
  // The box that scrolls sideways when the piano is wider than the window.
  scroller: RefObject<HTMLDivElement | null>;
};

// Matches the canvas's own pixels to the screen's, so lines and names stay sharp.
function fitCanvas(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  const scale = window.devicePixelRatio;
  const [width, height] = [canvas.clientWidth * scale, canvas.clientHeight * scale].map(Math.round);
  if (width === undefined || height === undefined) return null;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const pen = canvas.getContext('2d');
  pen?.setTransform(scale, 0, 0, scale, 0, 0);
  return pen;
}

function drawPlayer(canvas: HTMLCanvasElement, look: LaneLook, props: LaneProps, seconds: number) {
  const { player, piano, nameOf, scroller } = props;
  const pen = fitCanvas(canvas);
  const box = scroller.current;
  if (pen === null || box === null || canvas.clientHeight === 0) return;
  const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { song, results } = player.practice;
  drawLane(pen, {
    ...{ look, piano, results, nameOf, notes: song.notes, bars: song.bars },
    awaited: player.awaited,
    view: laneView(canvas.clientHeight, seconds, player.songTime, isStill),
    count: countShown(player),
    width: canvas.clientWidth,
    whiteWidth: box.scrollWidth / piano.whiteCount,
    left: box.scrollLeft,
  });
}

// Draws again when the picture's size, the theme or the sideways scroll changes.
function useRedraws(
  scroller: LaneProps['scroller'],
  canvasRef: RefObject<HTMLCanvasElement | null>,
  draw: (isNewLook: boolean) => void,
): void {
  const drawNow = useRef(draw);
  drawNow.current = draw;
  useEffect(() => {
    const canvas = canvasRef.current;
    const box = scroller.current;
    if (canvas === null || box === null) return;
    const redraw = () => {
      drawNow.current(false);
    };
    const sizes = new ResizeObserver(redraw);
    // The page's style holds the theme, so a new theme gives new colours.
    const themes = new MutationObserver(() => {
      drawNow.current(true);
    });
    sizes.observe(canvas);
    themes.observe(document.documentElement, { attributeFilter: ['style', 'class'] });
    box.addEventListener('scroll', redraw);
    return () => {
      sizes.disconnect();
      themes.disconnect();
      box.removeEventListener('scroll', redraw);
    };
  }, [scroller, canvasRef]);
}

// While the song plays, each screen frame moves it on and draws it.
function useFrames(isPlaying: boolean, playFrame: () => void): void {
  const playNow = useRef(playFrame);
  playNow.current = playFrame;
  useEffect(() => {
    if (!isPlaying) return;
    let frame = 0;
    const next = () => {
      playNow.current();
      frame = requestAnimationFrame(next);
    };
    frame = requestAnimationFrame(next);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [isPlaying]);
}

/** The picture of the song's notes coming down to the piano. It only shows what the status line and the keys also say, so screen readers skip it. */
export function LanePicture(props: LaneProps): ReactNode {
  const { player, piano, scroller } = props;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const look = useRef<LaneLook>(undefined);
  const { notes } = player.practice.song;
  const seconds = useMemo(() => secondsSeen(notes), [notes]);
  const draw = (isNewLook: boolean) => {
    const canvas = canvasRef.current;
    if (canvas === null) return;
    if (isNewLook || look.current === undefined) look.current = readLaneLook(canvas);
    drawPlayer(canvas, look.current, props, seconds);
  };
  useLayoutEffect(() => {
    draw(false);
  });
  useRedraws(scroller, canvasRef, draw);
  useFrames(player.status === 'playing', () => {
    // Nobody sees the notes of a window put away in the tray, so the song waits.
    if (canvasRef.current?.checkVisibility({ visibilityProperty: true }) === false) pause(player);
    tick(player);
    showNextNote(player, piano, scroller.current);
    draw(false);
  });
  return <canvas ref={canvasRef} className="play-along-lane" aria-hidden="true" />;
}
