'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { BalanceChart } from '@/components/statement/balance-chart'
import { rupees, shortDate, type Report } from '@/lib/statement/analyze'
import { replan } from '@/lib/statement/next-step'
import { cn } from '@/lib/utils'

const MOST = 10_000_000

/** The next 30 days, and what changes if a bill waits or a customer pays. */
export function Forecast({ report }: { report: Report }) {
  const ahead = report.days.filter((d) => d.projected)
  const [late, setLate] = useState<number[]>([])
  const [amount, setAmount] = useState('')
  const [on, setOn] = useState(Math.min(4, ahead.length - 1))

  const extra = Math.min(Number(amount.replace(/\D/g, '')) || 0, MOST)
  const next = replan(report, { late, extra, extraOn: ahead[on].date })
  const changed = late.length > 0 || extra > 0
  const lowest = next.lowest!
  const bills = report.planned.map((p, i) => ({ ...p, i })).filter((p) => p.amount < 0)

  return (
    <div className="space-y-4">
      <p aria-live="polite" className="max-w-2xl text-sm text-muted-foreground">
        {changed ? 'With your changes' : 'Based on your monthly bills and the pace of everything else'}, the lowest point
        is{' '}
        <strong className={lowest.balance < 0 ? 'text-red-700 dark:text-red-400' : 'text-foreground'}>
          {rupees(lowest.balance)} on {shortDate(lowest.date)}
        </strong>
        .{changed && lowest.balance >= 0 && report.lowest!.balance < 0 && ' You stay above zero.'}
      </p>
      <BalanceChart report={next} />

      <div className="grid gap-8 pt-2 lg:grid-cols-2">
        {bills.length > 0 && (
          <div>
            <h3 className="font-semibold">What if a bill waits?</h3>
            <ul className="mt-2 divide-y">
              {bills.map((b) => {
                const waits = late.includes(b.i)
                return (
                  <li key={b.i} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{b.vendor}</span>
                      <span className={cn('text-muted-foreground', waits && 'font-medium text-primary')}>
                        {rupees(-b.amount)} on {shortDate(next.planned[b.i].date)}
                      </span>
                    </span>
                    <Button
                      size="sm"
                      variant={waits ? 'default' : 'outline'}
                      aria-pressed={waits}
                      onClick={() => setLate(waits ? late.filter((x) => x !== b.i) : [...late, b.i])}
                    >
                      A week later
                    </Button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
        <div>
          <h3 className="font-semibold">What if a customer pays?</h3>
          <div className="mt-4 space-y-5 text-sm">
            <label className="block">
              <span className="block text-muted-foreground">Amount in rupees</span>
              <Input
                inputMode="numeric"
                placeholder="25,000"
                value={amount && extra ? extra.toLocaleString('en-IN') : ''}
                onChange={(e) => setAmount(e.target.value)}
                className="mt-1 max-w-48"
              />
            </label>
            <label className="block">
              <span className="block text-muted-foreground">Arrives on {shortDate(ahead[on].date)}</span>
              <input
                type="range"
                min={0}
                max={ahead.length - 1}
                value={on}
                onChange={(e) => setOn(Number(e.target.value))}
                className="mt-2 block w-full max-w-sm accent-primary"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  )
}
