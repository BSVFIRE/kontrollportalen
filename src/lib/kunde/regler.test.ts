// Kjør: npm run test:kunde
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  boerFornyes, erUuid, kodeEpost, kodeHash, lagKode, lagSesjon, lesSesjon, normaliserEpost, normaliserKode, SESJON_DAGER,
} from './regler'

const H = 'test-hemmelighet-som-er-lang-nok-0123456789'
const NAA = 1_800_000_000

test('e-post normaliseres og ugyldige avvises', () => {
  assert.equal(normaliserEpost('  Ola.Nordmann@Firma.NO '), 'ola.nordmann@firma.no')
  assert.equal(normaliserEpost('ikke-epost'), null)
  assert.equal(normaliserEpost('a b@c.no'), null)
  assert.equal(normaliserEpost(42), null)
})

test('kode: bare 6 sifre, mellomrom tillatt', () => {
  assert.equal(normaliserKode('123 456'), '123456')
  assert.equal(normaliserKode('12345'), null)
  assert.equal(normaliserKode('12345a'), null)
  for (let i = 0; i < 50; i++) assert.match(lagKode(), /^\d{6}$/)
})

test('kodehash avhenger av e-post, kode og hemmelighet', () => {
  const a = kodeHash(H, 'a@b.no', '123456')
  assert.equal(a, kodeHash(H, 'a@b.no', '123456'))
  assert.notEqual(a, kodeHash(H, 'c@b.no', '123456'))
  assert.notEqual(a, kodeHash(H, 'a@b.no', '123457'))
  assert.notEqual(a, kodeHash(H + 'x', 'a@b.no', '123456'))
})

test('sesjon: gyldig, utløpt, endret og feil hemmelighet', () => {
  const s = lagSesjon(H, 'a@b.no', NAA)
  assert.equal(lesSesjon(H, s, NAA + 10)?.e, 'a@b.no')
  assert.equal(lesSesjon(H, s, NAA + SESJON_DAGER * 86400), null, 'utløpt')
  assert.equal(lesSesjon(H + 'x', s, NAA), null, 'feil hemmelighet')

  // Bytte e-post i innholdet uten ny signatur skal ikke virke
  const [, sig] = s.split('.')
  const falsk = Buffer.from(JSON.stringify({ e: 'sjef@b.no', iat: NAA, exp: NAA + 999 })).toString('base64url')
  assert.equal(lesSesjon(H, `${falsk}.${sig}`, NAA), null)
  assert.equal(lesSesjon(H, undefined, NAA), null)
  assert.equal(lesSesjon(H, 'tull', NAA), null)
  assert.equal(lesSesjon(H, `${s}.ekstra`, NAA), null)
})

test('sesjon fornyes etter ett døgn (90 dager fra siste bruk)', () => {
  const s = lesSesjon(H, lagSesjon(H, 'a@b.no', NAA), NAA)!
  assert.equal(boerFornyes(s, NAA + 3600), false)
  assert.equal(boerFornyes(s, NAA + 2 * 86400), true)
})

test('id-er må være UUID', () => {
  assert.equal(erUuid('47ae0c15-94e9-4ad4-b38e-b6e990482096'), true)
  assert.equal(erUuid('../../etc'), false)
})

test('e-posten viser koden og har ingen lenker', () => {
  const m = kodeEpost('123456')
  assert.match(m.emne, /123 456/)
  assert.match(m.html, /123 456/)
  assert.doesNotMatch(m.html, /href=/)
})

import { akseptEpost, akseptKvittering, kr, kvitteringEpost, tilbudEpost, validerAksept, validerTilbud, type TilbudAvvik } from './regler'

const N1 = 'nodlys:aaaaaaaa-0000-0000-0000-000000000001'
const N2 = 'nodlys:aaaaaaaa-0000-0000-0000-000000000002'
const N3 = 'fg790:aaaaaaaa-0000-0000-0000-000000000003'

test('validerTilbud', () => {
  assert.deepEqual(validerTilbud({ avvik: [N1, N1], fritekst: ' Haster ', telefon: '+47 900 46 600' }),
    { ok: true, avvik: [N1], fritekst: 'Haster', navn: null, telefon: '+47 900 46 600' })
  assert.equal(validerTilbud({ avvik: [] }).ok, false)
  assert.equal(validerTilbud({ avvik: ['<script>'] }).ok, false)
  assert.equal(validerTilbud({ avvik: [N1], telefon: 'ring meg' }).ok, false)
  assert.equal(validerTilbud({ avvik: [N1], fritekst: 'x'.repeat(4001) }).ok, false)
  assert.equal(validerTilbud(null).ok, false)
})

test('validerAksept krever bekreftelse', () => {
  const P = '9F2B8C1E-5D4A-4E6F-9A1B-2C3D4E5F6A7B'
  const V = '2026-12-11'
  assert.deepEqual(validerAksept({ pris_id: P, bekreftet: true, vilkar_versjon: V, navn: 'Kari' }), { ok: true, pris_id: P.toLowerCase(), vilkar_versjon: V, fritekst: null, navn: 'Kari', telefon: null })
  assert.equal(validerAksept({ pris_id: P, vilkar_versjon: V }).ok, false)
  assert.equal(validerAksept({ pris_id: 'x', bekreftet: true, vilkar_versjon: V }).ok, false)
  // Uten vilkårsversjon (vilkårene ble ikke vist) avvises aksepten
  assert.equal(validerAksept({ pris_id: P, bekreftet: true }).ok, false)
})

const pakke = { belop: 12500, beskrivelse: 'Bytte 2 armaturer', gyldig_til: '2027-03-11', antall: 2, pakke: 'p1', akseptert: null }
const avvik: TilbudAvvik[] = [
  { key: N1, kontrolltype: 'Nødlys', avvik: 'Defekt', hvor: '1. etg', detalj: null, dato: null, pris: pakke },
  { key: N2, kontrolltype: 'Nødlys', avvik: 'Defekt', hvor: '2. etg', detalj: null, dato: null, pris: pakke },
  { key: N3, kontrolltype: 'Brannalarm', avvik: 'Merking <b>', hvor: null, detalj: null, dato: null, pris: null },
]
const anlegg = { navn: 'Test & Co', adresse: 'Gata 1', postnummer: '5000', poststed: 'Bergen' }

test('tilbudsforespørsel: escapet og UTEN BSVs priser', () => {
  const t = { anlegg, avvik, epost: 'k@x.no', navn: 'Kari', telefon: null, fritekst: '<img src=x>' }
  const m = tilbudEpost(t)
  assert.match(m.emne, /Test & Co \(3 avvik\)/)
  assert.match(m.html, /Test &amp; Co/)
  assert.doesNotMatch(m.html, /<img src=x>|Merking <b>/)
  assert.doesNotMatch(m.html + m.tekst, /12 500|kr eks/)
  const k = kvitteringEpost(t)
  assert.doesNotMatch(k.html, /12 500/)
  assert.match(k.html, /disse 3 avvikene/)
  assert.equal(kr(12500), '12 500 kr')
})

test('aksept: pris og beskrivelse med, til BSV og kunde', () => {
  const t = { anlegg, avvik: avvik.slice(0, 2), epost: 'k@x.no', navn: null, telefon: '900 00 000', fritekst: null }
  const m = akseptEpost(t)
  assert.match(m.emne, /Tilbud akseptert: Test & Co \(12 500 kr eks\. mva\)/)
  assert.match(m.html, /Bytte 2 armaturer/)
  const k = akseptKvittering(t)
  assert.match(k.html, /akseptert BSVs pris på <strong>12 500 kr eks\. mva<\/strong>/)
  assert.match(k.tekst, /Vi tar kontakt/)
  assert.doesNotMatch(k.html, /Vilkår/)
})

test('aksept: vilkårene kunden godtok står i begge e-postene, escapet', () => {
  const vilkar = 'Vilkår (versjon 2026-12-11):\n• Betaling 20 dager netto.\nJeg aksepterer tilbudet og bekrefter at jeg har fullmakt til å bestille på vegne av Test & Co.'
  const t = { anlegg, avvik: avvik.slice(0, 2), epost: 'k@x.no', navn: null, telefon: null, fritekst: null, vilkar }
  for (const e of [akseptEpost(t), akseptKvittering(t)]) {
    assert.match(e.html, /Betaling 20 dager netto/)
    assert.match(e.html, /på vegne av Test &amp; Co\./)
    assert.match(e.tekst, /fullmakt til å bestille/)
  }
})
