// v3's block sizes in units, shown at 1.5 times and rounded to whole px, so edges stay crisp (04 §9.1).
// They live here so a plugin's picture of a block, like the tour's, is the block editor's own shape.

/** The height of one row of a block, in px. */
export const ROW_HEIGHT = 32;
export const CORNER_RADIUS = 6;
export const MOUTH_CORNER_RADIUS = 8;
// Values and value boxes round their corners a little less, so a yes/no nose still meets its corners (4 = 32/2 - 12).
export const VALUE_CORNER_RADIUS = 4;
export const NOTCH_X = 13;
export const NOTCH_WIDTH = 15;
/** How deep the notch on a block's top is, in px; the tab underneath hangs this far below. */
export const NOTCH_DEPTH = 3;
/** How wide the arm down the left of a block's mouth is, in px. */
export const ARM_WIDTH = 12;
export const FOOT_WIDTH = 52;
/** How tall the foot that closes a block's last mouth is, in px. */
export const FOOT_HEIGHT = 21;
/** How tall a Start block's pointed cap is, in px. */
export const START_CAP_HEIGHT = 9;
/** How far the point under a Start or End block reaches, in px. */
export const END_POINT_DEPTH = 6;

// A Value's plug is a T: a neck, then a wider head. A slot's socket has the same shape (04 §9.1).
/** How wide a Value's plug, and a slot's socket, is, in px. */
export const PLUG_WIDTH = 12;
export const PLUG_NECK_WIDTH = 6;
export const PLUG_NECK_HEIGHT = 6;
export const PLUG_HEAD_HEIGHT = 16;
export const NOSE_RADIUS = 12;

/** The size of the words on a block, in px. */
export const BLOCK_FONT_SIZE = 15;
/** The room on each side of a block's words, in px. */
export const TEXT_PADDING = 8;
/** The narrowest a block's body is drawn, in px. */
export const MIN_BODY_WIDTH = 70;
/** The narrowest a value box is drawn, in px. */
export const MIN_VALUE_BOX_WIDTH = 30;
