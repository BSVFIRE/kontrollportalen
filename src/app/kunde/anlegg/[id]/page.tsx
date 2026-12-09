'use client'

/**
 * /kunde/anlegg/<FireCtrl-anlegg-id> – avvik og dokumenter for ett anlegg.
 * Data kommer fra FireCtrl via /api/kunde/anlegg/<id>; FireCtrl sjekker at e-posten er kontaktperson.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import PortalShell, { BSV } from '@/app/components/PortalShell'
import PdfForhandsvisning from '@/app/components/PdfForhandsvisning'

type Anlegg = { firectrl_anlegg_id: string; navn: string | null; adresse: string | null; postnummer: string | null; poststed: string | null }
type Avvik = { kontrolltype: string; avvik: string; hvor: string | null; detalj: string | null; dato: string | null }
type Dokument = { id: string; filnavn: string; type: string; dato: string | null }
type Data = { tilgang: boolean; anlegg?: Anlegg; avvik?: Avvik[]; dokumenter?: Dokument[] }

const datoFmt = new Intl.DateTimeFormat('nb-NO', { day: '2-digit', month: '2-digit', year: 'numeric' })
const dato = (d: string | null) => (d ? datoFmt.format(new Date(d)) : '')

const filtype = (navn: string) => {
  const ext = navn.split('.').pop()?.toLowerCase() ?? ''
  if (ext === 'pdf') return 'pdf'
  if (['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(ext)) return 'bilde'
  return 'annet'
}

/** Lenke som laster ned i stedet for å åpne (Supabase Storage støtter ?download=filnavn). */
const nedlastingslenke = (url: string, filnavn: string) =>
  `${url}${url.includes('?') ? '&' : '?'}download=${encodeURIComponent(filnavn)}`

export default function KundeAnleggPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [data, setData] = useState<Data | null>(null)
  const [feil, setFeil] = useState<string | null>(null)
  const [fane, setFane] = useState<'avvik' | 'dokumenter'>('avvik')
  const [visning, setVisning] = useState<{ dok: Dokument; url: string } | null>(null)
  const [henter, setHenter] = useState<string | null>(null)

  useEffect(() => {
    fetch(`/api/kunde/anlegg/${id}`, { cache: 'no-store' })
      .then(async (r) => {
        if (r.status === 401) { router.replace(`/kunde?neste=${encodeURIComponent(`/kunde/anlegg/${id}`)}`); return }
        const d = await r.json().catch(() => ({}))
        if (!r.ok) throw new Error(d.error ?? 'Kunne ikke hente anlegget.')
        setData(d)
      })
      .catch((e) => setFeil(e.message))
  }, [id, router])

  const hentLenke = useCallback(async (dok: Dokument): Promise<string | null> => {
    setHenter(dok.id)
    try {
      const r = await fetch(`/api/kunde/anlegg/${id}/dokument?id=${dok.id}`, { cache: 'no-store' })
      const d = await r.json().catch(() => ({}))
      if (!r.ok || !d.url) { alert(d.error ?? 'Dokumentet er ikke tilgjengelig.'); return null }
      return d.url as string
    } finally { setHenter(null) }
  }, [id])

  const forhandsvis = async (dok: Dokument) => {
    const url = await hentLenke(dok)
    if (url) setVisning({ dok, url })
  }

  const lastNed = async (dok: Dokument) => {
    const url = await hentLenke(dok)
    if (url) window.location.href = nedlastingslenke(url, dok.filnavn)
  }

  const avvikPerType = useMemo(() => {
    const m = new Map<string, Avvik[]>()
    for (const a of data?.avvik ?? []) m.set(a.kontrolltype, [...(m.get(a.kontrolltype) ?? []), a])
    return [...m.entries()]
  }, [data])

  const tilbake = { href: '/kunde', label: 'Mine anlegg' }

  if (feil) return <PortalShell narrow back={tilbake}><p role="alert" className="panel border-l-2 border-l-signal p-4">{feil}</p></PortalShell>
  if (!data) return <PortalShell narrow back={tilbake}><p className="label text-steel">Henter anlegget …</p></PortalShell>

  if (!data.tilgang || !data.anlegg) {
    return (
      <PortalShell narrow back={tilbake}>
        <div className="grid gap-4 py-4 sm:py-10">
          <p className="label kicker">Ingen tilgang</p>
          <h1 className="h2">E-postadressen din står ikke som kontaktperson på dette anlegget.</h1>
          <p className="lead">
            Ta kontakt med BSV på <a className="link-u" href={`tel:${BSV.phoneE164}`}>{BSV.phone}</a> eller{' '}
            <a className="link-u" href={`mailto:${BSV.email}`}>{BSV.email}</a>, så legger vi deg inn.
          </p>
        </div>
      </PortalShell>
    )
  }

  const a = data.anlegg
  const avvik = data.avvik ?? []
  const dokumenter = data.dokumenter ?? []
  const adresse = [a.adresse, [a.postnummer, a.poststed].filter(Boolean).join(' ')].filter(Boolean).join(', ')

  return (
    <PortalShell back={tilbake}>
      <div className="grid gap-8">
        <header className="grid gap-3">
          <p className="label kicker">Anlegg</p>
          <h1 className="h1">{a.navn ?? 'Uten navn'}</h1>
          {adresse && <p className="lead">{adresse}</p>}
        </header>

        <div role="tablist" aria-label="Innhold" className="flex border-b border-ink">
          {([['avvik', `Avvik (${avvik.length})`], ['dokumenter', `Dokumenter (${dokumenter.length})`]] as const).map(([k, tekst]) => (
            <button
              key={k} type="button" role="tab" aria-selected={fane === k} onClick={() => setFane(k)}
              className={`label min-h-12 px-4 sm:px-6 ${fane === k ? 'bg-ink text-white' : 'text-ink hover:text-signal-ink'}`}
            >
              {tekst}
            </button>
          ))}
        </div>

        {fane === 'avvik' && (
          <section className="grid gap-8" aria-label="Avvik">
            <p className="muted max-w-[46rem] text-[.9375rem]">
              Avvik fra siste kontroll av hver type. Er et avvik utbedret etter kontrollen, står det her til neste kontroll.
              Spørsmål om et avvik? Ring {BSV.phone}.
            </p>
            {avvik.length === 0 && <p className="panel p-6">Ingen åpne avvik fra siste kontroller.</p>}
            {avvikPerType.map(([type, liste]) => (
              <div key={type} className="grid gap-3">
                <h2 className="flex items-baseline justify-between gap-4 border-b border-line pb-2 text-xl">
                  {type} <span className="label text-steel">{liste.length} avvik</span>
                </h2>
                <ul className="grid gap-2">
                  {liste.map((v, i) => (
                    <li key={i} className="panel grid gap-1 border-l-2 border-l-signal p-4">
                      <span className="font-semibold">{v.avvik}</span>
                      {(v.hvor || v.detalj) && (
                        <span className="text-[.9375rem] text-steel">{[v.hvor, v.detalj].filter(Boolean).join(' · ')}</span>
                      )}
                      {v.dato && <span className="label text-steel">Kontrollert {dato(v.dato)}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        )}

        {fane === 'dokumenter' && (
          <section className="grid gap-4" aria-label="Dokumenter">
            <p className="muted max-w-[46rem] text-[.9375rem]">Rapporter og detektorlister fra BSV, nyeste først.</p>
            {dokumenter.length === 0 && <p className="panel p-6">Ingen dokumenter ennå.</p>}
            <ul className="grid gap-2">
              {dokumenter.map((d) => {
                const kanVises = filtype(d.filnavn) !== 'annet'
                return (
                  <li key={d.id} className="panel grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
                    <span className="grid min-w-0 gap-1">
                      <span className="font-semibold">{d.type}</span>
                      <span className="truncate text-[.9375rem] text-steel" title={d.filnavn}>{d.filnavn}</span>
                      {d.dato && <span className="label text-steel">{dato(d.dato)}</span>}
                    </span>
                    <span className="flex flex-wrap gap-2">
                      {kanVises && (
                        <button type="button" disabled={henter === d.id} onClick={() => forhandsvis(d)} className="btn btn-ink">
                          Forhåndsvis
                        </button>
                      )}
                      <button type="button" disabled={henter === d.id} onClick={() => lastNed(d)} className="btn btn-line">
                        Last ned
                      </button>
                    </span>
                  </li>
                )
              })}
            </ul>
          </section>
        )}
      </div>

      {visning && (
        <div role="dialog" aria-modal="true" aria-label={visning.dok.filnavn} className="fixed inset-0 z-50 flex flex-col bg-paper">
          <div className="flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-3">
            <span className="grid min-w-0">
              <span className="label text-steel">{visning.dok.type}</span>
              <span className="truncate font-semibold">{visning.dok.filnavn}</span>
            </span>
            <span className="flex flex-none gap-2">
              <a href={nedlastingslenke(visning.url, visning.dok.filnavn)} className="btn btn-line">Last ned</a>
              <button type="button" onClick={() => setVisning(null)} className="btn btn-ink" autoFocus>Lukk</button>
            </span>
          </div>
          <div className="flex-1 overflow-y-auto p-3 sm:p-6">
            <div className="mx-auto max-w-4xl">
              {filtype(visning.dok.filnavn) === 'pdf' ? (
                <PdfForhandsvisning url={visning.url} />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={visning.url} alt={visning.dok.filnavn} className="mx-auto h-auto max-w-full border border-line bg-white" />
              )}
            </div>
          </div>
        </div>
      )}
    </PortalShell>
  )
}
