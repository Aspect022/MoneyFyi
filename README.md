# MoneyFyi

Checks a small business's bank statement and points at the rows that look wrong. The file never leaves the browser.

[![Watch the demo](Docs/cover.webp)](https://jayeshrl.vercel.app/projects?project=moneyfyi)

**[Watch the demo](https://jayeshrl.vercel.app/projects?project=moneyfyi)** or **[check a statement yourself](https://money-fyi.vercel.app/upload)**. There is a sample if you have no file at hand.

## The problem

A small shop makes more than a hundred payments in three months. Nobody compares them line by line, so a bill that was paid twice stays hidden until the money is missing. Accounting software helps, but someone has to type everything in first. The bank statement already has all of it.

## What it finds

| Check | Rule |
| --- | --- |
| Paid twice | Same amount to the same name within three days, or the same reference number |
| Split payment | Four or more payments to one name on one day |
| Unusual amount | More than three times what this supplier usually gets |
| Large first payment | No earlier payment to this name in the statement |
| Balance does not add up | A row is missing or was changed |
| Tax to deduct | Rent, fees, contractors and commission above the TDS limits of April 2025 |
| Money runs short | Monthly bills and the usual pace, carried 30 days ahead |

Every finding shows its rows in the statement and writes a message you can send, for example to the supplier who was paid twice. You can also change the forecast: pay a bill a week later, or add money a customer owes you, and see if you stay above zero.

## How it works

```
CSV file -> read columns and Indian date and amount formats -> group payments by name -> seven checks -> 30-day forecast
```

It is ordinary code with fixed rules. There is no AI in the check, so the same file always gives the same answer, and every warning can be explained.

- `Frontend/lib/statement/analyze.ts`: reading the file, the checks and the forecast
- `Frontend/lib/statement/next-step.ts`: the messages and the changed forecast

## What to know

- It reads CSV files. PDF statements, scans and photos do not work yet.
- It can miss things, or point at payments that are fine. It has not been tested on real businesses, so there is no accuracy figure.
- The dashboard, transactions, reports and settings screens are the design from Mumbai Hacks 2025, with made-up data. Each one says so.
- `Backend/` is the hackathon's FastAPI service. It runs on your computer and is not connected to the website.

## Run it

```bash
cd Frontend
npm install
npm run dev
npm test     # Node 22.18 or newer
```

The first idea is in the [hackathon pitch](Docs/hackathon-pitch.md).

[MIT](LICENSE)
