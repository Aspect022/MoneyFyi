// Checks a bank statement in the browser. Nothing is uploaded.
// The rules follow Backend/ai_engine (FraudGuard, ComplianceMate, CashflowOracle),
// but every payment is compared with the earlier payments in the same statement.

export interface Row {
  id: number
  /** Milliseconds, UTC midnight */
  date: number
  text: string
  vendor: string
  ref: string
  debit: number
  credit: number
  balance: number | null
}

export type FindingKind = 'duplicate' | 'split' | 'unusual' | 'new' | 'missing' | 'tax' | 'cash'

export interface Finding {
  id: string
  kind: FindingKind
  level: 'high' | 'medium' | 'low'
  title: string
  why: string
  todo: string
  amount: number
  rows: number[]
}

export interface DayPoint {
  date: number
  balance: number
  projected: boolean
}

export interface Report {
  rows: Row[]
  findings: Finding[]
  days: DayPoint[]
  from: number
  to: number
  moneyIn: number
  moneyOut: number
  lowest: DayPoint | null
  planned: { date: number; vendor: string; amount: number }[]
}

const DAY = 86_400_000
export const rupees = (n: number) =>
  `${n < 0 ? '-' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`
export const shortDate = (d: number, year = false) =>
  new Date(d).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(year && { year: 'numeric' }),
    timeZone: 'UTC',
  })

// ---------- Reading the file ----------

export function splitCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') cell += text[++i]
      else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === ',' || c === '\t') {
      row.push(cell.trim())
      cell = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell.trim())
      if (row.some(Boolean)) rows.push(row)
      row = []
      cell = ''
    } else cell += c
  }
  row.push(cell.trim())
  if (row.some(Boolean)) rows.push(row)
  return rows
}

const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')

/** Reads Indian dates (day first), ISO dates, and dates such as "5 Nov 2025". */
export function readDate(value: string): number | null {
  const v = value.trim()
  let y: number, m: number, d: number
  let hit = v.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)
  if (hit) [y, m, d] = [+hit[1], +hit[2], +hit[3]]
  else if ((hit = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/))) [d, m, y] = [+hit[1], +hit[2], +hit[3]]
  else if ((hit = v.match(/^(\d{1,2})[-\s]([a-z]{3})[a-z]*[-\s,]+(\d{2,4})/i)))
    [d, m, y] = [+hit[1], MONTHS.indexOf(hit[2].toLowerCase()) + 1, +hit[3]]
  else return null
  if (y < 100) y += 2000
  const time = Date.UTC(y, m - 1, d)
  const check = new Date(time)
  return check.getUTCMonth() === m - 1 && check.getUTCDate() === d ? time : null
}

export function readAmount(value = ''): number {
  const text = value.replace(/[₹,\s]|INR|Rs\.?/gi, '')
  const hit = text.match(/^\(?([+-]?\d*\.?\d+)\)?(cr|dr)?/i)
  if (!hit) return 0
  const n = Number(hit[1])
  return text.startsWith('(') || hit[2]?.toLowerCase() === 'dr' ? -Math.abs(n) : n
}

const NOISE =
  /^(upi|neft|imps|rtgs|ach|nach|ecs|dr|cr|d|c|p2m|p2a|p2p|to|by|transfer|tfr|trf|pos|payment|pay|chq|cheque|inb|mb|bil|mmt|\d+|[a-z]{4}0\w{6}|\S+@\S+)$/i

/** Takes the name of the other side out of a bank's own text. */
export function readVendor(text: string): string {
  const parts = text
    .split(/[-/:*|]+/)
    .map((p) => p.trim().replace(/^(upi|neft|imps|rtgs|ach|nach|to|by)(\s+(dr|cr|d|c))?(\s+|$)/i, ''))
    .filter(Boolean)
  const name = parts.find((p) => /[a-z]{3}/i.test(p) && !NOISE.test(p) && !/^[a-z]*\d{5,}/i.test(p)) ?? text
  const clean = name.replace(/\s+/g, ' ').trim()
  return clean === clean.toUpperCase()
    ? clean.toLowerCase().replace(/(^|\s)\w/g, (c) => c.toUpperCase())
    : clean
}

const COLUMNS = {
  date: /^(txn |transaction |tran |posting )?date$/i,
  text: /narration|description|particular|details|remarks/i,
  ref: /ref|chq|cheque|utr/i,
  debit: /debit|withdraw|paid out|^dr\b/i,
  credit: /credit|deposit|paid in|^cr\b/i,
  balance: /balance/i,
  amount: /^(txn |transaction )?amount/i,
  type: /^(type|dr\s*\/\s*cr|cr\s*\/\s*dr)$/i,
}

export function readStatement(csv: string): Row[] {
  const table = splitCsv(csv.replace(/^\uFEFF/, ''))
  const col: Partial<Record<keyof typeof COLUMNS, number>> = {}
  const head = table.findIndex((cells) => {
    const at = (r: RegExp) => cells.findIndex((c) => r.test(c))
    return at(COLUMNS.date) >= 0 && at(COLUMNS.text) >= 0 && (at(COLUMNS.debit) >= 0 || at(COLUMNS.amount) >= 0)
  })
  if (head < 0)
    throw new Error(
      'This file has no row of column names we know. It needs a date, a description, and either debit and credit columns or an amount.',
    )
  // Amount columns first, so "Dr / Cr" is never read as a debit column.
  const taken = new Set<number>()
  for (const key of ['type', 'date', 'text', 'balance', 'debit', 'credit', 'amount', 'ref'] as const) {
    const i = table[head].findIndex((c, n) => !taken.has(n) && COLUMNS[key].test(c))
    if (i >= 0) {
      col[key] = i
      taken.add(i)
    }
  }
  const rows: Row[] = []
  for (const cells of table.slice(head + 1)) {
    const get = (k: keyof typeof COLUMNS) => (col[k] === undefined ? '' : cells[col[k]!] ?? '')
    const date = readDate(get('date'))
    if (date === null) continue
    let debit = Math.abs(readAmount(get('debit')))
    let credit = Math.abs(readAmount(get('credit')))
    if (col.amount !== undefined && !debit && !credit) {
      const n = readAmount(get('amount'))
      if (n < 0 || /^d/i.test(get('type'))) debit = Math.abs(n)
      else credit = n
    }
    if (!debit && !credit) continue
    const text = get('text')
    rows.push({
      id: rows.length,
      date,
      text,
      vendor: readVendor(text),
      ref: get('ref').replace(/^0+$/, ''),
      debit,
      credit,
      balance: get('balance') ? readAmount(get('balance')) : null,
    })
  }
  if (rows.length < 5) throw new Error('This file has fewer than five payments, so there is not enough to compare.')
  // Some banks list the newest payment first.
  if (rows[0].date > rows[rows.length - 1].date) rows.reverse()
  return rows.map((r, id) => ({ ...r, id }))
}

// ---------- Checks ----------

const key = (vendor: string) => vendor.toLowerCase().replace(/[^a-z0-9]/g, '')
const middle = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0

function byVendor(rows: Row[]): Row[][] {
  const map = new Map<string, Row[]>()
  for (const r of rows) map.set(key(r.vendor), [...(map.get(key(r.vendor)) ?? []), r])
  return [...map.values()]
}

/** Limits for tax deducted at source, from April 2025. */
const TDS = [
  { word: /\brent\b|\blease\b/i, limit: 50_000, rate: 10, what: 'rent above ₹50,000 a month' },
  { word: /consult|professional|legal|audit|advocate|\bca\b/i, limit: 50_000, rate: 10, what: 'professional fees above ₹50,000 a year' },
  { word: /contract|labour|fabricat|construction|interior/i, limit: 30_000, rate: 1, what: 'a single contractor payment above ₹30,000' },
  { word: /commission|brokerage/i, limit: 20_000, rate: 2, what: 'commission above ₹20,000 a year' },
]

export function findProblems(rows: Row[]): Finding[] {
  const out: Finding[] = []
  const used = new Set<number>()
  const paid = rows.filter((r) => r.debit > 0)
  const usual = middle(paid.map((r) => r.debit))
  const add = (f: Omit<Finding, 'id'>) => {
    f.rows.forEach((r) => used.add(r))
    out.push({ ...f, id: `${f.kind}-${f.rows[0]}` })
  }

  // The same reference, or the same amount to the same name within three days.
  for (const list of byVendor(paid))
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1]
      const b = list[i]
      const days = (b.date - a.date) / DAY
      const sameRef = !!a.ref && a.ref === b.ref
      if (a.debit !== b.debit || (!sameRef && (days > 3 || a.debit < 1000))) continue
      // Several equal payments in a row are a split payment, checked below.
      if (list.filter((r) => r.debit === a.debit && Math.abs(r.date - a.date) <= DAY).length > 2) continue
      add({
        kind: 'duplicate',
        level: 'high',
        title: `${a.vendor} may have been paid twice`,
        why: `${rupees(a.debit)} went out on ${shortDate(a.date)} and again on ${shortDate(b.date)}${sameRef ? ', with the same reference number' : ''}.`,
        todo: 'Ask them to confirm. If it was a mistake, ask for the money back.',
        amount: b.debit,
        rows: [a.id, b.id],
      })
    }

  // Four or more payments to one name on one day.
  for (const list of byVendor(paid)) {
    const days = new Map<number, Row[]>()
    list.forEach((r) => days.set(r.date, [...(days.get(r.date) ?? []), r]))
    for (const [date, group] of days)
      if (group.length >= 4) {
        const sum = group.reduce((s, r) => s + r.debit, 0)
        add({
          kind: 'split',
          level: 'high',
          title: `${group.length} payments to ${group[0].vendor} in one day`,
          why: `Together they come to ${rupees(sum)} on ${shortDate(date)}. Splitting a payment can hide its size.`,
          todo: 'Find out who made these payments, and why they were not made as one.',
          amount: sum,
          rows: group.map((r) => r.id),
        })
      }
  }

  for (const list of byVendor(paid))
    list.forEach((r, i) => {
      if (used.has(r.id)) return
      const before = list.slice(0, i).map((x) => x.debit)
      const normal = middle(before)
      if (before.length >= 3 && r.debit > normal * 3)
        add({
          kind: 'unusual',
          level: 'high',
          title: `${r.vendor} was paid ${(r.debit / normal).toFixed(1)} times the usual amount`,
          why: `They usually get about ${rupees(normal)}. On ${shortDate(r.date)} they got ${rupees(r.debit)}.`,
          todo: 'Match this payment with the bill.',
          amount: r.debit,
          rows: [r.id],
        })
      // The first weeks have no history, so everyone would look new.
      else if (!before.length && r.date - rows[0].date > 30 * DAY && r.debit >= Math.max(40_000, usual * 4))
        add({
          kind: 'new',
          level: 'medium',
          title: `Large first payment to ${r.vendor}`,
          why: `${rupees(r.debit)} on ${shortDate(r.date)}, and no earlier payment to this name in the statement.`,
          todo: 'Check their bank details and GST number before you pay them again.',
          amount: r.debit,
          rows: [r.id],
        })
    })

  // Every balance should follow from the one before it.
  for (let i = 1; i < rows.length; i++) {
    const [a, b] = [rows[i - 1], rows[i]]
    if (a.balance === null || b.balance === null) continue
    const gap = b.balance - (a.balance - b.debit + b.credit)
    if (Math.abs(gap) > 1)
      add({
        kind: 'missing',
        level: 'medium',
        title: `The balance does not add up on ${shortDate(b.date)}`,
        why: `It is ${rupees(Math.abs(gap))} ${gap < 0 ? 'lower' : 'higher'} than the payments before it explain. A row may be missing or changed.`,
        todo: 'Download the statement again from the bank and compare.',
        amount: Math.abs(gap),
        rows: [b.id],
      })
  }

  for (const list of byVendor(paid)) {
    const rule = TDS.find((t) => t.word.test(list.map((r) => r.text).join(' ')))
    if (!rule) continue
    const over = list.filter((r) => r.debit > rule.limit)
    if (over.length)
      add({
        kind: 'tax',
        level: 'low',
        title: `Tax may need to be deducted for ${over[0].vendor}`,
        why: `${over.length > 1 ? `${over.length} payments are` : 'One payment is'} above the limit. TDS at ${rule.rate}% applies to ${rule.what}, which here is ${rupees((over.reduce((s, r) => s + r.debit, 0) * rule.rate) / 100)} in total.`,
        todo: 'Ask your accountant if the tax was deducted and paid.',
        amount: (over.reduce((s, r) => s + r.debit, 0) * rule.rate) / 100,
        rows: over.map((r) => r.id),
      })
  }
  return out
}

// ---------- The next 30 days ----------

/** Payments that came at least twice, about a month apart, for about the same amount. */
export function findMonthly(rows: Row[]) {
  const out: { vendor: string; day: number; amount: number; rows: Row[] }[] = []
  const end = rows[rows.length - 1].date
  for (const list of byVendor(rows)) {
    const months = new Set(list.map((r) => new Date(r.date).getUTCMonth()))
    if (months.size < 2 || list.length !== months.size) continue
    // It has stopped if the latest one never came.
    if (end - list[list.length - 1].date > 35 * DAY) continue
    const sums = list.map((r) => r.credit - r.debit)
    const mid = middle(sums)
    const day = (r: Row) => new Date(r.date).getUTCDate()
    if (sums.every((s) => Math.abs(s - mid) <= Math.abs(mid) * 0.15) && list.every((r) => Math.abs(day(r) - day(list[0])) <= 4))
      out.push({ vendor: list[0].vendor, day: middle(list.map(day)), amount: mid, rows: list })
  }
  return out
}

export function lookAhead(rows: Row[], skip: Set<number>, days = 30) {
  const last = rows[rows.length - 1]
  if (last.balance === null) return { days: [] as DayPoint[], planned: [] as Report['planned'] }
  const byDay = new Map<number, number>()
  rows.forEach((r) => r.balance !== null && byDay.set(r.date, r.balance))
  const points: DayPoint[] = [...byDay].map(([date, balance]) => ({ date, balance, projected: false }))

  const monthly = findMonthly(rows)
  const fixed = new Set(monthly.flatMap((m) => m.rows.map((r) => r.id)))
  const span = Math.max(1, (last.date - rows[0].date) / DAY + 1)
  // One-off problems should not repeat in the forecast.
  const drift =
    rows.filter((r) => !fixed.has(r.id) && !skip.has(r.id)).reduce((s, r) => s + r.credit - r.debit, 0) / span

  const planned: Report['planned'] = []
  let balance = last.balance
  for (let i = 1; i <= days; i++) {
    const date = last.date + i * DAY
    const now = new Date(date)
    const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate()
    balance += drift
    for (const m of monthly)
      if (Math.min(m.day, monthEnd) === now.getUTCDate()) {
        balance += m.amount
        planned.push({ date, vendor: m.vendor, amount: m.amount })
      }
    points.push({ date, balance: Math.round(balance), projected: true })
  }
  return { days: points, planned }
}

export function analyze(rows: Row[]): Report {
  const findings = findProblems(rows)
  const odd = new Set(findings.filter((f) => ['duplicate', 'split', 'unusual', 'new'].includes(f.kind)).flatMap((f) => f.rows))
  const { days, planned } = lookAhead(rows, odd)
  const ahead = days.filter((d) => d.projected)
  const lowest = ahead.length ? ahead.reduce((a, b) => (b.balance < a.balance ? b : a)) : null
  const span = (rows[rows.length - 1].date - rows[0].date) / DAY + 1
  const moneyOut = rows.reduce((s, r) => s + r.debit, 0)
  const week = (moneyOut / span) * 7
  if (lowest && lowest.balance < week) {
    const big = planned.filter((p) => p.amount < 0 && p.date <= lowest.date).sort((a, b) => a.amount - b.amount)[0]
    findings.push({
      id: 'cash',
      kind: 'cash',
      level: lowest.balance < 0 ? 'high' : 'medium',
      title:
        lowest.balance < 0
          ? `You could run out of money around ${shortDate(lowest.date)}`
          : `Money gets tight around ${shortDate(lowest.date)}`,
      why: `At this pace the balance ${lowest.balance < 0 ? 'falls to' : 'drops to about'} ${rupees(lowest.balance)}. You usually spend ${rupees(week)} a week.`,
      todo: big
        ? `Collect what customers owe you before ${big.vendor} is due on ${shortDate(big.date)}.`
        : 'Collect what customers owe you, and delay payments that can wait.',
      amount: Math.max(0, week - lowest.balance),
      rows: [],
    })
  }
  const rank = { high: 0, medium: 1, low: 2 }
  findings.sort((a, b) => rank[a.level] - rank[b.level] || b.amount - a.amount)
  return {
    rows,
    findings,
    days,
    planned,
    lowest,
    from: rows[0].date,
    to: rows[rows.length - 1].date,
    moneyIn: rows.reduce((s, r) => s + r.credit, 0),
    moneyOut,
  }
}
