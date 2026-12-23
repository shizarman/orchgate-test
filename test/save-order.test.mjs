import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { afterEach, beforeEach } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../src/save-order.mjs', import.meta.url));

let dir;
let file;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'save-order-'));
  file = join(dir, 'orders.json');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

// Runs in the temporary folder, so the default file is never a real one
function run(...args) {
  return spawnSync(process.execPath, [script, ...args], { cwd: dir, encoding: 'utf8' });
}

function assertSaves(result) {
  assert.equal(result.stderr, '');
  assert.equal(result.status, 0);
}

function assertFails(result, message) {
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, message);
  // One line only, so no stack trace
  assert.equal(result.stderr.trimEnd().split('\n').length, 1);
}

function saved(path = file) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function localDate() {
  const now = new Date();
  const pad = (number) => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

test('saves an order with a date and several lines', () => {
  const result = run('--date', '2026-01-31', 'Coffee', '3', '0.10', 'Green tea', '1', '12.5');
  assertSaves(result);
  const [order, ...others] = saved();
  assert.deepEqual(others, []);
  assert.deepEqual(order, {
    id: order.id,
    date: '2026-01-31',
    status: 'active',
    lines: [
      { name: 'Coffee', quantity: 3, price: 10 },
      { name: 'Green tea', quantity: 1, price: 1250 },
    ],
  });
  assert.equal(result.stdout, `Saved order ${order.id} to orders.json\n`);
});

test('the date defaults to today', () => {
  const before = localDate();
  assertSaves(run('Coffee', '1', '2'));
  // The day can change while the command runs
  assert.ok([before, localDate()].includes(saved()[0].date));
});

test('saves to another file and keeps earlier orders', () => {
  const other = join(dir, 'other.json');
  assertSaves(run('--file', other, 'Coffee', '1', '2.50'));
  const [first] = saved(other);
  assertSaves(run('--file', other, 'Tea', '1', '0'));
  const orders = saved(other);
  assert.equal(orders.length, 2);
  assert.deepEqual(orders[0], first);
  assert.notEqual(orders[1].id, first.id);
  assert.equal(orders[1].lines[0].price, 0);
  assert.deepEqual(readdirSync(dir), ['other.json']);
});

test('accepts a name that starts with a dash after --', () => {
  assertSaves(run('--date', '2026-01-31', '--', '-10C freezer bag', '1', '2.50'));
  assert.equal(saved()[0].lines[0].name, '-10C freezer bag');
});

test('invalid input fails and leaves the file unchanged', () => {
  assertSaves(run('Coffee', '1', '2.50'));
  const before = readFileSync(file, 'utf8');
  const cases = [
    [[], /Usage: .*Put -- before the first name/],
    [['Coffee', '1'], /each line needs/],
    [['Coffee', '1', '2', 'Tea'], /each line needs/],
    [['', '1', '2'], /line 1: product name/],
    [[' ', '1', '2'], /line 1: product name/],
    [['Coffee\nTea', '1', '2'], /line 1: product name/],
    [['-Coffee', '1', '2'], /Unknown option/],
    [['Coffee', '0', '2'], /line 1: quantity/],
    [['Coffee', '1.5', '2'], /line 1: quantity/],
    [['Coffee', 'two', '2'], /line 1: quantity/],
    [['--', 'Coffee', '-1', '2'], /line 1: quantity/],
    [['Coffee', '99999999999999999999', '2'], /line 1: quantity/],
    [['Coffee', '1', '2', 'Tea', '1', '0.001'], /line 2: unit price/],
    [['Coffee', '1', '1,50'], /line 1: unit price/],
    [['Coffee', '1', 'free'], /line 1: unit price/],
    [['Coffee', '1', ''], /line 1: unit price/],
    [['--', 'Coffee', '1', '-2'], /line 1: unit price/],
    [['Coffee', '1', '99999999999999999999'], /line 1: unit price/],
    [['Coffee', '9007199254740991', '1'], /order total is too large/],
    [['--date', '2026-02-30', 'Coffee', '1', '2'], /date must be a real date/],
    [['--date', '31-01-2026', 'Coffee', '1', '2'], /date must be a real date/],
    [['--date', '', 'Coffee', '1', '2'], /date must be a real date/],
    [['--file', '', 'Coffee', '1', '2'], /--file needs a path/],
    [['--status', 'cancelled', 'Coffee', '1', '2'], /Unknown option/],
  ];
  for (const [args, message] of cases) {
    assertFails(run(...args), message);
    assert.equal(readFileSync(file, 'utf8'), before);
    assert.deepEqual(readdirSync(dir), ['orders.json']);
  }
});

test('invalid input does not create a file', () => {
  assertFails(run('Coffee', '0', '2'), /quantity/);
  assert.deepEqual(readdirSync(dir), []);
});

test('a malformed file fails and is left unchanged', () => {
  writeFileSync(file, '[{');
  assertFails(run('Coffee', '1', '2'), /cannot read orders\.json: not valid JSON/);
  assert.equal(readFileSync(file, 'utf8'), '[{');
});
