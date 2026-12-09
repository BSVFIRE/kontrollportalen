import Link from 'next/link'

/** BSV company facts shown in the portal (same as bsvfire.no, src/data/company.ts). */
export const BSV = {
  name: 'Brannteknisk Service og Vedlikehold AS',
  phone: '900 46 600',
  phoneE164: '+4790046600',
  email: 'mail@bsvfire.no',
  web: 'https://www.bsvfire.no',
  /** Exists on today's site; the new bsvfire.no redirects /kontakt-oss → /kontakt */
  contactUrl: 'https://www.bsvfire.no/kontakt-oss/',
}

/**
 * Shared page frame for the customer-facing portal: BSV header, content, footer.
 * `back` shows a small "←" link in the header (e.g. back to the anlegg page).
 */
export default function PortalShell({
  children,
  back,
  narrow = false,
}: {
  children: React.ReactNode
  back?: { href: string; label: string }
  narrow?: boolean
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur">
        <div className="wrap flex h-[var(--header-h)] items-center justify-between gap-4">
          <Link href="/" className="flex min-h-11 items-center gap-3" aria-label="Kontrollportal – til forsiden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/bsv-logo.svg" alt="BSV" width={802} height={303} className="h-8 w-auto sm:h-9" />
            <span className="label hidden border-l border-line pl-3 text-steel min-[440px]:inline">Kontrollportal</span>
          </Link>
          <nav className="flex items-center gap-1 sm:gap-3" aria-label="Portal">
            {back ? (
              <Link href={back.href} className="label inline-flex min-h-11 items-center whitespace-nowrap px-2 text-ink hover:text-signal-ink">
                ← {back.label}
              </Link>
            ) : (
              <Link href="/login" className="label inline-flex min-h-11 items-center whitespace-nowrap px-2 text-ink hover:text-signal-ink">
                Åpne anlegg
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main className={`flex-1 ${narrow ? 'wrap max-w-2xl' : 'wrap'} py-8 sm:py-12`}>{children}</main>

      <footer className="bg-ink text-[#c9ccd0]">
        <div className="wrap grid gap-6 py-10 text-sm sm:grid-cols-[1fr_auto] sm:items-end">
          <div className="grid gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/bsv-logo-light.svg" alt="BSV" width={802} height={303} className="h-8 w-auto self-start justify-self-start" />
            <p className="max-w-md text-paper">Kontrollportalen er levert av {BSV.name}.</p>
          </div>
          <div className="grid gap-1 sm:text-right">
            <a className="text-xl font-semibold tracking-tight text-paper" href={`tel:${BSV.phoneE164}`}>{BSV.phone}</a>
            <span className="text-mist">Døgnservice ved feil for våre kunder</span>
            <a className="link-u text-paper" href={`mailto:${BSV.email}`}>{BSV.email}</a>
            <a className="link-u text-paper" href={BSV.web} target="_blank" rel="noopener noreferrer">bsvfire.no</a>
            <Link className="link-u text-mist" href="/personvern">Personvern</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
