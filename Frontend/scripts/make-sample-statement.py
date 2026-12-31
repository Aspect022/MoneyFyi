"""Writes public/sample-statement.csv: three made-up months of a small stationery shop.

The shop, the names and the numbers are invented. The problems in it are on purpose:
a bill paid twice, a split payment, a bill far above normal, a large first payment,
rent above the TDS limit, and a month end where money runs short.
"""

import csv
import random
from datetime import date, timedelta
from pathlib import Path

random.seed(11)
rows = []


def add(day, text, out=0, into=0):
    rows.append([day, text, out, into])


def upi(name, bank="okhdfcbank"):
    return f"UPI-{name}-{name.split()[0].lower()}@{bank}-{random.randint(10**11, 10**12 - 1)}-PAYMENT"


start, end = date(2026, 9, 1), date(2026, 11, 28)
day = start
while day <= end:
    if day.weekday() != 6:
        add(day, "SHOP SALES-UPI SETTLEMENT-SHOP QR", into=random.randint(52, 94) * 100)
    if day.weekday() == 1:
        add(day, upi("PRAKASH PAPER MART"), out=random.randint(148, 172) * 100)
    if day.weekday() == 4:
        add(day, upi("NAVNEET NOTEBOOKS"), out=random.randint(86, 104) * 100)
    if day.day in (9, 23):
        add(day, upi("RAPID COURIER", "ybl"), out=random.randint(21, 29) * 100)
    if day.day == 3:
        add(day, "NEFT DR-HDFC0000521-LAKSHMI ESTATES-SHOP RENT", out=62000)
    if day.day == 1:
        add(day, "ACH D-CITY ELECTRICITY BOARD-BILL", out=random.randint(58, 64) * 100)
    if day.day == 7:
        add(day, "NEFT DR-SBIN0004411-KAVITA RAO-SALARY", out=22000)
        add(day, "NEFT DR-SBIN0004411-IMRAN SHAIKH-SALARY", out=18000)
    if day.day == 20 and day.month != 11:
        add(day, "NEFT CR-ICIC0001203-GREENFIELD SCHOOL-BULK ORDER", into=random.randint(84, 92) * 1000)
    day += timedelta(1)

# The problems
add(date(2026, 10, 14), upi("SHARMA PRINTERS"), out=18500)
add(date(2026, 10, 15), upi("SHARMA PRINTERS"), out=18500)
add(date(2026, 11, 13), upi("NAVNEET NOTEBOOKS"), out=46800)
for _ in range(5):
    add(date(2026, 11, 18), upi("QUICK SUPPLY CO", "paytm"), out=9900)
add(date(2026, 11, 25), "IMPS-VERTEX TRADERS-PUNB0112300-ADVANCE", out=85000)

rows.sort(key=lambda r: r[0])
balance = 214300
out_file = Path(__file__).parents[1] / "public" / "sample-statement.csv"
with out_file.open("w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["Date", "Narration", "Chq./Ref.No.", "Withdrawal Amt.", "Deposit Amt.", "Closing Balance"])
    for d, text, out, into in rows:
        balance += into - out
        ref = random.randint(10**11, 10**12 - 1)
        w.writerow([d.strftime("%d/%m/%y"), text, ref, f"{out:.2f}" if out else "", f"{into:.2f}" if into else "", f"{balance:.2f}"])
print(len(rows), "rows, closing balance", balance)
