'use client'

import { useState } from 'react'
import { signInWithMicrosoft } from '@/lib/auth'

/** «Logg inn med Microsoft» – BSV employees sign in with their bsvfire.no account (same as e-mail). */
export default function MicrosoftLogin({
  title = 'Logg inn',
  text = 'Bruk e-postkontoen din i BSV (@bsvfire.no), samme som i Outlook.',
  rejected,
  dark = false,
}: {
  title?: string
  text?: string
  rejected?: string | null
  dark?: boolean
}) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  return (
    <div className="grid gap-4">
      <p className="label text-signal-ink">{title}</p>
      <p className="text-[.9375rem]">{text}</p>
      {rejected && (
        <p className="note note-err">{rejected} er ikke en BSV-konto. Logg inn med e-postadressen din på @bsvfire.no.</p>
      )}
      {err && <p className="note note-err">{err}</p>}
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true); setErr('')
          try { await signInWithMicrosoft() } catch { setErr('Kunne ikke starte innloggingen. Prøv igjen.'); setBusy(false) }
        }}
        className={`btn btn-block ${dark ? 'btn-signal' : 'btn-ink'}`}
      >
        <svg width="18" height="18" viewBox="0 0 21 21" aria-hidden="true">
          <rect x="1" y="1" width="9" height="9" fill="#f25022" />
          <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
          <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
          <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
        </svg>
        {busy ? 'Sender deg til Microsoft …' : 'Logg inn med Microsoft'}
      </button>
    </div>
  )
}
