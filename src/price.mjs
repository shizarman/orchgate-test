/**
 * Adds up the lines of an order. Prices are in cents.
 * An optional discountPercent (0 to 100) is taken off the whole sum, and the
 * result is rounded to the nearest cent, with halves rounded up.
 */
export function total(lines, discountPercent) {
  if (discountPercent !== undefined && !(discountPercent >= 0 && discountPercent <= 100)) {
    throw new RangeError('discountPercent must be between 0 and 100');
  }
  const sum = lines.reduce((acc, line) => acc + line.price * line.quantity, 0);
  if (discountPercent === undefined) return sum;
  return Math.round((sum * (100 - discountPercent)) / 100);
}
