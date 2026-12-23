import { existsSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { orderTotal, readOrders } from './orders.mjs';
import { formatPrice } from './price.mjs';

const USAGE = 'Usage: node src/export-orders.mjs [--file orders.json] YYYY-MM';

function parseMonth(values) {
  if (values.length !== 1) throw new Error(`give exactly one month. ${USAGE}`);
  const [month] = values;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new Error(`month must be a real month written as YYYY-MM. ${USAGE}`);
  }
  return month;
}

/** Sorts by date, then id. Both are text, and the ids in a file are unique. */
function compareOrders(a, b) {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  return a.id < b.id ? -1 : 1;
}

/** Quotes a value if it contains a character with a special meaning in CSV. */
function csvField(value) {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** Returns a header row and one row for each order as CSV text. */
function toCsv(orders) {
  const rows = orders.map((order) => [
    order.id, order.date, order.status, order.lines.length, formatPrice(orderTotal(order)),
  ]);
  return [['id', 'date', 'status', 'lines', 'total'], ...rows]
    .map((row) => `${row.map(csvField).join(',')}\r\n`)
    .join('');
}

try {
  const { values: { file }, positionals } = parseArgs({
    allowPositionals: true,
    options: { file: { type: 'string', default: 'orders.json' } },
  });
  if (file === '') throw new Error(`--file needs a path. ${USAGE}`);
  const month = parseMonth(positionals);
  // readOrders treats a missing file as empty, which would hide a mistyped path
  if (!existsSync(file)) throw new Error(`cannot read ${file}: file not found`);
  const orders = readOrders(file)
    .filter(({ date }) => date.startsWith(`${month}-`))
    .sort(compareOrders);
  const output = `orders-${month}.csv`;
  const csv = toCsv(orders);
  try {
    writeFileSync(output, csv);
  } catch (error) {
    throw new Error(`cannot write ${output}: ${error.message}`);
  }
  console.log(`Number of orders exported to ${output}: ${orders.length}`);
} catch (error) {
  console.error(`Error: ${error.message}`);
  process.exitCode = 1;
}
