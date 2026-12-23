/**
 * Adds up the lines of an order. Prices are in cents.
 * An optional discount in percent (0 to 100) is taken off the sum, rounded to a whole cent.
 * Throws a TypeError if a discount is given that is not a finite number.
 * Throws a RangeError if a line has a price or a quantity below 0, or if the discount is out of range.
 */
export function total(lines, discountPercent) {
  if (discountPercent !== undefined && !Number.isFinite(discountPercent)) {
    throw new TypeError('discountPercent must be a finite number');
  }
  const sum = lines.reduce((acc, line) => {
    if (line.price < 0) throw new RangeError('price must not be below 0');
    if (line.quantity < 0) throw new RangeError('quantity must not be below 0');
    return acc + line.price * line.quantity;
  }, 0);
  if (discountPercent === undefined) return sum;
  if (discountPercent < 0 || discountPercent > 100) {
    throw new RangeError('discountPercent must be between 0 and 100');
  }
  // toFixed removes floating-point error, so that exact half cents round up
  return Math.round(Number(((sum * (100 - discountPercent)) / 100).toFixed(6)));
}

/**
 * Returns a price as text with two decimals, for example 1250 becomes '12.50'.
 * The price is a whole number of cents and may be negative.
 */
export function formatPrice(cents) {
  return (cents / 100).toFixed(2);
}
