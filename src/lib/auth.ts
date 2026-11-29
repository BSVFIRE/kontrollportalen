'use client'

/**
 * BSV login with Microsoft (Entra ID, bsvfire.no) via Supabase Auth's «azure» provider.
 *
 * Always on since launch (29.11.2026). The old shared password has been removed from the code.
 * Setup steps for Entra + Supabase: see KONTROLLPORTAL_PLAN.md.
 *
 * Only @bsvfire.no accounts are accepted: the Entra app is single-tenant (bsvfire.no), and we
 * also check the e-mail domain here. The database rules (RLS) must check it too – the UI check
 * alone is not security.
 */
import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from './supabase'

export const BSV_DOMAIN = '@bsvfire.no'

export const isBsvUser = (u: User | null | undefined) =>
  Boolean(u?.email && u.email.toLowerCase().endsWith(BSV_DOMAIN))

/** Display name from the Microsoft profile, falling back to the e-mail. */
export const userName = (u: User | null | undefined) =>
  (u?.user_metadata?.full_name as string | undefined) ||
  (u?.user_metadata?.name as string | undefined) ||
  u?.email ||
  ''

export async function signInWithMicrosoft(returnTo?: string) {
  const redirectTo = returnTo ?? window.location.href
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'azure',
    options: { scopes: 'email openid profile', redirectTo },
  })
  if (error) throw error
}

export async function signOut() {
  await supabase.auth.signOut()
}

/** Current BSV user (null if not logged in, or logged in with a non-BSV account). */
export function useBsvUser() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [rejected, setRejected] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    const accept = async (u: User | null) => {
      if (u && !isBsvUser(u)) {
        // Signed in with another tenant/account: refuse and sign out again.
        setRejected(u.email ?? 'ukjent konto')
        await supabase.auth.signOut()
        u = null
      }
      if (alive) { setUser(u); setLoading(false) }
    }
    supabase.auth.getSession().then(({ data }) => accept(data.session?.user ?? null))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => { accept(session?.user ?? null) })
    return () => { alive = false; sub.subscription.unsubscribe() }
  }, [])

  return { user, loading, rejected }
}
