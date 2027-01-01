'use client'

import { useMemo, useRef, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { AlertTriangle, CheckCircle2, FileUp, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { FindingStep } from '@/components/statement/finding-step'
import { Forecast } from '@/components/statement/forecast'
import { StatementRows } from '@/components/statement/statement-rows'
import { analyze, readStatement, rupees, shortDate, type Finding, type Report } from '@/lib/statement/analyze'
import { cn } from '@/lib/utils'

const LEVEL = {
  high: { label: 'Check now', text: 'text-red-700 dark:text-red-400', dot: 'bg-red-600' },
  medium: { label: 'Check soon', text: 'text-amber-700 dark:text-amber-400', dot: 'bg-amber-500' },
  low: { label: 'Good to know', text: 'text-muted-foreground', dot: 'bg-muted-foreground' },
}

export default function CheckStatementPage() {
  const [report, setReport] = useState<Report | null>(null)
  const [name, setName] = useState('')
  const [problem, setProblem] = useState('')
  const [chosen, setChosen] = useState<Finding | null>(null)
  const [count, setCount] = useState(0)

  const read = (text: string, label: string) => {
    try {
      const next = analyze(readStatement(text))
      setReport(next)
      setCount((n) => n + 1)
      setChosen(next.findings.find((f) => f.rows.length) ?? null)
      setName(label)
      setProblem('')
      window.scrollTo({ top: 0 })
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'We could not read this file.')
    }
  }

  const trySample = async () => {
    try {
      const res = await fetch('/sample-statement.csv')
      if (!res.ok) throw new Error()
      read(await res.text(), 'Sample: a small stationery shop')
    } catch {
      setProblem('The sample did not load. Check your connection and try again.')
    }
  }

  const drop = useDropzone({
    accept: { 'text/csv': ['.csv'], 'application/vnd.ms-excel': ['.csv'] },
    maxSize: 10 * 1024 * 1024,
    multiple: false,
    noClick: true,
    noKeyboard: true,
    onDrop: async (files, refused) => {
      if (refused.length) setProblem('Choose a CSV file of up to 10 MB. Most banks offer one next to the PDF.')
      else if (files[0]) read(await files[0].text(), files[0].name)
    },
  })

  return (
    <div {...drop.getRootProps()} className="mx-auto max-w-6xl space-y-8 outline-none">
      <input {...drop.getInputProps()} aria-label="Bank statement as a CSV file" />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-balance text-3xl font-bold tracking-tight">Check a bank statement</h1>
          <p className="mt-2 max-w-xl text-muted-foreground">
            {report
              ? `${name}. ${report.rows.length} payments, ${shortDate(report.from)} to ${shortDate(report.to, true)}.`
              : 'Find payments made twice, amounts that look wrong, and weeks when money may run short.'}
          </p>
        </div>
        {report && (
          <Button variant="outline" onClick={drop.open}>
            Check another file
          </Button>
        )}
      </div>

      {problem && (
        <p
          role="alert"
          className="flex gap-2 rounded-lg bg-red-50 p-4 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200"
        >
          <AlertTriangle className="h-5 w-5 shrink-0" />
          {problem}
        </p>
      )}

      {report ? (
        <Results key={count} report={report} chosen={chosen} choose={setChosen} />
      ) : (
        <Card
          className={cn(
            'flex min-h-80 flex-col items-center justify-center gap-5 border-2 border-dashed p-8 text-center transition-colors',
            drop.isDragActive && 'border-primary bg-primary/5',
          )}
        >
          <FileUp className="h-12 w-12 text-primary" strokeWidth={1.5} />
          <div>
            <p className="text-xl font-semibold">{drop.isDragActive ? 'Drop it here' : 'Drop your statement here'}</p>
            <p className="mt-1 text-sm text-muted-foreground">A CSV file from your bank</p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <Button size="lg" onClick={drop.open}>
              Choose a file
            </Button>
            <Button size="lg" variant="outline" onClick={trySample}>
              Try a sample
            </Button>
          </div>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Lock className="h-4 w-4 shrink-0" />
            The file is read in your browser. It is not uploaded.
          </p>
        </Card>
      )}
    </div>
  )
}

function Results({ report, chosen, choose }: { report: Report; chosen: Finding | null; choose: (f: Finding) => void }) {
  const chart = useRef<HTMLElement>(null)
  const table = useRef<HTMLElement>(null)
  const marked = useMemo(() => new Set(chosen?.rows ?? []), [chosen])
  const [done, setDone] = useState<string[]>([])
  const { findings, lowest } = report
  const left = findings.length - done.length

  const open = (f: Finding) => {
    choose(f)
    // On phones the rows are below the list.
    const part = f.kind === 'cash' ? chart.current : window.innerWidth < 1024 ? table.current : null
    part?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="found">
          <h2 id="found" className="mb-3 text-lg font-semibold">
            {!findings.length
              ? 'Nothing looks wrong'
              : left
                ? `${left} ${left === 1 ? 'thing' : 'things'} to check`
                : 'Everything is checked'}
          </h2>
          {findings.length ? (
            <ul className="space-y-2">
              {findings.map((f) => {
                const on = chosen?.id === f.id
                const level = LEVEL[f.level]
                const checked = done.includes(f.id)
                return (
                  <li
                    key={f.id}
                    className={cn(
                      'rounded-lg border bg-card transition-colors hover:border-primary',
                      on && 'border-primary ring-1 ring-primary',
                    )}
                  >
                    <button
                      onClick={() => open(f)}
                      aria-expanded={on}
                      className="w-full rounded-lg p-4 text-left"
                    >
                      <span className="flex items-baseline justify-between gap-4">
                        <span className={cn('font-semibold', checked && 'font-normal text-muted-foreground line-through')}>
                          {f.title}
                        </span>
                        {f.kind !== 'cash' && (
                          <span className="shrink-0 font-mono text-sm tabular-nums">{rupees(f.amount)}</span>
                        )}
                      </span>
                      <span className={cn('mt-1 flex items-center gap-2 text-sm font-medium', checked ? 'text-primary' : level.text)}>
                        <span className={cn('h-2 w-2 rounded-full', checked ? 'bg-primary' : level.dot)} />
                        {checked ? 'Checked' : level.label}
                      </span>
                    </button>
                    {on && (
                      <FindingStep
                        finding={f}
                        report={report}
                        done={checked}
                        toggle={() => setDone(checked ? done.filter((id) => id !== f.id) : [...done, f.id])}
                      />
                    )}
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="flex gap-2 rounded-lg border p-4 text-sm text-muted-foreground">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" />
              No repeated payments, unusual amounts or gaps in the balance. This does not replace your accountant.
            </p>
          )}
        </section>

        <section ref={table} className="scroll-mt-20 lg:sticky lg:top-20 lg:self-start" aria-labelledby="rows">
          <h2 id="rows" className="mb-3 text-lg font-semibold">
            In the statement
          </h2>
          <StatementRows rows={report.rows} marked={marked} />
        </section>
      </div>

      {report.days.length > 0 && lowest && (
        <section ref={chart} className="scroll-mt-20" aria-labelledby="ahead">
          <h2 id="ahead" className="mb-1 text-lg font-semibold">
            The next 30 days
          </h2>
          <Forecast report={report} />
        </section>
      )}

      <p className="text-sm text-muted-foreground">
        Money in {rupees(report.moneyIn)}, money out {rupees(report.moneyOut)}. These checks follow fixed rules, so they
        can miss things or flag payments that are fine. TDS limits are the ones from April 2025.
      </p>
    </>
  )
}
