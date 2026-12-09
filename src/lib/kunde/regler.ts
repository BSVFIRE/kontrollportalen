/**
 * Rene regler for kundeinnloggingen (ingen Next- eller nettverkskall, så de kan testes direkte).
 * Brukes bare på serveren. Tester: npm run test:kunde
 */
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'

export const KODE_MINUTTER = 10
export const SESJON_DAGER = 90
/** Cookien fornyes når den er eldre enn dette, så 90 dager regnes fra siste bruk. */
export const FORNY_ETTER_SEKUNDER = 24 * 60 * 60
export const MAKS_KODER_PER_EPOST_TIME = 5
export const MAKS_KODER_PER_IP_TIME = 20
export const COOKIE_NAVN = 'kp_kunde'

const EPOST = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function normaliserEpost(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const e = v.trim().toLowerCase()
  return e.length <= 254 && EPOST.test(e) ? e : null
}

/** «123 456» og «123456» godtas; alt annet enn 6 sifre avvises. */
export function normaliserKode(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const k = v.replace(/\s+/g, '')
  return /^\d{6}$/.test(k) ? k : null
}

export const erUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)

export const lagKode = () => String(randomInt(0, 1_000_000)).padStart(6, '0')

const hmac = (hemmelighet: string, formaal: string, data: string) =>
  createHmac('sha256', hemmelighet).update(`${formaal}\n${data}`).digest('base64url')

export const kodeHash = (hemmelighet: string, epost: string, kode: string) => hmac(hemmelighet, 'kode', `${epost}\n${kode}`)

export type Sesjon = { e: string; iat: number; exp: number }

export function lagSesjon(hemmelighet: string, epost: string, naa = Math.floor(Date.now() / 1000)): string {
  const s: Sesjon = { e: epost, iat: naa, exp: naa + SESJON_DAGER * 86400 }
  const data = Buffer.from(JSON.stringify(s)).toString('base64url')
  return `${data}.${hmac(hemmelighet, 'sesjon', data)}`
}

/** Gyldig sesjon eller null. Signaturen sjekkes i konstant tid før innholdet leses. */
export function lesSesjon(hemmelighet: string, verdi: string | undefined, naa = Math.floor(Date.now() / 1000)): Sesjon | null {
  if (!verdi || verdi.length > 2000) return null
  const [data, sig, ...rest] = verdi.split('.')
  if (!data || !sig || rest.length) return null
  const forventet = Buffer.from(hmac(hemmelighet, 'sesjon', data))
  const faktisk = Buffer.from(sig)
  if (forventet.length !== faktisk.length || !timingSafeEqual(forventet, faktisk)) return null
  try {
    const s = JSON.parse(Buffer.from(data, 'base64url').toString()) as Sesjon
    if (typeof s.e !== 'string' || typeof s.iat !== 'number' || typeof s.exp !== 'number') return null
    if (s.exp <= naa || s.iat > naa + 60) return null
    return normaliserEpost(s.e) === s.e ? s : null
  } catch {
    return null
  }
}

export const boerFornyes = (s: Sesjon, naa = Math.floor(Date.now() / 1000)) => naa - s.iat > FORNY_ETTER_SEKUNDER

/** E-posten med koden. Ren tekst og enkel HTML, uten lenker (så den ikke ligner phishing). */
export function kodeEpost(kode: string) {
  const vist = `${kode.slice(0, 3)} ${kode.slice(3)}`
  const emne = `${vist} er koden din til Kontrollportal`
  const tekst = [
    `Koden din er: ${vist}`,
    '',
    `Skriv den inn i Kontrollportal for å se rapporter og avvik for anleggene dine. Koden gjelder i ${KODE_MINUTTER} minutter og kan brukes én gang.`,
    '',
    'Har du ikke bedt om koden, kan du se bort fra denne e-posten.',
    '',
    'Brannteknisk Service og Vedlikehold AS (BSV)',
    'Denne adressen tar ikke imot e-post. Kontakt oss på mail@bsvfire.no eller 900 46 600.',
  ].join('\n')
  const html = `<!doctype html><html lang="nb"><body style="margin:0;padding:24px;background:#f3f1ed;font-family:Arial,Helvetica,sans-serif;color:#16181a">
<div style="max-width:480px;margin:0 auto;background:#ffffff;border-top:3px solid #f36f21;padding:28px">
<p style="margin:0 0 8px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#5d6166">Kontrollportal fra BSV</p>
<p style="margin:0 0 16px;font-size:16px">Koden din er:</p>
<p style="margin:0 0 20px;font-size:34px;font-weight:700;letter-spacing:.12em;font-family:'Courier New',monospace">${vist}</p>
<p style="margin:0 0 12px;font-size:15px;line-height:1.5">Skriv den inn i Kontrollportal for å se rapporter og avvik for anleggene dine. Koden gjelder i ${KODE_MINUTTER} minutter og kan brukes én gang.</p>
<p style="margin:0 0 24px;font-size:15px;line-height:1.5">Har du ikke bedt om koden, kan du se bort fra denne e-posten.</p>
<p style="margin:0;font-size:13px;line-height:1.5;color:#5d6166">Brannteknisk Service og Vedlikehold AS (BSV)<br>Denne adressen tar ikke imot e-post. Kontakt oss på mail@bsvfire.no eller 900&nbsp;46&nbsp;600.</p>
</div></body></html>`
  return { emne, tekst, html }
}
