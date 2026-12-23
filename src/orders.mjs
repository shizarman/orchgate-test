import { randomUUID } from 'node:crypto';
import {
  chmodSync, lstatSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { total } from './price.mjs';

// An order is { id, date, status, lines }, and a line is { name, quantity, price }.
// The date is text as YYYY-MM-DD, and the price of one unit is in whole cents.

export const STATUSES = ['active', 'cancelled'];

/** Returns the local date of this machine as YYYY-MM-DD. */
function today() {
  const now = new Date();
  const year = String(now.getFullYear()).padStart(4, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isDate(text) {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  // A day such as February 30 is either invalid or moves to the next month
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

function checkLine(line, index) {
  const label = `line ${index + 1}`;
  if (typeof line?.name !== 'string' || line.name.trim() === '' || /\p{Cc}/u.test(line.name)) {
    throw new Error(`${label}: product name must be non-empty text without control characters`);
  }
  if (!Number.isSafeInteger(line.quantity) || line.quantity < 1) {
    throw new Error(`${label}: quantity must be a whole number from 1 to ${Number.MAX_SAFE_INTEGER}`);
  }
  if (!Number.isSafeInteger(line.price) || line.price < 0) {
    throw new Error(
      `${label}: unit price must be a whole number of cents from 0 to ${Number.MAX_SAFE_INTEGER}`,
    );
  }
}

/**
 * Returns the exact total of an order in whole cents.
 * Throws an Error if a line is invalid or the total is too large to be exact.
 */
export function orderTotal({ lines }) {
  lines.forEach(checkLine);
  const sum = total(lines);
  if (!Number.isSafeInteger(sum)) throw new Error('order total is too large');
  return sum;
}

function checkOrder(order) {
  if (typeof order?.id !== 'string' || order.id.trim() === '') {
    throw new Error('id must be non-empty text');
  }
  if (!isDate(order.date)) throw new Error('date must be a real date written as YYYY-MM-DD');
  if (!STATUSES.includes(order.status)) {
    throw new Error(`status must be ${STATUSES.join(' or ')}`);
  }
  if (!Array.isArray(order.lines) || order.lines.length === 0) {
    throw new Error('an order needs at least one line');
  }
  orderTotal(order);
}

function checkOrders(orders) {
  if (!Array.isArray(orders)) throw new Error('the orders must be a list');
  const ids = new Set();
  orders.forEach((order, index) => {
    try {
      checkOrder(order);
      if (ids.has(order.id)) throw new Error('id is used more than once');
    } catch (error) {
      throw new Error(`order ${index + 1}: ${error.message}`);
    }
    ids.add(order.id);
  });
}

/**
 * Returns the real path of a file, or undefined if there is none.
 * Throws for a symbolic link to a missing file, so that the link is never replaced.
 */
function existingFile(path) {
  return lstatSync(path, { throwIfNoEntry: false }) ? realpathSync(path) : undefined;
}

/**
 * Returns all orders in a file, in the order in which they were saved.
 * A missing file has no orders. Throws an Error if the file cannot be read or is invalid.
 */
export function readOrders(path) {
  let text;
  try {
    const file = existingFile(path);
    if (file === undefined) return [];
    text = readFileSync(file, 'utf8');
  } catch (error) {
    throw new Error(`cannot read ${path}: ${error.message}`);
  }
  let orders;
  try {
    // Some editors put a byte order mark at the start, which JSON.parse rejects
    orders = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error(`cannot read ${path}: not valid JSON`);
  }
  try {
    checkOrders(orders);
  } catch (error) {
    throw new Error(`cannot read ${path}: ${error.message}`);
  }
  return orders;
}

/**
 * Replaces all orders in a file. Throws an Error, and leaves the file unchanged,
 * if an order is invalid or the file cannot be written.
 */
export function writeOrders(path, orders) {
  checkOrders(orders);
  let temporary;
  try {
    const existing = existingFile(path);
    const target = existing ?? path;
    const mode = existing === undefined ? 0o666 : statSync(existing).mode & 0o777;
    temporary = `${target}.${randomUUID()}.tmp`;
    writeFileSync(temporary, `${JSON.stringify(orders, null, 2)}\n`, { flag: 'wx', mode });
    // The umask can remove permissions from a new file, so set those of the old file again
    if (existing !== undefined) chmodSync(temporary, mode);
    renameSync(temporary, target);
  } catch (error) {
    if (temporary !== undefined) rmSync(temporary, { force: true });
    throw new Error(`cannot write ${path}: ${error.message}`);
  }
}

/**
 * Adds a new active order to a file and returns it. The date defaults to today.
 * Throws an Error, and leaves the file unchanged, if the order or the file is invalid.
 */
export function saveOrder(path, { lines, date = today() }) {
  const order = { id: randomUUID(), date, status: 'active', lines };
  checkOrder(order);
  writeOrders(path, [...readOrders(path), order]);
  return order;
}
