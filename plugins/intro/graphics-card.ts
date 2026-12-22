// What browsers call themselves when the processor does the graphics card's work.
const DRAWN_BY_PROCESSOR = /swiftshader|llvmpipe|softpipe|basic render/i;

/** Whether the processor would draw the 3D film, as on a computer without a graphics card. Building the film would
    then freeze the page, for half a minute or more on a slow computer. */
export function isDrawnByProcessor(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (gl === null) return false;
  const names = gl.getExtension('WEBGL_debug_renderer_info');
  const drawnBy = String(gl.getParameter(names?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));
  // A browser keeps only a few 3D pictures at once, so this one is given back before the film asks for its own.
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return DRAWN_BY_PROCESSOR.test(drawnBy);
}
