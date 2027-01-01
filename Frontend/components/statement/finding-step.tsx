'use client'

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Finding, Report } from '@/lib/statement/analyze'
import { writeMessage } from '@/lib/statement/next-step'

/** The open part of a finding: why it is here, what to do, and the message that starts it. */
export function FindingStep({
  finding,
  report,
  done,
  toggle,
}: {
  finding: Finding
  report: Report
  done: boolean
  toggle: () => void
}) {
  const [writing, setWriting] = useState(false)
  const [copied, setCopied] = useState('')
  const message = writeMessage(finding, report)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.text)
      setCopied('Copied')
    } catch {
      setCopied('Select the text to copy it')
    }
    setTimeout(() => setCopied(''), 2500)
  }

  return (
    <div className="space-y-3 px-4 pb-4 text-sm">
      <p className="text-muted-foreground">{finding.why}</p>
      <p className="font-medium">{finding.todo}</p>
      {writing && (
        <div className="rounded-md bg-muted p-3">
          <p className="text-muted-foreground">To: {message.to}</p>
          <p className="mt-2 leading-relaxed">{message.text}</p>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {writing ? (
          <Button size="sm" onClick={copy}>
            <Copy className="h-4 w-4" />
            Copy the message
          </Button>
        ) : (
          <Button size="sm" onClick={() => setWriting(true)}>
            Write a message
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={toggle}>
          <Check className="h-4 w-4" />
          {done ? 'Not checked yet' : 'Mark as checked'}
        </Button>
        <span aria-live="polite" className="text-muted-foreground">
          {copied}
        </span>
      </div>
    </div>
  )
}
