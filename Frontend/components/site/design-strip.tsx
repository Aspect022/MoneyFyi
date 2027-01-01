import Link from 'next/link'

/** Shown on every screen from the hackathon that holds made-up data. */
export function DesignStrip() {
  return (
    <p className="bg-foreground px-4 py-2 text-center text-sm text-background">
      This screen is a design with made-up data.{' '}
      <Link href="/upload" className="font-semibold underline underline-offset-4">
        Open the part that works
      </Link>
    </p>
  )
}
