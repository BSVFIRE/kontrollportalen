'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import type { Leverandor, SentraltypeMedLeverandor, PdfDokumentMedSentraltype } from '@/lib/supabase'

const ANLEGGS_TYPER = [
  { value: 'brannalarm', label: 'Brannalarm' },
  { value: 'sprinkler', label: 'Sprinkler' },
  { value: 'roykluker', label: 'Røykluker' },
  { value: 'slukkeutstyr', label: 'Slukkeutstyr' },
  { value: 'ventilasjon', label: 'Ventilasjon' },
  { value: 'romningsveier', label: 'Rømningsveier' },
]

export default function PdfBankPage() {
  const [leverandorer, setLeverandorer] = useState<Leverandor[]>([])
  const [sentraltyper, setSentraltyper] = useState<SentraltypeMedLeverandor[]>([])
  const [pdfDokumenter, setPdfDokumenter] = useState<PdfDokumentMedSentraltype[]>([])
  const [loading, setLoading] = useState(true)
  
  // Form states
  const [newLeverandor, setNewLeverandor] = useState('')
  const [newSentraltype, setNewSentraltype] = useState('')
  const [selectedLeverandor, setSelectedLeverandor] = useState('')
  const [selectedSentraltype, setSelectedSentraltype] = useState('')
  const [selectedAnleggsType, setSelectedAnleggsType] = useState('')
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [pdfTittel, setPdfTittel] = useState('')
  
  // UI states
  const [activeTab, setActiveTab] = useState<'leverandorer' | 'sentraltyper' | 'pdf'>('leverandorer')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    hentData()
  }, [])

  const hentData = async () => {
    setLoading(true)
    try {
      // Hent leverandører
      const { data: leverandorData } = await supabase
        .from('leverandorer')
        .select('*')
        .order('navn')
      
      // Hent sentraltyper med leverandør
      const { data: sentraltypeData } = await supabase
        .from('sentraltyper')
        .select(`
          *,
          leverandor:leverandorer(*)
        `)
        .order('navn')
      
      // Hent PDF-dokumenter med sentraltype og leverandør
      const { data: pdfData } = await supabase
        .from('pdf_dokumenter')
        .select(`
          *,
          sentraltype:sentraltyper(
            *,
            leverandor:leverandorer(*)
          )
        `)
        .order('opprettet', { ascending: false })

      setLeverandorer(leverandorData || [])
      setSentraltyper(sentraltypeData || [])
      setPdfDokumenter(pdfData || [])
    } catch (err) {
      console.error('Feil ved henting av data:', err)
      setError('Kunne ikke hente data')
    } finally {
      setLoading(false)
    }
  }

  const handleAddLeverandor = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newLeverandor.trim()) return

    try {
      const { error } = await supabase
        .from('leverandorer')
        .insert([{ navn: newLeverandor.trim() }])

      if (error) throw error

      setNewLeverandor('')
      setSuccess('Leverandør lagt til!')
      hentData()
    } catch (err) {
      console.error('Feil ved lagring av leverandør:', err)
      setError('Kunne ikke lagre leverandør')
    }
  }

  const handleAddSentraltype = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newSentraltype.trim() || !selectedLeverandor) return

    try {
      const { error } = await supabase
        .from('sentraltyper')
        .insert([{
          navn: newSentraltype.trim(),
          leverandor_id: selectedLeverandor
        }])

      if (error) throw error

      setNewSentraltype('')
      setSelectedLeverandor('')
      setSuccess('Sentraltype lagt til!')
      hentData()
    } catch (err) {
      console.error('Feil ved lagring av sentraltype:', err)
      setError('Kunne ikke lagre sentraltype')
    }
  }

  const handleUploadPdf = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pdfFile || !selectedSentraltype || !selectedAnleggsType || !pdfTittel.trim()) {
      setError('Fyll ut alle feltene')
      return
    }

    try {
      // Gjør leverandør, sentraltype og filnavn "safe"
      const leverandor = sentraltyper.find(s => s.id === selectedSentraltype)?.leverandor.navn || ''
      const sentraltype = sentraltyper.find(s => s.id === selectedSentraltype)?.navn || ''
      const safeLeverandor = leverandor.toLowerCase().replace(/ /g, '_').normalize('NFKD').replace(/[^\w.-]/g, '')
      const safeSentraltype = sentraltype.toLowerCase().replace(/ /g, '_').normalize('NFKD').replace(/[^\w.-]/g, '')
      const safeAnleggsType = selectedAnleggsType.toLowerCase().replace(/ /g, '_').normalize('NFKD').replace(/[^\w.-]/g, '')
      const safeFileName = pdfFile.name.replace(/ /g, '_').normalize('NFKD').replace(/[^\w.-]/g, '')
      // NB: Ikke ha bucket-navn i path!
      const storagePath = `${safeLeverandor}/${safeSentraltype}/${safeAnleggsType}/${safeFileName}`

      // Last opp fil til Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from('pdf-bank')
        .upload(storagePath, pdfFile)

      if (uploadError) throw uploadError

      // Lagre PDF-informasjon i database
      const { error: dbError } = await supabase
        .from('pdf_dokumenter')
        .insert([{
          sentraltype_id: selectedSentraltype,
          anleggs_type: selectedAnleggsType,
          tittel: pdfTittel.trim(),
          filnavn: pdfFile.name,
          storage_path: storagePath,
          fil_storrelse: pdfFile.size
        }])

      if (dbError) throw dbError

      setPdfFile(null)
      setPdfTittel('')
      setSelectedSentraltype('')
      setSelectedAnleggsType('')
      setSuccess('PDF lastet opp!')
      hentData()
    } catch (err) {
      console.error('Feil ved opplasting av PDF:', err)
      setError('Kunne ikke laste opp PDF')
    }
  }

  const handleDeletePdf = async (id: string, storagePath: string) => {
    if (!confirm('Er du sikker på at du vil slette denne PDF-en?')) return

    try {
      // Slett fra storage
      await supabase.storage
        .from('pdf-bank')
        .remove([storagePath])

      // Slett fra database
      const { error } = await supabase
        .from('pdf_dokumenter')
        .delete()
        .eq('id', id)

      if (error) throw error

      setSuccess('PDF slettet!')
      hentData()
    } catch (err) {
      console.error('Feil ved sletting av PDF:', err)
      setError('Kunne ikke slette PDF')
    }
  }

  // pdf-bank er privat: offentlige lenker gir «Bucket not found». Lag en signert lenke ved klikk.
  // Fanen åpnes før await, ellers stopper Safari den som popup.
  const apnePdf = async (storagePath: string) => {
    const fane = window.open('', '_blank')
    const { data, error } = await supabase.storage.from('pdf-bank').createSignedUrl(storagePath, 60 * 5)
    if (error || !data?.signedUrl) {
      fane?.close()
      setError('Kunne ikke åpne PDF')
      return
    }
    if (fane) fane.location.href = data.signedUrl
    else window.location.href = data.signedUrl
  }


  if (loading) {
    return <p className="label text-steel">Laster PDF-bank …</p>
  }

  const tabs = [
    { key: 'leverandorer' as const, label: 'Leverandører', count: leverandorer.length },
    { key: 'sentraltyper' as const, label: 'Sentraltyper', count: sentraltyper.length },
    { key: 'pdf' as const, label: 'PDF-dokumenter', count: pdfDokumenter.length },
  ]

  return (
    <div className="grid gap-10">
      <div className="grid gap-4">
        <p className="label kicker">Admin</p>
        <h1 className="h1">PDF-bank.<span className="sub"> Dokumenter per sentraltype.</span></h1>
        <p className="lead max-w-[60ch]">
          Legg inn leverandører og sentraltyper, og last opp dokumentasjon for hver anleggstype.
        </p>
      </div>

      {(error || success) && (
        <div className="grid gap-3">
          {error && <p className="note note-err" role="alert">{error}</p>}
          {success && <p className="note note-ok" role="status">{success}</p>}
        </div>
      )}

      {/* Faner */}
      <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap" role="group" aria-label="Velg visning">
        {tabs.map(t => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            aria-pressed={activeTab === t.key}
            className={`inline-flex min-h-12 items-center justify-between gap-4 border px-4 font-semibold transition-colors ${
              activeTab === t.key
                ? 'border-ink bg-ink text-white'
                : 'border-[#c9c5be] bg-white hover:border-ink'
            }`}
          >
            {t.label}
            <span className={`label ${activeTab === t.key ? 'text-mist' : 'text-steel'}`}>{t.count}</span>
          </button>
        ))}
      </div>

      {/* Leverandører */}
      {activeTab === 'leverandorer' && (
        <section className="grid gap-6">
          <div className="flex items-end justify-between gap-4 border-b border-ink pb-3">
            <h2 className="text-xl">Leverandører</h2>
            <span className="label text-steel">{leverandorer.length} registrert</span>
          </div>

          <form onSubmit={handleAddLeverandor} className="panel panel-top grid gap-4 p-5 sm:p-6">
            <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <label className="field">
                <span className="field-label">Ny leverandør</span>
                <input
                  type="text"
                  value={newLeverandor}
                  onChange={(e) => setNewLeverandor(e.target.value)}
                  placeholder="Leverandørnavn"
                  className="input"
                />
              </label>
              <button
                type="submit"
                disabled={!newLeverandor.trim()}
                className="btn btn-ink min-h-[3.25rem]"
              >
                Legg til
              </button>
            </div>
          </form>

          {leverandorer.length === 0 ? (
            <p className="muted">Ingen leverandører registrert ennå.</p>
          ) : (
            <ul className="grid grid-cols-1 gap-px border border-line bg-line md:grid-cols-2 lg:grid-cols-3">
              {leverandorer.map(leverandor => (
                <li key={leverandor.id} className="grid gap-1 bg-white p-5">
                  <h3 className="text-lg font-semibold">{leverandor.navn}</h3>
                  <p className="label text-steel">
                    {sentraltyper.filter(s => s.leverandor_id === leverandor.id).length} sentraltyper
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Sentraltyper */}
      {activeTab === 'sentraltyper' && (
        <section className="grid gap-6">
          <div className="flex items-end justify-between gap-4 border-b border-ink pb-3">
            <h2 className="text-xl">Sentraltyper</h2>
            <span className="label text-steel">{sentraltyper.length} registrert</span>
          </div>

          <form onSubmit={handleAddSentraltype} className="panel panel-top grid gap-4 p-5 sm:p-6">
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_auto] md:items-end">
              <label className="field">
                <span className="field-label">Leverandør</span>
                <select
                  value={selectedLeverandor}
                  onChange={(e) => setSelectedLeverandor(e.target.value)}
                  className="input"
                >
                  <option value="">Velg leverandør</option>
                  {leverandorer.map(leverandor => (
                    <option key={leverandor.id} value={leverandor.id}>
                      {leverandor.navn}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field-label">Ny sentraltype</span>
                <input
                  type="text"
                  value={newSentraltype}
                  onChange={(e) => setNewSentraltype(e.target.value)}
                  placeholder="Sentraltype"
                  className="input"
                />
              </label>
              <button
                type="submit"
                disabled={!newSentraltype.trim() || !selectedLeverandor}
                className="btn btn-ink min-h-[3.25rem]"
              >
                Legg til
              </button>
            </div>
          </form>

          {sentraltyper.length === 0 ? (
            <p className="muted">Ingen sentraltyper registrert ennå.</p>
          ) : (
            <ul className="grid grid-cols-1 gap-px border border-line bg-line md:grid-cols-2 lg:grid-cols-3">
              {sentraltyper.map(sentraltype => (
                <li key={sentraltype.id} className="grid gap-1 bg-white p-5">
                  <p className="label text-signal-ink">{sentraltype.leverandor.navn}</p>
                  <h3 className="text-lg font-semibold">{sentraltype.navn}</h3>
                  <p className="label text-steel">
                    {pdfDokumenter.filter(p => p.sentraltype_id === sentraltype.id).length} PDF-er
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* PDF-dokumenter */}
      {activeTab === 'pdf' && (
        <section className="grid gap-6">
          <div className="flex items-end justify-between gap-4 border-b border-ink pb-3">
            <h2 className="text-xl">PDF-dokumenter</h2>
            <span className="label text-steel">{pdfDokumenter.length} dokumenter</span>
          </div>

          <form onSubmit={handleUploadPdf} className="panel panel-top grid gap-5 p-5 sm:p-6">
            <p className="label text-steel">Last opp nytt dokument</p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="field">
                <span className="field-label">Leverandør</span>
                <select
                  value={selectedLeverandor}
                  onChange={(e) => {
                    setSelectedLeverandor(e.target.value)
                    setSelectedSentraltype('')
                  }}
                  className="input"
                >
                  <option value="">Velg leverandør</option>
                  {leverandorer.map(leverandor => (
                    <option key={leverandor.id} value={leverandor.id}>
                      {leverandor.navn}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span className="field-label">Sentraltype</span>
                <select
                  value={selectedSentraltype}
                  onChange={(e) => setSelectedSentraltype(e.target.value)}
                  className="input disabled:cursor-not-allowed disabled:bg-paper disabled:text-mist"
                  disabled={!selectedLeverandor}
                >
                  <option value="">Velg sentraltype</option>
                  {sentraltyper
                    .filter(s => s.leverandor_id === selectedLeverandor)
                    .map(sentraltype => (
                      <option key={sentraltype.id} value={sentraltype.id}>
                        {sentraltype.navn}
                      </option>
                    ))}
                </select>
                {!selectedLeverandor && <span className="field-hint">Velg leverandør først.</span>}
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="field">
                <span className="field-label">Anleggstype</span>
                <select
                  value={selectedAnleggsType}
                  onChange={(e) => setSelectedAnleggsType(e.target.value)}
                  className="input"
                >
                  <option value="">Velg anleggstype</option>
                  {ANLEGGS_TYPER.map(type => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span className="field-label">Tittel</span>
                <input
                  type="text"
                  value={pdfTittel}
                  onChange={(e) => setPdfTittel(e.target.value)}
                  placeholder="F.eks. Brukerveiledning"
                  className="input"
                />
              </label>
            </div>

            <label className="grid cursor-pointer gap-3 border border-dashed border-[#c9c5be] bg-white p-5 hover:border-ink focus-within:border-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-signal sm:flex sm:items-center sm:justify-between">
              <span className="grid gap-1">
                <span className="field-label">PDF-fil</span>
                <span className="field-hint break-all">
                  {pdfFile ? `${pdfFile.name} (${(pdfFile.size / 1024 / 1024).toFixed(1)} MB)` : 'Ingen fil valgt. Kun .pdf.'}
                </span>
              </span>
              <span className="btn btn-line min-h-11 justify-self-start">Velg fil</span>
              <input
                type="file"
                accept=".pdf"
                onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                className="sr-only"
              />
            </label>

            <button
              type="submit"
              disabled={!pdfFile || !selectedSentraltype || !selectedAnleggsType || !pdfTittel.trim()}
              className="btn btn-signal btn-block sm:w-auto sm:justify-self-start"
            >
              Last opp PDF
            </button>
          </form>

          {pdfDokumenter.length === 0 ? (
            <p className="muted">Ingen PDF-er lastet opp ennå.</p>
          ) : (
            <div className="overflow-x-auto border border-line bg-white">
              <table className="table min-w-[44rem]">
                <thead>
                  <tr>
                    <th>Tittel</th>
                    <th>Leverandør / sentraltype</th>
                    <th>Anleggstype</th>
                    <th><span className="sr-only">Handlinger</span></th>
                  </tr>
                </thead>
                <tbody>
                  {pdfDokumenter.map(pdf => (
                    <tr key={pdf.id}>
                      <td>
                        <p className="font-semibold">{pdf.tittel}</p>
                        <p className="break-all text-[.8125rem] text-steel">{pdf.filnavn}</p>
                      </td>
                      <td>
                        <p>{pdf.sentraltype.leverandor.navn}</p>
                        <p className="text-steel">{pdf.sentraltype.navn}</p>
                      </td>
                      <td>
                        <span className="tag">
                          {ANLEGGS_TYPER.find(t => t.value === pdf.anleggs_type)?.label ?? pdf.anleggs_type}
                        </span>
                      </td>
                      <td>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => apnePdf(pdf.storage_path)}
                            className="btn btn-line min-h-11 px-4 text-[.9375rem]"
                          >
                            Åpne PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePdf(pdf.id, pdf.storage_path)}
                            className="btn btn-line min-h-11 px-4 text-[.9375rem] text-danger"
                          >
                            Slett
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
      )}
    </div>
  )
}
