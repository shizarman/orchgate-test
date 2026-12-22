/** Adds up the lines of an order. Prices are in cents. */
export function total(lines) {
  return lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
}
