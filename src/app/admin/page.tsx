'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import QRCode from 'react-qr-code'
import type { Anlegg, AnleggsType, SentraltypeMedLeverandor, AnleggSentraltype } from '@/lib/supabase'
import Link from 'next/link'
import AnleggSokOgVelg from '@/app/components/AnleggSokOgVelg'

const ANLEGGS_TYPER: { value: AnleggsType; label: string }[] = [
  { value: 'brannalarm', label: 'Brannalarm' },
  { value: 'sprinkler', label: 'Sprinkler' },
  { value: 'roykluker', label: 'Røykluker' },
  { value: 'slukkeutstyr', label: 'Slukkeutstyr' },
  { value: 'ventilasjon', label: 'Ventilasjon' },
  { value: 'romningsveier', label: 'Rømningsveier' },
]

export default function AdminPage() {
  const [navn, setNavn] = useState('')
  const [adresse, setAdresse] = useState('')
  const [kode, setKode] = useState('')
  const [ledigeKoder, setLedigeKoder] = useState<{ unik_kode: string }[]>([])
  const [valgtKode, setValgtKode] = useState('')
  const [selectedTypes, setSelectedTypes] = useState<AnleggsType[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [alleAnlegg, setAlleAnlegg] = useState<Anlegg[]>([])
  const [loadingAnlegg, setLoadingAnlegg] = useState(false)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [selectAll, setSelectAll] = useState(false)
  const [valgtAnleggFraIkkeLinket, setValgtAnleggFraIkkeLinket] = useState<{ id: string, navn: string, adresse?: string } | null>(null)
  
  // Redigeringsstate
  const [isEditing, setIsEditing] = useState(false)
  const [editingAnlegg, setEditingAnlegg] = useState<Anlegg | null>(null)
  const [editNavn, setEditNavn] = useState('')
  const [editAdresse, setEditAdresse] = useState('')
  const [editTypes, setEditTypes] = useState<AnleggsType[]>([])
  const [editLoading, setEditLoading] = useState(false)
  const [editError, setEditError] = useState('')
  const [editSuccess, setEditSuccess] = useState('')

  // Sentraltype state
  const [sentraltyper, setSentraltyper] = useState<SentraltypeMedLeverandor[]>([])
  const [anleggSentraltyper, setAnleggSentraltyper] = useState<AnleggSentraltype[]>([])
  const [selectedSentraltyper, setSelectedSentraltyper] = useState<string[]>([])
  const [showSentraltypeModal, setShowSentraltypeModal] = useState(false)
  const [currentAnleggForSentraltype, setCurrentAnleggForSentraltype] = useState<Anlegg | null>(null)

  const hentAlleAnlegg = async () => {
    setLoadingAnlegg(true)
    try {
      const { data, error } = await supabase
        .from('anlegg')
        .select('*')
        .order('opprettet', { ascending: false })

      if (error) throw error
      setAlleAnlegg(data || [])
    } catch (err) {
      console.error('Kunne ikke hente anlegg:', err)
    } finally {
      setLoadingAnlegg(false)
    }
  }

  const hentSentraltyper = async () => {
    try {
      const { data, error } = await supabase
        .from('sentraltyper')
        .select(`
          *,
          leverandor:leverandorer(*)
        `)
        .order('navn')

      if (error) throw error
      setSentraltyper(data || [])
    } catch (err) {
      console.error('Kunne ikke hente sentraltyper:', err)
    }
  }

  const hentAnleggSentraltyper = async () => {
    try {
      const { data, error } = await supabase
        .from('anlegg_sentraltyper')
        .select('*')

      if (error) throw error
      setAnleggSentraltyper(data || [])
    } catch (err) {
      console.error('Kunne ikke hente anlegg-sentraltyper:', err)
    }
  }

  useEffect(() => {
    hentAlleAnlegg()
    hentSentraltyper()
    hentAnleggSentraltyper()
  }, [])

  useEffect(() => {
    const hentLedigeKoder = async () => {
      const { data, error } = await supabase
        .from('ledige_koder')
        .select('unik_kode')
        .order('opprettet', { ascending: true })

      if (error) {
        console.error('Feil ved henting av ledige koder:', error)
        return
      }

      setLedigeKoder(data || [])
    }

    hentLedigeKoder()
  }, [])

  // Login is handled by src/app/admin/layout.tsx (one gate for all /admin pages).

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (selectedTypes.length === 0) {
      setError('Velg minst én type')
      return
    }

    if (!navn.trim()) {
      setError('Anleggsnavn er påkrevd')
      return
    }

    setLoading(true)
    setError('')
    setSuccess('')

    let brukerKode = valgtKode || kode
    
    // Hvis ingen kode er valgt eller skrevet inn, generer en automatisk
    if (!brukerKode) {
      brukerKode = Math.random().toString(36).substring(2, 10).toUpperCase()
    }

    try {
      // Sjekk om koden allerede er i bruk
      const { data: eksisterende } = await supabase
        .from('anlegg')
        .select('id, navn')
        .eq('unik_kode', brukerKode)
        .single()

      if (eksisterende) {
        setError(`Koden ${brukerKode} er allerede i bruk av anlegg: ${eksisterende.navn}`)
        setLoading(false)
        return
      }

      // Sjekk om anleggsnavnet allerede eksisterer (valgfritt - fjern hvis du vil tillate duplikater)
      const { data: eksisterendeNavn } = await supabase
        .from('anlegg')
        .select('id, unik_kode')
        .eq('navn', navn.trim())
        .single()

      if (eksisterendeNavn) {
        setError(`Anlegg med navn "${navn}" eksisterer allerede med kode: ${eksisterendeNavn.unik_kode}`)
        setLoading(false)
        return
      }

      // Opprett nytt anlegg
      const { error: insertError } = await supabase
        .from('anlegg')
        .insert([
          {
            navn: navn.trim(),
            adresse: adresse.trim() || null,
            unik_kode: brukerKode,
            qr_url: `${window.location.origin}/anlegg?kode=${brukerKode}`,
            type_logg: selectedTypes
          }
        ])

      if (insertError) throw insertError

      // Hvis anlegget kom fra anlegg_ikke_linket, slett det derfra
      if (valgtAnleggFraIkkeLinket) {
        await supabase
          .from('anlegg_ikke_linket')
          .delete()
          .eq('id', valgtAnleggFraIkkeLinket.id)
      }

      // Hvis vi brukte en ledig kode, slett den fra ledige_koder tabellen
      if (valgtKode) {
        await supabase
          .from('ledige_koder')
          .delete()
          .eq('unik_kode', valgtKode)

        // Oppdater listen over ledige koder
        setLedigeKoder(prev => prev.filter(k => k.unik_kode !== valgtKode))
      }

      setSuccess('Anlegg registrert!')
      setNavn('')
      setAdresse('')
      setKode('')
      setValgtKode('')
      setSelectedTypes([])
      setValgtAnleggFraIkkeLinket(null)
      
      // Oppdater listen over anlegg
      hentAlleAnlegg()
    } catch (err) {
      console.error('Feil ved registrering:', err)
      setError('Kunne ikke registrere anlegg')
    } finally {
      setLoading(false)
    }
  }

  const toggleType = (type: AnleggsType) => {
    setSelectedTypes(prev =>
      prev.includes(type)
        ? prev.filter(t => t !== type)
        : [...prev, type]
    )
  }

  const toggleEditType = (type: AnleggsType) => {
    setEditTypes(prev =>
      prev.includes(type)
        ? prev.filter(t => t !== type)
        : [...prev, type]
    )
  }

  const openEditModal = (anlegg: Anlegg) => {
    setEditingAnlegg(anlegg)
    setEditNavn(anlegg.navn)
    setEditAdresse(anlegg.adresse || '')
    setEditTypes(anlegg.type_logg || [])
    setEditError('')
    setEditSuccess('')
    setIsEditing(true)
  }

  const closeEditModal = () => {
    setIsEditing(false)
    setEditingAnlegg(null)
    setEditNavn('')
    setEditAdresse('')
    setEditTypes([])
    setEditError('')
    setEditSuccess('')
  }

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (editTypes.length === 0) {
      setEditError('Velg minst én type')
      return
    }

    if (!editingAnlegg) return

    setEditLoading(true)
    setEditError('')
    setEditSuccess('')

    try {
      // Oppdater anlegg
      const { error: updateError } = await supabase
        .from('anlegg')
        .update({
          navn: editNavn,
          adresse: editAdresse,
          type_logg: editTypes
        })
        .eq('id', editingAnlegg.id)

      if (updateError) throw updateError

      setEditSuccess('Anlegg oppdatert!')
      
      // Oppdater listen over anlegg
      hentAlleAnlegg()
      
      // Lukk modal etter 2 sekunder
      setTimeout(() => {
        closeEditModal()
      }, 2000)
    } catch (err) {
      console.error('Feil ved oppdatering:', err)
      setEditError('Kunne ikke oppdatere anlegg')
    } finally {
      setEditLoading(false)
    }
  }

  // Filtrert liste basert på søk
  const filtrerteAnlegg = alleAnlegg.filter(anlegg =>
    anlegg.navn.toLowerCase().includes(search.toLowerCase()) ||
    (anlegg.adresse?.toLowerCase().includes(search.toLowerCase()) ?? false)
  )

  // Håndter avkrysning
  const toggleSelect = (id: string) => {
    setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }
  const handleSelectAll = () => {
    if (selectAll) {
      setSelected([])
      setSelectAll(false)
    } else {
      setSelected(filtrerteAnlegg.map(a => a.id))
      setSelectAll(true)
    }
  }

  // Eksporter kun valgte anlegg til CSV
  const eksporterTilCSV = () => {
    const eksportAnlegg = filtrerteAnlegg.filter(a => selected.includes(a.id))
    if (eksportAnlegg.length === 0) return
    const csvHeader = 'anlegg_navn,unik_kode,qr_url\n'
    const csvData = eksportAnlegg.map(anlegg => 
      `"${anlegg.navn}","${anlegg.unik_kode}","${anlegg.qr_url}"`
    ).join('\n')
    const csvContent = csvHeader + csvData
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob)
      link.setAttribute('href', url)
      link.setAttribute('download', 'anlegg_data.csv')
      link.style.visibility = 'hidden'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    }
  }

  const openSentraltypeModal = (anlegg: Anlegg) => {
    setCurrentAnleggForSentraltype(anlegg)
    // Hent eksisterende koblinger for dette anlegget
    const eksisterendeKoblinger = anleggSentraltyper
      .filter(kobling => kobling.anlegg_id === anlegg.id)
      .map(kobling => kobling.sentraltype_id)
    setSelectedSentraltyper(eksisterendeKoblinger)
    setShowSentraltypeModal(true)
  }

  const closeSentraltypeModal = () => {
    setShowSentraltypeModal(false)
    setCurrentAnleggForSentraltype(null)
    setSelectedSentraltyper([])
  }

  const handleSentraltypeSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentAnleggForSentraltype) return

    try {
      // Slett eksisterende koblinger for dette anlegget
      await supabase
        .from('anlegg_sentraltyper')
        .delete()
        .eq('anlegg_id', currentAnleggForSentraltype.id)

      // Legg til nye koblinger
      if (selectedSentraltyper.length > 0) {
        const nyeKoblinger = selectedSentraltyper.map(sentraltypeId => ({
          anlegg_id: currentAnleggForSentraltype.id,
          sentraltype_id: sentraltypeId
        }))

        await supabase
          .from('anlegg_sentraltyper')
          .insert(nyeKoblinger)
      }

      // Oppdater listen over koblinger
      hentAnleggSentraltyper()
      closeSentraltypeModal()
      setSuccess('Sentraltyper oppdatert!')
    } catch (err) {
      console.error('Feil ved oppdatering av sentraltyper:', err)
      setError('Kunne ikke oppdatere sentraltyper')
    }
  }

  const toggleSentraltype = (sentraltypeId: string) => {
    setSelectedSentraltyper(prev =>
      prev.includes(sentraltypeId)
        ? prev.filter(id => id !== sentraltypeId)
        : [...prev, sentraltypeId]
    )
  }

  const getAnleggSentraltyper = (anleggId: string) => {
    const koblinger = anleggSentraltyper.filter(k => k.anlegg_id === anleggId)
    return sentraltyper.filter(s => koblinger.some(k => k.sentraltype_id === s.id))
  }

  return (
    <div className="grid gap-12">
      {/* Sidetittel */}
      <div className="grid gap-4">
        <p className="label kicker">Admin</p>
        <h1 className="h1">Anleggsregister.</h1>
        <p className="lead">Registrer nye anlegg, koble QR-koder og sentraltyper, og eksporter etikettdata.</p>
      </div>

      {/* Registrer nytt anlegg */}
      <section className="grid gap-4" aria-labelledby="ny-h">
        <div className="flex items-end justify-between border-b border-ink pb-3">
          <h2 id="ny-h" className="text-xl">Registrer nytt anlegg</h2>
          <span className="label text-steel">01 — Nytt</span>
        </div>

        <form onSubmit={handleSubmit} className="panel panel-top grid gap-6 p-5 sm:p-8">
          <AnleggSokOgVelg onSelect={(anlegg) => {
            setNavn(anlegg.navn)
            setAdresse(anlegg.adresse || '')

            // Hvis anlegget kommer fra anlegg_ikke_linket, lagre det for senere sletting
            if (anlegg.source === 'anlegg_ikke_linket' && anlegg.id) {
              setValgtAnleggFraIkkeLinket({
                id: anlegg.id,
                navn: anlegg.navn,
                adresse: anlegg.adresse
              })
            } else {
              setValgtAnleggFraIkkeLinket(null)
            }
          }} />

          {valgtAnleggFraIkkeLinket && (
            <div className="note grid gap-1">
              <p><strong>Valgt fra ikke-linket liste:</strong> {valgtAnleggFraIkkeLinket.navn}</p>
              <p className="muted text-[.875rem]">
                Anlegget flyttes til hovedlisten når du registrerer det med type og kode.
              </p>
            </div>
          )}

          <fieldset className="grid gap-3">
            <legend className="field-label mb-3">Velg type(r)</legend>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
              {ANLEGGS_TYPER.map(type => (
                <button
                  key={type.value}
                  type="button"
                  aria-pressed={selectedTypes.includes(type.value)}
                  onClick={() => toggleType(type.value)}
                  className={`min-h-12 border px-3 text-[.9375rem] font-medium transition-colors ${
                    selectedTypes.includes(type.value)
                      ? 'border-ink bg-ink text-white'
                      : 'border-[#c9c5be] bg-white hover:border-ink'
                  }`}
                >
                  {type.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="field">
              <span className="field-label">Velg en ledig kode</span>
              <select
                value={valgtKode}
                onChange={(e) => {
                  setValgtKode(e.target.value)
                  setKode('') // Nullstill manuell kode når man velger en ledig
                }}
                className="input font-mono"
              >
                <option value="">Velg en kode</option>
                {ledigeKoder.map(k => (
                  <option key={k.unik_kode} value={k.unik_kode}>
                    {k.unik_kode}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="field-label">Eller skriv inn en ny kode</span>
              <input
                type="text"
                value={kode}
                onChange={(e) => {
                  setKode(e.target.value)
                  setValgtKode('') // Nullstill valgt kode når man skriver manuelt
                }}
                placeholder="Skriv inn kode"
                className="input font-mono"
              />
            </label>
            <p className="field-hint md:col-span-2">Uten kode lages en tilfeldig kode automatisk.</p>
          </div>

          {error && (
            <p className="note note-err" role="alert">{error}</p>
          )}

          {success && (
            <p className="note note-ok" role="status">{success}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn btn-signal btn-block"
          >
            {loading ? 'Registrerer …' : 'Registrer anlegg'}
          </button>
        </form>
      </section>

      {/* Søkefelt og eksport */}
      <section className="grid gap-4" aria-labelledby="alle-h">
        <div className="flex items-end justify-between border-b border-ink pb-3">
          <h2 id="alle-h" className="text-xl">Alle anlegg</h2>
          <span className="label text-steel">{filtrerteAnlegg.length} av {alleAnlegg.length}</span>
        </div>

        <div className="grid gap-3 md:grid-cols-[minmax(0,28rem)_auto] md:items-end md:justify-between">
          <label className="field">
            <span className="field-label">Søk</span>
            <input
              type="text"
              placeholder="Søk etter navn eller adresse …"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="input"
            />
          </label>
          <button
            onClick={eksporterTilCSV}
            disabled={selected.length === 0}
            className="btn btn-ink"
          >
            Eksporter valgte til CSV ({selected.length})
          </button>
        </div>

        {loadingAnlegg ? (
          <p className="label text-steel">Laster anlegg …</p>
        ) : (
          <div className="overflow-x-auto border border-line bg-white">
            <table className="table min-w-[56rem]">
              <thead>
                <tr>
                  <th className="w-12">
                    <label className="check min-h-11">
                      <input type="checkbox" onChange={handleSelectAll} checked={selectAll} aria-label="Velg alle" />
                    </label>
                  </th>
                  <th>Anlegg</th>
                  <th>Unik kode</th>
                  <th>Sentraltyper</th>
                  <th>QR-kode</th>
                  <th>Hendelseslogg</th>
                  <th>Handlinger</th>
                </tr>
              </thead>
              <tbody>
                {filtrerteAnlegg.map(anlegg => (
                  <tr key={anlegg.id}>
                    <td>
                      <label className="check min-h-11">
                        <input type="checkbox" onChange={() => toggleSelect(anlegg.id)} checked={selected.includes(anlegg.id)} aria-label={`Velg ${anlegg.navn}`} />
                      </label>
                    </td>
                    <td>
                      <div className="font-semibold">{anlegg.navn}</div>
                      <div className="text-[.875rem] text-steel">{anlegg.adresse}</div>
                    </td>
                    <td className="font-mono whitespace-nowrap">{anlegg.unik_kode}</td>
                    <td>
                      <div className="flex flex-col items-start gap-1">
                        {getAnleggSentraltyper(anlegg.id).map(sentraltype => (
                          <span key={sentraltype.id} className="tag">
                            {sentraltype.leverandor.navn} · {sentraltype.navn}
                          </span>
                        ))}
                        <button
                          onClick={() => openSentraltypeModal(anlegg)}
                          className="link-u min-h-11 text-[.875rem] font-semibold"
                        >
                          {getAnleggSentraltyper(anlegg.id).length > 0 ? 'Endre' : 'Legg til'} sentraltyper
                        </button>
                      </div>
                    </td>
                    <td>
                      <div className="h-24 w-24 border border-line bg-white p-1">
                        <QRCode value={anlegg.qr_url || ''} size={86} />
                      </div>
                    </td>
                    <td>
                      <Link href={`/logg?kode=${anlegg.unik_kode}`} className="link-u inline-flex min-h-11 items-center whitespace-nowrap font-semibold">
                        Se logg →
                      </Link>
                    </td>
                    <td>
                      <div className="flex flex-col items-start gap-1">
                        <Link href={`/registrer-hendelse?kode=${anlegg.unik_kode}`} className="link-u inline-flex min-h-11 items-center whitespace-nowrap font-semibold">
                          Registrer hendelse
                        </Link>
                        <button
                          onClick={() => openEditModal(anlegg)}
                          className="btn btn-line min-h-11"
                        >
                          Rediger
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Redigeringsmodal */}
      {isEditing && editingAnlegg && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="rediger-h">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border-t-2 border-signal bg-paper p-5 sm:mx-4 sm:p-8">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div className="grid gap-1">
                <p className="label text-steel">Rediger anlegg</p>
                <h2 id="rediger-h" className="text-2xl">{editingAnlegg.navn}</h2>
              </div>
              <button
                type="button"
                onClick={closeEditModal}
                className="grid h-11 w-11 shrink-0 place-items-center text-2xl leading-none hover:text-signal-ink"
                aria-label="Lukk"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="grid gap-6">
              <label className="field">
                <span className="field-label">Anleggsnavn</span>
                <input
                  type="text"
                  value={editNavn}
                  onChange={(e) => setEditNavn(e.target.value)}
                  className="input"
                  required
                />
              </label>

              <label className="field">
                <span className="field-label">Adresse</span>
                <input
                  type="text"
                  value={editAdresse}
                  onChange={(e) => setEditAdresse(e.target.value)}
                  className="input"
                />
              </label>

              <label className="field">
                <span className="field-label">Unik kode (kan ikke endres)</span>
                <input
                  type="text"
                  value={editingAnlegg.unik_kode}
                  className="input bg-paper-2 font-mono text-steel"
                  disabled
                />
                <span className="field-hint">
                  Koden låses for å unngå forvirring med QR-koder og hendelseslogger.
                </span>
              </label>

              <fieldset className="grid gap-3">
                <legend className="field-label mb-3">Velg type(r)</legend>
                <div className="grid grid-cols-2 gap-2">
                  {ANLEGGS_TYPER.map(type => (
                    <button
                      key={type.value}
                      type="button"
                      aria-pressed={editTypes.includes(type.value)}
                      onClick={() => toggleEditType(type.value)}
                      className={`min-h-12 border px-3 text-[.9375rem] font-medium transition-colors ${
                        editTypes.includes(type.value)
                          ? 'border-ink bg-ink text-white'
                          : 'border-[#c9c5be] bg-white hover:border-ink'
                      }`}
                    >
                      {type.label}
                    </button>
                  ))}
                </div>
              </fieldset>

              {editError && (
                <p className="note note-err" role="alert">{editError}</p>
              )}

              {editSuccess && (
                <p className="note note-ok" role="status">{editSuccess}</p>
              )}

              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="submit"
                  disabled={editLoading}
                  className="btn btn-signal"
                >
                  {editLoading ? 'Oppdaterer …' : 'Lagre endringer'}
                </button>
                <button
                  type="button"
                  onClick={closeEditModal}
                  className="btn btn-line"
                >
                  Avbryt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Sentraltype-modal */}
      {showSentraltypeModal && currentAnleggForSentraltype && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="sentral-h">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto border-t-2 border-signal bg-paper p-5 sm:mx-4 sm:p-8">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div className="grid gap-1">
                <p className="label text-steel">Sentraltyper</p>
                <h2 id="sentral-h" className="text-2xl">{currentAnleggForSentraltype.navn}</h2>
              </div>
              <button
                type="button"
                onClick={closeSentraltypeModal}
                className="grid h-11 w-11 shrink-0 place-items-center text-2xl leading-none hover:text-signal-ink"
                aria-label="Lukk"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSentraltypeSubmit} className="grid gap-6">
              <fieldset className="grid gap-3">
                <legend className="field-label mb-3">
                  Velg sentraltypene som skal være tilgjengelige for dette anlegget
                </legend>
                <div className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
                  {sentraltyper.map(sentraltype => (
                    <button
                      key={sentraltype.id}
                      type="button"
                      aria-pressed={selectedSentraltyper.includes(sentraltype.id)}
                      onClick={() => toggleSentraltype(sentraltype.id)}
                      className={`grid min-h-12 gap-0.5 border px-3 py-2.5 text-left transition-colors ${
                        selectedSentraltyper.includes(sentraltype.id)
                          ? 'border-ink bg-ink text-white'
                          : 'border-[#c9c5be] bg-white hover:border-ink'
                      }`}
                    >
                      <span className="font-semibold">{sentraltype.navn}</span>
                      <span className="label opacity-75">{sentraltype.leverandor.navn}</span>
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="submit"
                  className="btn btn-signal"
                >
                  Lagre sentraltyper
                </button>
                <button
                  type="button"
                  onClick={closeSentraltypeModal}
                  className="btn btn-line"
                >
                  Avbryt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Instruksjoner for Epson Label Editor */}
      <section className="grid gap-4" aria-labelledby="epson-h">
        <div className="flex items-end justify-between border-b border-ink pb-3">
          <h2 id="epson-h" className="text-xl">Etiketter i Epson Label Editor</h2>
          <span className="label text-steel">5 steg</span>
        </div>
        <div className="panel grid gap-4 p-5 sm:p-8">
          <ol className="grid gap-3">
            {[
              <>Huk av anleggene i listen og trykk «Eksporter valgte til CSV».</>,
              <>Åpne Epson Label Editor.</>,
              <>Åpne malfilen <code className="tag normal-case">kontrollportal_etikett_mal.nlbl</code>.</>,
              <>Importer CSV-filen som datakilde.</>,
              <>Skriv ut etikettene.</>,
            ].map((steg, i) => (
              <li key={i} className="grid grid-cols-[2.5rem_1fr] items-baseline gap-2">
                <span className="label text-signal-ink">{String(i + 1).padStart(2, '0')}</span>
                <span>{steg}</span>
              </li>
            ))}
          </ol>
          <p className="note text-[.875rem]">
            <strong>Merk:</strong> Malfilen <code className="font-mono">kontrollportal_etikett_mal.nlbl</code> ligger i prosjektmappen.
          </p>
        </div>
      </section>
    </div>
  )
}
