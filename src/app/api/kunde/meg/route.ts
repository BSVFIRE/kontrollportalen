/** GET /api/kunde/meg – hvem er logget inn (fornyer cookien ved bruk). */
import { innloggetEpost, json } from '@/lib/kunde/server'

export async function GET() {
  const epost = await innloggetEpost()
  return epost ? json({ epost }) : json({ epost: null }, 401)
}
