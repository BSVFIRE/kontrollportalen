'use client'

/**
 * «Skann QR-kode» med telefonens kamera, rett i nettleseren (ingen app).
 * Bildene analyseres lokalt med jsQR – ingenting sendes ut. Krever HTTPS (eller localhost).
 * Godtar QR-koder fra kontrollportal.no (…/anlegg?kode=XXXX) eller en ren anleggskode.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'

/** Trekker anleggskoden ut av det QR-koden inneholder. null = ikke en Kontrollportal-kode. */
export function kodeFraQr(tekst: string): string | null {
  const t = tekst.trim()
  try {
    const u = new URL(t)
    const kode = u.searchParams.get('kode')
    const vertOk = /(^|\.)kontrollportal\.no$/.test(u.hostname) || /netlify\.app$|vercel\.app$|^localhost$/.test(u.hostname)
    return vertOk && kode && /^[A-Za-z0-9]{4,12}$/.test(kode) ? kode : null
  } catch {
    return /^[A-Za-z0-9]{4,12}$/.test(t) ? t : null
  }
}

export default function QrScanner({ onKode, onClose }: { onKode: (kode: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number | null>(null)
  const [feil, setFeil] = useState('')
  const [ukjent, setUkjent] = useState(false)

  const stopp = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
  }, [])

  useEffect(() => {
    let aktiv = true
    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setFeil('Nettleseren støtter ikke kamera her. Bruk kamera-appen på telefonen, eller skriv inn koden.')
        return
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
        if (!aktiv) { stream.getTracks().forEach((t) => t.stop()); return }
        streamRef.current = stream
        const video = videoRef.current!
        video.srcObject = stream
        await video.play()
        const canvas = canvasRef.current!
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!
        const tick = () => {
          if (!aktiv) return
          if (video.readyState === video.HAVE_ENOUGH_DATA) {
            // Skaler ned for fart; QR-koder leses fint på ~640 px
            const scale = Math.min(1, 640 / video.videoWidth)
            canvas.width = Math.round(video.videoWidth * scale)
            canvas.height = Math.round(video.videoHeight * scale)
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
            const bilde = ctx.getImageData(0, 0, canvas.width, canvas.height)
            const funn = jsQR(bilde.data, bilde.width, bilde.height, { inversionAttempts: 'dontInvert' })
            if (funn?.data) {
              const kode = kodeFraQr(funn.data)
              if (kode) {
                if (navigator.vibrate) navigator.vibrate(60)
                stopp()
                onKode(kode)
                return
              }
              setUkjent(true)
            }
          }
          rafRef.current = requestAnimationFrame(tick)
        }
        tick()
      } catch (e) {
        const navn = (e as DOMException)?.name
        setFeil(navn === 'NotAllowedError'
          ? 'Kameraet er ikke tillatt. Gi nettleseren tilgang til kameraet i innstillingene, eller skriv inn koden.'
          : 'Fant ikke noe kamera. Bruk kamera-appen på telefonen, eller skriv inn koden.')
      }
    }
    start()
    return () => { aktiv = false; stopp() }
  }, [onKode, stopp])

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-ink text-paper" role="dialog" aria-modal="true" aria-labelledby="skann-h">
      <div className="flex items-center justify-between px-5 py-4">
        <h2 id="skann-h" className="label text-paper">Skann QR-koden på anlegget</h2>
        <button type="button" onClick={() => { stopp(); onClose() }} className="grid h-11 w-11 place-items-center text-3xl leading-none hover:text-signal" aria-label="Lukk">×</button>
      </div>

      <div className="relative flex-1 overflow-hidden">
        <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover" playsInline muted />
        <canvas ref={canvasRef} className="hidden" />
        {/* Sikteramme */}
        {!feil && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="relative h-[62vmin] w-[62vmin]">
              {['left-0 top-0 border-l-4 border-t-4', 'right-0 top-0 border-r-4 border-t-4', 'bottom-0 left-0 border-b-4 border-l-4', 'bottom-0 right-0 border-b-4 border-r-4'].map((c) => (
                <span key={c} className={`absolute h-10 w-10 border-signal ${c}`} />
              ))}
            </div>
          </div>
        )}
        {feil && (
          <div className="absolute inset-0 grid place-items-center p-6">
            <p className="max-w-sm text-center text-lg">{feil}</p>
          </div>
        )}
      </div>

      <div className="grid gap-2 px-5 py-5 text-center text-[.9375rem]">
        {ukjent && !feil && <p className="text-signal">Denne QR-koden hører ikke til Kontrollportalen.</p>}
        <p className="text-mist">Hold QR-koden på etiketten inni rammen.</p>
        <button type="button" onClick={() => { stopp(); onClose() }} className="btn btn-line mx-auto text-paper">Skriv inn koden i stedet</button>
      </div>
    </div>
  )
}
