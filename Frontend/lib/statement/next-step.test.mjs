// Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { analyze, readStatement } from './analyze.ts'
import { replan, writeMessage } from './next-step.ts'

const report = analyze(readStatement(readFileSync(new URL('../../public/sample-statement.csv', import.meta.url), 'utf8')))
const none = { late: [], extra: 0, extraOn: 0 }

test('every finding gets a message with no gaps in it', () => {
  for (const f of report.findings) {
    const m = writeMessage(f, report)
    assert.ok(m.to && m.text.length > 60, f.kind)
    assert.doesNotMatch(m.to + m.text, /undefined|NaN|Invalid/)
  }
})

test('the message for a double payment names the amount and both days', () => {
  const f = report.findings.find((x) => x.kind === 'duplicate')
  const m = writeMessage(f, report)
  assert.equal(m.to, 'Sharma Printers')
  assert.match(m.text, /₹18,500 on 14 Oct .* 15 Oct/)
})

test('no change gives the same forecast', () => {
  assert.deepEqual(replan(report, none), report)
})

test('a late bill moves by a week and does not disappear', () => {
  const rent = report.planned.findIndex((p) => p.vendor === 'Lakshmi Estates')
  const next = replan(report, { ...none, late: [rent] })
  const at = (r, t) => r.days.find((d) => d.date === t).balance
  const due = report.planned[rent].date
  assert.equal(at(next, due) - at(report, due), 62000)
  assert.equal(at(next, due + 7 * 86_400_000), at(report, due + 7 * 86_400_000))
  assert.equal(next.planned[rent].date, due + 7 * 86_400_000)
})

test('extra money counts from the day it arrives', () => {
  const day = report.planned[1].date
  const next = replan(report, { late: [], extra: 25000, extraOn: day })
  for (const [i, d] of report.days.entries())
    assert.equal(next.days[i].balance - d.balance, d.projected && d.date >= day ? 25000 : 0)
})
