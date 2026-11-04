/** Where an outline drawn with `outlineTransform` sits on its staff: the x and y it was moved to. */
export function drawnPlace(element: Element): { x: number; y: number } {
  const found = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(element.getAttribute('transform') ?? '');
  return { x: Number(found?.[1]), y: Number(found?.[2]) };
}
