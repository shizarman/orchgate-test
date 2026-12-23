import { existsSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { readOrders, writeOrders } from './orders.mjs';

const USAGE = 'Usage: node src/cancel-order.mjs [--file orders.json] id';

try {
  const { values: { file }, positionals } = parseArgs({
    allowPositionals: true,
    options: { file: { type: 'string', default: 'orders.json' } },
  });
  if (file === '') throw new Error(`--file needs a path. ${USAGE}`);
  if (positionals.length !== 1) throw new Error(`give exactly one order id. ${USAGE}`);
  const [id] = positionals;
  // readOrders treats a missing file as empty, which would hide a mistyped path
  if (!existsSync(file)) throw new Error(`cannot read ${file}: file not found`);
  const orders = readOrders(file);
  const order = orders.find((candidate) => candidate.id === id);
  // JSON.stringify keeps an id with a line break on one line
  if (!order) throw new Error(`no order with id ${JSON.stringify(id)} in ${file}`);
  if (order.status === 'cancelled') {
    console.log(`Order ${id} is already cancelled`);
  } else {
    order.status = 'cancelled';
    writeOrders(file, orders);
    console.log(`Cancelled order ${id} in ${file}`);
  }
} catch (error) {
  console.error(`Error: ${error.message}`);
  process.exitCode = 1;
}
