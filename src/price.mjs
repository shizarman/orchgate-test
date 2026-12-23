/**
 * Adds up the lines of an order. Prices are in cents.
 * An optional discount in percent (0 to 100) is taken off the sum, rounded to a whole cent.
 * An optional coupon in cents is then taken off once for the whole order; the total never goes below 0.
 * Throws a TypeError if a discount is given that is not a finite number.
 * Throws a RangeError if a line has a price or a quantity below 0, if the discount is out of range,
 * or if the coupon is below 0.
 */
export function total(lines, discountPercent, couponCents = 0) {
  if (discountPercent !== undefined && !Number.isFinite(discountPercent)) {
    throw new TypeError('discountPercent must be a finite number');
  }
  const sum = lines.reduce((acc, line) => {
    if (line.price < 0) throw new RangeError('price must not be below 0');
    if (line.quantity < 0) throw new RangeError('quantity must not be below 0');
    return acc + line.price * line.quantity;
  }, 0);
  let discounted = sum;
  if (discountPercent !== undefined) {
    if (discountPercent < 0 || discountPercent > 100) {
      throw new RangeError('discountPercent must be between 0 and 100');
    }
    // toFixed removes floating-point error, so that exact half cents round up
    discounted = Math.round(Number(((sum * (100 - discountPercent)) / 100).toFixed(6)));
  }
  if (couponCents < 0) throw new RangeError('couponCents must not be below 0');
  return Math.max(0, discounted - couponCents);
}

/**
 * Returns the tax of a whole order in cents, to be added on top of the prices.
 * Each line may have a taxPercent (0 to 100); a line without it has no tax.
 * The tax is calculated before any order discount and rounded once for the whole order.
 * Throws a RangeError if a line has a price or a quantity below 0, or a taxPercent that is
 * not a finite number from 0 to 100.
 */
export function tax(lines) {
  const sum = lines.reduce((acc, { price, quantity, taxPercent = 0 }) => {
    if (price < 0) throw new RangeError('price must not be below 0');
    if (quantity < 0) throw new RangeError('quantity must not be below 0');
    if (!Number.isFinite(taxPercent) || taxPercent < 0 || taxPercent > 100) {
      throw new RangeError('taxPercent must be a number between 0 and 100');
    }
    return acc + price * quantity * taxPercent;
  }, 0);
  // toFixed removes floating-point error, so that exact half cents round up
  return Math.round(Number((sum / 100).toFixed(6)));
}

/**
 * Returns a price as text with two decimals, for example 1250 becomes '12.50'.
 * The price is a whole number of cents and may be negative.
 */
export function formatPrice(cents) {
  return (cents / 100).toFixed(2);
}
