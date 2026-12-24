/**
 * Camera framing for the anatomy scene, expressed relative to the model.
 *
 * The supplied mesh is normalised at load time so the body is BODY_HEIGHT
 * world units tall with the soles at y = 0 (the platform top). Views give a
 * focus height and a framed height as fractions of that body height, so they
 * stay correct if the model is ever swapped or rescaled.
 */
export const BODY_HEIGHT = 1.8;
export const FOV = 28;

export type ViewId = "full" | "upper" | "abdomen";

type View = {
  /** Look-at height, fraction of body height. */
  focus: number;
  /** Vertical extent to keep in frame, fraction of body height. */
  frame: number;
  /** Minimum horizontal extent to keep in frame (world units). */
  width: number;
  /** Camera elevation above the focus point (radians). */
  elevation: number;
};

export const CAMERA_VIEWS: Record<ViewId, View> = {
  // Crown to podium base, with room below for the controls.
  full: { focus: 0.39, frame: 1.34, width: 1.75, elevation: 0.09 },
  // Head and upper chest.
  upper: { focus: 0.79, frame: 0.68, width: 1.1, elevation: 0.04 },
  // Abdominal region, with the chest above for context.
  abdomen: { focus: 0.6, frame: 0.74, width: 1.15, elevation: 0.06 },
};

/** Transition length for camera moves (seconds). */
export const CAMERA_DURATION = 1.15;

/** Vertical orbit limits for user drag (radians, added to view elevation). */
export const PITCH_LIMITS: [number, number] = [-0.16, 0.34];

/**
 * Distance needed to fit a view in a canvas of the given aspect ratio.
 * Uses whichever of the vertical or horizontal extent is the tighter fit.
 */
export function viewDistance(view: View, aspect: number) {
  const half = Math.tan(((FOV / 2) * Math.PI) / 180);
  const byHeight = (view.frame * BODY_HEIGHT) / 2 / half;
  const byWidth = view.width / 2 / (half * Math.max(aspect, 0.2));
  return Math.max(byHeight, byWidth);
}
