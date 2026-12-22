/**
 * Adds up the lines of an order. Prices are in cents.
 * An optional discount in percent (0 to 100) is taken off the sum, rounded to a whole cent.
 */
export function total(lines, discountPercent) {
  const sum = lines.reduce((acc, line) => acc + line.price * line.quantity, 0);
  if (discountPercent === undefined) return sum;
  if (discountPercent < 0 || discountPercent > 100) {
    throw new RangeError('discountPercent must be between 0 and 100');
  }
  // toFixed removes floating-point error, so that exact half cents round up
  return Math.round(Number(((sum * (100 - discountPercent)) / 100).toFixed(6)));
}
