import Link from 'next/link'

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 py-8 text-sm text-muted-foreground">
        <p>MoneyFyi began at Mumbai Hacks 2025.</p>
        <nav className="flex flex-wrap gap-x-6 gap-y-2">
          <a className="underline-offset-4 hover:underline" href="https://jayeshrl.vercel.app/projects?project=moneyfyi">
            Watch the demo
          </a>
          <a className="underline-offset-4 hover:underline" href="https://github.com/Aspect022/MoneyFyi">
            Read the code
          </a>
          <Link className="underline-offset-4 hover:underline" href="/dashboard">
            See the hackathon design
          </Link>
        </nav>
      </div>
    </footer>
  )
}
