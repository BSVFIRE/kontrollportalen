/**
 * Visning av avvik og priser. Ingen Node-avhengigheter, så filen kan brukes både i nettleseren og på serveren.
 */

/**
 * Pris fra BSV (eks. mva), lagt inn i FireCtrl. Det er et tilbud kunden kan akseptere (eier 11.12.2026).
 * antall > 1 = fastpris for flere avvik. pakke = prisens id. akseptert = tidspunkt kunden aksepterte.
 */
export type AvvikPris = { belop: number; beskrivelse: string | null; gyldig_til: string; antall: number; pakke: string; akseptert: string | null }
/** lukket = ikke lenger blant de åpne avvikene, men med i en akseptert bestilling som ikke er avsluttet ennå */
export type TilbudAvvik = { key: string; kontrolltype: string; avvik: string; hvor: string | null; detalj: string | null; dato: string | null; pris: AvvikPris | null; lukket?: boolean }
/** Vilkår for aksept, slik FireCtrl sender dem (kilden er FireCtrl, så teksten som vises er teksten som lagres). */
export type Vilkar = { versjon: string; punkter: string[]; fullmakt: string }
export type TilbudAnlegg = { navn: string | null; adresse: string | null; postnummer: string | null; poststed: string | null }

export const kr = (n: number) =>
  `${new Intl.NumberFormat('nb-NO', { maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n).replace(/\s/g, ' ')} kr`

/** «2 400 kr eks. mva» eller «Fastpris 12 500 kr eks. mva for 4 avvik». */
export function prisTekst(p: AvvikPris): string {
  return p.antall > 1 ? `Fastpris ${kr(p.belop)} eks. mva for ${p.antall} avvik` : `${kr(p.belop)} eks. mva`
}

export const datoNo = (d: string | null) => (d ? new Intl.DateTimeFormat('nb-NO', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(d)) : '')
