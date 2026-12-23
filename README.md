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

### Save an order

Give a product name, a quantity and a unit price for each line of the order:

```bash
node src/save-order.mjs --date 2026-01-31 "Coffee" 3 0.10 "Green tea" 1 0.20
```

This adds the order to `orders.json` in the folder where you run the command, and prints its id. The file is created on the first save and holds a list of all saved orders:

```json
[
  {
    "id": "0b0f6c1e-6d0f-4c55-9a53-2f1f5f0f7a11",
    "date": "2026-01-31",
    "status": "active",
    "lines": [
      {
        "name": "Coffee",
        "quantity": 3,
        "price": 10
      },
      {
        "name": "Green tea",
        "quantity": 1,
        "price": 20
      }
    ]
  }
]
```

Each order gets its own unique `id`, and a new order has the status `active`. On the command line the unit price is an amount such as `12.50`, with a point and at most two decimals. In the file, `price` is in whole cents.

- `--date` is the order date as `YYYY-MM-DD`. Without it, the date is today.
- `--file` is the file to save to, for example `--file data/orders.json`. The folder must already exist.
- If a product name starts with a dash, put `--` after the options and before the first name: `node src/save-order.mjs -- "-10C freezer bag" 1 2.50`.

A product name cannot be empty or contain control characters, a quantity is a whole number of at least 1, and a unit price is 0 or more. If the input or the existing file is invalid, the command prints a message, ends with exit code 1 and leaves the file unchanged. Do not run several saves on the same file at the same time.

Git does not ignore `orders.json`, so take care not to commit real orders.

### Export the orders of one month

Give the month as `YYYY-MM`:

```bash
node src/export-orders.mjs 2026-01
```

This reads `orders.json` in the folder where you run the command, and writes the orders dated in that month to `orders-2026-01.csv` in the same folder. An existing file with that name is overwritten. The order saved above gives:

```csv
id,date,status,lines,total
0b0f6c1e-6d0f-4c55-9a53-2f1f5f0f7a11,2026-01-31,active,2,0.50
```

There is one row for each order, sorted by date and then by id. `lines` is the number of lines in the order. `total` is an amount such as `12.50`, not in cents, and does not include tax or shipping. Cancelled orders are included, with the status `cancelled`. A month without orders gives a file with only the header row.

Use `--file` to read the orders from another file: `node src/export-orders.mjs --file data/orders.json 2026-01`. The CSV file is still written to the folder where you run the command.

If the month is invalid, or the orders file is missing or invalid, the command prints a message, ends with exit code 1 and writes no CSV file. Git does not ignore the CSV files either, so take care not to commit them.

### Show a monthly report

Give the month as `YYYY-MM`:

```bash
node src/report.mjs 2026-01
```

This reads `orders.json` in the folder where you run the command, and prints the number of orders dated in that month, their sum and the average order. The order saved above gives:

```text
Orders: 1
Sum: 0.50
Average: 0.50
```

Cancelled orders are left out of all three figures. The sum and the average are amounts such as `12.50`, not in cents, and do not include tax or shipping. The average is rounded to a whole cent, with half a cent rounded up. A month with no orders to count shows `0` orders, and `0.00` for the sum and the average.

Use `--file` to read the orders from another file: `node src/report.mjs --file data/orders.json 2026-01`. A missing file counts as having no orders, so check the path if you see zeros that you do not expect.

If the month or the orders file is invalid, the command prints a message and ends with exit code 1.

### List all orders

```bash
node src/list-orders.mjs
```

This reads `orders.json` in the folder where you run the command, and prints the id, date, status and total of every saved order. With the order saved above and a later one, it prints:

```text
7c9e6679-7425-40de-944b-e07fc1f90ae7  2026-02-03  active  12.50
0b0f6c1e-6d0f-4c55-9a53-2f1f5f0f7a11  2026-01-31  active  0.50
```

The newest order date comes first. Orders with the same date show the most recently saved first. The total is an amount such as `12.50`, not in cents, and does not include tax or shipping. Cancelled orders are included, with the status `cancelled`. A line break or another hidden character in an id is shown as `?`.

Use `--file` to read the orders from another file: `node src/list-orders.mjs --file data/orders.json`.

If there are no orders, the command prints `No orders found.`. A missing or empty file counts as having no orders, so check the path if you do not expect this message. If the file is invalid, the command prints a message and ends with exit code 1. The command never changes the file.

### Cancel an order

Give the id of the order, as printed when you saved it or shown in the list:

```bash
node src/cancel-order.mjs 0b0f6c1e-6d0f-4c55-9a53-2f1f5f0f7a11
```

This sets the status of the order to `cancelled` in `orders.json` in the folder where you run the command, and prints:

```text
Cancelled order 0b0f6c1e-6d0f-4c55-9a53-2f1f5f0f7a11 in orders.json
```

The order stays in the file and in the list, and nothing else about it changes. There is no command to undo a cancellation. If the order is already cancelled, the command says so and leaves the file unchanged.

Use `--file` to cancel an order in another file: `node src/cancel-order.mjs --file data/orders.json 0b0f6c1e-6d0f-4c55-9a53-2f1f5f0f7a11`.

If the id is missing or unknown, or the orders file is missing or invalid, the command prints a message, ends with exit code 1 and leaves the file unchanged. Do not cancel an order while another command is saving to the same file.
