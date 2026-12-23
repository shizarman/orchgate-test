import assert from 'node:assert/strict';
import test from 'node:test';
import { formatPrice, total } from '../src/price.mjs';

test('adds up every line', () => {
  assert.equal(total([{ price: 250, quantity: 2 }, { price: 100, quantity: 1 }]), 600);
});

test('an empty order costs nothing', () => {
  assert.equal(total([]), 0);
});

test('a negative price throws a RangeError', () => {
  const lines = [{ price: -1, quantity: 1 }];
  assert.throws(() => total(lines), { name: 'RangeError', message: /^price/ });
  assert.throws(() => total(lines, 10), { name: 'RangeError', message: /^price/ });
});

test('a negative quantity throws a RangeError', () => {
  const lines = [{ price: 100, quantity: -1 }];
  assert.throws(() => total(lines), { name: 'RangeError', message: /^quantity/ });
  assert.throws(() => total(lines, 10), { name: 'RangeError', message: /^quantity/ });
});

test('a negative price and a negative quantity do not cancel out', () => {
  assert.throws(
    () => total([{ price: -100, quantity: -1 }]),
    { name: 'RangeError', message: /^price/ },
  );
});

test('one negative line makes an otherwise valid order throw', () => {
  assert.throws(
    () => total([{ price: 250, quantity: 2 }, { price: 100, quantity: -1 }]),
    { name: 'RangeError', message: /^quantity/ },
  );
});

test('accepts a price of 0 and a quantity of 0', () => {
  assert.equal(total([{ price: 0, quantity: 3 }]), 0);
  assert.equal(total([{ price: 100, quantity: 0 }]), 0);
  assert.equal(
    total([{ price: 0, quantity: 3 }, { price: 100, quantity: 0 }, { price: 250, quantity: 2 }]),
    500,
  );
});

test('takes the discount off the sum', () => {
  assert.equal(total([{ price: 250, quantity: 2 }, { price: 100, quantity: 1 }], 10), 540);
});

test('rounds the discounted sum to a whole cent', () => {
  // 999 less 10% is 899.1
  assert.equal(total([{ price: 999, quantity: 1 }], 10), 899);
  // 25 less 50% is 12.5, and half a cent rounds up
  assert.equal(total([{ price: 25, quantity: 1 }], 50), 13);
  // 999 less 12.5% is 874.125
  assert.equal(total([{ price: 999, quantity: 1 }], 12.5), 874);
  // 500 less 99.9% is exactly 0.5, although 100 - 99.9 is slightly below 0.1 in floating point
  assert.equal(total([{ price: 500, quantity: 1 }], 99.9), 1);
});

test('rounds once for the whole order, not per line', () => {
  // 25 + 25 less 50% is 25; rounding each line would give 26
  assert.equal(total([{ price: 25, quantity: 1 }, { price: 25, quantity: 1 }], 50), 25);
});

test('without a discount the sum is unchanged', () => {
  const lines = [{ price: 333, quantity: 3 }];
  assert.equal(total(lines), 999);
  assert.equal(total(lines, undefined), 999);
});

test('accepts discounts of 0 and 100 percent', () => {
  const lines = [{ price: 999, quantity: 1 }];
  assert.equal(total(lines, 0), 999);
  assert.equal(total(lines, 100), 0);
});

test('a discount below 0 throws a RangeError', () => {
  assert.throws(() => total([{ price: 100, quantity: 1 }], -1), RangeError);
});

test('a discount above 100 throws a RangeError', () => {
  assert.throws(() => total([{ price: 100, quantity: 1 }], 101), RangeError);
});

test('a discount that is not a finite number throws a TypeError', () => {
  const lines = [{ price: 100, quantity: 1 }];
  for (const discount of [NaN, Infinity, -Infinity, '10', null, true, {}, 10n]) {
    assert.throws(
      () => total(lines, discount),
      { name: 'TypeError', message: /discountPercent/ },
      `${typeof discount} ${String(discount)} should be rejected`,
    );
  }
});

test('an invalid discount throws even when the order is empty', () => {
  assert.throws(() => total([], NaN), { name: 'TypeError', message: /discountPercent/ });
});

test('formats a price in cents as text with two decimals', () => {
  assert.equal(formatPrice(1250), '12.50');
  assert.equal(formatPrice(5), '0.05');
  assert.equal(formatPrice(0), '0.00');
});

test('formats a negative price with a leading minus sign', () => {
  assert.equal(formatPrice(-1250), '-12.50');
  assert.equal(formatPrice(-5), '-0.05');
});

test('formats a large price without a thousands separator', () => {
  assert.equal(formatPrice(123456789), '1234567.89');
});
