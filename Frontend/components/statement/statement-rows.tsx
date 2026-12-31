'use client'

import { useEffect, useRef } from 'react'
import { rupees, shortDate, type Row } from '@/lib/statement/analyze'
import { cn } from '@/lib/utils'

/** The statement itself, scrolled to the rows a finding is about. */
export function StatementRows({ rows, marked }: { rows: Row[]; marked: Set<number> }) {
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const first = box.current?.querySelector<HTMLElement>('[data-marked]')
    if (!box.current || !first) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    box.current.scrollTo({ top: first.offsetTop - box.current.clientHeight / 3, behavior: still ? 'auto' : 'smooth' })
  }, [marked])

  return (
    <div ref={box} tabIndex={0} className="relative h-[30rem] overflow-auto rounded-lg border bg-card">
      <table className="w-full text-sm">
        <thead className="sticky top-0 z-10 bg-card">
          <tr className="text-left text-muted-foreground">
            <th className="px-4 py-3 font-medium">Date</th>
            <th className="py-3 font-medium">Name</th>
            <th className="px-4 py-3 text-right font-medium">Amount</th>
            <th className="hidden py-3 pr-4 text-right font-medium sm:table-cell">Balance</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const on = marked.has(r.id)
            return (
              <tr
                key={r.id}
                data-marked={on || undefined}
                className={cn('border-t transition-colors', on && 'bg-amber-100 dark:bg-amber-900/50')}
              >
                <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">{shortDate(r.date)}</td>
                <td className={cn('max-w-40 truncate py-2.5', on && 'font-semibold')} title={r.text}>
                  {r.vendor}
                </td>
                <td
                  className={cn(
                    'whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums',
                    r.credit > 0 && 'text-primary',
                    on && 'font-semibold',
                  )}
                >
                  {r.credit > 0 ? `+${rupees(r.credit)}` : rupees(r.debit)}
                </td>
                <td className="hidden whitespace-nowrap py-2.5 pr-4 text-right font-mono tabular-nums text-muted-foreground sm:table-cell">
                  {r.balance === null ? '' : rupees(r.balance)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
