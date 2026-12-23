import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { afterEach, beforeEach } from 'node:test';
import { fileURLToPath } from 'node:url';
import { readOrders, saveOrder } from '../src/orders.mjs';

const cancelScript = fileURLToPath(new URL('../src/cancel-order.mjs', import.meta.url));
const listScript = fileURLToPath(new URL('../src/list-orders.mjs', import.meta.url));

const tea = { name: 'Tea', quantity: 1, price: 20 };
// Written without line breaks, so that any rewrite by the command changes the text
const compact = JSON.stringify([
  { id: 'a', date: '2026-01-31', status: 'active', lines: [tea] },
  { id: 'b', date: '2026-01-31', status: 'cancelled', lines: [tea] },
]);

let dir;
let file;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'cancel-order-'));
  file = join(dir, 'orders.json');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

// Runs in the temporary folder, so the default file is never a real one
function runScript(script, ...args) {
  return spawnSync(process.execPath, [script, ...args], { cwd: dir, encoding: 'utf8' });
}

function run(...args) {
  return runScript(cancelScript, ...args);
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

test('cancels one order, changes only its status and keeps it in the list', () => {
  const save = () => saveOrder(file, { lines: [tea], date: '2026-01-31' });
  const [first, second, third] = [save(), save(), save()];
  assertPrints(run(second.id), [`Cancelled order ${second.id} in orders.json`]);
  assert.deepEqual(readOrders(file), [first, { ...second, status: 'cancelled' }, third]);
  assert.deepEqual(readdirSync(dir), ['orders.json']);
  assertPrints(runScript(listScript), [
    `${third.id}  2026-01-31  active  0.20`,
    `${second.id}  2026-01-31  cancelled  0.20`,
    `${first.id}  2026-01-31  active  0.20`,
  ]);
});

test('cancels an order in another file', () => {
  const other = join(dir, 'other.json');
  const order = saveOrder(other, { lines: [tea], date: '2026-01-31' });
  assertPrints(run('--file', 'other.json', order.id), [
    `Cancelled order ${order.id} in other.json`,
  ]);
  assert.deepEqual(readOrders(other), [{ ...order, status: 'cancelled' }]);
  assert.deepEqual(readdirSync(dir), ['other.json']);
});

test('an already cancelled order gives a message and leaves the file unchanged', () => {
  writeFileSync(file, compact);
  assertPrints(run('b'), ['Order b is already cancelled']);
  assert.equal(readFileSync(file, 'utf8'), compact);
});

test('an unknown id or invalid arguments fail and leave the file unchanged', () => {
  writeFileSync(file, compact);
  const cases = [
    [['unknown'], /no order with id "unknown" in orders\.json/],
    [['A'], /no order with id "A"/],
    [['x\ny'], /no order with id "x\\ny"/],
    [[''], /no order with id ""/],
    [[], /give exactly one order id\. Usage:/],
    [['a', 'b'], /give exactly one order id/],
    [['--file', '', 'a'], /--file needs a path/],
    [['--status', 'active', 'a'], /Unknown option/],
  ];
  for (const [args, message] of cases) {
    assertFails(run(...args), message);
    assert.equal(readFileSync(file, 'utf8'), compact);
    assert.deepEqual(readdirSync(dir), ['orders.json']);
  }
});

test('a missing file fails and is not created', () => {
  assertFails(run('a'), /cannot read orders\.json: file not found/);
  assert.deepEqual(readdirSync(dir), []);
});

test('a malformed file fails and is left unchanged', () => {
  writeFileSync(file, '[{');
  assertFails(run('a'), /cannot read orders\.json: not valid JSON/);
  assert.equal(readFileSync(file, 'utf8'), '[{');
});
