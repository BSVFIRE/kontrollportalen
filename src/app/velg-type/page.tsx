'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import type { AnleggsType } from '@/lib/supabase'
import PortalShell from '../components/PortalShell'

const TYPE_LABELS: Record<AnleggsType, string> = {
  brannalarm: 'Brannalarm',
  sprinkler: 'Sprinkler',
  roykluker: 'Røykluker',
  slukkeutstyr: 'Slukkeutstyr',
  ventilasjon: 'Ventilasjon',
  romningsveier: 'Rømningsveier',
}

function VelgTypeContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const kode = searchParams.get('kode') || ''
  const [anleggsTyper, setAnleggsTyper] = useState<AnleggsType[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const hentAnlegg = async () => {
      try {
        const { data: anlegg, error } = await supabase
          .rpc('anlegg_for_kode', { p_kode: kode })
          .select('type_logg')
          .maybeSingle()

        if (error) throw error
        if (anlegg?.type_logg) {
          setAnleggsTyper(anlegg.type_logg)
        }
      } catch (err) {
        setError('Kunne ikke hente anleggsinformasjon')
        console.error(err)
      } finally {
        setLoading(false)
      }
    }

    if (kode) {
      hentAnlegg()
    }
  }, [kode])

  const handleTypeClick = (type: AnleggsType) => {
    if (type === 'brannalarm') {
      router.push(`/registrer-hendelse?kode=${kode}&anleggs_type=${type}`)
    }
  }

  return (
    <PortalShell narrow back={{ href: `/anlegg?kode=${kode}`, label: 'Anlegget' }}>
      <div className="grid gap-8">
        <div className="grid gap-4">
          <p className="label kicker">Registrer hendelse</p>
          <h1 className="h1">Velg <span className="sub">loggbok.</span></h1>
        </div>

        {loading && <p className="label text-steel">Laster inn …</p>}
        {error && <p className="note note-err">{error}</p>}

        {!loading && !error && (
          <ul className="grid border-t border-ink">
            {anleggsTyper.map((type) => {
              const active = type === 'brannalarm'
              return (
                <li key={type} className="border-b border-line">
                  <button
                    type="button"
                    onClick={() => handleTypeClick(type)}
                    disabled={!active}
                    className={`flex w-full items-center justify-between gap-4 py-5 text-left text-xl font-semibold tracking-tight ${
                      active ? 'hover:text-signal-ink' : 'cursor-not-allowed text-mist'
                    }`}
                  >
                    <span>{TYPE_LABELS[type]}</span>
                    {active ? (
                      <span className="text-signal" aria-hidden="true">→</span>
                    ) : (
                      <span className="tag">Under utvikling</span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </PortalShell>
  )
}

export default function VelgTypePage() {
  return (
    <Suspense fallback={<PortalShell narrow><p className="label text-steel">Laster inn …</p></PortalShell>}>
      <VelgTypeContent />
    </Suspense>
  )
}
