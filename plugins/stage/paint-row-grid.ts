import { colorToCss } from './color-model';
import type { StageContext } from './paint-drawing';
import type { StageEdges, StageGridMark, StageRowGrid } from './services';

const GRID_FONT = 'sans-serif';

type TextMark = Extract<StageGridMark, { kind: 'text' }>;

// Text must not be upside down, so it flips y back for itself, as drawn text does.
function paintText(context: StageContext, mark: TextMark): void {
  context.font = `${String(mark.size)}px ${GRID_FONT}`;
  // Grid words, like `-12.5`, read left to right on a right-to-left page too.
  context.direction = 'ltr';
  context.textAlign = mark.edge;
  context.translate(mark.at.x, mark.at.y);
  context.scale(1, -1);
  context.fillText(mark.text, 0, 0);
}

function paintMark(context: StageContext, edges: StageEdges, mark: StageGridMark): void {
  context.save();
  context.translate(mark.edge === 'left' ? edges.left : edges.right, 0);
  context.fillStyle = colorToCss(mark.color);
  switch (mark.kind) {
    case 'text':
      paintText(context, mark);
      break;
    case 'box':
      context.fillRect(
        mark.at.x - mark.width / 2,
        mark.at.y - mark.height / 2,
        mark.width,
        mark.height,
      );
      break;
    case 'shape':
      context.fill(new Path2D(mark.path));
      break;
  }
  context.restore();
}

/** Paints a row grid: each row as a line across the view, then each mark by its edge. The context must use stage units. */
export function paintRowGrid(context: StageContext, edges: StageEdges, grid: StageRowGrid): void {
  for (const row of grid.rows) {
    context.beginPath();
    context.moveTo(edges.left, row.y);
    context.lineTo(edges.right, row.y);
    context.strokeStyle = colorToCss(row.color);
    context.lineWidth = row.width;
    context.stroke();
  }
  for (const mark of grid.marks) paintMark(context, edges, mark);
}
