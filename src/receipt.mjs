import { readFileSync } from 'node:fs';
import { total } from './price.mjs';

/** Reads an order file. Throws an Error with a readable message if that is not possible. */
function readOrder(path) {
  if (!path) throw new Error('no order file given. Usage: node src/receipt.mjs order.json');
  let text;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    const reason = error.code === 'ENOENT' ? 'file not found' : error.message;
    throw new Error(`cannot read ${path}: ${reason}`);
  }
  let order;
  try {
    // Some editors put a byte order mark at the start, which JSON.parse rejects
    order = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error(`cannot read ${path}: not valid JSON`);
  }
  if (!Array.isArray(order?.lines)) {
    throw new Error(`cannot read ${path}: the order has no list of lines`);
  }
  return order;
}

/** Throws an Error if a line cannot be printed. `total` rejects values below 0. */
function checkLine(line, index) {
  const label = `line ${index + 1}`;
  // Control characters could add false rows to the receipt
  if (typeof line?.name !== 'string' || line.name.trim() === '' || /\p{Cc}/u.test(line.name)) {
    throw new Error(`${label}: name must be text without control characters`);
  }
  if (!Number.isSafeInteger(line.quantity)) {
    throw new Error(`${label}: quantity must be a whole number`);
  }
  if (!Number.isSafeInteger(line.price)) {
    throw new Error(`${label}: price must be a whole number of cents`);
  }
}

/** Returns the receipt of an order as text. Amounts are in cents, with the suffix c. */
function receipt({ lines, discountPercent }) {
  lines.forEach(checkLine);
  const due = total(lines, discountPercent);
  const rows = lines.map(({ name, quantity, price }) => `${name}: ${quantity} x ${price}c`);
  if (discountPercent) {
    rows.push(`Discount ${discountPercent}%: -${total(lines) - due}c`);
  }
  rows.push(`Total: ${due}c`);
  return rows.join('\n');
}

try {
  console.log(receipt(readOrder(process.argv[2])));
} catch (error) {
  console.error(`Error: ${error.message}`);
  process.exitCode = 1;
}
