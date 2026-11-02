/** How many pictures the video shows each second. */
export const FRAMES_PER_SECOND = 30;

/** The run time of each frame of a video this many seconds long: 0, 1/30, 2/30… */
export function frameTimes(seconds: number): number[] {
  const frameCount = Math.ceil(seconds * FRAMES_PER_SECOND);
  const times: number[] = [];
  for (let frame = 0; frame < frameCount; frame += 1) times.push(frame / FRAMES_PER_SECOND);
  return times;
}
