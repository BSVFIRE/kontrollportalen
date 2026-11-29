'use client'

/**
 * One login gate for ALL /admin pages: «Logg inn med Microsoft» (bsvfire.no accounts only).
 * The old shared password was removed at launch (29.11.2026).
 *
 * This is a UI gate. Real protection comes from the database rules (RLS) – see KONTROLLPORTAL_PLAN.md.
 */
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import PortalShell from '../components/PortalShell'
import MicrosoftLogin from '../components/MicrosoftLogin'
import { signOut, useBsvUser, userName } from '@/lib/auth'

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, rejected } = useBsvUser()

  if (loading) {
    return <PortalShell narrow><p className="label text-steel">Sjekker innlogging …</p></PortalShell>
  }

  if (!user) {
    return (
      <PortalShell narrow>
        <div className="grid gap-8 py-4 sm:py-10">
          <div className="grid gap-4">
            <p className="label kicker">Admin</p>
            <h1 className="h1">Kun for <span className="sub">BSV.</span></h1>
            <p className="lead">Anleggsregister og dokumentbank.</p>
          </div>
          <div className="panel panel-top p-6 sm:p-8">
            <MicrosoftLogin rejected={rejected} />
          </div>
        </div>
      </PortalShell>
    )
  }

  return (
    <AdminFrame user={userName(user)} onLogout={() => signOut()}>
      {children}
    </AdminFrame>
  )
}

const ADMIN_NAV = [
  { href: '/admin', label: 'Anlegg' },
  { href: '/admin/pdf-bank', label: 'PDF-bank' },
]

/** Portal header/footer + admin tabs. Admin pages render only their content (no <main>, no page background). */
function AdminFrame({ children, user, onLogout }: { children: React.ReactNode; user: string | null; onLogout: () => void | Promise<void> }) {
  const path = usePathname()
  return (
    <PortalShell>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-ink">
        <nav className="-mb-px flex gap-1 overflow-x-auto" aria-label="Admin">
          {ADMIN_NAV.map((n) => {
            const active = n.href === '/admin' ? path === '/admin' : path?.startsWith(n.href)
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex min-h-11 items-center whitespace-nowrap border-b-2 px-3 font-semibold transition-colors ${
                  active ? 'border-signal text-ink' : 'border-transparent text-steel hover:text-ink'
                }`}
              >
                {n.label}
              </Link>
            )
          })}
        </nav>
        <div className="flex items-center gap-4 pb-2 text-[.9375rem]">
          {user && <span className="muted">{user}</span>}
          <button type="button" className="link-u" onClick={onLogout}>Logg ut</button>
        </div>
      </div>
      {children}
    </PortalShell>
  )
}
