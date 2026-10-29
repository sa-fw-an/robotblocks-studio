// v3's block sizes in units, shown at 1.5 times and rounded to whole px (04 §9.1).
// Whole px keep every edge on the pixel grid, so outlines stay crisp on any screen.

export const ROW_HEIGHT = 32;
export const CORNER_RADIUS = 6;
export const MOUTH_CORNER_RADIUS = 8;
// Values and value boxes round their corners a little less, so a yes/no nose still meets its corners (4 = 32/2 - 12).
export const VALUE_CORNER_RADIUS = 4;
export const NOTCH_X = 13;
export const NOTCH_WIDTH = 15;
export const NOTCH_DEPTH = 3;
export const ARM_WIDTH = 12;
export const FOOT_WIDTH = 52;
export const FOOT_HEIGHT = 21;
export const START_CAP_HEIGHT = 9;
export const END_POINT_DEPTH = 6;

// A Value's plug is a T: a neck, then a wider head. A slot's socket has the same shape (04 §9.1).
export const PLUG_WIDTH = 12;
export const PLUG_NECK_WIDTH = 6;
export const PLUG_NECK_HEIGHT = 6;
export const PLUG_HEAD_HEIGHT = 16;
export const NOSE_RADIUS = 12;

export const BLOCK_FONT_SIZE = 15;
export const SLOT_NAME_FONT_SIZE = 10;
export const TEXT_PADDING = 8;
// The "…3" badge on a collapsed block (08 §4.4).
export const BADGE_FONT_SIZE = 13;
export const BADGE_PADDING = 6;
export const MIN_BODY_WIDTH = 70;
export const MIN_VALUE_BOX_WIDTH = 30;
