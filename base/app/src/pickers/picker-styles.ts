import type { CSSProperties } from 'react';
import { uiColorVariable } from '../themes/theme';
import type { UiColorName } from '../themes/theme';

// Touch targets are at least 44 px on screen (08 §13.1).
export const TOUCH_TARGET_PX = 44;

const GAP_PX = 8;

export function themeColor(name: UiColorName): string {
  return `var(${uiColorVariable(name)})`;
}

export const BUTTON_STYLE: CSSProperties = {
  minWidth: TOUCH_TARGET_PX,
  minHeight: TOUCH_TARGET_PX,
  padding: `0 ${GAP_PX}px`,
  font: 'inherit',
  color: themeColor('text'),
  background: themeColor('bg'),
  border: `1px solid ${themeColor('border')}`,
  borderRadius: GAP_PX,
};

export const PICKED_BUTTON_STYLE: CSSProperties = {
  ...BUTTON_STYLE,
  borderColor: themeColor('accent'),
  borderWidth: 2,
};

export const ROW_STYLE: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: GAP_PX,
};

export const COLUMN_STYLE: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: GAP_PX,
};

export const PROBLEM_STYLE: CSSProperties = {
  margin: 0,
  color: themeColor('error'),
};

export const MUTED_STYLE: CSSProperties = {
  margin: 0,
  color: themeColor('muted'),
};
