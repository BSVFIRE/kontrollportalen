/** POST /api/kunde/logg-inn { epost, kode } – sjekker engangskoden og setter innloggings-cookien (90 dager). */
import { db, fraSammeSide, hemmelighet, json, settSesjon } from '@/lib/kunde/server'
import { kodeHash, normaliserEpost, normaliserKode } from '@/lib/kunde/regler'

export async function POST(req: Request) {
  if (!(await fraSammeSide())) return json({ error: 'Ugyldig forespørsel' }, 403)
  const body = await req.json().catch(() => null)
  const epost = normaliserEpost(body?.epost)
  const kode = normaliserKode(body?.kode)
  if (!epost || !kode) return json({ error: 'Koden har 6 sifre.' }, 400)

  try {
    const { data: ok, error } = await db().rpc('kunde_bruk_kode', { p_epost: epost, p_kode_hash: kodeHash(hemmelighet(), epost, kode) })
    if (error) throw error
    if (ok !== true) {
      return json({ error: 'Koden stemmer ikke eller er utløpt. Etter 5 feil må du be om en ny kode.' }, 400)
    }
    await settSesjon(epost)
    return json({ ok: true, epost })
  } catch (e) {
    console.error('kunde/logg-inn:', e)
    return json({ error: 'Innloggingen feilet. Prøv igjen om litt.' }, 500)
  }
}
