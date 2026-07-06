/**
 * Point type for curve operations
 */
export type Point = { x: number; y: number };

/**
 * Prunes colinear points from a set of points.
 * This function takes an array of points and removes any point that lies
 * on the straight line between its two neighbors, within a specified tolerance.
 *
 * @param points - Array of points to prune
 * @param tolerance - Maximum deviation to consider a point colinear (default: 1e-6)
 * @returns Array of points with colinear points removed
 *
 * @example
 * ```ts
 * const points = [
 *   { x: 0, y: 0 },
 *   { x: 0.5, y: 0.5 }, // colinear - will be removed
 *   { x: 1, y: 1 }
 * ];
 * const pruned = pruneColinearPoints(points);
 * // Result: [{ x: 0, y: 0 }, { x: 1, y: 1 }]
 * ```
 */
export function pruneColinearPoints(
  points: Point[],
  tolerance = 1e-6,
): Point[] {
  if (points.length <= 2) return points.slice();
  const out: Point[] = [points[0], points[1]];

  // Start with the first two points and iterate through the rest
  for (let i = 2; i < points.length; i++) {
    // Get the last two points in the output array and the current point
    // We use the last two points to check if the current point is colinear
    const p0 = out[out.length - 2];
    const p1 = out[out.length - 1];
    const p2 = points[i];

    // Compute twice the signed area of triangle p0,p1,p2
    const area2 = (p1.x - p0.x) * (p2.y - p0.y) - (p1.y - p0.y) * (p2.x - p0.x);

    // If the area is close to zero, p2 is colinear with p0 and p1
    if (Math.abs(area2) < tolerance) {
      // p1 is colinear → drop it
      out.pop();
    }
    out.push(p2);
  }

  return out;
}
