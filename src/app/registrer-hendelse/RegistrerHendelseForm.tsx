'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import PortalShell from '../components/PortalShell'
import MicrosoftLogin from '../components/MicrosoftLogin'
import { useBsvUser, userName } from '@/lib/auth'

const HENDELSE_TYPER = [
  { value: 'brannalarm', label: 'Brannalarm' },
  { value: 'forvarsel', label: 'Forvarsel' },
  { value: 'feil', label: 'Feil' },
  { value: 'utkobling', label: 'Utkobling' },
  { value: 'egenkontroll', label: 'Egenkontroll' },
  { value: 'avvik', label: 'Avvik' },
  { value: 'kontroll', label: 'Kontroll' },
  { value: 'utbedringer', label: 'Utbedringer' },
]

const FEIL_TYPER = [
  'Batterifeil',
  'Strømbrudd',
  'Enhetsfeil',
  'Sløyfefeil',
  'Jordfeil',
  'Manglende Enhet',
  'Punkt Svarer ikke',
  'Annet',
]

function RegistrerHendelseContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const anleggKode = searchParams.get('kode') || ''
  const anleggsType = searchParams.get('anleggs_type') || ''

  const [type, setType] = useState('brannalarm')
  const [dato, setDato] = useState('')
  const [tid, setTid] = useState('')
  const [enhet, setEnhet] = useState('')
  const [arsak, setArsak] = useState('')
  const [registrertAv, setRegistrertAv] = useState('')
  const [kommentar, setKommentar] = useState('')
  const [feiltype, setFeiltype] = useState('')
  const [sloyfeSone, setSloyfeSone] = useState('')
  const [utkoblingTid, setUtkoblingTid] = useState('')
  const [utkoblingUendelig, setUtkoblingUendelig] = useState(false)
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const [firma, setFirma] = useState('')

  // «Kontroll» requires Microsoft login (BSV account). The old shared password was removed at launch (29.11.2026).
  const { user: bsvUser, rejected: msRejected } = useBsvUser()
  const kontrollOk = Boolean(bsvUser)

  // Logged-in BSV user: prefill name and company for kontroll/utbedringer.
  useEffect(() => {
    if (!bsvUser || (type !== 'kontroll' && type !== 'utbedringer')) return
    setRegistrertAv((v) => v || userName(bsvUser))
    setFirma((v) => v || 'Brannteknisk Service og Vedlikehold AS')
  }, [bsvUser, type])

  // Hent anlegg_id basert på unik kode
  const [anleggId, setAnleggId] = useState<string | null>(null)

  useEffect(() => {
    if (anleggKode) {
      console.log('Prøver å hente anlegg med kode:', anleggKode);
      supabase
        .rpc('anlegg_for_kode', { p_kode: anleggKode })
        .select('id')
        .maybeSingle()
        .then(({ data, error }) => {
          console.log('Resultat fra supabase:', { data, error });
          if (error) {
            console.error('Error fetching anlegg:', error)
            setError('Kunne ikke hente anlegg informasjon')
            return
          }
          setAnleggId(data?.id ?? null)
        })
    }
  }, [anleggKode])

  // Sett initialverdier for dato og tid til nåværende tidspunkt
  useEffect(() => {
    const now = new Date();
    // yyyy-mm-dd
    const dateStr = now.toISOString().slice(0, 10);
    // hh:mm (24-timers)
    const timeStr = now.toTimeString().slice(0, 5);
    setDato(dateStr);
    setTid(timeStr);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Check if kontroll type requires authentication
    if (type === 'kontroll' && !kontrollOk) {
      setError('Du må logge inn for å registrere kontroll-hendelser')
      return
    }
    
    setLoading(true)
    setError('')
    setSuccess(false)

    console.log('anleggId ved submit:', anleggId);

    if (!anleggId) {
      setError('Kunne ikke finne anlegg ID')
      setLoading(false)
      return
    }

    // Kombiner dato og tid til timestamp
    const tidspunkt = dato && tid ? `${dato}T${tid}` : null

    const payload: Record<string, unknown> = {
      anlegg_id: anleggId,
      type,
      tidspunkt,
      enhet,
      arsak,
      registrert_av: registrertAv,
      kommentar,
      firma: (type === 'kontroll' || type === 'utbedringer') ? firma : undefined,
      anleggs_type: anleggsType,
    }
    if (type === 'feil') payload.feiltype = feiltype
    if (type === 'utkobling') {
      payload.sloyfe_sone = sloyfeSone
      payload.utkobling_tid = utkoblingUendelig ? null : Number(utkoblingTid)
      payload.utkobling_uendelig = utkoblingUendelig
    }

    try {
      const { error } = await supabase.from('hendelser').insert([payload])
      if (error) {
        console.error('Database error:', error)
        throw new Error(error.message || 'Kunne ikke registrere hendelse')
      }
      setSuccess(true)
      // Nullstill skjema
      setDato('')
      setTid('')
      setEnhet('')
      setArsak('')
      setRegistrertAv('')
      setKommentar('')
      setFeiltype('')
      setSloyfeSone('')
      setUtkoblingTid('')
      setUtkoblingUendelig(false)
      setFirma('')
    } catch (err) {
      setError('Kunne ikke registrere hendelse')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const typeLabel = HENDELSE_TYPER.find((t) => t.value === type)?.label ?? type

  return (
    <PortalShell narrow back={{ href: `/anlegg?kode=${anleggKode}`, label: 'Anlegget' }}>
      <div className="grid gap-8">
        <div className="grid gap-4">
          <p className="label kicker">Loggbok · Brannalarm</p>
          <h1 className="h1">Registrer <span className="sub">hendelse.</span></h1>
        </div>

        <fieldset className="grid gap-3">
          <legend className="field-label mb-3">Hva har skjedd?</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {HENDELSE_TYPER.map((opt) => (
              <label key={opt.value} className="relative cursor-pointer">
                <input
                  type="radio"
                  name="hendelsestype"
                  value={opt.value}
                  checked={type === opt.value}
                  onChange={() => { setType(opt.value); setSuccess(false) }}
                  className="peer absolute inset-0 m-0 cursor-pointer opacity-0"
                />
                <span className="flex min-h-12 items-center justify-center border border-[#c9c5be] bg-white px-2 text-center text-[.9375rem] font-medium transition-colors peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-signal hover:border-ink">
                  {opt.label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {success ? (
          <div className="grid gap-4">
            <p className="note note-ok text-base"><strong>Registrert.</strong> Hendelsen er lagret i loggen.</p>
            <button className="btn btn-signal btn-block" onClick={() => setSuccess(false)}>
              Registrer ny hendelse
            </button>
            <button className="btn btn-line btn-block" onClick={() => router.push(`/logg?kode=${anleggKode}`)}>
              Gå til hendelseslogg
            </button>
          </div>
        ) : (
          <form className="panel panel-top grid gap-5 p-5 sm:p-8" onSubmit={handleSubmit}>
            <p className="label text-steel">{typeLabel}</p>
            <div className="grid grid-cols-2 gap-3">
              <label className="field">
                <span className="field-label">Dato</span>
                <input type="date" className="input" value={dato} onChange={e => setDato(e.target.value)} required />
              </label>
              <label className="field">
                <span className="field-label">Klokkeslett</span>
                <input
                  type="time"
                  className="input"
                  value={tid}
                  onChange={e => setTid(e.target.value)}
                  required
                  step="60"
                  pattern="[0-9]{2}:[0-9]{2}"
                  title="Bruk 24-timers format (TT:MM)"
                />
              </label>
            </div>
            {(type === 'brannalarm' || type === 'forvarsel' || type === 'utkobling') && (
              <label className="field">
                <span className="field-label">Enhet <span className="field-hint">– enheten som meldte, f.eks. 01.001</span></span>
                <input type="text" inputMode="decimal" className="input font-mono" value={enhet} onChange={e => setEnhet(e.target.value)} required />
              </label>
            )}
            {type === 'utkobling' && (
              <div className="grid gap-3">
                <label className="field">
                  <span className="field-label">Sløyfe/sone</span>
                  <input type="text" className="input" value={sloyfeSone} onChange={e => setSloyfeSone(e.target.value)} />
                </label>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                  <label className="check">
                    <input type="checkbox" checked={utkoblingUendelig} onChange={e => setUtkoblingUendelig(e.target.checked)} />
                    Koblet ut på ubestemt tid
                  </label>
                  {!utkoblingUendelig && (
                    <label className="flex items-center gap-2">
                      Koblet ut i
                      <input type="number" min="1" inputMode="numeric" className="input w-24 min-h-11" value={utkoblingTid} onChange={e => setUtkoblingTid(e.target.value)} />
                      min
                    </label>
                  )}
                </div>
              </div>
            )}
            {type === 'feil' && (
              <label className="field">
                <span className="field-label">Type feil</span>
                <select className="input" value={feiltype} onChange={e => setFeiltype(e.target.value)} required>
                  <option value="">Velg type</option>
                  {FEIL_TYPER.map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </label>
            )}
            <label className="field">
              <span className="field-label">Årsak</span>
              <input type="text" className="input" value={arsak} onChange={e => setArsak(e.target.value)} required />
            </label>
            <label className="field">
              <span className="field-label">Registrert av</span>
              <input type="text" autoComplete="name" className="input" value={registrertAv} onChange={e => setRegistrertAv(e.target.value)} required />
            </label>
            <label className="field">
              <span className="field-label">Kommentar <span className="field-hint">– valgfritt</span></span>
              <textarea className="input" value={kommentar} onChange={e => setKommentar(e.target.value)} />
            </label>
            {(type === 'kontroll' || type === 'utbedringer') && (
              <label className="field">
                <span className="field-label">Firma</span>
                <input type="text" autoComplete="organization" className="input" value={firma} onChange={e => setFirma(e.target.value)} required={type === 'kontroll' || type === 'utbedringer'} />
              </label>
            )}

            {/* Kontroll requires BSV login (Microsoft) */}
            {type === 'kontroll' && !kontrollOk && (
              <div className="border border-signal bg-[#fbe7da] p-4">
                <MicrosoftLogin title="Krever innlogging" text="Kontroll registreres av BSV. Logg inn med e-postkontoen din i BSV, samme som i Outlook." rejected={msRejected} />
              </div>
            )}
            {type === 'kontroll' && kontrollOk && (
              <p className="note note-ok">Innlogget{bsvUser ? ` som ${userName(bsvUser)}` : ''} for kontroll-hendelser.</p>
            )}

            {error && <p className="note note-err">{error}</p>}
            <button
              type="submit"
              className="btn btn-signal btn-block"
              disabled={loading || (type === 'kontroll' && !kontrollOk)}
            >
              {loading ? 'Lagrer …' : 'Registrer hendelse'}
            </button>
            <button
              type="button"
              className="btn btn-line btn-block"
              onClick={() => router.push(`/logg?kode=${anleggKode}`)}
            >
              Gå til hendelseslogg
            </button>
          </form>
        )}
      </div>
    </PortalShell>
  )
}

export default function RegistrerHendelseForm() {
  return (
    <Suspense fallback={<PortalShell narrow><p className="label text-steel">Laster inn …</p></PortalShell>}>
      <RegistrerHendelseContent />
    </Suspense>
  )
} 