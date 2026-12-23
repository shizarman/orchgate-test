import { parseArgs } from 'node:util';
import { saveOrder } from './orders.mjs';

const USAGE = 'Usage: node src/save-order.mjs [--date YYYY-MM-DD] [--file orders.json] [--] '
  + 'name quantity price [name quantity price ...]. '
  + 'Put -- before the first name if a name starts with a dash.';

/** Turns text such as 12.50 into whole cents without floating-point arithmetic on decimals. */
function parsePrice(text, label) {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) {
    throw new Error(`${label}: unit price must be 0 or more with at most two decimals, such as 12.50`);
  }
  const [, whole, decimals = ''] = match;
  return Number(whole) * 100 + Number(decimals.padEnd(2, '0'));
}

function parseQuantity(text, label) {
  if (!/^\d+$/.test(text)) {
    throw new Error(`${label}: quantity must be a whole number of at least 1`);
  }
  return Number(text);
}

function parseLines(values) {
  if (values.length === 0 || values.length % 3 !== 0) {
    throw new Error(`each line needs a name, a quantity and a price. ${USAGE}`);
  }
  const lines = [];
  for (let i = 0; i < values.length; i += 3) {
    const label = `line ${lines.length + 1}`;
    const [name, quantity, price] = values.slice(i, i + 3);
    lines.push({
      name,
      quantity: parseQuantity(quantity, label),
      price: parsePrice(price, label),
    });
  }
  return lines;
}

try {
  const { values: { date, file }, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      date: { type: 'string' },
      file: { type: 'string', default: 'orders.json' },
    },
  });
  if (file === '') throw new Error(`--file needs a path. ${USAGE}`);
  const order = saveOrder(file, { lines: parseLines(positionals), date });
  console.log(`Saved order ${order.id} to ${file}`);
} catch (error) {
  console.error(`Error: ${error.message}`);
  process.exitCode = 1;
}
