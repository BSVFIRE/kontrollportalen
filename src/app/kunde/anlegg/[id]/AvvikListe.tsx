'use client'

/**
 * Avvikene på ett anlegg for innlogget kontaktperson (eier 11.12.2026):
 *  - NOK-merke på avvik der BSV har lagt inn en pris (eks. mva). Prisen er et tilbud kunden kan akseptere direkte.
 *  - Kryss av avvik og «Be om tilbud»: enkelt, går til tilbud@bsvfire.no (svar-til = kunden). Viser ingen BSV-priser.
 *  - «Last ned avviksliste (PDF)»: uten priser, for å spørre andre.
 *  - Aksept er en bestilling: kunden krysser av for vilkårene og fullmakten (teksten kommer fra FireCtrl).
 *  - En akseptert bestilling vises til BSV avslutter den. Avvik i den som ikke lenger er åpne, er «lukket»: de kan
 *    ikke velges, men står med i bestillingen.
 */
import { useMemo, useState } from 'react'
import { BSV } from '@/app/components/PortalShell'
import { datoNo, kr, type TilbudAnlegg, type TilbudAvvik, type Vilkar } from '@/lib/kunde/visning'
import { lastNedAvviksliste } from './avviksPdf'

const AKSEPTERT_TAG = 'tag border-[#2f7d4f] bg-[#e3f1e8] text-[#1f5c38]'

export default function AvvikListe({ anleggId, anlegg, avvik: fraServer, vilkar }: { anleggId: string; anlegg: TilbudAnlegg; avvik: TilbudAvvik[]; vilkar: Vilkar | null }) {
  const [avvik, setAvvik] = useState(fraServer)
  const [valgt, setValgt] = useState<Set<string>>(new Set())
  const [markert, setMarkert] = useState<string | null>(null) // pris-id som er uthevet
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

  // Tilbudene fra BSV, nummerert i den rekkefølgen avvikene står (Tilbud 1, Tilbud 2 …)
  const tilbud = useMemo(() => {
    const ut: { nr: number; pris: NonNullable<TilbudAvvik['pris']>; avvik: TilbudAvvik[] }[] = []
    for (const a of avvik) {
      if (!a.pris) continue
      const t = ut.find((x) => x.pris.pakke === a.pris!.pakke)
      if (t) t.avvik.push(a)
      else ut.push({ nr: ut.length + 1, pris: a.pris, avvik: [a] })
    }
    return ut
  }, [avvik])
  const nrFor = (pakke: string) => tilbud.find((t) => t.pris.pakke === pakke)?.nr

  function marker(pakke: string, rull: 'kort' | 'avvik') {
    setMarkert(pakke)
    const id = rull === 'kort' ? `tilbud-${pakke}` : `a-rad-${iPakke(pakke)[0]?.key}`
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const velg = (key: string) => setValgt((v) => { const n = new Set(v); if (n.has(key)) n.delete(key); else n.add(key); return n })
  const velgType = (liste: TilbudAvvik[], paa: boolean) =>
    setValgt((v) => { const n = new Set(v); for (const a of liste) if (a.lukket) continue; else if (paa) n.add(a.key); else n.delete(a.key); return n })

  async function pdf() {
    setLagerPdf(true)
    try { await lastNedAvviksliste(anlegg, valgte.length ? valgte : avvik.filter((a) => !a.lukket)) }
    catch (e) { console.error(e); alert('Kunne ikke lage PDF. Prøv igjen.') }
    finally { setLagerPdf(false) }
  }

  if (avvik.length === 0) return <p className="panel p-6">Ingen åpne avvik fra siste kontroller.</p>
  const harApne = avvik.some((a) => !a.lukket)

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="muted max-w-[46rem] text-[.9375rem]">
          {harApne
            ? 'Kryss av avvikene du vil ha tilbud på. Avvik fra siste kontroll av hver type; er et avvik utbedret etter kontrollen, står det her til neste kontroll.'
            : 'Ingen åpne avvik fra siste kontroller. Bestillingene dine står under til jobben er gjort.'}
          {harPriser && <> Avvik merket <span className="tag tag-alarm">Tilbud</span> har en fast pris fra BSV som du kan akseptere direkte (se «Tilbud fra BSV»).</>}
        </p>
        <button type="button" onClick={pdf} disabled={lagerPdf} className="btn btn-line">
          {lagerPdf ? 'Lager PDF …' : valgte.length ? `Last ned valgte (${valgte.length}) som PDF` : 'Last ned avviksliste (PDF)'}
        </button>
      </div>

      {tilbud.length > 0 && (
        <section className="grid gap-3" aria-label="Tilbud fra BSV">
          <h2 className="border-b border-line pb-2 text-xl">Tilbud fra BSV</h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {tilbud.map((t) => {
              const akseptert = t.pris.akseptert
              const er = markert === t.pris.pakke
              return (
                <li key={t.pris.pakke} id={`tilbud-${t.pris.pakke}`}
                  className={`panel grid content-start gap-3 border-t-2 p-4 sm:p-5 ${akseptert ? 'border-t-[#2f7d4f]' : 'border-t-signal'} ${er ? 'outline outline-2 outline-ink' : ''}`}>
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid gap-1">
                      <span className="label text-steel">Tilbud {t.nr}{t.avvik.length > 1 ? ` · fastpris for ${t.avvik.length} avvik` : ''}</span>
                      <span className="text-2xl font-semibold">{kr(t.pris.belop)} <span className="text-base font-normal text-steel">eks. mva</span></span>
                    </span>
                    <span className={`${akseptert ? AKSEPTERT_TAG : 'tag tag-alarm'} flex-none`}>{akseptert ? 'Bestilt' : `Tilbud ${t.nr}`}</span>
                  </div>
                  {t.pris.beskrivelse && <p className="text-[.9375rem]">{t.pris.beskrivelse}</p>}
                  <div className="grid gap-1">
                    <span className="field-label">{t.avvik.length === 1 ? 'Gjelder dette avviket:' : `Prisen gjelder alle disse ${t.avvik.length} avvikene:`}</span>
                    <ol className="grid gap-1 border-l-2 border-l-signal pl-3 text-[.9375rem]">
                      {t.avvik.map((a) => (
                        <li key={a.key}>
                          <button type="button" onClick={() => marker(t.pris.pakke, 'avvik')} className="text-left hover:underline">
                            <span className="font-semibold">{a.avvik}</span>
                            <span className="text-steel">{[a.kontrolltype, a.hvor].filter(Boolean).map((x) => ` · ${x}`).join('')}</span>
                            {a.lukket && <span className="text-steel"> · ikke lenger i avvikslisten</span>}
                          </button>
                        </li>
                      ))}
                    </ol>
                  </div>
                  {akseptert ? (
                    <p className="font-semibold text-[#1f5c38]">Bestilt {datoNo(akseptert)}. Vi tar kontakt for å avtale tidspunkt.</p>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-[.875rem] text-steel">Gyldig til {datoNo(t.pris.gyldig_til)}</span>
                      <button type="button" onClick={() => setAksept(t.pris.pakke)} className="btn btn-ink">
                        Aksepter tilbud {t.nr} <span className="arrow" aria-hidden="true">→</span>
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {perType.map(([type, liste]) => {
        const velgbare = liste.filter((a) => !a.lukket)
        const alleValgt = velgbare.length > 0 && velgbare.every((a) => valgt.has(a.key))
        return (
          <div key={type} className="grid gap-3">
            <div className="flex items-baseline justify-between gap-4 border-b border-line pb-2">
              <h2 className="text-xl">{type}</h2>
              <span className="flex items-baseline gap-4">
                {velgbare.length > 0 && (
                  <button type="button" onClick={() => velgType(liste, !alleValgt)} className="label link-u text-steel">
                    {alleValgt ? 'Fjern valg' : 'Velg alle'}
                  </button>
                )}
                <span className="label text-steel">{liste.length} avvik</span>
              </span>
            </div>
            <ul className="grid gap-2">
              {liste.map((v) => {
                const er = valgt.has(v.key)
                const p = v.pris
                const nr = p ? nrFor(p.pakke) : undefined
                const uthevet = !!p && markert === p.pakke
                return (
                  <li key={v.key} id={`a-rad-${v.key}`}
                    className={`panel border-l-2 ${uthevet ? 'border-l-ink bg-[#fbe7da]' : 'border-l-signal'} ${er ? 'outline outline-2 outline-ink' : ''}`}>
                    <div className="flex items-start gap-3 p-4">
                      {v.lukket
                        ? <span className="mt-1 h-5 w-5 flex-none" aria-hidden="true" />
                        : <input id={`a-${v.key}`} type="checkbox" checked={er} onChange={() => velg(v.key)}
                            className="mt-1 h-5 w-5 flex-none accent-[var(--color-ink)]" />}
                      <label htmlFor={v.lukket ? undefined : `a-${v.key}`} className={`grid min-w-0 flex-1 gap-1 ${v.lukket ? '' : 'cursor-pointer'}`}>
                        <span className="font-semibold">{v.avvik}</span>
                        {(v.hvor || v.detalj) && <span className="text-[.9375rem] text-steel">{[v.hvor, v.detalj].filter(Boolean).join(' · ')}</span>}
                        {v.dato && <span className="label text-steel">Kontrollert {datoNo(v.dato)}</span>}
                        {v.lukket && <span className="text-[.875rem] text-steel">Ikke lenger i avvikslisten fra siste kontroll, men med i bestillingen din.</span>}
                        {p && (
                          <span className="text-[.875rem]">
                            {p.antall > 1 ? `Inngår i tilbud ${nr}: fastpris ${kr(p.belop)} eks. mva for ${p.antall} avvik` : `Tilbud ${nr}: ${kr(p.belop)} eks. mva`}
                            {p.akseptert && ' · bestilt'}
                          </span>
                        )}
                      </label>
                      {p && (
                        <button type="button" onClick={() => marker(p.pakke, 'kort')}
                          className={`${p.akseptert ? AKSEPTERT_TAG : 'tag tag-alarm'} flex-none cursor-pointer`} title={`Vis tilbud ${nr}`}>
                          {p.akseptert ? `Bestilt ${nr}` : `Tilbud ${nr}`}
                        </button>
                      )}
                    </div>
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
        <TilbudSkjema anleggId={anleggId} anlegg={anlegg} valgte={valgte}
          onLukk={(sendt) => { setSkjema(false); if (sendt) setValgt(new Set()) }} />
      )}

      {aksept && (
        <AkseptSkjema anleggId={anleggId} vilkar={vilkar} avvik={iPakke(aksept)}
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

function Kontaktfelt({ fritekst, setFritekst, navn, setNavn, telefon, setTelefon, plassholder, etikett = 'Melding til BSV' }: {
  fritekst: string; setFritekst: (s: string) => void; navn: string; setNavn: (s: string) => void; telefon: string; setTelefon: (s: string) => void; plassholder: string; etikett?: string
}) {
  return (
    <>
      <label className="field">
        <span className="field-label">{etikett} <span className="field-hint">(valgfritt)</span></span>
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

/**
 * Forespørsel om tilbud på valgte avvik, uten BSVs priser. To veier (eier 11.12.2026):
 *  - «Send til BSV»: enkelt, rett til tilbud@bsvfire.no
 *  - «Last ned som PDF»: avvikene, teksten og kontaktinfo, for å be andre om pris
 */
function TilbudSkjema({ anleggId, anlegg, valgte, onLukk }: { anleggId: string; anlegg: TilbudAnlegg; valgte: TilbudAvvik[]; onLukk: (sendt: boolean) => void }) {
  const [fritekst, setFritekst] = useState('')
  const [navn, setNavn] = useState('')
  const [telefon, setTelefon] = useState('')
  const [sender, setSender] = useState(false)
  const [lagerPdf, setLagerPdf] = useState(false)
  const [feil, setFeil] = useState<string | null>(null)
  const [ferdig, setFerdig] = useState<{ epost: boolean } | null>(null)

  async function send(e: React.FormEvent) {
    e.preventDefault()
    setSender(true); setFeil(null)
    try { setFerdig(await post(`/api/kunde/anlegg/${anleggId}/tilbud`, { avvik: valgte.map((a) => a.key), fritekst, navn, telefon })) }
    catch (err) { setFeil(err instanceof Error ? err.message : 'Kunne ikke sende forespørselen.') }
    finally { setSender(false) }
  }

  async function pdf() {
    setLagerPdf(true); setFeil(null)
    try { await lastNedAvviksliste(anlegg, valgte, { tekst: fritekst.trim() || null, navn: navn.trim() || null, telefon: telefon.trim() || null }) }
    catch (err) { console.error(err); setFeil('Kunne ikke lage PDF. Prøv igjen.') }
    finally { setLagerPdf(false) }
  }

  return (
    <Dialog tittelId="tilbud-tittel" onLukk={() => onLukk(!!ferdig)}>
      {ferdig ? (
        <>
          <p className="label kicker">Sendt til BSV</p>
          <h2 id="tilbud-tittel" className="h2">Takk, vi har fått forespørselen din.</h2>
          <p className="lead">
            {ferdig.epost ? 'Du får en kvittering på e-post. Vi svarer deg med et tilbud så snart vi kan.' : <>Forespørselen er registrert hos oss. Hører du ikke fra oss, ring {BSV.phone}.</>}
          </p>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => onLukk(true)} className="btn btn-ink" autoFocus>Lukk</button>
            <button type="button" onClick={pdf} disabled={lagerPdf} className="btn btn-line">{lagerPdf ? 'Lager PDF …' : 'Last ned som PDF også'}</button>
          </div>
        </>
      ) : (
        <form onSubmit={send} className="grid gap-5">
          <div className="grid gap-1">
            <p className="label kicker">Forespørsel om tilbud</p>
            <h2 id="tilbud-tittel" className="h2">Utbedring av {valgte.length === 1 ? '1 avvik' : `${valgte.length} avvik`}</h2>
          </div>
          <AvvikKort liste={valgte} />
          <Kontaktfelt {...{ fritekst, setFritekst, navn, setNavn, telefon, setTelefon }} etikett="Beskrivelse"
            plassholder="F.eks. når arbeidet kan gjøres, hvem som har nøkkel, eller om noe haster." />
          <ul className="grid gap-1 text-[.875rem] text-steel">
            <li><strong className="text-ink">Send til BSV:</strong> går rett til tilbud@bsvfire.no. Vi svarer til e-postadressen du er logget inn med.</li>
            <li><strong className="text-ink">Last ned som PDF:</strong> avvikene og teksten din, uten priser, for å be andre om pris.</li>
          </ul>
          {feil && <p role="alert" className="border-l-2 border-l-signal bg-paper p-3">{feil}</p>}
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={() => onLukk(false)} className="btn btn-line">Avbryt</button>
            <button type="button" onClick={pdf} disabled={lagerPdf} className="btn btn-line">{lagerPdf ? 'Lager PDF …' : 'Last ned som PDF'}</button>
            <button type="submit" disabled={sender} className="btn btn-signal">
              {sender ? 'Sender …' : <>Send til BSV <span className="arrow" aria-hidden="true">→</span></>}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  )
}

/** Aksept av BSVs pris (en pris kan gjelde flere avvik: fastpris). */
function AkseptSkjema({ anleggId, vilkar, avvik, onAkseptert, onLukk }: {
  anleggId: string; vilkar: Vilkar | null; avvik: TilbudAvvik[]; onAkseptert: (tid: string) => void; onLukk: () => void
}) {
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
      const d = await post(`/api/kunde/anlegg/${anleggId}/aksepter`, { pris_id: p!.pakke, bekreftet, vilkar_versjon: vilkar?.versjon, fritekst, navn, telefon })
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
            {ferdig.epost ? 'Du får en bekreftelse på e-post med vilkårene. Vi tar kontakt for å avtale tidspunkt.' : <>Bestillingen er registrert hos oss, og vi tar kontakt. Hører du ikke fra oss, ring {BSV.phone}.</>}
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
          {vilkar ? (
            <>
              <div className="grid gap-2 border border-line bg-paper p-4 text-[.9375rem]">
                <span className="field-label">Ved aksept gjelder:</span>
                <ul className="grid list-disc gap-1 pl-5">
                  {vilkar.punkter.map((v) => <li key={v}>{v}</li>)}
                </ul>
              </div>
              <label className="flex items-start gap-3 text-[.9375rem]">
                <input type="checkbox" checked={bekreftet} onChange={(e) => setBekreftet(e.target.checked)} className="mt-1 h-5 w-5 flex-none accent-[var(--color-ink)]" />
                <span>{vilkar.fullmakt} Prisen er {kr(p.belop)} eks. mva.</span>
              </label>
            </>
          ) : (
            <p role="alert" className="border-l-2 border-l-signal bg-paper p-3">
              Aksept er ikke tilgjengelig akkurat nå. Be om tilbud i stedet, eller ring oss på {BSV.phone}.
            </p>
          )}
          {feil && <p role="alert" className="border-l-2 border-l-signal bg-paper p-3">{feil}</p>}
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={onLukk} className="btn btn-line">Avbryt</button>
            <button type="submit" disabled={sender || !bekreftet || !vilkar} className="btn btn-signal">
              {sender ? 'Sender …' : <>Aksepter tilbudet <span className="arrow" aria-hidden="true">→</span></>}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  )
}
