/**
 * POST /api/kunde/anlegg/<FireCtrl-anlegg-id>/aksepter – kunden aksepterer BSVs pris på ett eller flere avvik.
 *
 * Prisen er et tilbud lagt inn i FireCtrl (eier 11.12.2026). FireCtrl sjekker tilgang, at prisen gjelder anlegget,
 * ikke er utløpt eller akseptert før, og at avvikene fortsatt er åpne; så markeres den akseptert. Portalen sender
 * aksepten til tilbud@bsvfire.no (svar-til = kunden) og en bekreftelse til kunden.
 *
 * Aksept er en bestilling (eier 11.12.2026): kunden har krysset av for vilkårene og fullmakten. FireCtrl avviser
 * aksepten hvis vilkårsversjonen er endret, lagrer vilkårsteksten og oppretter en ordre. Teksten står i begge e-postene.
 */
import { fireCtrl, fraSammeSide, innloggetEpost, json, sendEpost, type KundeAnlegg } from '@/lib/kunde/server'
import { akseptEpost, akseptKvittering, erUuid, validerAksept, type Tilbudsinnhold } from '@/lib/kunde/regler'

const TIL = process.env.TILBUD_EPOST || 'tilbud@bsvfire.no'

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await fraSammeSide())) return json({ error: 'Ugyldig forespørsel' }, 403)
  const epost = await innloggetEpost()
  if (!epost) return json({ error: 'Du er logget ut. Logg inn på nytt.' }, 401)
  const { id } = await params
  if (!erUuid(id)) return json({ error: 'Ukjent anlegg' }, 404)

  const v = validerAksept(await req.json().catch(() => null))
  if (!v.ok) return json({ error: v.melding }, 400)

  let svar
  try {
    svar = await fireCtrl({ handling: 'aksepter', epost, firectrl_anlegg_id: id, pris_id: v.pris_id, vilkar_godtatt: true, vilkar_versjon: v.vilkar_versjon, fritekst: v.fritekst, navn: v.navn, telefon: v.telefon })
  } catch (e) {
    console.error('kunde/aksepter: FireCtrl', e)
    return json({ error: 'Kunne ikke registrere aksepten akkurat nå. Prøv igjen, eller ring oss.' }, 502)
  }
  if (!svar.tilgang) return json({ error: 'Du har ikke tilgang til dette anlegget.' }, 403)
  if (svar.feil || !svar.foresporsel_id) return json({ error: svar.feil ?? 'Kunne ikke registrere aksepten.' }, 409)

  const innhold: Tilbudsinnhold = {
    anlegg: svar.anlegg as KundeAnlegg, avvik: svar.avvik ?? [], epost, navn: v.navn, telefon: v.telefon, fritekst: v.fritekst,
    vilkar: typeof svar.vilkar === 'string' ? svar.vilkar : null,
  }
  // Aksepten er registrert i FireCtrl (og vises på anlegget der) selv om e-posten skulle feile
  let sendt = true
  try {
    const m = akseptEpost(innhold)
    await sendEpost({ til: TIL, emne: m.emne, html: m.html, svarTil: epost })
    await fireCtrl({ handling: 'tilbud-sendt', epost, firectrl_anlegg_id: id, foresporsel_id: svar.foresporsel_id }).catch((e) => console.error('kunde/aksepter: bekreftelse til FireCtrl feilet', e))
  } catch (e) {
    console.error('kunde/aksepter: e-post til BSV feilet', e)
    sendt = false
  }
  try {
    const k = akseptKvittering(innhold)
    await sendEpost({ til: epost, emne: k.emne, html: k.html })
  } catch (e) { console.error('kunde/aksepter: bekreftelse til kunden feilet', e) }

  return json({ ok: true, epost: sendt, akseptert: svar.avvik?.[0]?.pris?.akseptert ?? new Date().toISOString() })
}
