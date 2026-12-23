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

Use `tax` to get the tax of a whole order, also in cents:

```js
import { tax } from './src/price.mjs';

const lines = [
  { price: 250, quantity: 2, taxPercent: 21 },
  { price: 100, quantity: 1 },
];

console.log(tax(lines)); // 105
```

`taxPercent` is a percentage from 0 to 100 (`21`, not `0.21`), and a line without it has no tax. The tax comes on top of the prices, is calculated before any discount, and is rounded once for the whole order. `total` does not include tax.

Use `shipping` to get the shipping cost for the sum of an order, also in cents:

```js
import { shipping } from './src/shipping.mjs';

console.log(shipping(540)); // 499
```

Shipping costs 499 cents. It is free from a sum of 5000 cents, and an empty order with a sum of 0 has no shipping cost. `total` does not include shipping.

### Print a receipt

Save an order as `order.json` in the root of the repository:

```json
{
  "lines": [
    { "name": "Coffee", "quantity": 2, "price": 250 },
    { "name": "Tea", "quantity": 1, "price": 100 }
  ],
  "discountPercent": 10
}
```

Then run:

```bash
node src/receipt.mjs order.json
```

This prints:

```text
Coffee: 2 x 250c
Tea: 1 x 100c
Discount 10%: -60c
Total: 540c
```

`name` cannot contain control characters, such as a line break. `price` is the price of one unit in whole cents, and `c` stands for cents. `quantity` is a whole number, and `discountPercent` is optional. The receipt does not include tax or shipping. If the file is missing, cannot be read or holds an invalid order, the command prints a message and ends with exit code 1.
