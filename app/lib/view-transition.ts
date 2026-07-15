export const VIEW_TRANSITION_SWAP_MS = 140;
export const VIEW_TRANSITION_TOTAL_MS = 720;

const RIPPLE_MIN_DIAMETER = 360;
export const RIPPLE_MAX_DIAMETER = 960;

export type TransitionPoint = {
  x: number;
  y: number;
  size: number;
};

type Viewport = {
  width: number;
  height: number;
};

type Pointer = {
  x: number;
  y: number;
} | null;

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

export function createTransitionPoint(viewport: Viewport, pointer: Pointer): TransitionPoint {
  const width = Math.max(1, viewport.width);
  const height = Math.max(1, viewport.height);
  return {
    x: pointer ? clamp(pointer.x, 0, width) : width / 2,
    y: pointer ? clamp(pointer.y, 0, height) : height / 2,
    size: clamp(Math.max(width, height) * 0.92, RIPPLE_MIN_DIAMETER, RIPPLE_MAX_DIAMETER),
  };
}
