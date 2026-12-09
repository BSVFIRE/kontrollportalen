/** POST /api/kunde/logg-ut – sletter innloggings-cookien på denne enheten. */
import { fraSammeSide, json, slettSesjon } from '@/lib/kunde/server'

export async function POST() {
  if (!(await fraSammeSide())) return json({ error: 'Ugyldig forespørsel' }, 403)
  await slettSesjon()
  return json({ ok: true })
}
