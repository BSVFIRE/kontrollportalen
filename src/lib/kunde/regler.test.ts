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
