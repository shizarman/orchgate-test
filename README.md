# orchgate-test
Test repository

## Usage

```bash
git clone https://github.com/shizarman/orchgate-test.git
```

Use `total` to add up an order and take off a discount. Save this as `example.mjs` in the root of the repository and run it with `node example.mjs`:

```js
import { total } from './src/price.mjs';

const lines = [
  { price: 250, quantity: 2 },
  { price: 100, quantity: 1 },
];

console.log(total(lines, 10)); // 540
```

Prices are in cents, so the order adds up to 600 cents, and 10 percent off leaves 540. The discount is a percentage from 0 to 100 (`10`, not `0.10`) and is optional. The discounted total is rounded to a whole cent.

Use `shipping` to get the shipping cost for the sum of an order, also in cents:

```js
import { shipping } from './src/shipping.mjs';

console.log(shipping(540)); // 499
```

Shipping costs 499 cents. It is free from a sum of 5000 cents, and an empty order with a sum of 0 has no shipping cost. `total` does not include shipping.
