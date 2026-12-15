/**
 * GET /api/kunde/anlegg/<FireCtrl-anlegg-id> – anlegget, avvik og dokumenter.
 * FireCtrl sjekker tilgangen på hvert kall; ingen tilgang gir { tilgang: false }.
 */
import { fireCtrl, innloggetEpost, json } from '@/lib/kunde/server'
import { erUuid } from '@/lib/kunde/regler'

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const epost = await innloggetEpost()
  if (!epost) return json({ error: 'Ikke logget inn' }, 401)
  const { id } = await params
  if (!erUuid(id)) return json({ tilgang: false })

  try {
    const felles = { epost, firectrl_anlegg_id: id }
    const [t, a, d] = await Promise.all([
      fireCtrl({ handling: 'tilgang', ...felles }),
      fireCtrl({ handling: 'avvik', ...felles }),
      fireCtrl({ handling: 'dokumenter', ...felles }),
    ])
    if (!t.tilgang) return json({ tilgang: false })
    return json({ tilgang: true, anlegg: t.anlegg, avvik: a.avvik ?? [], vilkar: typeof a.vilkar === 'object' ? a.vilkar : null, dokumenter: d.dokumenter ?? [] })
  } catch (e) {
    console.error('kunde/anlegg/[id]:', e)
    return json({ error: 'Kunne ikke hente anlegget akkurat nå.' }, 502)
  }
}
