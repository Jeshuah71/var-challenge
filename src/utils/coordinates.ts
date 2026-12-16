/**
 * Coordinate conversion utilities for the soccer field.
 * Converts real-world measurements into canvas pixels.
 */

// Soccer field dimensions measured in meters.
export const FIELD_LENGTH = 105
export const FIELD_WIDTH = 68

// Internal canvas resolution measured in pixels.
// Maintains the same aspect ratio as the soccer field.
export const CANVAS_WIDTH = 1050
export const CANVAS_HEIGHT = 680

/**
 * Converts a horizontal position from meters to pixels.
 *
 * @param x - Horizontal position in meters.
 * @returns Horizontal canvas coordinate in pixels.
 */
export function metersToPixelsX(x: number): number {
  // Calculate the relative position and scale it
  // to match the canvas width.
  return (x / FIELD_LENGTH) * CANVAS_WIDTH
}

/**
 * Converts a vertical position from meters to pixels.
 *
 * @param y - Vertical position in meters.
 * @returns Vertical canvas coordinate in pixels.
 */
export function metersToPixelsY(y: number): number {
  // Calculate the relative position and scale it
  // to match the canvas height.
  return (y / FIELD_WIDTH) * CANVAS_HEIGHT
}
