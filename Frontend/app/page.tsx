import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { SiteFooter } from '@/components/site/site-footer'
import { SiteHeader } from '@/components/site/site-header'
import { analyze, readStatement, rupees, shortDate } from '@/lib/statement/analyze'
import { cn } from '@/lib/utils'

// The page is built once, so the example below is the real check of the sample statement.
const report = analyze(readStatement(readFileSync(join(process.cwd(), 'public/sample-statement.csv'), 'utf8')))
const twice = report.findings.find((f) => f.kind === 'duplicate')!
const around = report.rows.slice(twice.rows[0] - 2, twice.rows[1] + 3)

const CHECKS = [
  ['The same bill paid twice', 'The same amount to the same name within three days, or the same reference number.'],
  ['One payment split into many', 'Four or more payments to one name on one day.'],
  ['An amount that is not normal', 'More than three times what this supplier usually gets.'],
  ['A large payment to someone new', 'No earlier payment to this name in the statement.'],
  ['A balance that does not add up', 'A row may be missing, or someone changed the file.'],
  ['Tax you may have to deduct', 'Rent, fees and contractors above the TDS limits of April 2025.'],
  ['The day money runs short', 'Your monthly bills and your usual pace, carried 30 days ahead.'],
]

const LIMITS = [
  ['It follows fixed rules.', 'There is no AI in the check, so the same file always gives the same answer. It can still miss things, or point at payments that are fine.'],
  ['It reads CSV files.', 'Most banks offer one next to the PDF. Scans and photos do not work yet.'],
  ['It has not been tested on real businesses yet.', 'So there is no accuracy figure here. It does not replace your accountant.'],
]

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader action />
      <main className="flex-1">
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-14 lg:grid-cols-[1.05fr_1fr] lg:py-24">
          <div>
            <h1 className="text-balance text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              Find the payment you made twice.
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted-foreground">
              MoneyFyi checks your business&apos;s bank statement, shows you the rows that look wrong, and tells you when
              money may run short. The file never leaves your browser.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" asChild>
                <Link href="/upload">Check a statement</Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <a href="https://jayeshrl.vercel.app/projects?project=moneyfyi">Watch the demo</a>
              </Button>
            </div>
          </div>

          <figure className="overflow-hidden rounded-xl border bg-card shadow-sm">
            <table className="w-full text-sm">
              <tbody>
                {around.map((r) => {
                  const on = twice.rows.includes(r.id)
                  return (
                    <tr key={r.id} className={cn('border-b', on && 'bg-amber-100 font-semibold dark:bg-amber-900/50')}>
                      <td className="whitespace-nowrap px-4 py-3 font-normal text-muted-foreground">{shortDate(r.date)}</td>
                      <td className="py-3">{r.vendor}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                        {r.credit ? `+${rupees(r.credit)}` : rupees(r.debit)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <figcaption className="px-4 py-4">
              <span className="block font-semibold">{twice.title}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{twice.why} From the sample statement.</span>
            </figcaption>
          </figure>
        </section>

        <section className="bg-muted/60">
          <div className="mx-auto max-w-6xl px-5 py-16 lg:py-20">
            <h2 className="text-3xl font-bold tracking-tight">What it looks for</h2>
            <dl className="mt-8">
              {CHECKS.map(([name, how]) => (
                <div key={name} className="grid gap-1 border-t py-4 md:grid-cols-[1fr_1.3fr] md:gap-8">
                  <dt className="font-semibold">{name}</dt>
                  <dd className="text-muted-foreground">{how}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16 lg:py-20">
          <h2 className="text-3xl font-bold tracking-tight">Before you rely on it</h2>
          <div className="mt-8 grid gap-8 md:grid-cols-3">
            {LIMITS.map(([name, text]) => (
              <div key={name}>
                <h3 className="text-balance font-semibold">{name}</h3>
                <p className="mt-2 text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
