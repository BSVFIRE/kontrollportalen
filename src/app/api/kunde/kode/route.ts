/**
 * POST /api/kunde/kode { epost } – sender engangskode til e-posten.
 *
 * Svaret er alltid det samme («sjekk e-posten»), enten adressen står som kontaktperson i FireCtrl
 * eller ikke, så siden kan ikke brukes til å finne ut hvem som er kunde. Koden sendes bare til
 * adresser som er kontaktperson på minst ett anlegg; andre får ingen e-post fra oss.
 */
import { db, fireCtrl, fraSammeSide, hemmelighet, json, klientIp, sendKode } from '@/lib/kunde/server'
import {
  KODE_MINUTTER, kodeHash, lagKode, MAKS_KODER_PER_EPOST_TIME, MAKS_KODER_PER_IP_TIME, normaliserEpost,
} from '@/lib/kunde/regler'

const FOR_MANGE = 'For mange forsøk. Vent en stund før du ber om en ny kode.'

export async function POST(req: Request) {
  if (!(await fraSammeSide())) return json({ error: 'Ugyldig forespørsel' }, 403)
  const body = await req.json().catch(() => null)
  const epost = normaliserEpost(body?.epost)
  if (!epost) return json({ error: 'Skriv inn en gyldig e-postadresse.' }, 400)

  try {
    const sb = db()
    const ip = await klientIp()
    const timeSiden = new Date(Date.now() - 3600_000).toISOString()

    // Rydd gamle koder (eldre enn ett døgn)
    await sb.from('kunde_engangskoder').delete().lt('opprettet', new Date(Date.now() - 86400_000).toISOString())

    const [perEpost, perIp] = await Promise.all([
      sb.from('kunde_engangskoder').select('id', { count: 'exact', head: true }).eq('epost', epost).gte('opprettet', timeSiden),
      ip ? sb.from('kunde_engangskoder').select('id', { count: 'exact', head: true }).eq('ip', ip).gte('opprettet', timeSiden) : null,
    ])
    if (perEpost.error) throw perEpost.error
    if ((perEpost.count ?? 0) >= MAKS_KODER_PER_EPOST_TIME || (perIp?.count ?? 0) >= MAKS_KODER_PER_IP_TIME) {
      return json({ error: FOR_MANGE }, 429)
    }

    const kode = lagKode()
    const { error } = await sb.from('kunde_engangskoder').insert({
      epost, kode_hash: kodeHash(hemmelighet(), epost, kode), ip,
      utloper: new Date(Date.now() + KODE_MINUTTER * 60_000).toISOString(),
    })
    if (error) throw error

    // Bare kontaktpersoner får e-post. Raden over lagres uansett, så tellingen stopper gjetting også her.
    const { anlegg } = await fireCtrl({ handling: 'mine-anlegg', epost })
    if (Array.isArray(anlegg) && anlegg.length > 0) await sendKode(epost, kode)

    return json({ ok: true, minutter: KODE_MINUTTER })
  } catch (e) {
    console.error('kunde/kode:', e)
    return json({ error: 'Kunne ikke sende koden akkurat nå. Prøv igjen om litt, eller ring BSV på 900 46 600.' }, 500)
  }
}
