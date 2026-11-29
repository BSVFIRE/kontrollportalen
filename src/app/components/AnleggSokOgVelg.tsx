import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'

interface AnleggData {
  id: string
  navn: string
  adresse?: string
  source?: 'anlegg' | 'anlegg_ikke_linket'
}

export default function AnleggSokOgVelg({ onSelect }: { onSelect: (anlegg: AnleggData) => void }) {
  const [sok, setSok] = useState('')
  const [sokResultat, setSokResultat] = useState<AnleggData[]>([])
  const [loading, setLoading] = useState(false)
  const [showNewFacilityForm, setShowNewFacilityForm] = useState(false)
  const [newFacilityName, setNewFacilityName] = useState('')
  const [newFacilityAddress, setNewFacilityAddress] = useState('')

  useEffect(() => {
    if (sok.length > 2) {
      setLoading(true)
      
      // Søk i både anlegg_ikke_linket og anlegg tabellene
      Promise.all([
        supabase
          .from('anlegg_ikke_linket')
          .select('id, navn, adresse')
          .ilike('navn', `%${sok}%`),
        supabase
          .from('anlegg')
          .select('id, navn, adresse')
          .ilike('navn', `%${sok}%`)
      ]).then(([ikkeLinketResult, anleggResult]) => {
        const ikkeLinket = (ikkeLinketResult.data || []).map(item => ({
          ...item,
          source: 'anlegg_ikke_linket' as const
        }))
        const anlegg = (anleggResult.data || []).map(item => ({
          ...item,
          source: 'anlegg' as const
        }))
        
        setSokResultat([...ikkeLinket, ...anlegg])
        setLoading(false)
      }).catch(() => {
        setSokResultat([])
        setLoading(false)
      })
    } else {
      setSokResultat([])
    }
  }, [sok])

  const handleAnleggSelect = (anlegg: AnleggData) => {
    // Kall onSelect med anlegget slik at skjemaet fylles ut
    // La brukeren fylle ut resten av informasjonen (type, kode) før registrering
    onSelect(anlegg)
  }

  const handleCreateNewFacility = () => {
    setNewFacilityName(sok)
    setShowNewFacilityForm(true)
  }

  const handleSubmitNewFacility = () => {
    if (newFacilityName.trim()) {
      onSelect({ 
        id: '', 
        navn: newFacilityName.trim(), 
        adresse: newFacilityAddress.trim(), 
        source: 'anlegg' 
      })
      setShowNewFacilityForm(false)
      setNewFacilityName('')
      setNewFacilityAddress('')
    }
  }

  const handleCancelNewFacility = () => {
    setShowNewFacilityForm(false)
    setNewFacilityName('')
    setNewFacilityAddress('')
  }

  return (
    <div className="grid gap-3">
      <label className="field">
        <span className="field-label">Søk etter eksisterende anlegg</span>
        <input
          type="text"
          value={sok}
          onChange={e => setSok(e.target.value)}
          className="input"
          placeholder="Skriv inn navn på anlegg"
        />
        <span className="field-hint">Skriv minst tre tegn.</span>
      </label>
      {loading && <p className="label text-steel">Søker …</p>}
      {sokResultat.length > 0 && (
        <ul className="max-h-60 overflow-y-auto border border-line bg-white">
          {sokResultat.map(anlegg => (
            <li key={anlegg.id} className="border-b border-line last:border-b-0">
              <button
                type="button"
                className="flex min-h-12 w-full items-center justify-between gap-3 px-3 py-2 text-left transition-colors hover:bg-paper"
                onClick={() => handleAnleggSelect(anlegg)}
              >
                <span>
                  <span className="font-semibold">{anlegg.navn}</span>
                  {anlegg.adresse && <span className="text-steel"> · {anlegg.adresse}</span>}
                </span>
                {anlegg.source === 'anlegg_ikke_linket' && (
                  <span className="tag tag-alarm">Ikke linket</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      {sok.length > 2 && !loading && sokResultat.length === 0 && !showNewFacilityForm && (
        <div className="grid justify-items-start gap-3">
          <p className="muted">Ingen anlegg funnet. Vil du opprette et nytt?</p>
          <button
            type="button"
            className="btn btn-ink"
            onClick={handleCreateNewFacility}
          >
            Registrer nytt anlegg
          </button>
        </div>
      )}

      {showNewFacilityForm && (
        <div className="grid gap-4 border border-line bg-paper p-4 sm:p-5">
          <h3 className="label text-steel">Opprett nytt anlegg</h3>
          <label className="field">
            <span className="field-label">Anleggsnavn</span>
            <input
              type="text"
              value={newFacilityName}
              onChange={(e) => setNewFacilityName(e.target.value)}
              className="input"
              placeholder="Skriv inn anleggsnavn"
            />
          </label>
          <label className="field">
            <span className="field-label">Adresse <span className="field-hint">(valgfritt)</span></span>
            <input
              type="text"
              value={newFacilityAddress}
              onChange={(e) => setNewFacilityAddress(e.target.value)}
              className="input"
              placeholder="Skriv inn adresse"
            />
          </label>
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={handleSubmitNewFacility}
              disabled={!newFacilityName.trim()}
              className="btn btn-ink"
            >
              Legg til i skjema
            </button>
            <button
              type="button"
              onClick={handleCancelNewFacility}
              className="btn btn-line"
            >
              Avbryt
            </button>
          </div>
          <p className="field-hint">
            Anlegget legges inn i skjemaet under. Du må fortsatt velge type(r) og kode før du registrerer.
          </p>
        </div>
      )}
    </div>
  )
}
