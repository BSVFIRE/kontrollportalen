/**
 * GET /api/kunde/anlegg/<id>/dokument?id=<dokument-id> – kortlivet lenke (5 min) til ett dokument.
 * Lenken går rett til FireCtrls lagring; filen sendes ikke gjennom portalen.
 */
import { fireCtrl, innloggetEpost, json } from '@/lib/kunde/server'
import { erUuid } from '@/lib/kunde/regler'

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const epost = await innloggetEpost()
  if (!epost) return json({ error: 'Ikke logget inn' }, 401)
  const { id } = await params
  const dokumentId = new URL(req.url).searchParams.get('id')
  if (!erUuid(id) || !erUuid(dokumentId)) return json({ tilgang: false })

  try {
    const r = await fireCtrl({ handling: 'dokument', epost, firectrl_anlegg_id: id, dokument_id: dokumentId })
    if (!r.tilgang || !r.url) return json({ tilgang: false })
    return json({ tilgang: true, url: r.url, filnavn: r.filnavn })
  } catch (e) {
    console.error('kunde/dokument:', e)
    return json({ error: 'Kunne ikke åpne dokumentet akkurat nå.' }, 502)
  }
}
