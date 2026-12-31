// Run with: node --test lib/statement/analyze.test.mjs   (Node 22.18 or newer)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { analyze, readAmount, readDate, readStatement, readVendor } from './analyze.ts'

const iso = (d) => (d === null ? null : new Date(d).toISOString().slice(0, 10))

test('dates are read day first', () => {
  assert.equal(iso(readDate('03/11/25')), '2025-11-03')
  assert.equal(iso(readDate('2025-11-03')), '2025-11-03')
  assert.equal(iso(readDate('3 Nov 2025')), '2025-11-03')
  assert.equal(readDate('31/02/2025'), null)
  assert.equal(readDate('Closing balance'), null)
})

test('amounts in Indian formats', () => {
  assert.equal(readAmount('1,25,000.50'), 125000.5)
  assert.equal(readAmount('₹ 900'), 900)
  assert.equal(readAmount('(450.00)'), -450)
  assert.equal(readAmount('450.00 Dr'), -450)
  assert.equal(readAmount(''), 0)
})

test('names come out of bank text', () => {
  assert.equal(readVendor('UPI-SHARMA PRINTERS-sharma@okhdfcbank-532199887766-PAYMENT'), 'Sharma Printers')
  assert.equal(readVendor('UPI/DR/532199887766/RAVI STORES/UTIB/ravi@ybl'), 'Ravi Stores')
  assert.equal(readVendor('NEFT DR-HDFC0000521-LAKSHMI ESTATES-SHOP RENT'), 'Lakshmi Estates')
})

const make = (lines) => readStatement(['Date,Description,Debit,Credit,Balance', ...lines].join('\n'))

test('a quiet statement has no findings', () => {
  const lines = Array.from({ length: 28 }, (_, i) => `${i + 1}/09/2025,Shop sales,,1000,${100000 + (i + 1) * 1000}`)
  assert.deepEqual(analyze(make(lines)).findings, [])
})

test('regular equal payments are not duplicates', () => {
  const lines = Array.from({ length: 4 }, (_, i) => `${i * 7 + 1}/09/2025,Milk Shop,2000,,`)
  assert.equal(analyze(make([...lines, '29/09/2025,Milk Shop,2000,,'])).findings.length, 0)
})

test('a changed balance is found', () => {
  const found = analyze(
    make(['1/9/25,A one,,100,100', '2/9/25,B two,,100,200', '3/9/25,C three,,100,900', '4/9/25,D four,,100,1000', '5/9/25,E five,,100,1100']),
  ).findings
  assert.deepEqual(found.map((f) => [f.kind, f.amount]), [['missing', 600]])
})

test('newest-first statements and a single amount column work', () => {
  const rows = readStatement(
    'Some Bank\nTxn Date,Particulars,Amount,Dr / Cr\n5/9/25,E,5,DR\n4/9/25,D,4,CR\n3/9/25,C,3,DR\n2/9/25,B,2,DR\n1/9/25,A,1,DR',
  )
  assert.deepEqual(rows.map((r) => r.debit - r.credit), [1, 2, 3, -4, 5])
})

test('a file without the right columns is refused with a reason', () => {
  assert.throws(() => readStatement('a,b\n1,2'), /no row of column names/)
})

test('the sample statement shows each kind of problem once', () => {
  const report = analyze(readStatement(readFileSync(new URL('../../public/sample-statement.csv', import.meta.url), 'utf8')))
  for (const f of report.findings) console.log(f.level, '|', f.title, '|', f.why, '|', f.todo)
  console.log(report.planned.map((p) => [new Date(p.date).toISOString().slice(0, 10), p.vendor, p.amount]), report.lowest)
  assert.deepEqual(report.findings.map((f) => f.kind).sort(), ['cash', 'duplicate', 'new', 'split', 'tax', 'unusual'])
})
