'use client'

/**
 * Avvikene på ett anlegg for innlogget kontaktperson:
 *  - kryss av ett eller flere avvik og be om tilbud (e-post til tilbud@bsvfire.no, svar-til = kunden)
 *  - last ned avvikslisten som PDF (uten priser), alle eller bare de valgte
 *  - NOK-merke på avvik der BSV har lagt inn en veiledende pris (eks. mva)
 * Prisen er veiledende; kunden kan bare be om tilbud, ikke godta den (eier 11.12.2026).
 */
import { useMemo, useState } from 'react'
import { BSV } from '@/app/components/PortalShell'
import { datoNo, kr, prisTekst, type TilbudAnlegg, type TilbudAvvik } from '@/lib/kunde/visning'
import { lastNedAvviksliste } from './avviksPdf'

export default function AvvikListe({ anleggId, anlegg, avvik }: { anleggId: string; anlegg: TilbudAnlegg; avvik: TilbudAvvik[] }) {
  const [valgt, setValgt] = useState<Set<string>>(new Set())
  const [visPris, setVisPris] = useState<string | null>(null)
  const [skjema, setSkjema] = useState(false)
  const [lagerPdf, setLagerPdf] = useState(false)

  const perType = useMemo(() => {
    const m = new Map<string, TilbudAvvik[]>()
    for (const a of avvik) m.set(a.kontrolltype, [...(m.get(a.kontrolltype) ?? []), a])
    return [...m.entries()]
  }, [avvik])

  const valgte = avvik.filter((a) => valgt.has(a.key))
  const harPriser = avvik.some((a) => a.pris)

  const velg = (key: string) => setValgt((v) => { const n = new Set(v); if (n.has(key)) n.delete(key); else n.add(key); return n })
  const velgType = (liste: TilbudAvvik[], paa: boolean) =>
    setValgt((v) => { const n = new Set(v); for (const a of liste) if (paa) n.add(a.key); else n.delete(a.key); return n })

  // Velger kunden ett avvik i en fastpris, tilbys resten av pakken
  const pakkeRest = (a: TilbudAvvik) => (a.pris && a.pris.antall > 1 ? avvik.filter((b) => b.pris?.pakke === a.pris!.pakke && b.key !== a.key) : [])
  const manglerIPakke = useMemo(() => {
    const ut = new Map<string, TilbudAvvik[]>()
    for (const a of valgte) {
      const rest = pakkeRest(a).filter((b) => !valgt.has(b.key))
      if (rest.length && a.pris) ut.set(a.pris.pakke, rest)
    }
    return [...ut.values()]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valgt, avvik])

  async function pdf() {
    setLagerPdf(true)
    try { await lastNedAvviksliste(anlegg, valgte.length ? valgte : avvik) }
    catch (e) { console.error(e); alert('Kunne ikke lage PDF. Prøv igjen.') }
    finally { setLagerPdf(false) }
  }

  if (avvik.length === 0) return <p className="panel p-6">Ingen åpne avvik fra siste kontroller.</p>

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="muted max-w-[46rem] text-[.9375rem]">
          Kryss av avvikene du vil ha tilbud på. Avvik fra siste kontroll av hver type; er et avvik utbedret etter kontrollen, står det her til neste kontroll.
          {harPriser && <> Avvik merket <span className="tag tag-alarm">NOK</span> har en veiledende pris fra BSV.</>}
        </p>
        <button type="button" onClick={pdf} disabled={lagerPdf} className="btn btn-line">
          {lagerPdf ? 'Lager PDF …' : valgte.length ? `Last ned valgte (${valgte.length}) som PDF` : 'Last ned avviksliste (PDF)'}
        </button>
      </div>

      {perType.map(([type, liste]) => {
        const alleValgt = liste.every((a) => valgt.has(a.key))
        return (
          <div key={type} className="grid gap-3">
            <div className="flex items-baseline justify-between gap-4 border-b border-line pb-2">
              <h2 className="text-xl">{type}</h2>
              <span className="flex items-baseline gap-4">
                <button type="button" onClick={() => velgType(liste, !alleValgt)} className="label link-u text-steel">
                  {alleValgt ? 'Fjern valg' : 'Velg alle'}
                </button>
                <span className="label text-steel">{liste.length} avvik</span>
              </span>
            </div>
            <ul className="grid gap-2">
              {liste.map((v) => {
                const er = valgt.has(v.key)
                return (
                  <li key={v.key} className={`panel border-l-2 border-l-signal ${er ? 'outline outline-2 outline-ink' : ''}`}>
                    <div className="flex items-start gap-3 p-4">
                      <input id={`a-${v.key}`} type="checkbox" checked={er} onChange={() => velg(v.key)}
                        className="mt-1 h-5 w-5 flex-none accent-[var(--color-ink)]" />
                      <label htmlFor={`a-${v.key}`} className="grid min-w-0 flex-1 cursor-pointer gap-1">
                        <span className="font-semibold">{v.avvik}</span>
                        {(v.hvor || v.detalj) && <span className="text-[.9375rem] text-steel">{[v.hvor, v.detalj].filter(Boolean).join(' · ')}</span>}
                        {v.dato && <span className="label text-steel">Kontrollert {datoNo(v.dato)}</span>}
                      </label>
                      {v.pris && (
                        <button type="button" onClick={() => setVisPris(visPris === v.key ? null : v.key)} aria-expanded={visPris === v.key}
                          className="tag tag-alarm flex-none cursor-pointer" title="Se veiledende pris">NOK</button>
                      )}
                    </div>
                    {v.pris && visPris === v.key && (
                      <div className="grid gap-1 border-t border-line bg-paper px-4 py-3 text-[.9375rem]">
                        <span className="font-semibold">
                          {v.pris.antall > 1 ? `Inngår i fastpris ${kr(v.pris.belop)} eks. mva for ${v.pris.antall} avvik` : `Veiledende pris ${kr(v.pris.belop)} eks. mva`}
                        </span>
                        {v.pris.beskrivelse && <span>{v.pris.beskrivelse}</span>}
                        {v.pris.antall > 1 && (
                          <span className="text-steel">Gjelder også: {pakkeRest(v).map((b) => [b.avvik, b.hvor].filter(Boolean).join(', ')).join(' · ')}</span>
                        )}
                        <span className="text-steel">Gyldig til {datoNo(v.pris.gyldig_til)}. Veiledende pris; endelig pris får du i tilbudet fra BSV.</span>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}

      {valgte.length > 0 && (
        <div className="sticky bottom-3 z-20 grid grid-cols-2 items-center gap-3 border border-ink bg-white p-3 shadow-lg sm:flex sm:p-4">
          <span className="col-span-2 font-semibold sm:flex-1">{valgte.length} avvik valgt</span>
          <button type="button" onClick={() => setValgt(new Set())} className="btn btn-line">Fjern valg</button>
          <button type="button" onClick={() => setSkjema(true)} className="btn btn-signal">
            Be om tilbud <span className="arrow" aria-hidden="true">→</span>
          </button>
        </div>
      )}

      {skjema && (
        <TilbudSkjema anleggId={anleggId} valgte={valgte} manglerIPakke={manglerIPakke}
          leggTil={(liste) => setValgt((v) => new Set([...v, ...liste.map((a) => a.key)]))}
          onLukk={(sendt) => { setSkjema(false); if (sendt) setValgt(new Set()) }} />
      )}
    </>
  )
}

function TilbudSkjema({ anleggId, valgte, manglerIPakke, leggTil, onLukk }: {
  anleggId: string; valgte: TilbudAvvik[]; manglerIPakke: TilbudAvvik[][]
  leggTil: (a: TilbudAvvik[]) => void; onLukk: (sendt: boolean) => void
}) {
  const [fritekst, setFritekst] = useState('')
  const [navn, setNavn] = useState('')
  const [telefon, setTelefon] = useState('')
  const [sender, setSender] = useState(false)
  const [feil, setFeil] = useState<string | null>(null)
  const [ferdig, setFerdig] = useState<{ epost: boolean } | null>(null)

  const pakker = new Map<string, number>()
  let utenPris = 0
  for (const a of valgte) {
    if (a.pris) pakker.set(a.pris.pakke, a.pris.belop)
    else utenPris++
  }
  const sum = [...pakker.values()].reduce((s, n) => s + n, 0)

  async function send(e: React.FormEvent) {
    e.preventDefault()
    setSender(true); setFeil(null)
    try {
      const r = await fetch(`/api/kunde/anlegg/${anleggId}/tilbud`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avvik: valgte.map((a) => a.key), fritekst, navn, telefon }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok || !d.ok) throw new Error(d.error ?? 'Kunne ikke sende forespørselen.')
      setFerdig({ epost: d.epost !== false })
    } catch (err) {
      setFeil(err instanceof Error ? err.message : 'Kunne ikke sende forespørselen.')
    } finally { setSender(false) }
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="tilbud-tittel" className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 sm:items-center sm:p-4"
      onClick={() => onLukk(!!ferdig)}>
      <div onClick={(e) => e.stopPropagation()} className="panel panel-top grid max-h-[92dvh] w-full max-w-xl gap-5 overflow-y-auto p-5 sm:p-7">
        {ferdig ? (
          <>
            <p className="label kicker">Sendt</p>
            <h2 id="tilbud-tittel" className="h2">Takk, vi har fått forespørselen din.</h2>
            <p className="lead">
              {ferdig.epost
                ? 'Du får en kvittering på e-post. Vi svarer deg så snart vi kan.'
                : <>Forespørselen er registrert hos oss. Hører du ikke fra oss, ring {BSV.phone}.</>}
            </p>
            <button type="button" onClick={() => onLukk(true)} className="btn btn-ink justify-self-start" autoFocus>Lukk</button>
          </>
        ) : (
          <form onSubmit={send} className="grid gap-5">
            <div className="grid gap-1">
              <p className="label kicker">Be om tilbud</p>
              <h2 id="tilbud-tittel" className="h2">Utbedring av {valgte.length === 1 ? '1 avvik' : `${valgte.length} avvik`}</h2>
            </div>

            <ul className="grid max-h-56 gap-1 overflow-y-auto border-y border-line py-2 text-[.9375rem]">
              {valgte.map((a) => (
                <li key={a.key} className="flex justify-between gap-3">
                  <span><span className="font-semibold">{a.avvik}</span><span className="text-steel">{[a.kontrolltype, a.hvor].filter(Boolean).map((s) => ` · ${s}`).join('')}</span></span>
                  {a.pris && <span className="flex-none text-steel">{a.pris.antall > 1 ? 'Fastpris' : kr(a.pris.belop)}</span>}
                </li>
              ))}
            </ul>

            {sum > 0 && (
              <p className="text-[.9375rem]">
                Veiledende: <strong>{kr(sum)} eks. mva</strong>{utenPris > 0 && ` + ${utenPris} avvik uten pris`}.{' '}
                <span className="text-steel">Endelig pris får du i tilbudet.</span>
                {[...pakker.keys()].map((p) => {
                  const iPakke = valgte.filter((v) => v.pris?.pakke === p)
                  const pris = iPakke[0].pris!
                  if (pris.antall < 2) return null
                  return (
                    <span key={p} className="block text-steel">
                      {prisTekst(pris)}{iPakke.length < pris.antall && ` (du har valgt ${iPakke.length}; fastprisen gjelder alle ${pris.antall})`}
                    </span>
                  )
                })}
              </p>
            )}

            {manglerIPakke.map((rest, i) => (
              <div key={i} className="grid gap-2 border-l-2 border-l-signal bg-paper p-3 text-[.9375rem]">
                <span>Fastprisen gjelder også {rest.length === 1 ? 'dette avviket' : `disse ${rest.length} avvikene`}: {rest.map((b) => b.avvik).join(', ')}.</span>
                <button type="button" onClick={() => leggTil(rest)} className="btn btn-line justify-self-start">Ta med {rest.length === 1 ? 'det' : 'dem'}</button>
              </div>
            ))}

            <label className="field">
              <span className="field-label">Melding til BSV <span className="field-hint">(valgfritt)</span></span>
              <textarea className="input min-h-28" maxLength={4000} value={fritekst} onChange={(e) => setFritekst(e.target.value)}
                placeholder="F.eks. når det passer å komme, hvem som har nøkkel, eller om noe haster." />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="field">
                <span className="field-label">Navn <span className="field-hint">(valgfritt)</span></span>
                <input className="input" autoComplete="name" maxLength={200} value={navn} onChange={(e) => setNavn(e.target.value)} />
              </label>
              <label className="field">
                <span className="field-label">Telefon <span className="field-hint">(valgfritt)</span></span>
                <input className="input" type="tel" autoComplete="tel" maxLength={40} value={telefon} onChange={(e) => setTelefon(e.target.value)} />
              </label>
            </div>
            <p className="field-hint">Forespørselen går til tilbud@bsvfire.no. Vi svarer til e-postadressen du er logget inn med.</p>

            {feil && <p role="alert" className="border-l-2 border-l-signal bg-paper p-3">{feil}</p>}

            <div className="flex flex-wrap justify-end gap-3">
              <button type="button" onClick={() => onLukk(false)} className="btn btn-line">Avbryt</button>
              <button type="submit" disabled={sender} className="btn btn-signal">
                {sender ? 'Sender …' : <>Send forespørsel <span className="arrow" aria-hidden="true">→</span></>}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
