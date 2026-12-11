/**
 * Avviksliste som PDF, laget i nettleseren. Kunden kan sende den til hvem han vil, også andre leverandører,
 * så den har ALDRI priser (eier 11.12.2026).
 *
 * Med `foresporsel` blir det en «Forespørsel om tilbud» med kundens tekst og kontaktinfo, uten BSVs logo og
 * kontaktinfo i toppen, så kunden kan sende den til andre for å sammenligne priser.
 */
import type { TilbudAnlegg, TilbudAvvik } from '@/lib/kunde/visning'
import { datoNo } from '@/lib/kunde/visning'

const SIGNAL: [number, number, number] = [243, 111, 33]
const INK: [number, number, number] = [18, 19, 20]
const STEEL: [number, number, number] = [93, 97, 102]

/** Logoen er SVG; jsPDF trenger PNG. Feiler det, blir PDF-en laget uten logo. */
async function logoPng(): Promise<{ data: string; b: number; h: number } | null> {
  try {
    const img = new Image()
    img.src = '/brand/bsv-logo.svg'
    await img.decode()
    const b = img.naturalWidth || 802, h = img.naturalHeight || 303
    const c = document.createElement('canvas')
    c.width = b * 2; c.height = h * 2
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return { data: c.toDataURL('image/png'), b, h }
  } catch {
    return null
  }
}

export type Foresporsel = { tekst: string | null; navn: string | null; telefon: string | null }

export async function lastNedAvviksliste(anlegg: TilbudAnlegg, avvik: TilbudAvvik[], foresporsel?: Foresporsel) {
  const { default: jsPDF } = await import('jspdf')
  const { default: autoTable } = await import('jspdf-autotable')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const marg = 16
  const bredde = doc.internal.pageSize.getWidth()

  if (!foresporsel) {
    const logo = await logoPng()
    if (logo) doc.addImage(logo.data, 'PNG', marg, 12, 40, (40 * logo.h) / logo.b)
    else { doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.text('BSV', marg, 20) }
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...STEEL)
    doc.text(['Brannteknisk Service og Vedlikehold AS', 'tilbud@bsvfire.no · 900 46 600'], bredde - marg, 16, { align: 'right' })
    doc.setDrawColor(...SIGNAL); doc.setLineWidth(0.8); doc.line(marg, 30, bredde - marg, 30)
  }

  let y = foresporsel ? 24 : 42
  doc.setTextColor(...INK); doc.setFont('helvetica', 'bold'); doc.setFontSize(18)
  doc.text(foresporsel ? 'Forespørsel om tilbud' : 'Avviksliste', marg, y)
  y += 8
  if (foresporsel) {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.setTextColor(...STEEL)
    doc.text(`Utbedring av ${avvik.length === 1 ? '1 avvik' : `${avvik.length} avvik`}`, marg, y)
    y += 9
  }
  const adresse = [anlegg.adresse, [anlegg.postnummer, anlegg.poststed].filter(Boolean).join(' ')].filter(Boolean).join(', ')
  doc.setTextColor(...INK); doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text('Anlegg', marg, y)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(11)
  const anleggLinjer = [anlegg.navn ?? 'Uten navn', adresse].filter(Boolean)
  doc.text(anleggLinjer, marg + 32, y)
  y += anleggLinjer.length * 5.5

  if (foresporsel) {
    const kontakt = [foresporsel.navn, foresporsel.telefon].filter(Boolean).join(' · ')
    if (kontakt) {
      y += 2
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text('Kontaktperson', marg, y)
      doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.text(kontakt, marg + 32, y)
      y += 5.5
    }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text('Dato', marg, y + 2)
    doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.text(datoNo(new Date().toISOString()), marg + 32, y + 2)
    y += 9
    if (foresporsel.tekst) {
      const linjer = doc.splitTextToSize(foresporsel.tekst, bredde - 2 * marg - 8) as string[]
      const h = linjer.length * 5 + 6
      doc.setFillColor(243, 241, 237); doc.rect(marg, y, bredde - 2 * marg, h, 'F')
      doc.setDrawColor(...SIGNAL); doc.setLineWidth(0.8); doc.line(marg, y, marg, y + h)
      doc.setFontSize(10.5); doc.setTextColor(...INK); doc.text(linjer, marg + 4, y + 6)
      y += h + 6
    }
  } else {
    doc.setFontSize(9); doc.setTextColor(...STEEL)
    doc.text(`Utskrift ${datoNo(new Date().toISOString())} · ${avvik.length} avvik fra siste kontroll av hver type`, marg, y + 3)
    y += 9
  }

  // Gruppert per kontrolltype, i samme rekkefølge som på siden
  const typer = [...new Set(avvik.map((a) => a.kontrolltype))]
  for (const type of typer) {
    const rader = avvik.filter((a) => a.kontrolltype === type)
    autoTable(doc, {
      startY: y,
      margin: { left: marg, right: marg },
      head: [[{ content: `${type} · ${rader.length} avvik`, colSpan: 4 }], ['Avvik', 'Hvor', 'Detalj', 'Kontrollert']],
      body: rader.map((a) => [a.avvik, a.hvor ?? '', a.detalj ?? '', datoNo(a.dato)]),
      styles: { font: 'helvetica', fontSize: 9, cellPadding: 2, textColor: INK, lineColor: [216, 213, 207], lineWidth: 0.1, overflow: 'linebreak' },
      headStyles: { fillColor: [243, 241, 237], textColor: INK, fontStyle: 'bold' },
      columnStyles: { 0: { cellWidth: 62 }, 1: { cellWidth: 40 }, 3: { cellWidth: 22 } },
      didParseCell: (d) => { if (d.section === 'head' && d.row.index === 0) { d.cell.styles.fillColor = INK; d.cell.styles.textColor = [255, 255, 255] } },
    })
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6
  }

  const sider = doc.getNumberOfPages()
  for (let i = 1; i <= sider; i++) {
    doc.setPage(i)
    doc.setFontSize(8); doc.setTextColor(...STEEL)
    const h = doc.internal.pageSize.getHeight()
    doc.text(foresporsel ? 'Avvikene er registrert ved kontroll utført av Brannteknisk Service og Vedlikehold AS.' : 'Avvik registrert ved kontroll utført av BSV. Utbedrede avvik står til neste kontroll.', marg, h - 10)
    doc.text(`Side ${i} av ${sider}`, bredde - marg, h - 10, { align: 'right' })
  }

  const navn = (anlegg.navn ?? 'anlegg').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase()
  doc.save(`${foresporsel ? 'foresporsel-om-tilbud' : 'avviksliste'}-${navn || 'anlegg'}-${new Date().toISOString().slice(0, 10)}.pdf`)
}
