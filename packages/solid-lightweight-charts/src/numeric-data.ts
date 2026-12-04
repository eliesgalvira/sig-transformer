export interface NumericPoint {
  readonly x: number;
  readonly y: number;
}

/**
 * Returns `points` unchanged, or throws when they cannot be plotted as given:
 * every coordinate must be finite and `x` must be strictly increasing.
 */
export function assertPlottable(
  points: readonly NumericPoint[],
): readonly NumericPoint[] {
  let previousX = -Infinity;

  for (const [index, point] of points.entries()) {
    if (!point) throw new RangeError(`NumericAreaChart data[${index}] is missing.`);
    const { x, y } = point;
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new RangeError(
        `NumericAreaChart data[${index}] must have finite coordinates, received { x: ${x}, y: ${y} }.`,
      );
    }
    if (x <= previousX) {
      throw new RangeError(
        `NumericAreaChart data must be strictly increasing by x, but data[${index}].x (${x}) does not exceed data[${index - 1}].x (${previousX}).`,
      );
    }
    previousX = x;
  }

  return points;
}
