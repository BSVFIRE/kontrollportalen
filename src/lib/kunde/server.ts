/**
 * Kundeinnlogging på serveren: sesjons-cookie, engangskoder, e-post og oppslag mot FireCtrl.
 * Importeres BARE fra route handlers under src/app/api/kunde (aldri fra 'use client'-filer).
 *
 * Miljøvariabler (Netlify → Environment variables, og .env.local lokalt):
 *   KUNDE_SESJON_HEMMELIGHET   tilfeldig, minst 32 tegn (openssl rand -hex 32). Signerer cookien og koder.
 *   KUNDEPORTAL_API_KEY        samme verdi som secret-en i FireCtrls Edge Function kundeportal
 *   FIRECTRL_KUNDEPORTAL_URL   valgfri, standard https://snyzduzqyjsllzvwuahh.supabase.co/functions/v1/kundeportal
 *   SUPABASE_SERVICE_ROLE_KEY  finnes fra før (portalens egen database)
 *   MS_TENANT_ID, MS_NOREPLY_CLIENT_ID, MS_NOREPLY_CLIENT_SECRET
 *                              Entra-app som bare får sende fra noreply@bsvfire.no (Mail.Send + tilgangsbegrensning).
 *   NOREPLY_AVSENDER           valgfri, standard noreply@bsvfire.no
 *   TILBUD_EPOST               valgfri, standard tilbud@bsvfire.no (mottar tilbudsforespørsler på avvik)
 *
 * Lokalt uten e-postoppsett skrives koden i terminalen der `npm run dev` kjører, i stedet for å sendes.
 */
import { cookies, headers } from 'next/headers'
import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import {
  boerFornyes, COOKIE_NAVN, kodeEpost, lagSesjon, lesSesjon, SESJON_DAGER, type TilbudAvvik, type Vilkar,
} from './regler'

const FIRECTRL_URL = process.env.FIRECTRL_KUNDEPORTAL_URL || 'https://snyzduzqyjsllzvwuahh.supabase.co/functions/v1/kundeportal'
const PROD = process.env.NODE_ENV === 'production'

export function hemmelighet(): string {
  const h = process.env.KUNDE_SESJON_HEMMELIGHET ?? ''
  if (h.length < 32) throw new Error('KUNDE_SESJON_HEMMELIGHET mangler eller er for kort')
  return h
}

export const db = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })

export const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/** POST-kall må komme fra portalen selv (i tillegg til SameSite=Lax på cookien). */
export async function fraSammeSide(): Promise<boolean> {
  const h = await headers()
  const origin = h.get('origin')
  if (!origin) return true
  try {
    return new URL(origin).host === h.get('host')
  } catch {
    return false
  }
}

export async function klientIp(): Promise<string | null> {
  const h = await headers()
  return h.get('x-nf-client-connection-ip') || h.get('x-forwarded-for')?.split(',')[0].trim() || null
}

// ── Sesjon ────────────────────────────────────────────────────────────────────

export async function settSesjon(epost: string) {
  const c = await cookies()
  c.set(COOKIE_NAVN, lagSesjon(hemmelighet(), epost), {
    httpOnly: true, secure: PROD, sameSite: 'lax', path: '/', maxAge: SESJON_DAGER * 86400,
  })
}

export async function slettSesjon() {
  const c = await cookies()
  c.delete(COOKIE_NAVN)
}

/** Innlogget kundes e-post, eller null. Fornyer cookien (90 nye dager) når den er over ett døgn gammel. */
export async function innloggetEpost(): Promise<string | null> {
  const h = process.env.KUNDE_SESJON_HEMMELIGHET ?? ''
  if (h.length < 32) { console.error('KUNDE_SESJON_HEMMELIGHET mangler – kundeinnlogging er av'); return null }
  const c = await cookies()
  const s = lesSesjon(h, c.get(COOKIE_NAVN)?.value)
  if (!s) return null
  if (boerFornyes(s)) await settSesjon(s.e)
  return s.e
}

// ── FireCtrl ──────────────────────────────────────────────────────────────────

export type KundeAnlegg = {
  firectrl_anlegg_id: string; navn: string | null; adresse: string | null; postnummer: string | null; poststed: string | null
}
export type KundeAvvik = TilbudAvvik
export type KundeDokument = { id: string; filnavn: string; type: string; dato: string | null }

type FireCtrlSvar = {
  tilgang?: boolean; anlegg?: KundeAnlegg | KundeAnlegg[]; avvik?: KundeAvvik[]; dokumenter?: KundeDokument[]
  url?: string; filnavn?: string
  /** tilbud: id på forespørselen, eller en melding til kunden når den ble avvist */
  foresporsel_id?: string; feil?: string
  /** avvik: vilkårene for aksept. aksepter: vilkårsteksten kunden godtok (lagret i FireCtrl). */
  vilkar?: Vilkar | string
}

export async function fireCtrl(body: Record<string, unknown>): Promise<FireCtrlSvar> {
  const nokkel = process.env.KUNDEPORTAL_API_KEY
  if (!nokkel) throw new Error('KUNDEPORTAL_API_KEY mangler')
  const r = await fetch(FIRECTRL_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': nokkel },
    body: JSON.stringify(body),
    cache: 'no-store',
  })
  if (!r.ok) throw new Error(`FireCtrl svarte ${r.status}`)
  return r.json()
}

// ── E-post via Microsoft Graph ────────────────────────────────────────────────

export async function sendKode(til: string, kode: string) {
  const m = kodeEpost(kode)
  await sendEpost({ til, emne: m.emne, html: m.html, lokalt: `Kode til ${til}: ${kode}` })
}

/** E-post fra noreply@bsvfire.no. Lokalt uten oppsett skrives den i terminalen i stedet. */
export async function sendEpost({ til, emne, html, svarTil, lokalt }: { til: string; emne: string; html: string; svarTil?: string; lokalt?: string }) {
  const tenant = process.env.MS_TENANT_ID
  const klient = process.env.MS_NOREPLY_CLIENT_ID
  const hemmelig = process.env.MS_NOREPLY_CLIENT_SECRET
  const avsender = process.env.NOREPLY_AVSENDER || 'noreply@bsvfire.no'

  if (!tenant || !klient || !hemmelig) {
    if (PROD) throw new Error('E-post er ikke satt opp (MS_NOREPLY_*)')
    console.log(`\n[kundeinnlogging – lokalt] ${lokalt ?? `E-post til ${til}: ${emne}${svarTil ? ` (svar til ${svarTil})` : ''}`}\n`)
    return
  }

  const t = await fetch(`https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials', client_id: klient, client_secret: hemmelig, scope: 'https://graph.microsoft.com/.default',
    }),
    cache: 'no-store',
  })
  const token = (await t.json().catch(() => null))?.access_token
  if (!t.ok || !token) throw new Error(`Microsoft-innlogging for e-post feilet (${t.status})`)

  const r = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(avsender)}/sendMail`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: {
        subject: emne,
        body: { contentType: 'HTML', content: html },
        toRecipients: [{ emailAddress: { address: til } }],
        ...(svarTil ? { replyTo: [{ emailAddress: { address: svarTil } }] } : {}),
      },
      saveToSentItems: false,
    }),
    cache: 'no-store',
  })
  if (!r.ok) throw new Error(`Sending av e-post feilet (${r.status})`)
}
