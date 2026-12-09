/** GET /api/kunde/anlegg – anleggene der den innloggede e-posten er kontaktperson i FireCtrl. */
import { fireCtrl, innloggetEpost, json } from '@/lib/kunde/server'

export async function GET() {
  const epost = await innloggetEpost()
  if (!epost) return json({ error: 'Ikke logget inn' }, 401)
  try {
    const { anlegg } = await fireCtrl({ handling: 'mine-anlegg', epost })
    return json({ anlegg: Array.isArray(anlegg) ? anlegg : [] })
  } catch (e) {
    console.error('kunde/anlegg:', e)
    return json({ error: 'Kunne ikke hente anleggene akkurat nå.' }, 502)
  }
}
