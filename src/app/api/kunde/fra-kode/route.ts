/**
 * GET /api/kunde/fra-kode?kode=XXXXXXXX – hvilket FireCtrl-anlegg en QR-/anleggskode hører til.
 * Brukes når kunden kommer fra anleggssiden. Krever innlogging; tilgangen sjekkes av FireCtrl etterpå.
 */
import { db, innloggetEpost, json } from '@/lib/kunde/server'

export async function GET(req: Request) {
  const epost = await innloggetEpost()
  if (!epost) return json({ error: 'Ikke logget inn' }, 401)
  const kode = (new URL(req.url).searchParams.get('kode') ?? '').trim().toUpperCase()
  if (!/^[A-Z0-9]{4,16}$/.test(kode)) return json({ firectrl_anlegg_id: null })

  const sb = db()
  const { data: direkte } = await sb.from('koder').select('firectrl_anlegg_id, anlegg_id').eq('kode', kode).maybeSingle()
  let firectrlId: string | null = direkte?.firectrl_anlegg_id ?? null

  // Gammel unik_kode på anlegget: finn en annen kode på samme portal-anlegg som er koblet til FireCtrl
  if (!firectrlId) {
    const anleggId = direkte?.anlegg_id
      ?? (await sb.from('anlegg').select('id').eq('unik_kode', kode).maybeSingle()).data?.id
    if (anleggId) {
      const { data } = await sb.from('koder').select('firectrl_anlegg_id').eq('anlegg_id', anleggId)
        .not('firectrl_anlegg_id', 'is', null).limit(1).maybeSingle()
      firectrlId = data?.firectrl_anlegg_id ?? null
    }
  }
  return json({ firectrl_anlegg_id: firectrlId })
}
