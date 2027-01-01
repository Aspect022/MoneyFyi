// What to do about a finding: a message that is ready to send, and a forecast that can be changed.
import { rupees, shortDate, type Finding, type Report } from './analyze.ts'

const DAY = 86_400_000

export interface Message {
  to: string
  text: string
}

/** A short message for the person who can clear this up. Fixed wording, filled in from the statement. */
export function writeMessage(finding: Finding, report: Report): Message {
  const rows = finding.rows.map((id) => report.rows[id])
  const [first, last] = [rows[0], rows[rows.length - 1]]
  switch (finding.kind) {
    case 'duplicate':
      return {
        to: first.vendor,
        text: `Hello, we sent you ${rupees(first.debit)} on ${shortDate(first.date)} and the same amount again on ${shortDate(last.date)}. I think we paid one bill twice. Could you check, and return the second payment if it was a mistake? Thank you.`,
      }
    case 'split':
      return {
        to: 'Whoever makes your payments',
        text: `Hi, there are ${rows.length} payments to ${first.vendor} on ${shortDate(first.date)}, ${rupees(finding.amount)} together. Who made them, and why not as one payment? Please send me the bill too.`,
      }
    case 'unusual':
      return {
        to: first.vendor,
        text: `Hello, we paid you ${rupees(first.debit)} on ${shortDate(first.date)}, which is more than usual. Could you send me the bill for it? Thank you.`,
      }
    case 'new':
      return {
        to: first.vendor,
        text: `Hello, we paid you ${rupees(first.debit)} on ${shortDate(first.date)}. Before we pay you again, could you send me the bill, your GST number and your bank details? Thank you.`,
      }
    case 'missing':
      return {
        to: 'Your bank',
        text: `Hello, in my statement the balance on ${shortDate(first.date, true)} does not match the payments before it. The difference is ${rupees(finding.amount)}. Could you check this and send me a new statement? Thank you.`,
      }
    case 'tax':
      return {
        to: 'Your accountant',
        text: `Hi, we paid ${first.vendor} ${rupees(rows.reduce((s, r) => s + r.debit, 0))} between ${shortDate(first.date)} and ${shortDate(last.date)}. Should we have deducted TDS? I estimate ${rupees(finding.amount)}. Has it been deducted and paid?`,
      }
    case 'cash': {
      const due = report.planned.find((p) => p.amount < 0)
      return {
        to: 'Customers who owe you money',
        text: `Hello, this is a friendly reminder about your open bill. Could you pay it${due ? ` by ${shortDate(due.date)}` : ' this week'}? It would help us a lot. Thank you.`,
      }
    }
  }
}

export interface Change {
  /** Positions in report.planned that are paid a week later */
  late: number[]
  /** Money that is expected to come in */
  extra: number
  /** The day it comes in */
  extraOn: number
}

/** The same forecast, with some bills paid a week later and some extra money coming in. */
export function replan(report: Report, { late, extra, extraOn }: Change): Report {
  const days = report.days.map((d) => {
    if (!d.projected) return d
    let balance = d.balance
    for (const i of late) {
      const bill = report.planned[i]
      if (bill && d.date >= bill.date && d.date < bill.date + 7 * DAY) balance -= bill.amount
    }
    if (d.date >= extraOn) balance += extra
    return { ...d, balance }
  })
  const ahead = days.filter((d) => d.projected)
  return {
    ...report,
    days,
    planned: report.planned.map((p, i) => (late.includes(i) ? { ...p, date: p.date + 7 * DAY } : p)),
    lowest: ahead.length ? ahead.reduce((a, b) => (b.balance < a.balance ? b : a)) : null,
  }
}
