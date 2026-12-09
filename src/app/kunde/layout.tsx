import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Rapporter og avvik',
  description: 'Innlogging for kontaktpersoner: rapporter, detektorlister og avvik for anleggene dine hos BSV.',
  robots: { index: false, follow: false },
}

export default function KundeLayout({ children }: { children: React.ReactNode }) {
  return children
}
