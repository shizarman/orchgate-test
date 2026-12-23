import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { afterEach, beforeEach } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../src/report.mjs', import.meta.url));

const coffee = { name: 'Coffee', quantity: 3, price: 10 };
const tea = { name: 'Tea', quantity: 1, price: 20 };
const lamp = { name: 'Lamp', quantity: 1, price: 1250 };
const orders = [
  { id: 'a', date: '2026-01-01', status: 'active', lines: [coffee, tea] },
  { id: 'b', date: '2026-01-05', status: 'cancelled', lines: [lamp] },
  { id: 'c', date: '2026-01-31', status: 'active', lines: [tea] },
  { id: 'd', date: '2026-02-01', status: 'active', lines: [lamp] },
  { id: 'e', date: '2025-01-31', status: 'active', lines: [lamp] },
  { id: 'f', date: '2025-12-31', status: 'active', lines: [lamp] },
  { id: 'g', date: '2026-04-10', status: 'cancelled', lines: [lamp] },
];

let dir;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'report-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

// Runs in the temporary folder, so no real file is read
function run(...args) {
  return spawnSync(process.execPath, [script, ...args], { cwd: dir, encoding: 'utf8' });
}

function store(list, name = 'orders.json') {
  writeFileSync(join(dir, name), JSON.stringify(list));
}

/** Returns one active order in January 2026 for each price in cents. */
function ordersWithPrices(...prices) {
  return prices.map((price, index) => ({
    id: String(index),
    date: '2026-01-15',
    status: 'active',
    lines: [{ name: 'Item', quantity: 1, price }],
  }));
}

function assertReports(result, count, sum, average) {
  assert.equal(result.stderr, '');
  assert.equal(result.stdout, `Orders: ${count}\nSum: ${sum}\nAverage: ${average}\n`);
  assert.equal(result.status, 0);
}

function assertFails(result, message) {
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /^Error: /);
  assert.match(result.stderr, message);
  // One line only, so no stack trace
  assert.equal(result.stderr.trimEnd().split('\n').length, 1);
}

test('reports one month without cancelled orders and only reads the file', () => {
  store(orders);
  const before = readFileSync(join(dir, 'orders.json'), 'utf8');
  assertReports(run('2026-01'), 2, '0.70', '0.35');
  assert.equal(readFileSync(join(dir, 'orders.json'), 'utf8'), before);
  assert.deepEqual(readdirSync(dir), ['orders.json']);
});

test('a month without orders shows 0 for all figures', () => {
  store(orders);
  assertReports(run('2026-03'), 0, '0.00', '0.00');
});

test('a month with only cancelled orders shows 0 for all figures', () => {
  store(orders);
  assertReports(run('2026-04'), 0, '0.00', '0.00');
});

test('a missing orders file has no orders and is not created', () => {
  assertReports(run('2026-01'), 0, '0.00', '0.00');
  assert.deepEqual(readdirSync(dir), []);
});

test('rounds the average to a whole cent, with half a cent up', () => {
  // 100 / 3 is 33.33
  store(ordersWithPrices(50, 30, 20));
  assertReports(run('2026-01'), 3, '1.00', '0.33');
  // 201 / 2 is 100.5, and 1.005 is slightly too low in floating point
  store(ordersWithPrices(100, 101));
  assertReports(run('2026-01'), 2, '2.01', '1.01');
});

test('reads the orders from another file', () => {
  store(orders, 'other.json');
  assertReports(run('--file', 'other.json', '2026-02'), 1, '12.50', '12.50');
});

test('invalid arguments fail', () => {
  store(orders);
  const cases = [
    [[], /give exactly one month\. Usage:/],
    [['2026-01', '2026-02'], /give exactly one month/],
    [[''], /month must be/],
    [['2026-00'], /month must be/],
    [['2026-13'], /month must be/],
    [['2026-1'], /month must be/],
    [['2026-01-31'], /month must be/],
    [['01-2026'], /month must be/],
    [['january'], /month must be/],
    [['--file', '', '2026-01'], /--file needs a path/],
    [['--status', 'active', '2026-01'], /Unknown option/],
  ];
  for (const [args, message] of cases) {
    assertFails(run(...args), message);
  }
});

test('an invalid orders file fails', () => {
  writeFileSync(join(dir, 'orders.json'), '[{');
  assertFails(run('2026-01'), /cannot read orders\.json: not valid JSON/);
});

test('a sum that is too large to be exact fails', () => {
  store(ordersWithPrices(Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER));
  assertFails(run('2026-01'), /the sum of the orders is too large/);
});
