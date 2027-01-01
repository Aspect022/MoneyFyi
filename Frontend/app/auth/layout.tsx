import { DesignStrip } from '@/components/site/design-strip'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <DesignStrip />
      {children}
    </>
  )
}
