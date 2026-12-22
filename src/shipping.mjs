/**
 * Returns the shipping cost of an order. The sum and the result are in cents.
 * Shipping is free from 5000 cents, and an empty order (sum 0) has no shipping cost.
 */
export function shipping(sum) {
  return sum === 0 || sum >= 5000 ? 0 : 499;
}
