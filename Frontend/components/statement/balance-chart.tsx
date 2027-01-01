'use client'

import { Area, AreaChart, CartesianGrid, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { rupees, shortDate, type Report } from '@/lib/statement/analyze'

const compact = (n: number) => {
  const size = Math.abs(n)
  const text =
    size >= 100_000 ? `${+(size / 100_000).toFixed(2)}L` : size >= 1000 ? `${Math.round(size / 1000)}K` : `${size}`
  return `${n < 0 ? '-' : ''}₹${text}`
}

export function BalanceChart({ report }: { report: Report }) {
  const { days, planned } = report
  const lowest = report.lowest!
  const today = days.filter((d) => !d.projected).at(-1)!
  // The last real day belongs to both lines, so they meet.
  const data = days.map((d) => ({
    date: d.date,
    past: d.projected ? null : d.balance,
    ahead: d.projected || d === today ? d.balance : null,
  }))
  const line = {
    type: 'linear' as const,
    strokeWidth: 2,
    isAnimationActive: false,
    stroke: 'hsl(var(--primary))',
    fill: 'hsl(var(--primary))',
  }
  const tick = { fontSize: 12, fill: 'hsl(var(--muted-foreground))' }

  return (
    <div
      className="h-80 rounded-lg border bg-card p-4 pl-1"
      role="img"
      aria-label={`Balance from ${shortDate(report.from)} on. It is ${rupees(today.balance)} on ${shortDate(today.date)} and lowest at ${rupees(lowest.balance)} on ${shortDate(lowest.date)}.`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 24, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
          <XAxis
            dataKey="date"
            type="number"
            scale="time"
            domain={['dataMin', 'dataMax']}
            tickFormatter={(d) => shortDate(d)}
            tickLine={false}
            axisLine={false}
            minTickGap={48}
            tick={tick}
          />
          <YAxis tickFormatter={compact} width={62} tickLine={false} axisLine={false} tick={tick} />
          <Tooltip
            cursor={{ stroke: 'hsl(var(--muted-foreground))' }}
            content={({ active, payload, label }) => {
              const at = payload?.find((p) => p.value != null)
              if (!active || !at) return null
              return (
                <div className="rounded-lg border bg-popover p-3 text-sm shadow-lg">
                  <p className="text-muted-foreground">{shortDate(Number(label))}</p>
                  <p className="font-mono font-semibold">{rupees(Number(at.value))}</p>
                  {planned
                    .filter((p) => p.date === label)
                    .map((p) => (
                      <p key={p.vendor} className="mt-1">
                        {p.vendor}: {rupees(p.amount)}
                      </p>
                    ))}
                </div>
              )
            }}
          />
          <ReferenceLine y={0} stroke="hsl(var(--foreground))" strokeOpacity={0.5} />
          <ReferenceLine
            x={today.date}
            stroke="hsl(var(--muted-foreground))"
            strokeDasharray="2 4"
            label={{ value: 'Statement ends', position: 'insideBottomRight', ...tick }}
          />
          <Area {...line} dataKey="past" fillOpacity={0.1} />
          <Area {...line} dataKey="ahead" fillOpacity={0.04} strokeDasharray="6 4" />
          <ReferenceDot
            x={lowest.date}
            y={lowest.balance}
            r={5}
            fill={lowest.balance < 0 ? '#dc2626' : '#d97706'}
            stroke="hsl(var(--card))"
            strokeWidth={2}
            label={{
              value: `${rupees(lowest.balance)} on ${shortDate(lowest.date)}`,
              position: 'bottom',
              offset: 10,
              // An outline in the card's colour, so lines never run through the text.
              stroke: 'hsl(var(--card))',
              strokeWidth: 4,
              paintOrder: 'stroke',
              fontSize: 13,
              fontWeight: 600,
              fill: 'hsl(var(--foreground))',
            }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
