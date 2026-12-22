import assert from 'node:assert/strict';
import test from 'node:test';
import { total } from '../src/price.mjs';

test('adds up every line', () => {
  assert.equal(total([{ price: 250, quantity: 2 }, { price: 100, quantity: 1 }]), 600);
});

test('an empty order costs nothing', () => {
  assert.equal(total([]), 0);
});
