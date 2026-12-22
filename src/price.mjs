/**
 * Converts a finite number to an exact BigInt fraction, using its shortest decimal
 * form (so 99.45 is exactly 9945/100, and 1e-7 is exactly 1/10000000).
 */
function toFraction(value) {
  const [mantissa, exponent = '0'] = String(Number(value)).split('e');
  const [whole, decimals = ''] = mantissa.split('.');
  const places = decimals.length - Number(exponent);
  return {
    num: BigInt(whole + decimals) * 10n ** BigInt(Math.max(-places, 0)),
    den: 10n ** BigInt(Math.max(places, 0)),
  };
}

/** Divides two BigInts (den > 0) and rounds to the nearest integer, halves up. */
function divideRounded(num, den) {
  const n = 2n * num + den;
  const d = 2n * den;
  // BigInt division truncates towards zero, so step down for negative remainders.
  return n / d - (n % d < 0n ? 1n : 0n);
}

/**
 * Adds up the lines of an order. Prices are in cents.
 * An optional discountPercent (0 to 100) is taken off the whole sum, and the
 * result is rounded to the nearest cent, with halves rounded up.
 * The discount is applied exactly at the precision given, so the only rounding
 * is the final one.
 * Throws a TypeError if discountPercent is given but is not a number, and a
 * RangeError if it is NaN or outside 0 to 100.
 */
export function total(lines, discountPercent) {
  if (discountPercent !== undefined && typeof discountPercent !== 'number') {
    throw new TypeError('discountPercent must be a number');
  }
  if (discountPercent !== undefined && !(discountPercent >= 0 && discountPercent <= 100)) {
    throw new RangeError('discountPercent must be between 0 and 100');
  }
  const sum = lines.reduce((acc, line) => acc + line.price * line.quantity, 0);
  if (discountPercent === undefined || !Number.isFinite(sum)) return sum;
  const amount = toFraction(sum);
  const percent = toFraction(discountPercent);
  const fullPercent = 100n * percent.den;
  return Number(divideRounded(amount.num * (fullPercent - percent.num), amount.den * fullPercent));
}
