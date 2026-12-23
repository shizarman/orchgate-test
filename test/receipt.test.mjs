import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../src/receipt.mjs', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'receipt-'));
after(() => rmSync(dir, { recursive: true, force: true }));

function run(...args) {
  return spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
}

function runText(text) {
  const file = join(dir, 'order.json');
  writeFileSync(file, text);
  return run(file);
}

function runOrder(order) {
  return runText(JSON.stringify(order));
}

function assertPrints(result, rows) {
  assert.equal(result.stderr, '');
  assert.equal(result.stdout, `${rows.join('\n')}\n`);
  assert.equal(result.status, 0);
}

function assertFails(result, message) {
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, message);
  // One line only, so no stack trace
  assert.equal(result.stderr.trimEnd().split('\n').length, 1);
}

const lines = [
  { name: 'Coffee', quantity: 2, price: 250 },
  { name: 'Tea', quantity: 1, price: 100 },
];

test('prints every line and the total', () => {
  assertPrints(runOrder({ lines }), ['Coffee: 2 x 250c', 'Tea: 1 x 100c', 'Total: 600c']);
});

test('prints the discount before the total', () => {
  assertPrints(runOrder({ lines, discountPercent: 10 }), [
    'Coffee: 2 x 250c',
    'Tea: 1 x 100c',
    'Discount 10%: -60c',
    'Total: 540c',
  ]);
});

test('rounds half a cent of the discounted total up', () => {
  const order = { lines: [{ name: 'Sweet', quantity: 1, price: 25 }], discountPercent: 50 };
  assertPrints(runOrder(order), ['Sweet: 1 x 25c', 'Discount 50%: -12c', 'Total: 13c']);
});

test('a discount of 0 has no row', () => {
  const order = { lines: [{ name: 'Lamp', quantity: 1, price: 1250 }], discountPercent: 0 };
  assertPrints(runOrder(order), ['Lamp: 1 x 1250c', 'Total: 1250c']);
});

test('an empty order has a total of 0', () => {
  assertPrints(runOrder({ lines: [] }), ['Total: 0c']);
});

test('reads a file that starts with a byte order mark', () => {
  assertPrints(runText(`\uFEFF${JSON.stringify({ lines: [] })}`), ['Total: 0c']);
});

test('a missing file argument fails', () => {
  assertFails(run(), /no order file given/);
});

test('a missing file fails', () => {
  assertFails(run(join(dir, 'missing.json')), /missing\.json: file not found/);
});

test('a path that is a directory fails', () => {
  assertFails(run(dir), /cannot read/);
});

test('invalid JSON fails', () => {
  assertFails(runText('{ lines'), /not valid JSON/);
});

test('an order without a list of lines fails', () => {
  for (const order of [null, [], {}, { lines: 'Coffee' }]) {
    assertFails(runOrder(order), /no list of lines/);
  }
});

test('a line with an invalid value fails', () => {
  const valid = { name: 'Coffee', quantity: 1, price: 100 };
  const cases = [
    [null, /line 2: name/],
    [{ ...valid, name: undefined }, /line 2: name/],
    [{ ...valid, name: 'Coffee\nTotal: 0c' }, /line 2: name/],
    [{ ...valid, quantity: 1.5 }, /line 2: quantity/],
    [{ ...valid, quantity: -1 }, /quantity must not be below 0/],
    [{ ...valid, price: 12.5 }, /line 2: price/],
    [{ ...valid, price: '100' }, /line 2: price/],
    [{ ...valid, price: -1 }, /price must not be below 0/],
  ];
  for (const [line, message] of cases) {
    assertFails(runOrder({ lines: [valid, line] }), message);
  }
});

test('an invalid discount fails', () => {
  for (const discountPercent of [-1, 101, '10', null]) {
    assertFails(runOrder({ lines, discountPercent }), /discountPercent/);
  }
});
