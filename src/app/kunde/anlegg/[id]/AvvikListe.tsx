'use client'

/**
 * Avvikene på ett anlegg for innlogget kontaktperson (eier 11.12.2026):
 *  - NOK-merke på avvik der BSV har lagt inn en pris (eks. mva). Prisen er et tilbud kunden kan akseptere direkte.
 *  - Kryss av avvik og «Be om tilbud»: enkelt, går til tilbud@bsvfire.no (svar-til = kunden). Viser ingen BSV-priser.
 *  - «Last ned avviksliste (PDF)»: uten priser, for å spørre andre.
 */
import { useMemo, useState } from 'react'
import { BSV } from '@/app/components/PortalShell'
import { datoNo, kr, type TilbudAnlegg, type TilbudAvvik } from '@/lib/kunde/visning'
import { lastNedAvviksliste } from './avviksPdf'

const AKSEPTERT_TAG = 'tag border-[#2f7d4f] bg-[#e3f1e8] text-[#1f5c38]'

export default function AvvikListe({ anleggId, anlegg, avvik: fraServer }: { anleggId: string; anlegg: TilbudAnlegg; avvik: TilbudAvvik[] }) {
  const [avvik, setAvvik] = useState(fraServer)
  const [valgt, setValgt] = useState<Set<string>>(new Set())
  const [visPris, setVisPris] = useState<string | null>(null)
  const [skjema, setSkjema] = useState(false)
  const [aksept, setAksept] = useState<string | null>(null) // pris-id
  const [lagerPdf, setLagerPdf] = useState(false)

  const perType = useMemo(() => {
    const m = new Map<string, TilbudAvvik[]>()
    for (const a of avvik) m.set(a.kontrolltype, [...(m.get(a.kontrolltype) ?? []), a])
    return [...m.entries()]
  }, [avvik])

  const valgte = avvik.filter((a) => valgt.has(a.key))
  const harPriser = avvik.some((a) => a.pris && !a.pris.akseptert)
  const iPakke = (pakke: string) => avvik.filter((a) => a.pris?.pakke === pakke)

  const velg = (key: string) => setValgt((v) => { const n = new Set(v); if (n.has(key)) n.delete(key); else n.add(key); return n })
  const velgType = (liste: TilbudAvvik[], paa: boolean) =>
    setValgt((v) => { const n = new Set(v); for (const a of liste) if (paa) n.add(a.key); else n.delete(a.key); return n })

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
          {harPriser && <> Avvik merket <span className="tag tag-alarm">NOK</span> har en fast pris fra BSV som du kan akseptere direkte.</>}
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
                const p = v.pris
                const andre = p ? iPakke(p.pakke).filter((b) => b.key !== v.key) : []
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
                      {p && (
                        <button type="button" onClick={() => setVisPris(visPris === v.key ? null : v.key)} aria-expanded={visPris === v.key}
                          className={`${p.akseptert ? AKSEPTERT_TAG : 'tag tag-alarm'} flex-none cursor-pointer`} title="Se prisen fra BSV">
                          {p.akseptert ? 'Akseptert' : 'NOK'}
                        </button>
                      )}
                    </div>
                    {p && visPris === v.key && (
                      <div className="grid gap-2 border-t border-line bg-paper px-4 py-3 text-[.9375rem]">
                        <span className="text-lg font-semibold">
                          {p.antall > 1 ? `Fastpris ${kr(p.belop)} eks. mva for ${p.antall} avvik` : `${kr(p.belop)} eks. mva`}
                        </span>
                        {p.beskrivelse && <span>{p.beskrivelse}</span>}
                        {andre.length > 0 && (
                          <span className="text-steel">Gjelder også: {andre.map((b) => [b.avvik, b.hvor].filter(Boolean).join(', ')).join(' · ')}</span>
                        )}
                        {p.akseptert ? (
                          <span className="font-semibold text-[#1f5c38]">Du aksepterte tilbudet {datoNo(p.akseptert)}. Vi tar kontakt for å avtale tidspunkt.</span>
                        ) : (
                          <>
                            <span className="text-steel">Tilbud fra BSV, gyldig til {datoNo(p.gyldig_til)}.</span>
                            <button type="button" onClick={() => setAksept(p.pakke)} className="btn btn-ink justify-self-start">
                              Aksepter tilbudet <span className="arrow" aria-hidden="true">→</span>
                            </button>
                          </>
                        )}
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
        <TilbudSkjema anleggId={anleggId} valgte={valgte}
          onLukk={(sendt) => { setSkjema(false); if (sendt) setValgt(new Set()) }} />
      )}

      {aksept && (
        <AkseptSkjema anleggId={anleggId} avvik={iPakke(aksept)}
          onAkseptert={(tid) => setAvvik((l) => l.map((a) => (a.pris?.pakke === aksept ? { ...a, pris: { ...a.pris, akseptert: tid } } : a)))}
          onLukk={() => setAksept(null)} />
      )}
    </>
  )
}

/** Felles ramme for skjemaene. */
function Dialog({ tittelId, onLukk, children }: { tittelId: string; onLukk: () => void; children: React.ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" aria-labelledby={tittelId} className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 sm:items-center sm:p-4" onClick={onLukk}>
      <div onClick={(e) => e.stopPropagation()} className="panel panel-top grid max-h-[92dvh] w-full max-w-xl gap-5 overflow-y-auto p-5 sm:p-7">
        {children}
      </div>
    </div>
  )
}

function Kontaktfelt({ fritekst, setFritekst, navn, setNavn, telefon, setTelefon, plassholder }: {
  fritekst: string; setFritekst: (s: string) => void; navn: string; setNavn: (s: string) => void; telefon: string; setTelefon: (s: string) => void; plassholder: string
}) {
  return (
    <>
      <label className="field">
        <span className="field-label">Melding til BSV <span className="field-hint">(valgfritt)</span></span>
        <textarea className="input min-h-28" maxLength={4000} value={fritekst} onChange={(e) => setFritekst(e.target.value)} placeholder={plassholder} />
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
    </>
  )
}

const AvvikKort = ({ liste }: { liste: TilbudAvvik[] }) => (
  <ul className="grid max-h-56 gap-1 overflow-y-auto border-y border-line py-2 text-[.9375rem]">
    {liste.map((a) => (
      <li key={a.key}><span className="font-semibold">{a.avvik}</span><span className="text-steel">{[a.kontrolltype, a.hvor].filter(Boolean).map((s) => ` · ${s}`).join('')}</span></li>
    ))}
  </ul>
)

async function post(url: string, body: unknown) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const d = await r.json().catch(() => ({}))
  if (!r.ok || !d.ok) throw new Error(d.error ?? 'Kunne ikke sende.')
  return d as { ok: true; epost: boolean; akseptert?: string }
}

/** «Be om tilbud»: så enkelt som mulig, og uten BSVs priser. */
function TilbudSkjema({ anleggId, valgte, onLukk }: { anleggId: string; valgte: TilbudAvvik[]; onLukk: (sendt: boolean) => void }) {
  const [fritekst, setFritekst] = useState('')
  const [navn, setNavn] = useState('')
  const [telefon, setTelefon] = useState('')
  const [sender, setSender] = useState(false)
  const [feil, setFeil] = useState<string | null>(null)
  const [ferdig, setFerdig] = useState<{ epost: boolean } | null>(null)

  async function send(e: React.FormEvent) {
    e.preventDefault()
    setSender(true); setFeil(null)
    try { setFerdig(await post(`/api/kunde/anlegg/${anleggId}/tilbud`, { avvik: valgte.map((a) => a.key), fritekst, navn, telefon })) }
    catch (err) { setFeil(err instanceof Error ? err.message : 'Kunne ikke sende forespørselen.') }
    finally { setSender(false) }
  }

  return (
    <Dialog tittelId="tilbud-tittel" onLukk={() => onLukk(!!ferdig)}>
      {ferdig ? (
        <>
          <p className="label kicker">Sendt</p>
          <h2 id="tilbud-tittel" className="h2">Takk, vi har fått forespørselen din.</h2>
          <p className="lead">
            {ferdig.epost ? 'Du får en kvittering på e-post. Vi svarer deg med et tilbud så snart vi kan.' : <>Forespørselen er registrert hos oss. Hører du ikke fra oss, ring {BSV.phone}.</>}
          </p>
          <button type="button" onClick={() => onLukk(true)} className="btn btn-ink justify-self-start" autoFocus>Lukk</button>
        </>
      ) : (
        <form onSubmit={send} className="grid gap-5">
          <div className="grid gap-1">
            <p className="label kicker">Be om tilbud</p>
            <h2 id="tilbud-tittel" className="h2">Utbedring av {valgte.length === 1 ? '1 avvik' : `${valgte.length} avvik`}</h2>
          </div>
          <AvvikKort liste={valgte} />
          <Kontaktfelt {...{ fritekst, setFritekst, navn, setNavn, telefon, setTelefon }} plassholder="F.eks. når det passer å komme, hvem som har nøkkel, eller om noe haster." />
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
    </Dialog>
  )
}

/** Aksept av BSVs pris (en pris kan gjelde flere avvik: fastpris). */
function AkseptSkjema({ anleggId, avvik, onAkseptert, onLukk }: { anleggId: string; avvik: TilbudAvvik[]; onAkseptert: (tid: string) => void; onLukk: () => void }) {
  const p = avvik[0]?.pris
  const [fritekst, setFritekst] = useState('')
  const [navn, setNavn] = useState('')
  const [telefon, setTelefon] = useState('')
  const [bekreftet, setBekreftet] = useState(false)
  const [sender, setSender] = useState(false)
  const [feil, setFeil] = useState<string | null>(null)
  const [ferdig, setFerdig] = useState<{ epost: boolean } | null>(null)
  if (!p) return null

  async function send(e: React.FormEvent) {
    e.preventDefault()
    setSender(true); setFeil(null)
    try {
      const d = await post(`/api/kunde/anlegg/${anleggId}/aksepter`, { pris_id: p!.pakke, bekreftet, fritekst, navn, telefon })
      onAkseptert(d.akseptert ?? new Date().toISOString())
      setFerdig(d)
    } catch (err) { setFeil(err instanceof Error ? err.message : 'Kunne ikke registrere aksepten.') }
    finally { setSender(false) }
  }

  return (
    <Dialog tittelId="aksept-tittel" onLukk={onLukk}>
      {ferdig ? (
        <>
          <p className="label kicker">Akseptert</p>
          <h2 id="aksept-tittel" className="h2">Takk, tilbudet er akseptert.</h2>
          <p className="lead">
            {ferdig.epost ? 'Du får en bekreftelse på e-post. Vi tar kontakt for å avtale tidspunkt.' : <>Aksepten er registrert hos oss, og vi tar kontakt. Hører du ikke fra oss, ring {BSV.phone}.</>}
          </p>
          <button type="button" onClick={onLukk} className="btn btn-ink justify-self-start" autoFocus>Lukk</button>
        </>
      ) : (
        <form onSubmit={send} className="grid gap-5">
          <div className="grid gap-1">
            <p className="label kicker">Aksepter tilbud fra BSV</p>
            <h2 id="aksept-tittel" className="h2">{kr(p.belop)} <span className="text-steel">eks. mva</span></h2>
            {p.beskrivelse && <p className="text-[.9375rem]">{p.beskrivelse}</p>}
          </div>
          <div className="grid gap-1">
            <span className="field-label">{avvik.length === 1 ? 'Gjelder utbedring av' : `Fastpris for utbedring av ${avvik.length} avvik`}</span>
            <AvvikKort liste={avvik} />
            <span className="field-hint">Tilbudet er gyldig til {datoNo(p.gyldig_til)}. Prisen er eks. mva.</span>
          </div>
          <Kontaktfelt {...{ fritekst, setFritekst, navn, setNavn, telefon, setTelefon }} plassholder="F.eks. når det passer å komme, eller hvem som har nøkkel." />
          <label className="flex items-start gap-3 text-[.9375rem]">
            <input type="checkbox" checked={bekreftet} onChange={(e) => setBekreftet(e.target.checked)} className="mt-1 h-5 w-5 flex-none accent-[var(--color-ink)]" />
            <span>Jeg aksepterer tilbudet og ber BSV utbedre {avvik.length === 1 ? 'avviket' : 'avvikene'} for {kr(p.belop)} eks. mva.</span>
          </label>
          {feil && <p role="alert" className="border-l-2 border-l-signal bg-paper p-3">{feil}</p>}
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={onLukk} className="btn btn-line">Avbryt</button>
            <button type="submit" disabled={sender || !bekreftet} className="btn btn-signal">
              {sender ? 'Sender …' : <>Aksepter tilbudet <span className="arrow" aria-hidden="true">→</span></>}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  )
}
