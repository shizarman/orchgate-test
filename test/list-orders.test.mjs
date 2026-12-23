import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { afterEach, beforeEach } from 'node:test';
import { fileURLToPath } from 'node:url';
import { saveOrder } from '../src/orders.mjs';

const script = fileURLToPath(new URL('../src/list-orders.mjs', import.meta.url));

const coffee = { name: 'Coffee', quantity: 3, price: 10 };
const tea = { name: 'Tea', quantity: 1, price: 20 };
const lamp = { name: 'Lamp', quantity: 1, price: 1250 };

let dir;
let file;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'list-orders-'));
  file = join(dir, 'orders.json');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

// Runs in the temporary folder, so the default file is never a real one
function run(...args) {
  return spawnSync(process.execPath, [script, ...args], { cwd: dir, encoding: 'utf8' });
}

function assertPrints(result, rows) {
  assert.equal(result.stderr, '');
  assert.equal(result.stdout, `${rows.join('\n')}\n`);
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

test('lists every order by date, newest first, and leaves the file unchanged', () => {
  writeFileSync(file, JSON.stringify([
    { id: 'b', date: '2026-01-31', status: 'active', lines: [coffee, tea] },
    { id: 'c', date: '2026-02-01', status: 'cancelled', lines: [lamp] },
    { id: 'a', date: '2025-12-31', status: 'active', lines: [tea] },
  ]));
  const before = readFileSync(file, 'utf8');
  assertPrints(run(), [
    'c  2026-02-01  cancelled  12.50',
    'b  2026-01-31  active  0.50',
    'a  2025-12-31  active  0.20',
  ]);
  assert.equal(readFileSync(file, 'utf8'), before);
  assert.deepEqual(readdirSync(dir), ['orders.json']);
});

test('orders with equal dates show the last saved first', () => {
  const save = (date) => saveOrder(file, { lines: [tea], date }).id;
  const first = save('2026-01-31');
  const newer = save('2026-02-01');
  const second = save('2026-01-31');
  const third = save('2026-01-31');
  assertPrints(run(), [
    `${newer}  2026-02-01  active  0.20`,
    `${third}  2026-01-31  active  0.20`,
    `${second}  2026-01-31  active  0.20`,
    `${first}  2026-01-31  active  0.20`,
  ]);
});

test('reads the orders from another file', () => {
  const order = saveOrder(join(dir, 'other.json'), { lines: [lamp], date: '2026-01-31' });
  assertPrints(run('--file', 'other.json'), [`${order.id}  2026-01-31  active  12.50`]);
});

test('a missing file has no orders and is not created', () => {
  assertPrints(run(), ['No orders found.']);
  assert.deepEqual(readdirSync(dir), []);
});

test('an empty file or an empty list has no orders', () => {
  for (const text of ['', '[]']) {
    writeFileSync(file, text);
    assertPrints(run(), ['No orders found.']);
    assert.equal(readFileSync(file, 'utf8'), text);
  }
});

test('an id with hidden characters stays on one line', () => {
  writeFileSync(file, JSON.stringify([
    { id: 'a\nb\u2028c\u202e', date: '2026-01-31', status: 'active', lines: [tea] },
  ]));
  assertPrints(run(), ['a?b?c?  2026-01-31  active  0.20']);
});

test('an invalid file fails and is left unchanged', () => {
  const cases = [
    ['[{', /cannot read orders\.json: not valid JSON/],
    ['\n', /cannot read orders\.json: not valid JSON/],
    ['{}', /cannot read orders\.json: the orders must be a list/],
    ['[{}]', /cannot read orders\.json: order 1: id/],
  ];
  for (const [text, message] of cases) {
    writeFileSync(file, text);
    assertFails(run(), message);
    assert.equal(readFileSync(file, 'utf8'), text);
  }
});

test('a path that is a folder fails', () => {
  mkdirSync(file);
  assertFails(run(), /cannot read orders\.json/);
});

test('invalid arguments fail', () => {
  assertFails(run('--file', ''), /--file needs a path\. Usage:/);
  assertFails(run('--status', 'active'), /Unknown option/);
  assertFails(run('2026-01'), /Unexpected argument/);
});
