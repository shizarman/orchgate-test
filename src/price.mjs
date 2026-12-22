// Discounts are supported to 4 decimal places of a percent, so 100% is 1,000,000 units.
const UNITS_PER_PERCENT = 10000;
const FULL_PERCENT_UNITS = 100 * UNITS_PER_PERCENT;

/**
 * Adds up the lines of an order. Prices are in cents.
 * An optional discountPercent (0 to 100) is taken off the whole sum, and the
 * result is rounded to the nearest cent, with halves rounded up.
 * discountPercent supports up to 4 decimal places; finer values are rounded to
 * 4 places first. The discount is computed in scaled integers, so halves are exact
 * while the sum in cents times 1,000,000 stays within Number.MAX_SAFE_INTEGER.
 */
export function total(lines, discountPercent) {
  if (discountPercent !== undefined && !(discountPercent >= 0 && discountPercent <= 100)) {
    throw new RangeError('discountPercent must be between 0 and 100');
  }
  const sum = lines.reduce((acc, line) => acc + line.price * line.quantity, 0);
  if (discountPercent === undefined) return sum;
  const remainingUnits = FULL_PERCENT_UNITS - Math.round(discountPercent * UNITS_PER_PERCENT);
  return Math.round((sum * remainingUnits) / FULL_PERCENT_UNITS);
}
