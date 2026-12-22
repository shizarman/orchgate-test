import assert from 'node:assert/strict';
import test from 'node:test';
import { total } from '../src/price.mjs';

test('adds up every line', () => {
  assert.equal(total([{ price: 250, quantity: 2 }, { price: 100, quantity: 1 }]), 600);
});

test('an empty order costs nothing', () => {
  assert.equal(total([]), 0);
});

test('takes the discount off the whole sum', () => {
  assert.equal(total([{ price: 250, quantity: 2 }, { price: 500, quantity: 1 }], 10), 900);
});

test('rounds the discounted total to the nearest cent', () => {
  assert.equal(total([{ price: 999, quantity: 1 }], 10), 899);
});

test('rounds half a cent up', () => {
  assert.equal(total([{ price: 5, quantity: 1 }], 50), 3);
});

test('rounds half a cent up when the percentage is not exact in binary', () => {
  assert.equal(total([{ price: 1000, quantity: 1 }], 99.45), 6);
});

test('accepts a fractional percentage', () => {
  assert.equal(total([{ price: 1000, quantity: 1 }], 12.5), 875);
});

test('an omitted or undefined discount leaves the total unchanged', () => {
  const lines = [{ price: 250, quantity: 2 }, { price: 100, quantity: 1 }];
  assert.equal(total(lines), 600);
  assert.equal(total(lines, undefined), 600);
});

test('accepts the boundary discounts 0 and 100', () => {
  const lines = [{ price: 999, quantity: 1 }];
  assert.equal(total(lines, 0), 999);
  assert.equal(total(lines, 100), 0);
});

test('rejects a discount outside 0 to 100', () => {
  const lines = [{ price: 1000, quantity: 1 }];
  assert.throws(() => total(lines, -1), RangeError);
  assert.throws(() => total(lines, 101), RangeError);
  assert.throws(() => total(lines, NaN), RangeError);
});

test('rejects an invalid discount on an empty order', () => {
  assert.throws(() => total([], 101), RangeError);
});
