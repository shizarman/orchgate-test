import assert from 'node:assert/strict';
import {
  chmodSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync,
  symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { afterEach, beforeEach } from 'node:test';
import { orderTotal, readOrders, saveOrder, writeOrders } from '../src/orders.mjs';

const skipOnWindows = process.platform === 'win32';
const lines = [
  { name: 'Coffee', quantity: 3, price: 10 },
  { name: 'Tea', quantity: 1, price: 20 },
];
const valid = { id: 'a', date: '2026-01-31', status: 'active', lines };

let dir;
let file;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'orders-'));
  file = join(dir, 'orders.json');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

test('calculates an exact total', () => {
  assert.equal(orderTotal({ lines }), 50);
});

test('accepts the largest exact total and rejects a larger one', () => {
  const largest = { name: 'Gold', quantity: 1, price: Number.MAX_SAFE_INTEGER };
  assert.equal(orderTotal({ lines: [largest] }), Number.MAX_SAFE_INTEGER);
  assert.throws(
    () => orderTotal({ lines: [largest, { name: 'Tea', quantity: 1, price: 1 }] }),
    /order total is too large/,
  );
});

test('a missing file has no orders', () => {
  assert.deepEqual(readOrders(file), []);
});

test('reads back the orders that were written', () => {
  const orders = [valid, { ...valid, id: 'b', status: 'cancelled' }];
  writeOrders(file, orders);
  assert.deepEqual(readOrders(file), orders);
  assert.deepEqual(readdirSync(dir), ['orders.json']);
});

test('reads a file that starts with a byte order mark', () => {
  writeFileSync(file, `\uFEFF${JSON.stringify([valid])}`);
  assert.deepEqual(readOrders(file), [valid]);
});

test('saves active orders with unique ids and keeps earlier orders', () => {
  const saved = [1, 2, 3].map(() => saveOrder(file, { lines, date: '2026-01-31' }));
  assert.deepEqual(readOrders(file), saved);
  assert.equal(new Set(saved.map(({ id }) => id)).size, 3);
  for (const order of saved) {
    assert.match(order.id, /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
    assert.equal(order.status, 'active');
  }
});

test('an invalid order is not written and not read', () => {
  const line = lines[0];
  const cases = [
    [null, /order 2: id/],
    [{ ...valid, id: '' }, /order 2: id/],
    [valid, /order 2: id is used more than once/],
    [{ ...valid, id: 'b', status: 'shipped' }, /order 2: status must be active or cancelled/],
    [{ ...valid, id: 'b', status: undefined }, /order 2: status/],
    [{ ...valid, id: 'b', date: '2026-02-30' }, /order 2: date/],
    [{ ...valid, id: 'b', date: '2026-1-5' }, /order 2: date/],
    [{ ...valid, id: 'b', lines: [] }, /order 2: an order needs at least one line/],
    [{ ...valid, id: 'b', lines: [{ ...line, name: ' ' }] }, /order 2: line 1: product name/],
    [{ ...valid, id: 'b', lines: [{ ...line, quantity: 0 }] }, /order 2: line 1: quantity/],
    [{ ...valid, id: 'b', lines: [{ ...line, price: 0.1 }] }, /order 2: line 1: unit price/],
  ];
  for (const [order, message] of cases) {
    writeOrders(file, [valid]);
    const before = readFileSync(file, 'utf8');
    assert.throws(() => writeOrders(file, [valid, order]), message);
    assert.equal(readFileSync(file, 'utf8'), before);
    writeFileSync(file, JSON.stringify([valid, order]));
    assert.throws(() => readOrders(file), message);
    rmSync(file);
  }
});

test('a malformed file is not overwritten', () => {
  for (const text of ['', '[', '{}', 'null']) {
    writeFileSync(file, text);
    assert.throws(() => saveOrder(file, { lines }), /cannot read/);
    assert.equal(readFileSync(file, 'utf8'), text);
  }
});

test('a failed write leaves no temporary file', () => {
  mkdirSync(file);
  assert.throws(() => writeOrders(file, [valid]), /cannot write/);
  assert.deepEqual(readdirSync(dir), ['orders.json']);
});

test('keeps the permissions of an existing file', { skip: skipOnWindows }, () => {
  const umask = process.umask(0o022);
  try {
    for (const mode of [0o600, 0o666]) {
      writeOrders(file, []);
      chmodSync(file, mode);
      writeOrders(file, [valid]);
      assert.equal(statSync(file).mode & 0o777, mode);
    }
  } finally {
    process.umask(umask);
  }
});

test('follows a symbolic link to a file', { skip: skipOnWindows }, () => {
  const link = join(dir, 'link.json');
  writeOrders(file, []);
  symlinkSync(file, link);
  writeOrders(link, [valid]);
  assert.ok(lstatSync(link).isSymbolicLink());
  assert.deepEqual(readOrders(file), [valid]);
});

test('refuses a symbolic link to a missing file and keeps it', { skip: skipOnWindows }, () => {
  const link = join(dir, 'link.json');
  symlinkSync(file, link);
  assert.throws(() => readOrders(link), /cannot read/);
  assert.throws(() => writeOrders(link, [valid]), /cannot write/);
  assert.ok(lstatSync(link).isSymbolicLink());
  assert.deepEqual(readdirSync(dir), ['link.json']);
});
