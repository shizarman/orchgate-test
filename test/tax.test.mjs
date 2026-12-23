import assert from 'node:assert/strict';
import test from 'node:test';
import { tax, total } from '../src/price.mjs';

test('a line without a taxPercent has no tax', () => {
  assert.equal(tax([{ price: 250, quantity: 2 }]), 0);
  assert.equal(tax([{ price: 250, quantity: 2, taxPercent: undefined }]), 0);
});

test('an empty order has no tax', () => {
  assert.equal(tax([]), 0);
});

test('adds up the tax of lines with different rates and quantities', () => {
  const lines = [
    { price: 250, quantity: 2, taxPercent: 21 }, // 105
    { price: 200, quantity: 3, taxPercent: 5.5 }, // 33
    { price: 1000, quantity: 1 }, // 0
  ];
  assert.equal(tax(lines), 138);
});

test('rounds the tax once for the whole order, not per line', () => {
  // 2.5 + 2.5 is 5; rounding each line would give 6
  const halves = { price: 25, quantity: 1, taxPercent: 10 };
  assert.equal(tax([halves, halves]), 5);
  // 0.4 + 0.4 + 0.4 is 1.2; rounding each line would give 0
  const small = { price: 4, quantity: 1, taxPercent: 10 };
  assert.equal(tax([small, small, small]), 1);
});

test('rounds exact half cents up', () => {
  // 0.49 rounds down and 0.5 rounds up
  assert.equal(tax([{ price: 49, quantity: 1, taxPercent: 1 }]), 0);
  assert.equal(tax([{ price: 50, quantity: 1, taxPercent: 1 }]), 1);
  // 3000 at 1.15% is exactly 34.5, although 3000 * 1.15 is slightly below 3450 in floating point
  assert.equal(tax([{ price: 3000, quantity: 1, taxPercent: 1.15 }]), 35);
});

test('accepts a taxPercent of 0 and 100', () => {
  assert.equal(tax([{ price: 999, quantity: 1, taxPercent: 0 }]), 0);
  assert.equal(tax([{ price: 999, quantity: 1, taxPercent: 100 }]), 999);
});

test('a taxPercent below 0 or above 100 throws a RangeError', () => {
  for (const taxPercent of [-1, -0.01, 100.01, 101]) {
    assert.throws(
      () => tax([{ price: 100, quantity: 1, taxPercent }]),
      { name: 'RangeError', message: /^taxPercent/ },
      `${taxPercent} should be rejected`,
    );
  }
});

test('a taxPercent that is not a finite number throws a RangeError', () => {
  for (const taxPercent of [NaN, Infinity, -Infinity, '21', null]) {
    assert.throws(
      () => tax([{ price: 100, quantity: 1, taxPercent }]),
      { name: 'RangeError', message: /^taxPercent/ },
      `${typeof taxPercent} ${String(taxPercent)} should be rejected`,
    );
  }
});

test('one invalid taxPercent makes an otherwise valid order throw', () => {
  const lines = [
    { price: 250, quantity: 2, taxPercent: 21 },
    { price: 100, quantity: 1, taxPercent: 101 },
  ];
  assert.throws(() => tax(lines), { name: 'RangeError', message: /^taxPercent/ });
});

test('a negative price or quantity throws a RangeError', () => {
  assert.throws(
    () => tax([{ price: -1, quantity: 1, taxPercent: 21 }]),
    { name: 'RangeError', message: /^price/ },
  );
  assert.throws(
    () => tax([{ price: 100, quantity: -1, taxPercent: 21 }]),
    { name: 'RangeError', message: /^quantity/ },
  );
});

test('does not change the lines', () => {
  const lines = [{ price: 250, quantity: 2, taxPercent: 21 }, { price: 100, quantity: 1 }];
  const before = structuredClone(lines);
  tax(lines);
  assert.deepEqual(lines, before);
});

test('total is the same with and without a taxPercent', () => {
  const plain = [{ price: 250, quantity: 2 }, { price: 100, quantity: 1 }];
  const taxed = plain.map((line) => ({ ...line, taxPercent: 21 }));
  assert.equal(total(plain), 600);
  assert.equal(total(taxed), 600);
  assert.equal(total(plain, 10), 540);
  assert.equal(total(taxed, 10), 540);
});
