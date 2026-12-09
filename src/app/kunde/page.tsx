'use client'

/**
 * /kunde – innlogging for kontaktpersoner (engangskode på e-post) og «Mine anlegg».
 *
 *   /kunde?kode=XXXXXXXX   kommer fra anleggssiden: etter innlogging går vi rett til det anlegget
 *   /kunde?neste=/kunde/anlegg/<id>   tilbake dit kunden var før innlogging
 *
 * Tilgangen avgjøres av FireCtrl: e-posten må stå på en kontaktperson på anlegget.
 */
import { Suspense, useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import PortalShell, { BSV } from '../components/PortalShell'

type Anlegg = { firectrl_anlegg_id: string; navn: string | null; adresse: string | null; postnummer: string | null; poststed: string | null }

const NESTE = /^\/kunde\/anlegg\/[0-9a-f-]{36}$/i

function KundeInnhold() {
  const router = useRouter()
  const params = useSearchParams()
  const anleggKode = params.get('kode')
  const neste = params.get('neste')

  const [epost, setEpost] = useState<string | null>(null)
  const [sjekket, setSjekket] = useState(false)
  const [melding, setMelding] = useState<string | null>(null)

  const sjekk = useCallback(async () => {
    const r = await fetch('/api/kunde/meg', { cache: 'no-store' })
    const d = await r.json().catch(() => ({}))
    setEpost(d.epost ?? null)
    setSjekket(true)
  }, [])

  useEffect(() => { sjekk() }, [sjekk])

  // Innlogget og på vei et sted: gå videre
  useEffect(() => {
    if (!epost) return
    if (neste && NESTE.test(neste)) { router.replace(neste); return }
    if (!anleggKode) return
    ;(async () => {
      const r = await fetch(`/api/kunde/fra-kode?kode=${encodeURIComponent(anleggKode)}`, { cache: 'no-store' })
      const d = await r.json().catch(() => ({}))
      if (d.firectrl_anlegg_id) router.replace(`/kunde/anlegg/${d.firectrl_anlegg_id}`)
      else setMelding('Dette anlegget er ikke koblet til rapportene våre ennå. Ta kontakt med BSV, så ordner vi det.')
    })()
  }, [epost, anleggKode, neste, router])

  if (!sjekket) return <p className="label text-steel">Laster …</p>
  if (!epost) return <Innlogging onInnlogget={sjekk} />
  return <MineAnlegg epost={epost} melding={melding} onUtlogget={() => setEpost(null)} />
}

function Innlogging({ onInnlogget }: { onInnlogget: () => void }) {
  const [steg, setSteg] = useState<'epost' | 'kode'>('epost')
  const [epost, setEpost] = useState('')
  const [kode, setKode] = useState('')
  const [jobber, setJobber] = useState(false)
  const [feil, setFeil] = useState<string | null>(null)

  const sendKode = async (e?: React.FormEvent) => {
    e?.preventDefault()
    setJobber(true); setFeil(null)
    try {
      const r = await fetch('/api/kunde/kode', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ epost }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) { setFeil(d.error ?? 'Noe gikk galt.'); return }
      setSteg('kode'); setKode('')
    } finally { setJobber(false) }
  }

  const loggInn = async (e: React.FormEvent) => {
    e.preventDefault()
    setJobber(true); setFeil(null)
    try {
      const r = await fetch('/api/kunde/logg-inn', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ epost, kode }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) { setFeil(d.error ?? 'Noe gikk galt.'); return }
      onInnlogget()
    } finally { setJobber(false) }
  }

  return (
    <div className="grid gap-8 py-4 sm:py-10">
      <div className="grid gap-4">
        <p className="label kicker">For kontaktpersoner</p>
        <h1 className="h1">Rapporter og avvik <span className="sub">for anlegget ditt.</span></h1>
        <p className="lead">
          Logg inn med e-postadressen du er registrert med hos BSV. Du får en kode på e-post, og du holdes innlogget på
          denne enheten i 90 dager fra du sist var inne.
        </p>
      </div>

      {steg === 'epost' ? (
        <form onSubmit={sendKode} className="panel panel-top grid gap-5 p-6 sm:p-8">
          <label className="field">
            <span className="field-label">E-postadresse</span>
            <input
              type="email" inputMode="email" autoComplete="email" required autoFocus
              value={epost} onChange={(e) => setEpost(e.target.value)}
              placeholder="navn@firma.no" className="input text-lg"
            />
          </label>
          {feil && <p role="alert" className="text-[.9375rem] text-signal-ink">{feil}</p>}
          <button type="submit" disabled={jobber} className="btn btn-ink btn-block">
            {jobber ? 'Sender …' : <>Send kode <span className="arrow" aria-hidden="true">→</span></>}
          </button>
        </form>
      ) : (
        <form onSubmit={loggInn} className="panel panel-top grid gap-5 p-6 sm:p-8">
          <p className="text-[.9375rem]">
            Hvis <strong className="break-all">{epost}</strong> står som kontaktperson på et anlegg hos oss, har vi sendt en
            kode på 6 sifre dit. Den gjelder i 10 minutter. Sjekk søppelpost om den ikke kommer.
          </p>
          <label className="field">
            <span className="field-label">Kode fra e-posten</span>
            <input
              type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={7} required autoFocus
              value={kode} onChange={(e) => setKode(e.target.value)}
              placeholder="123456" className="input font-mono text-2xl tracking-[.3em]"
            />
          </label>
          {feil && <p role="alert" className="text-[.9375rem] text-signal-ink">{feil}</p>}
          <button type="submit" disabled={jobber} className="btn btn-ink btn-block">
            {jobber ? 'Sjekker …' : <>Logg inn <span className="arrow" aria-hidden="true">→</span></>}
          </button>
          <div className="flex flex-wrap justify-between gap-3 text-[.9375rem]">
            <button type="button" className="link-u" onClick={() => { setSteg('epost'); setFeil(null) }}>Bytt e-post</button>
            <button type="button" className="link-u" disabled={jobber} onClick={() => sendKode()}>Send ny kode</button>
          </div>
        </form>
      )}

      <p className="muted text-[.9375rem]">
        Kommer det ingen kode? Da står trolig ikke adressen som kontaktperson på anlegget. Ring BSV på{' '}
        <a className="link-u text-ink" href={`tel:${BSV.phoneE164}`}>{BSV.phone}</a> eller skriv til{' '}
        <a className="link-u text-ink" href={`mailto:${BSV.email}`}>{BSV.email}</a>, så legger vi deg inn.
      </p>
      <p className="muted text-[.9375rem]">
        Vi logger hvilke anlegg og dokumenter du åpner. Les mer om <Link className="link-u text-ink" href="/personvern">personvern</Link>.
      </p>
    </div>
  )
}

function MineAnlegg({ epost, melding, onUtlogget }: { epost: string; melding: string | null; onUtlogget: () => void }) {
  const [anlegg, setAnlegg] = useState<Anlegg[] | null>(null)
  const [feil, setFeil] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/kunde/anlegg', { cache: 'no-store' })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}))
        if (!r.ok) throw new Error(d.error ?? 'Kunne ikke hente anleggene.')
        setAnlegg(d.anlegg ?? [])
      })
      .catch((e) => setFeil(e.message))
  }, [])

  const loggUt = async () => {
    await fetch('/api/kunde/logg-ut', { method: 'POST' })
    onUtlogget()
  }

  return (
    <div className="grid gap-8 py-4 sm:py-10">
      <div className="grid gap-4">
        <p className="label kicker">Mine anlegg</p>
        <h1 className="h1">Velg anlegg. <span className="sub">Se rapporter og avvik.</span></h1>
        <p className="muted text-[.9375rem]">
          Logget inn som <strong className="break-all text-ink">{epost}</strong> ·{' '}
          <button type="button" className="link-u" onClick={loggUt}>Logg ut</button>
        </p>
      </div>

      {melding && <p role="status" className="panel border-l-2 border-l-signal p-4">{melding}</p>}
      {feil && <p role="alert" className="panel border-l-2 border-l-signal p-4">{feil}</p>}
      {!anlegg && !feil && <p className="label text-steel">Henter anleggene …</p>}

      {anlegg && anlegg.length === 0 && (
        <p className="panel p-6">
          Vi finner ingen anlegg der {epost} står som kontaktperson. Ta kontakt med BSV på {BSV.phone}, så legger vi deg inn.
        </p>
      )}

      {anlegg && anlegg.length > 0 && (
        <ul className="grid gap-3">
          {anlegg.map((a) => (
            <li key={a.firectrl_anlegg_id}>
              <Link
                href={`/kunde/anlegg/${a.firectrl_anlegg_id}`}
                className="group flex items-center justify-between gap-4 border border-ink bg-white p-5 transition-colors hover:bg-ink hover:text-white"
              >
                <span className="grid gap-1">
                  <span className="text-lg font-semibold">{a.navn ?? 'Uten navn'}</span>
                  {(a.adresse || a.poststed) && (
                    <span className="text-[.9375rem] opacity-75">
                      {[a.adresse, [a.postnummer, a.poststed].filter(Boolean).join(' ')].filter(Boolean).join(', ')}
                    </span>
                  )}
                </span>
                <span className="arrow text-xl" aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function KundePage() {
  return (
    <PortalShell narrow>
      <Suspense fallback={<p className="label text-steel">Laster …</p>}>
        <KundeInnhold />
      </Suspense>
    </PortalShell>
  )
}
