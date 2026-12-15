/**
 * Rene regler for kundeinnloggingen (ingen Next- eller nettverkskall, så de kan testes direkte).
 * Brukes bare på serveren. Tester: npm run test:kunde
 */
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'
import { kr, prisTekst, type AvvikPris, type TilbudAnlegg, type TilbudAvvik, type Vilkar } from './visning'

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

// ── Tilbudsforespørsel på avvik ───────────────────────────────────────────────

export { kr, prisTekst, type AvvikPris, type TilbudAnlegg, type TilbudAvvik, type Vilkar }
/** vilkar: ved aksept, vilkårene og fullmakten kunden godtok (teksten fra FireCtrl) */
export type Tilbudsinnhold = { anlegg: TilbudAnlegg; avvik: TilbudAvvik[]; epost: string; navn: string | null; telefon: string | null; fritekst: string | null; vilkar?: string | null }

export const AVVIKSNOKKEL = /^[a-z0-9]+:[0-9a-f-]{36}$/

const valgfri = (v: unknown, maks: number): string | null | false => {
  if (v == null) return null
  if (typeof v !== 'string') return false
  const s = v.trim()
  return s.length > maks ? false : s || null
}

/** Skjemaet fra nettleseren. Ugyldig = melding til kunden. */
export function validerTilbud(b: unknown): { ok: true; avvik: string[]; fritekst: string | null; navn: string | null; telefon: string | null } | { ok: false; melding: string } {
  const f = (b && typeof b === 'object' ? b : {}) as Record<string, unknown>
  if (!Array.isArray(f.avvik) || f.avvik.length === 0) return { ok: false, melding: 'Velg minst ett avvik.' }
  if (f.avvik.length > 200 || !f.avvik.every((k) => typeof k === 'string' && AVVIKSNOKKEL.test(k))) return { ok: false, melding: 'Ugyldig utvalg. Last siden på nytt.' }
  const fritekst = valgfri(f.fritekst, 4000), navn = valgfri(f.navn, 200), telefon = valgfri(f.telefon, 40)
  if (fritekst === false) return { ok: false, melding: 'Meldingen er for lang (maks 4000 tegn).' }
  if (navn === false) return { ok: false, melding: 'Navnet er for langt.' }
  if (telefon === false || (telefon && !/^[+\d\s().-]{5,40}$/.test(telefon))) return { ok: false, melding: 'Sjekk telefonnummeret.' }
  return { ok: true, avvik: [...new Set(f.avvik as string[])], fritekst, navn, telefon }
}

/** Aksept av BSVs pris. */
/** Aksept er en bestilling: kunden må krysse av for vilkårene og fullmakten (bekreftet) for vilkårsversjonen som ble vist. */
export function validerAksept(b: unknown): { ok: true; pris_id: string; vilkar_versjon: string; fritekst: string | null; navn: string | null; telefon: string | null } | { ok: false; melding: string } {
  const f = (b && typeof b === 'object' ? b : {}) as Record<string, unknown>
  if (!erUuid(f.pris_id)) return { ok: false, melding: 'Ugyldig pris. Last siden på nytt.' }
  if (f.bekreftet !== true) return { ok: false, melding: 'Kryss av for at du aksepterer vilkårene og har fullmakt til å bestille.' }
  if (typeof f.vilkar_versjon !== 'string' || !f.vilkar_versjon || f.vilkar_versjon.length > 40) return { ok: false, melding: 'Vilkårene mangler. Last siden på nytt.' }
  const fritekst = valgfri(f.fritekst, 4000), navn = valgfri(f.navn, 200), telefon = valgfri(f.telefon, 40)
  if (fritekst === false) return { ok: false, melding: 'Meldingen er for lang (maks 4000 tegn).' }
  if (navn === false) return { ok: false, melding: 'Navnet er for langt.' }
  if (telefon === false || (telefon && !/^[+\d\s().-]{5,40}$/.test(telefon))) return { ok: false, melding: 'Sjekk telefonnummeret.' }
  return { ok: true, pris_id: f.pris_id.toLowerCase(), vilkar_versjon: f.vilkar_versjon, fritekst, navn, telefon }
}

const vilkarBoks = (v: string | null | undefined) =>
  v ? `<p style="margin:16px 0 0;padding:12px;border:1px solid #e3e0da;font-size:13px;line-height:1.5;color:#3a3d40;white-space:pre-line">${esc(v)}</p>` : ''

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

const anleggLinje = (a: TilbudAnlegg) => [a.navn ?? 'Uten navn', [a.adresse, [a.postnummer, a.poststed].filter(Boolean).join(' ')].filter(Boolean).join(', ')].filter(Boolean).join(', ')

function avvikTabell(avvik: TilbudAvvik[]) {
  const rader = avvik.map((a) => `<tr>
<td style="padding:8px 8px 8px 0;border-bottom:1px solid #e3e0da;vertical-align:top"><strong>${esc(a.avvik)}</strong><br><span style="color:#5d6166">${esc([a.kontrolltype, a.hvor, a.detalj].filter(Boolean).join(' · '))}</span></td>
<td style="padding:8px 0;border-bottom:1px solid #e3e0da;vertical-align:top;text-align:right;white-space:nowrap">${a.pris ? esc(prisTekst(a.pris)) : ''}</td></tr>`).join('')
  return `<table style="width:100%;border-collapse:collapse;font-size:14px;line-height:1.4">${rader}</table>`
}

const ramme = (innhold: string) => `<!doctype html><html lang="nb"><body style="margin:0;padding:24px;background:#f3f1ed;font-family:Arial,Helvetica,sans-serif;color:#16181a">
<div style="max-width:640px;margin:0 auto;background:#ffffff;border-top:3px solid #f36f21;padding:28px">
<p style="margin:0 0 8px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#5d6166">Kontrollportal fra BSV</p>
${innhold}
</div></body></html>`

/** «Be om tilbud» til tilbud@bsvfire.no. Svar-til er kunden. Uten BSVs priser: kunden ber om et nytt tilbud. */
export function tilbudEpost(t: Tilbudsinnhold) {
  const emne = `Tilbudsforespørsel: ${t.anlegg.navn ?? 'anlegg'} (${t.avvik.length} avvik)`
  const kontakt = [t.navn, t.epost, t.telefon].filter(Boolean).join(' · ')
  const tekst = [
    `Tilbudsforespørsel fra Kontrollportalen`,
    `Anlegg: ${anleggLinje(t.anlegg)}`,
    `Fra: ${kontakt}`,
    '',
    ...(t.fritekst ? ['Melding:', t.fritekst, ''] : []),
    'Avvik:',
    ...t.avvik.map((a) => `- ${a.avvik} (${[a.kontrolltype, a.hvor, a.detalj].filter(Boolean).join(' · ')})`),
  ].join('\n')
  const html = ramme(`<h1 style="margin:0 0 4px;font-size:20px">Tilbudsforespørsel</h1>
<p style="margin:0 0 16px;font-size:15px">${esc(anleggLinje(t.anlegg))}</p>
<p style="margin:0 0 16px;font-size:15px;line-height:1.5"><strong>Fra:</strong> ${esc(kontakt)}</p>
${t.fritekst ? `<p style="margin:0 0 16px;padding:12px;background:#f3f1ed;font-size:15px;line-height:1.5;white-space:pre-line">${esc(t.fritekst)}</p>` : ''}
${avvikTabell(t.avvik.map((a) => ({ ...a, pris: null })))}
<p style="margin:16px 0 0;font-size:14px;color:#5d6166">Svar på denne e-posten går direkte til kunden.</p>`)
  return { emne, tekst, html }
}

/** Kunden har akseptert BSVs pris. Til tilbud@bsvfire.no, svar-til er kunden. */
export function akseptEpost(t: Tilbudsinnhold) {
  const p = t.avvik[0]?.pris
  const belop = p ? `${kr(p.belop)} eks. mva` : ''
  const emne = `Tilbud akseptert: ${t.anlegg.navn ?? 'anlegg'} (${belop})`
  const kontakt = [t.navn, t.epost, t.telefon].filter(Boolean).join(' · ')
  const tekst = [
    'Kunden har akseptert BSVs pris i Kontrollportalen.',
    `Anlegg: ${anleggLinje(t.anlegg)}`,
    `Akseptert av: ${kontakt}`,
    `Pris: ${belop}${p?.beskrivelse ? ` – ${p.beskrivelse}` : ''}`,
    '',
    ...(t.fritekst ? ['Melding:', t.fritekst, ''] : []),
    'Avvik som skal utbedres:',
    ...t.avvik.map((a) => `- ${a.avvik} (${[a.kontrolltype, a.hvor, a.detalj].filter(Boolean).join(' · ')})`),
    ...(t.vilkar ? ['', t.vilkar] : []),
  ].join('\n')
  const html = ramme(`<h1 style="margin:0 0 4px;font-size:20px">Tilbud akseptert</h1>
<p style="margin:0 0 16px;font-size:15px">${esc(anleggLinje(t.anlegg))}</p>
<p style="margin:0 0 8px;font-size:15px;line-height:1.5"><strong>Akseptert av:</strong> ${esc(kontakt)}</p>
<p style="margin:0 0 16px;font-size:18px;line-height:1.4"><strong>${esc(belop)}</strong>${p?.beskrivelse ? `<br><span style="font-size:15px;color:#5d6166">${esc(p.beskrivelse)}</span>` : ''}</p>
${t.fritekst ? `<p style="margin:0 0 16px;padding:12px;background:#f3f1ed;font-size:15px;line-height:1.5;white-space:pre-line">${esc(t.fritekst)}</p>` : ''}
${avvikTabell(t.avvik.map((a) => ({ ...a, pris: null })))}
${vilkarBoks(t.vilkar)}
<p style="margin:16px 0 0;font-size:14px;color:#5d6166">Avtal tidspunkt med kunden. Svar på denne e-posten går direkte til kunden. Ordren er opprettet i FireCtrl (status Ny), og aksepten står på anlegget.</p>`)
  return { emne, tekst, html }
}

/** Bekreftelse til kunden på aksept. */
export function akseptKvittering(t: Tilbudsinnhold) {
  const p = t.avvik[0]?.pris
  const belop = p ? `${kr(p.belop)} eks. mva` : ''
  const emne = `Bekreftelse: du har akseptert tilbudet fra BSV (${t.anlegg.navn ?? 'anlegget ditt'})`
  const tekst = [
    `Takk! Du har akseptert BSVs pris på ${belop} for utbedring av disse avvikene på ${anleggLinje(t.anlegg)}:`,
    '',
    ...t.avvik.map((a) => `- ${a.avvik} (${[a.kontrolltype, a.hvor].filter(Boolean).join(' · ')})`),
    '',
    ...(p?.beskrivelse ? [`Prisen gjelder: ${p.beskrivelse}`, ''] : []),
    'Vi tar kontakt for å avtale tidspunkt.',
    ...(t.vilkar ? ['', t.vilkar] : []),
    '',
    'Brannteknisk Service og Vedlikehold AS (BSV)',
    'Denne adressen tar ikke imot e-post. Kontakt oss på tilbud@bsvfire.no eller 900 46 600.',
  ].join('\n')
  const html = ramme(`<h1 style="margin:0 0 12px;font-size:20px">Takk, du har akseptert tilbudet</h1>
<p style="margin:0 0 16px;font-size:15px;line-height:1.5">Du har akseptert BSVs pris på <strong>${esc(belop)}</strong> for utbedring av ${t.avvik.length === 1 ? 'dette avviket' : `disse ${t.avvik.length} avvikene`} på ${esc(anleggLinje(t.anlegg))}:</p>
${avvikTabell(t.avvik.map((a) => ({ ...a, detalj: null, pris: null })))}
${p?.beskrivelse ? `<p style="margin:16px 0 0;font-size:15px;line-height:1.5">Prisen gjelder: ${esc(p.beskrivelse)}</p>` : ''}
${t.fritekst ? `<p style="margin:16px 0 0;padding:12px;background:#f3f1ed;font-size:15px;line-height:1.5;white-space:pre-line">${esc(t.fritekst)}</p>` : ''}
<p style="margin:16px 0 0;font-size:15px;line-height:1.5">Vi tar kontakt for å avtale tidspunkt.</p>
${vilkarBoks(t.vilkar)}
<p style="margin:24px 0 0;font-size:13px;line-height:1.5;color:#5d6166">Brannteknisk Service og Vedlikehold AS (BSV)<br>Denne adressen tar ikke imot e-post. Kontakt oss på tilbud@bsvfire.no eller 900&nbsp;46&nbsp;600.</p>`)
  return { emne, tekst, html }
}

/** Kvittering til kunden. */
export function kvitteringEpost(t: Tilbudsinnhold) {
  const emne = `Vi har fått forespørselen din: ${t.anlegg.navn ?? 'anlegget ditt'}`
  const tekst = [
    'Takk! Vi har fått forespørselen din om tilbud på utbedring av disse avvikene:',
    '',
    ...t.avvik.map((a) => `- ${a.avvik} (${[a.kontrolltype, a.hvor].filter(Boolean).join(' · ')})`),
    '',
    ...(t.fritekst ? ['Meldingen din:', t.fritekst, ''] : []),
    'Vi svarer deg på e-post med et tilbud så snart vi kan.',
    '',
    'Brannteknisk Service og Vedlikehold AS (BSV)',
    'Denne adressen tar ikke imot e-post. Kontakt oss på tilbud@bsvfire.no eller 900 46 600.',
  ].join('\n')
  const html = ramme(`<h1 style="margin:0 0 12px;font-size:20px">Takk, vi har fått forespørselen din</h1>
<p style="margin:0 0 16px;font-size:15px;line-height:1.5">Du har bedt om tilbud på utbedring av ${t.avvik.length === 1 ? 'dette avviket' : `disse ${t.avvik.length} avvikene`} på ${esc(anleggLinje(t.anlegg))}:</p>
${avvikTabell(t.avvik.map((a) => ({ ...a, detalj: null, pris: null })))}
${t.fritekst ? `<p style="margin:16px 0 0;padding:12px;background:#f3f1ed;font-size:15px;line-height:1.5;white-space:pre-line">${esc(t.fritekst)}</p>` : ''}
<p style="margin:16px 0 24px;font-size:15px;line-height:1.5">Vi svarer deg på e-post med et tilbud så snart vi kan.</p>
<p style="margin:0;font-size:13px;line-height:1.5;color:#5d6166">Brannteknisk Service og Vedlikehold AS (BSV)<br>Denne adressen tar ikke imot e-post. Kontakt oss på tilbud@bsvfire.no eller 900&nbsp;46&nbsp;600.</p>`)
  return { emne, tekst, html }
}
