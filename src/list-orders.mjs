import { statSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { orderTotal, readOrders } from './orders.mjs';
import { formatPrice } from './price.mjs';

const USAGE = 'Usage: node src/list-orders.mjs [--file orders.json]';

/** An empty file has no orders. readOrders rejects it, because it is not valid JSON. */
function isEmptyFile(path) {
  const stats = statSync(path, { throwIfNoEntry: false });
  // A folder can also have size 0, and must still give an error
  return stats !== undefined && stats.isFile() && stats.size === 0;
}

/** Returns the orders by date, newest first, and the last saved first for equal dates. */
function newestFirst(orders) {
  // The file is in the order of saving, and sort keeps the order of equal dates
  return [...orders].reverse().sort((a, b) => {
    if (a.date === b.date) return 0;
    return a.date < b.date ? 1 : -1;
  });
}

/** Returns an order as one line of text. */
function row(order) {
  // Line breaks and invisible characters in a hand-edited id could fake or disguise a row
  const id = order.id.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '?');
  return [id, order.date, order.status, formatPrice(orderTotal(order))].join('  ');
}

try {
  const { values: { file } } = parseArgs({
    options: { file: { type: 'string', default: 'orders.json' } },
  });
  if (file === '') throw new Error(`--file needs a path. ${USAGE}`);
  const orders = isEmptyFile(file) ? [] : readOrders(file);
  console.log(orders.length === 0 ? 'No orders found.' : newestFirst(orders).map(row).join('\n'));
} catch (error) {
  console.error(`Error: ${error.message}`);
  process.exitCode = 1;
}
