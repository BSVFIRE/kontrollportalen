/**
 * POST /api/kunde/anlegg/<FireCtrl-anlegg-id>/tilbud – kunden ber om tilbud på utbedring av valgte avvik.
 *
 * FireCtrl sjekker tilgangen, at avvikene er åpne på anlegget og grensen per døgn, og lagrer forespørselen
 * (avvik_foresporsler). Portalen sender så e-posten til tilbud@bsvfire.no (svar-til = kunden) og en kvittering
 * til kunden, og bekrefter til FireCtrl at e-posten er sendt.
 */
import { fireCtrl, fraSammeSide, innloggetEpost, json, sendEpost, type KundeAnlegg } from '@/lib/kunde/server'
import { erUuid, kvitteringEpost, tilbudEpost, validerTilbud, type Tilbudsinnhold } from '@/lib/kunde/regler'

const TIL = process.env.TILBUD_EPOST || 'tilbud@bsvfire.no'

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await fraSammeSide())) return json({ error: 'Ugyldig forespørsel' }, 403)
  const epost = await innloggetEpost()
  if (!epost) return json({ error: 'Du er logget ut. Logg inn på nytt.' }, 401)
  const { id } = await params
  if (!erUuid(id)) return json({ error: 'Ukjent anlegg' }, 404)

  const v = validerTilbud(await req.json().catch(() => null))
  if (!v.ok) return json({ error: v.melding }, 400)

  let svar
  try {
    svar = await fireCtrl({ handling: 'tilbud', epost, firectrl_anlegg_id: id, avvik: v.avvik, fritekst: v.fritekst, navn: v.navn, telefon: v.telefon })
  } catch (e) {
    console.error('kunde/tilbud: FireCtrl', e)
    return json({ error: 'Kunne ikke sende forespørselen akkurat nå. Prøv igjen, eller ring oss.' }, 502)
  }
  if (!svar.tilgang) return json({ error: 'Du har ikke tilgang til dette anlegget.' }, 403)
  if (svar.feil || !svar.foresporsel_id) return json({ error: svar.feil ?? 'Kunne ikke sende forespørselen.' }, 409)

  const innhold: Tilbudsinnhold = {
    anlegg: svar.anlegg as KundeAnlegg, avvik: svar.avvik ?? [], epost, navn: v.navn, telefon: v.telefon, fritekst: v.fritekst,
  }
  try {
    const m = tilbudEpost(innhold)
    await sendEpost({ til: TIL, emne: m.emne, html: m.html, svarTil: epost })
  } catch (e) {
    // Forespørselen er lagret i FireCtrl og vises på anlegget der, så BSV ser den uansett
    console.error('kunde/tilbud: e-post til BSV feilet', e)
    return json({ ok: true, epost: false })
  }
  try {
    await fireCtrl({ handling: 'tilbud-sendt', epost, firectrl_anlegg_id: id, foresporsel_id: svar.foresporsel_id })
  } catch (e) { console.error('kunde/tilbud: bekreftelse til FireCtrl feilet', e) }
  try {
    const k = kvitteringEpost(innhold)
    await sendEpost({ til: epost, emne: k.emne, html: k.html })
  } catch (e) { console.error('kunde/tilbud: kvittering feilet', e) }

  return json({ ok: true, epost: true })
}
