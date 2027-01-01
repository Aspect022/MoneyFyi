import Image from 'next/image'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { ThemeToggle } from '@/components/theme-toggle'

export function SiteHeader({ action = false }: { action?: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold">
          <Image src="/logo-192.png" alt="" width={32} height={32} className="h-8 w-8 rounded-md" />
          MoneyFyi
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {action && (
            <Button asChild>
              <Link href="/upload">Check a statement</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}
