'use client'

/**
 * Forhåndsvisning av en PDF: alle sider, på alle enheter.
 *
 * En <iframe> viser bare første side i Safari på iPhone og iPad, så sidene tegnes selv med pdf.js
 * (samme løsning som PdfForhandsvisning i FireCtrl). pdf.js lastes først når en PDF åpnes.
 */
import { useEffect, useRef, useState } from 'react'

export default function PdfForhandsvisning({ url }: { url: string }) {
  const beholder = useRef<HTMLDivElement>(null)
  const [laster, setLaster] = useState(true)
  const [antallSider, setAntallSider] = useState(0)
  const [feil, setFeil] = useState<string | null>(null)

  useEffect(() => {
    let avbrutt = false
    const canvaser: HTMLCanvasElement[] = []

    async function tegn() {
      setLaster(true)
      setFeil(null)
      try {
        const pdfjs = await import('pdfjs-dist')
        pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
        const pdf = await pdfjs.getDocument({ url }).promise
        if (avbrutt) return
        setAntallSider(pdf.numPages)

        const maal = beholder.current
        if (!maal) return
        maal.replaceChildren()

        // Skarpt på skjermer med høy oppløsning, men ikke så stort at telefonen går tom for minne
        const skala = Math.min(window.devicePixelRatio || 1, 2)
        for (let nr = 1; nr <= pdf.numPages; nr++) {
          if (avbrutt) return
          const side = await pdf.getPage(nr)
          const visning = side.getViewport({ scale: skala })
          const canvas = document.createElement('canvas')
          canvas.width = visning.width
          canvas.height = visning.height
          canvas.className = 'block h-auto w-full border border-line bg-white'
          canvas.setAttribute('role', 'img')
          canvas.setAttribute('aria-label', `Side ${nr} av ${pdf.numPages}`)
          const ctx = canvas.getContext('2d')
          if (!ctx) continue
          await side.render({ canvas, canvasContext: ctx, viewport: visning }).promise
          if (avbrutt) return
          maal.appendChild(canvas)
          canvaser.push(canvas)
        }
      } catch (e) {
        if (!avbrutt) {
          console.error('Kunne ikke vise PDF-en:', e)
          setFeil('Kunne ikke vise forhåndsvisningen. Du kan fortsatt laste ned dokumentet.')
        }
      } finally {
        if (!avbrutt) setLaster(false)
      }
    }

    tegn()
    return () => {
      avbrutt = true
      for (const c of canvaser) { c.width = 0; c.height = 0 }
    }
  }, [url])

  return (
    <div>
      {laster && <p className="label py-12 text-center text-steel">Tegner dokumentet …</p>}
      {feil && <p className="panel border-l-2 border-l-signal p-4 text-[.9375rem]">{feil}</p>}
      <div ref={beholder} className="grid gap-3" />
      {!laster && !feil && antallSider > 0 && (
        <p className="label pt-3 text-center text-steel">{antallSider} {antallSider === 1 ? 'side' : 'sider'}</p>
      )}
    </div>
  )
}
