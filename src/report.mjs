import { parseArgs } from 'node:util';
import { orderTotal, readOrders } from './orders.mjs';
import { formatPrice } from './price.mjs';

const USAGE = 'Usage: node src/report.mjs [--file orders.json] YYYY-MM';

function parseMonth(values) {
  if (values.length !== 1) throw new Error(`give exactly one month. ${USAGE}`);
  const [month] = values;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new Error(`month must be a real month written as YYYY-MM. ${USAGE}`);
  }
  return month;
}

/** Returns the count, the sum and the average of the orders as text. */
function report(orders) {
  const count = orders.length;
  const sum = orders.reduce((acc, order) => acc + orderTotal(order), 0);
  if (!Number.isSafeInteger(sum)) throw new Error('the sum of the orders is too large');
  // Round to a whole cent first, because formatPrice does not always round half a cent up
  const average = count === 0 ? 0 : Math.round(sum / count);
  return [
    `Orders: ${count}`,
    `Sum: ${formatPrice(sum)}`,
    `Average: ${formatPrice(average)}`,
  ].join('\n');
}

try {
  const { values: { file }, positionals } = parseArgs({
    allowPositionals: true,
    options: { file: { type: 'string', default: 'orders.json' } },
  });
  if (file === '') throw new Error(`--file needs a path. ${USAGE}`);
  const month = parseMonth(positionals);
  const orders = readOrders(file)
    .filter(({ date, status }) => date.startsWith(`${month}-`) && status !== 'cancelled');
  console.log(report(orders));
} catch (error) {
  console.error(`Error: ${error.message}`);
  process.exitCode = 1;
}
