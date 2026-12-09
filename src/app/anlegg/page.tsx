'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import type { Anlegg, AnleggsType, PdfDokumentMedSentraltype } from '@/lib/supabase'
import QRCode from 'react-qr-code'
import AnleggSokOgVelg from '@/app/components/AnleggSokOgVelg'
import PortalShell from '@/app/components/PortalShell'
import Link from 'next/link'

const ANLEGGS_TYPER: { value: AnleggsType; label: string }[] = [
  { value: 'brannalarm', label: 'Brannalarm' },
  { value: 'sprinkler', label: 'Sprinkler' },
  { value: 'roykluker', label: 'Røykluker' },
  { value: 'slukkeutstyr', label: 'Slukkeutstyr' },
  { value: 'ventilasjon', label: 'Ventilasjon' },
  { value: 'romningsveier', label: 'Rømningsveier' },
]

function AnleggContent() {
  const searchParams = useSearchParams()
  const kode = searchParams.get('kode')
  
  const [anlegg, setAnlegg] = useState<Anlegg | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [isRegistering, setIsRegistering] = useState(false)
  // Koden ligger i den gamle «ledige_koder»-bunken → manuell registrering er fortsatt mulig
  const [kanRegistrereManuelt, setKanRegistrereManuelt] = useState(false)
  const [visManuell, setVisManuell] = useState(false)
  
  // Registreringsskjema state
  const [navn, setNavn] = useState('')
  const [adresse, setAdresse] = useState('')
  const [selectedTypes, setSelectedTypes] = useState<AnleggsType[]>([])
  const [registerLoading, setRegisterLoading] = useState(false)
  const [registerError, setRegisterError] = useState('')
  const [registerSuccess, setRegisterSuccess] = useState(false)

  // PDF state
  const [pdfDokumenter, setPdfDokumenter] = useState<PdfDokumentMedSentraltype[]>([])
  const [showPdfModal, setShowPdfModal] = useState(false)
  const [selectedAnleggsType, setSelectedAnleggsType] = useState<string>('')
  const [pdfUrls, setPdfUrls] = useState<{ [pdfId: string]: string }>({})

  useEffect(() => {
    if (kode) {
      const hentAnlegg = async () => {
        try {
          // Kode → anlegg via koder-tabellen (fylles fra FireCtrl), med fallback til anlegg.unik_kode
          const { data: rad, error } = await supabase
            .rpc('anlegg_for_kode', { p_kode: kode })
            .maybeSingle()

          if (error) {
            throw error
          }
          const data = rad as Anlegg | null

          if (data) {
            setAnlegg(data)
            await hentPdfDokumenter(data.id)
          } else {
            // Ukjent eller ukoblet etikett. Teknikeren kobler den i FireCtrl; gammel manuell
            // registrering finnes fortsatt for koder fra den gamle bunken (ledige_koder).
            const { data: ledigKode } = await supabase
              .from('ledige_koder')
              .select('unik_kode')
              .eq('unik_kode', kode)
              .maybeSingle()
            setKanRegistrereManuelt(Boolean(ledigKode))
            setIsRegistering(true)
          }
        } catch (err) {
          console.error('Feil ved henting av anlegg:', err)
          setError('Kunne ikke hente anlegg')
        } finally {
          setLoading(false)
        }
      }
      
      hentAnlegg()
    } else {
      setLoading(false)
    }
  }, [kode])

  useEffect(() => {
    if (showPdfModal && selectedAnleggsType) {
      // Hent signed URLs for alle PDF-er for valgt type
      const fetchUrls = async () => {
        const pdfs = getPdfForType(selectedAnleggsType);
        const urls: { [pdfId: string]: string } = {};
        for (const pdf of pdfs) {
          const url = await getSignedPdfUrl(pdf.storage_path);
          if (url) urls[pdf.id] = url;
        }
        setPdfUrls(urls);
      };
      fetchUrls();
    } else {
      setPdfUrls({});
    }
  }, [showPdfModal, selectedAnleggsType]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    if (selectedTypes.length === 0) {
      setRegisterError('Velg minst én type')
      return
    }

    setRegisterLoading(true)
    setRegisterError('')

    try {
      // Opprett nytt anlegg med den eksisterende koden
      const { data: newAnlegg, error: insertError } = await supabase
        .from('anlegg')
        .insert([
          {
            navn,
            adresse,
            unik_kode: kode!,
            qr_url: `${window.location.origin}/anlegg?kode=${kode}`,
            type_logg: selectedTypes
          }
        ])
        .select()
        .single()

      if (insertError) throw insertError

      // Slett koden fra ledige_koder tabellen
      await supabase
        .from('ledige_koder')
        .delete()
        .eq('unik_kode', kode)

      setAnlegg(newAnlegg)
      setIsRegistering(false)
      setRegisterSuccess(true)
    } catch (err) {
      console.error('Feil ved registrering:', err)
      setRegisterError('Kunne ikke registrere anlegg')
    } finally {
      setRegisterLoading(false)
    }
  }

  const toggleType = (type: AnleggsType) => {
    setSelectedTypes(prev =>
      prev.includes(type)
        ? prev.filter(t => t !== type)
        : [...prev, type]
    )
  }

  const hentPdfDokumenter = async (anleggId: string) => {
    try {
      // Hent sentraltyper for dette anlegget
      const { data: anleggSentraltyperData, error: sentraltypeError } = await supabase
        .from('anlegg_sentraltyper')
        .select('sentraltype_id')
        .eq('anlegg_id', anleggId)

      if (sentraltypeError) throw sentraltypeError

      if (anleggSentraltyperData && anleggSentraltyperData.length > 0) {
        const sentraltypeIds = anleggSentraltyperData.map(k => k.sentraltype_id)
        
        // Hent PDF-dokumenter for disse sentraltypene
        const { data: pdfData, error: pdfError } = await supabase
          .from('pdf_dokumenter')
          .select(`
            *,
            sentraltype:sentraltyper(
              *,
              leverandor:leverandorer(*)
            )
          `)
          .in('sentraltype_id', sentraltypeIds)
          .order('opprettet', { ascending: false })

        if (pdfError) throw pdfError
        setPdfDokumenter(pdfData || [])
      } else {
        setPdfDokumenter([])
      }
    } catch (err) {
      console.error('Kunne ikke hente PDF-dokumenter:', err)
      setPdfDokumenter([])
    }
  }

  // Hent signert URL for PDF
  const getSignedPdfUrl = async (storagePath: string) => {
    const { data, error } = await supabase.storage
      .from('pdf-bank')
      .createSignedUrl(storagePath, 60 * 60) // 1 time
    if (error) {
      alert('Kunne ikke hente PDF-lenke: ' + error.message)
      return null
    }
    return data?.signedUrl || null
  }

  const openPdfModal = (anleggsType: string) => {
    setSelectedAnleggsType(anleggsType)
    setShowPdfModal(true)
  }

  const closePdfModal = () => {
    setShowPdfModal(false)
    setSelectedAnleggsType('')
  }

  const getPdfForType = (anleggsType: string) => {
    return pdfDokumenter.filter(pdf => pdf.anleggs_type === anleggsType)
  }

  const Loading = () => (
    <PortalShell narrow>
      <p className="label text-steel">Laster anlegget …</p>
    </PortalShell>
  )

  if (loading) return <Loading />

  if (error) {
    return (
      <PortalShell narrow>
        <div className="grid gap-4">
          <p className="label kicker">Noe gikk galt</p>
          <h1 className="h1">Fant ikke <span className="sub">anlegget.</span></h1>
          <p className="note note-err">{error}</p>
          <Link href="/login" className="link-u font-semibold">Prøv en annen kode →</Link>
        </div>
      </PortalShell>
    )
  }

  if (isRegistering && !visManuell) {
    const firectrlUrl = (process.env.NEXT_PUBLIC_FIRECTRL_URL || 'https://app.firectrl.io').replace(/\/$/, '')
    return (
      <PortalShell narrow>
        <div className="grid gap-8">
          <div className="grid gap-4">
            <p className="label kicker">Ukjent etikett</p>
            <h1 className="h1">Etiketten er ikke <span className="sub">tatt i bruk ennå.</span></h1>
            <p className="lead">
              Kode <span className="font-mono font-semibold">{kode}</span> er ikke koblet til noe anlegg.
              Hvis etiketten nettopp ble hengt opp, kobler teknikeren den til anlegget. Prøv igjen om litt.
            </p>
          </div>
          <div className="panel panel-top grid gap-3 p-6">
            <p className="label text-steel">Er du tekniker fra BSV?</p>
            <p>Koble etiketten til riktig anlegg i FireCtrl. Du blir bedt om å logge inn.</p>
            <a href={`${firectrlUrl}/qr/${kode}`} className="btn btn-ink btn-block">
              Koble i FireCtrl <span className="arrow" aria-hidden="true">→</span>
            </a>
          </div>
          {kanRegistrereManuelt && (
            <button type="button" onClick={() => setVisManuell(true)} className="link-u justify-self-start text-[.9375rem] text-steel">
              Registrer anlegget manuelt (gammel metode)
            </button>
          )}
          <p className="muted text-[.9375rem]">
            Kunde? Ring BSV på <a className="link-u text-ink" href="tel:+4790046600">900 46 600</a> hvis etiketten ikke virker.
          </p>
        </div>
      </PortalShell>
    )
  }

  if (isRegistering) {
    return (
      <PortalShell narrow>
        <div className="grid gap-8">
          <div className="grid gap-4">
            <p className="label kicker">Manuell registrering</p>
            <h1 className="h1">Registrer <span className="sub">nytt anlegg.</span></h1>
            <p className="lead">
              QR-koden <span className="font-mono font-semibold">{kode}</span> er ikke knyttet til noe anlegg ennå.
              Fyll ut informasjonen under for å registrere anlegget.
            </p>
          </div>

          <form onSubmit={handleRegister} className="panel panel-top grid gap-6 p-5 sm:p-8">
            <AnleggSokOgVelg onSelect={(anlegg) => {
              setNavn(anlegg.navn)
              setAdresse(anlegg.adresse || '')
            }} />

            <fieldset className="grid gap-3">
              <legend className="field-label mb-3">Velg loggbøker</legend>
              <div className="grid grid-cols-2 gap-2">
                {ANLEGGS_TYPER.map(type => {
                  const on = selectedTypes.includes(type.value)
                  return (
                    <button
                      key={type.value}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleType(type.value)}
                      className={`min-h-12 border px-3 text-[.9375rem] font-medium transition-colors ${
                        on ? 'border-ink bg-ink text-white' : 'border-[#c9c5be] bg-white hover:border-ink'
                      }`}
                    >
                      {type.label}
                    </button>
                  )
                })}
              </div>
            </fieldset>

            {registerError && <p className="note note-err">{registerError}</p>}

            <button type="submit" disabled={registerLoading} className="btn btn-signal btn-block">
              {registerLoading ? 'Registrerer …' : 'Registrer anlegg'}
            </button>
          </form>
        </div>
      </PortalShell>
    )
  }

  if (!anlegg) {
    return (
      <PortalShell narrow>
        <div className="grid gap-4">
          <p className="label kicker">Ingen kode</p>
          <h1 className="h1">Skann QR-koden <span className="sub">på anlegget.</span></h1>
          <p className="lead">Eller skriv inn koden som står under QR-koden på etiketten.</p>
          <Link href="/login" className="btn btn-signal justify-self-start">
            Skriv inn kode <span className="arrow" aria-hidden="true">→</span>
          </Link>
        </div>
      </PortalShell>
    )
  }

  const typeLabel = (v: string) => ANLEGGS_TYPER.find(t => t.value === v)?.label || v
  const docsTotal = (anlegg.type_logg ?? []).reduce((n, t) => n + getPdfForType(t).length, 0)

  return (
    <PortalShell>
      <div className="grid gap-10">
        {registerSuccess && (
          <p className="note note-ok"><strong>Anlegget er registrert.</strong> Du kan nå registrere hendelser for anlegget.</p>
        )}

        {/* Anlegg header */}
        <section className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="grid gap-4 lg:col-span-8">
            <p className="label kicker">Anlegg</p>
            <h1 className="h1">{anlegg.navn}</h1>
            {anlegg.adresse && <p className="lead">{anlegg.adresse}</p>}
            <div className="flex flex-wrap gap-2">
              {(anlegg.type_logg ?? []).map(t => <span key={t} className="tag">{typeLabel(t)}</span>)}
            </div>
          </div>
          <div className="hidden justify-self-end lg:col-span-4 lg:grid lg:gap-2">
            <div className="border border-line bg-white p-3">
              <QRCode value={anlegg.qr_url ?? ''} size={112} />
            </div>
            <p className="label text-center text-steel">Kode {anlegg.unik_kode}</p>
          </div>
        </section>

        {/* Primary actions */}
        <section className="grid gap-3 sm:grid-cols-2" aria-label="Loggbok">
          <a href={`/registrer-hendelse?kode=${anlegg.unik_kode}`} className="group grid gap-2 bg-signal p-6 text-ink transition-colors hover:bg-ink hover:text-white">
            <span className="label">01 — Loggbok</span>
            <span className="flex items-center justify-between text-2xl font-semibold tracking-tight">
              Registrer hendelse <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
            </span>
            <span className="text-[.9375rem] opacity-80">Alarm, forvarsel, feil, utkobling eller egenkontroll.</span>
          </a>
          <a href={`/logg?kode=${anlegg.unik_kode}`} className="group grid gap-2 border border-ink bg-white p-6 transition-colors hover:bg-ink hover:text-white">
            <span className="label">02 — Historikk</span>
            <span className="flex items-center justify-between text-2xl font-semibold tracking-tight">
              Se hendelseslogg <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
            </span>
            <span className="text-[.9375rem] opacity-80">Alle hendelser, med filter og eksport til PDF.</span>
          </a>
        </section>

        {/* For kontaktpersoner: rapporter og avvik fra FireCtrl (innlogging med kode på e-post) */}
        <section aria-label="Rapporter og avvik">
          <Link href={`/kunde?kode=${encodeURIComponent(anlegg.unik_kode)}`} className="group grid gap-2 border border-ink bg-ink p-6 text-white transition-colors hover:bg-signal hover:text-ink">
            <span className="label">03 — For kontaktpersoner</span>
            <span className="flex items-center justify-between text-2xl font-semibold tracking-tight">
              Rapporter og avvik <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
            </span>
            <span className="text-[.9375rem] opacity-80">Logg inn med e-post for å se kontrollrapporter, detektorlister og åpne avvik.</span>
          </Link>
        </section>

        {/* Documents */}
        {anlegg.type_logg && anlegg.type_logg.length > 0 && (
          <section className="grid gap-4" aria-labelledby="dok-h">
            <div className="flex items-end justify-between gap-4 border-b border-ink pb-3">
              <h2 id="dok-h" className="text-xl">Dokumentasjon</h2>
              <span className="label text-steel">{docsTotal} dokumenter</span>
            </div>
            <ul className="grid">
              {anlegg.type_logg.map(type => {
                const pdfForType = getPdfForType(type)
                return (
                  <li key={type} className="flex items-center justify-between gap-4 border-b border-line py-4">
                    <div>
                      <p className="font-semibold">{typeLabel(type)}</p>
                      <p className="muted text-[.9375rem]">
                        {pdfForType.length > 0 ? `${pdfForType.length} dokument${pdfForType.length === 1 ? '' : 'er'}` : 'Ingen dokumenter ennå'}
                      </p>
                    </div>
                    {pdfForType.length > 0 && (
                      <button onClick={() => openPdfModal(type)} className="btn btn-line min-h-11">
                        Vis
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        <p className="label text-steel lg:hidden">Anleggskode {anlegg.unik_kode}</p>
      </div>

      {/* PDF dialog */}
      {showPdfModal && selectedAnleggsType && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="pdf-h" onClick={closePdfModal}>
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto border-t-2 border-signal bg-paper p-5 sm:mx-4 sm:p-8" onClick={(e) => e.stopPropagation()}>
            <div className="mb-6 flex items-start justify-between gap-4">
              <div className="grid gap-1">
                <p className="label text-steel">Dokumentasjon</p>
                <h2 id="pdf-h" className="text-2xl">{typeLabel(selectedAnleggsType)}</h2>
              </div>
              <button onClick={closePdfModal} className="grid h-11 w-11 place-items-center text-2xl leading-none hover:text-signal-ink" aria-label="Lukk">×</button>
            </div>

            <ul className="grid border-t border-ink">
              {getPdfForType(selectedAnleggsType).map(pdf => {
                const url = pdfUrls[pdf.id]
                const mb = ((pdf.fil_storrelse || 0) / 1024 / 1024).toFixed(1)
                return (
                  <li key={pdf.id} className="grid gap-3 border-b border-line py-4 sm:grid-cols-[1fr_auto] sm:items-center">
                    <div className="grid gap-1">
                      <p className="font-semibold">{pdf.tittel}</p>
                      <p className="text-[.9375rem]">{pdf.sentraltype.leverandor.navn} · {pdf.sentraltype.navn}</p>
                      <p className="label text-steel">{pdf.filnavn} · {mb} MB</p>
                    </div>
                    <div className="flex gap-2">
                      <a href={url || '#'} target="_blank" rel="noopener noreferrer" aria-disabled={!url}
                        className={`btn btn-ink min-h-11 ${url ? '' : 'pointer-events-none opacity-45'}`}>
                        Åpne
                      </a>
                      <a href={url || '#'} target="_blank" rel="noopener noreferrer" download aria-disabled={!url}
                        className={`btn btn-line min-h-11 ${url ? '' : 'pointer-events-none opacity-45'}`}>
                        Last ned
                      </a>
                    </div>
                  </li>
                )
              })}
            </ul>

            {getPdfForType(selectedAnleggsType).length === 0 && (
              <p className="note mt-4">Ingen dokumenter for denne typen ennå. Kontakt BSV for å få lagt til dokumentasjon.</p>
            )}

            <button onClick={closePdfModal} className="btn btn-line mt-6 w-full sm:w-auto">Lukk</button>
          </div>
        </div>
      )}
    </PortalShell>
  )
}

export default function AnleggPage() {
  return (
    <Suspense fallback={<PortalShell narrow><p className="label text-steel">Laster anlegget …</p></PortalShell>}>
      <AnleggContent />
    </Suspense>
  )
}
