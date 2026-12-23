import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { afterEach, beforeEach } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../src/export-orders.mjs', import.meta.url));
const HEADER = 'id,date,status,lines,total\r\n';

const coffee = { name: 'Coffee', quantity: 3, price: 10 };
const tea = { name: 'Tea', quantity: 1, price: 20 };
const lamp = { name: 'Lamp', quantity: 1, price: 1250 };
const orders = [
  { id: 'b', date: '2026-01-31', status: 'active', lines: [coffee, tea] },
  { id: 'c', date: '2026-02-01', status: 'active', lines: [tea] },
  { id: 'd', date: '2026-01-05', status: 'cancelled', lines: [lamp] },
  { id: 'a', date: '2026-01-31', status: 'active', lines: [tea] },
  { id: 'e', date: '2025-01-31', status: 'active', lines: [tea] },
  { id: 'f', date: '2025-12-31', status: 'active', lines: [tea] },
  { id: 'g', date: '2026-01-01', status: 'active', lines: [coffee] },
];

let dir;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'export-orders-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

// Runs in the temporary folder, so no real file is read or overwritten
function run(...args) {
  return spawnSync(process.execPath, [script, ...args], { cwd: dir, encoding: 'utf8' });
}

function store(list, name = 'orders.json') {
  writeFileSync(join(dir, name), JSON.stringify(list));
}

function exported(month) {
  return readFileSync(join(dir, `orders-${month}.csv`), 'utf8');
}

function assertExports(result, month, count) {
  assert.equal(result.stderr, '');
  assert.equal(result.stdout, `Number of orders exported to orders-${month}.csv: ${count}\n`);
  assert.equal(result.status, 0);
}

function assertFails(result, message) {
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, message);
  // One line only, so no stack trace
  assert.equal(result.stderr.trimEnd().split('\n').length, 1);
}

test('exports the orders of one month, sorted by date and id', () => {
  store(orders);
  const before = readFileSync(join(dir, 'orders.json'), 'utf8');
  assertExports(run('2026-01'), '2026-01', 4);
  assert.equal(exported('2026-01'), [
    'id,date,status,lines,total',
    'g,2026-01-01,active,1,0.30',
    'd,2026-01-05,cancelled,1,12.50',
    'a,2026-01-31,active,1,0.20',
    'b,2026-01-31,active,2,0.50',
    '',
  ].join('\r\n'));
  assert.equal(readFileSync(join(dir, 'orders.json'), 'utf8'), before);
});

test('a month without orders gives only the header row', () => {
  store(orders);
  assertExports(run('2026-03'), '2026-03', 0);
  assert.equal(exported('2026-03'), HEADER);
});

test('overwrites an earlier export', () => {
  store(orders);
  writeFileSync(join(dir, 'orders-2026-02.csv'), 'old text\n'.repeat(100));
  assertExports(run('2026-02'), '2026-02', 1);
  assert.equal(exported('2026-02'), `${HEADER}c,2026-02-01,active,1,0.20\r\n`);
});

test('reads the orders from another file', () => {
  store(orders, 'other.json');
  assertExports(run('--file', 'other.json', '2026-02'), '2026-02', 1);
  assert.equal(exported('2026-02'), `${HEADER}c,2026-02-01,active,1,0.20\r\n`);
});

test('quotes special characters and writes UTF-8', () => {
  store([{ ...orders[1], id: 'caf\u00e9,"x"\ny' }]);
  assertExports(run('2026-02'), '2026-02', 1);
  assert.equal(
    exported('2026-02'),
    `${HEADER}"caf\u00e9,""x""\ny",2026-02-01,active,1,0.20\r\n`,
  );
});

test('invalid arguments fail and create no file', () => {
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
    assert.deepEqual(readdirSync(dir), ['orders.json']);
  }
});

test('a missing orders file fails and creates no file', () => {
  assertFails(run('2026-01'), /cannot read orders\.json: file not found/);
  assert.deepEqual(readdirSync(dir), []);
});

test('an invalid orders file fails and keeps an earlier export', () => {
  writeFileSync(join(dir, 'orders.json'), '[{');
  writeFileSync(join(dir, 'orders-2026-01.csv'), HEADER);
  assertFails(run('2026-01'), /cannot read orders\.json: not valid JSON/);
  assert.equal(exported('2026-01'), HEADER);
});

test('an output file that cannot be written fails', () => {
  store(orders);
  mkdirSync(join(dir, 'orders-2026-01.csv'));
  assertFails(run('2026-01'), /cannot write orders-2026-01\.csv/);
});
