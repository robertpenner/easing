import { describe, expect, it } from 'vitest';
import { pruneColinearPoints } from './pruneColinearPoints';

describe('pruneColinearPoints', () => {
  it('should prune colinear points', () => {
    const points = [
      { x: 0, y: 0 },
      // This point falls on a line between the points on either side,
      // so it should be pruned
      { x: 0.5, y: 0.5 },
      { x: 1, y: 1 },
      { x: 1, y: 2 },
    ];
    const pruned = pruneColinearPoints(points, 1e-6);
    expect(pruned.length).toBe(3);
    expect(pruned[0]).toEqual({ x: 0, y: 0 });
    expect(pruned[1]).toEqual({ x: 1, y: 1 });
    expect(pruned[2]).toEqual({ x: 1, y: 2 });
  });
});
