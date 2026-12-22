import assert from 'node:assert/strict';
import test from 'node:test';
import { shipping } from '../src/shipping.mjs';

test('an empty order has no shipping cost', () => {
  assert.equal(shipping(0), 0);
});

test('shipping costs 499 cents below 5000 cents', () => {
  assert.equal(shipping(1), 499);
  assert.equal(shipping(4999), 499);
});

test('shipping is free from 5000 cents', () => {
  assert.equal(shipping(5000), 0);
  assert.equal(shipping(5001), 0);
});
