import type { Metadata } from 'next'
import Link from 'next/link'
import PortalShell, { BSV } from '../components/PortalShell'

// Owner duties summarised IN OUR OWN WORDS (29.11.2026). The previous page reproduced NS 3960:2019 ch. 8.5 and 9
// almost verbatim – standards are copyrighted by Standard Norge, so we summarise and refer instead.
// Wording aligned with the verified FAQ on bsvfire.no (BSV-Website-2.0/src/data/faq.ts, docs/FAQ_AUDIT.md).

export const metadata: Metadata = {
  title: 'Eiers plikter',
  description: 'Hva eier av et bygg med brannalarmanlegg må sørge for: egenkontroll, årlig kontroll, kontrolljournal, utkoblinger og dokumentasjon. Kort forklart.',
}

const duties = [
  {
    n: '01',
    t: 'Egenkontroll (ettersyn)',
    d: 'Eier sørger for jevnlig egenkontroll av anlegget, utført av personer som har fått opplæring. NS 3960 legger opp til månedlig ettersyn: prøve et utvalg alarmorganer, sjekke visning på sentral og paneler, og følge opp feil.',
  },
  {
    n: '02',
    t: 'Årlig kontroll',
    d: 'Anlegget skal kontrolleres av et kompetent foretak. NS 3960 og forsikringsselskapene (FG) legger normalt til grunn kontroll minst én gang i året, med skriftlig rapport over avvik og tiltak.',
  },
  {
    n: '03',
    t: 'Service og utbedring',
    d: 'Feil og avvik utbedres uten unødig opphold, av fagfolk. Utført arbeid dokumenteres.',
  },
  {
    n: '04',
    t: 'Kontrolljournal',
    d: 'Alt som skjer med anlegget føres i en journal: alarmer, feil, utkoblinger, egenkontroll, kontroller og utbedringer. Journalen skal være oppdatert og vise hvem som er ansvarlig.',
  },
]

export default function KravPage() {
  return (
    <PortalShell>
      <div className="grid gap-12">
        <header className="grid gap-5 lg:max-w-[48rem]">
          <p className="label kicker">Eiers plikter</p>
          <h1 className="h1">Hva eier må sørge for. <span className="sub">Kort forklart.</span></h1>
          <p className="lead">
            Eier av bygget har ansvaret for at brannalarmanlegget blir kontrollert og vedlikeholdt, slik at det virker
            når det trengs. Arbeidet kan settes bort til et servicefirma, men ansvaret ligger fortsatt hos eier.
          </p>
        </header>

        <section className="grid gap-4" aria-labelledby="ansvar-h">
          <div className="border-b border-ink pb-3">
            <h2 id="ansvar-h" className="text-xl">Hvem har ansvaret?</h2>
          </div>
          <div className="grid gap-4 text-[1.0625rem] lg:max-w-[48rem]">
            <p>
              Eier av bygget skal sørge for at sikkerhetsinnretningene, som brannalarmanlegget, blir kontrollert og
              vedlikeholdt. Omfang og hyppighet tilpasses anlegget og bygget. Eier bør utpeke en <strong>ansvarshavende</strong> som
              kjenner anlegget, alarmplanen og rutinene, og som følger opp vedlikeholdet.
            </p>
            <p className="muted">
              Brukere av bygget, som leietakere, har også plikter, blant annet å ikke sette anlegget ut av funksjon.
              Ansvarsfordelingen mellom eier og leietaker bør stå i leiekontrakten. I borettslag og sameier er det styret
              som ivaretar eiers ansvar for fellesanlegget.
            </p>
          </div>
        </section>

        <section className="grid gap-4" aria-labelledby="gjore-h">
          <div className="border-b border-ink pb-3">
            <h2 id="gjore-h" className="text-xl">Dette skal gjøres</h2>
          </div>
          <ol className="grid gap-x-6 sm:grid-cols-2">
            {duties.map((d) => (
              <li key={d.n} className="grid content-start gap-2 border-b border-line py-5">
                <span className="label text-signal-ink">{d.n}</span>
                <h3 className="text-lg">{d.t}</h3>
                <p className="muted text-[.9375rem]">{d.d}</p>
              </li>
            ))}
          </ol>
          <p className="note">
            <strong>Kontrollportalen er kontrolljournalen.</strong> Hendelser som registreres via QR-koden på sentralen,
            lagres med tidspunkt og hvem som registrerte dem, og kan eksporteres til PDF ved kontroll eller tilsyn.
          </p>
        </section>

        <section className="grid gap-4" aria-labelledby="utkobling-h">
          <div className="border-b border-ink pb-3">
            <h2 id="utkobling-h" className="text-xl">Når anlegget er koblet ut</h2>
          </div>
          <ul className="grid gap-3 lg:max-w-[48rem]">
            {[
              'Hold utkoblingen så kort som mulig. Mens detektorer er koblet ut, er området ikke overvåket.',
              'Sett inn ekstra tiltak så lenge utkoblingen varer, for eksempel brannvakt.',
              'Gi beskjed til dem som berøres, og til brannvesenet eller alarmmottaket hvis anlegget varsler dit. Gi beskjed igjen når anlegget er i drift.',
              'Før utkobling og innkobling i kontrolljournalen.',
            ].map((t) => (
              <li key={t} className="flex gap-3">
                <span className="mt-[.6em] h-[2px] w-3 flex-none bg-signal" aria-hidden="true" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="grid gap-4" aria-labelledby="dok-h">
          <div className="border-b border-ink pb-3">
            <h2 id="dok-h" className="text-xl">Dokumentasjon som bør finnes</h2>
          </div>
          <p className="lg:max-w-[48rem]">
            Til anlegget hører dokumentasjon som gjør det mulig å drifte, kontrollere og endre det på riktig måte. Typisk:
          </p>
          <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:max-w-[56rem]">
            {[
              'Tegninger av anlegget slik det er bygget',
              'Beskrivelse av alarmorganisering og styringer',
              'Brukermanual og driftsinstruks',
              'Programmeringsdata for sentralen',
              'Produktdatablader og godkjenninger',
              'Kontrollrapporter og kontrolljournal',
            ].map((t) => (
              <li key={t} className="flex gap-3 border-b border-line py-2">
                <span className="mt-[.6em] h-[2px] w-3 flex-none bg-signal" aria-hidden="true" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </section>

        <p className="text-[.875rem] text-steel lg:max-w-[48rem]">
          Kilder: forskrift om brannforebygging § 5 og NS 3960:2019 (kapittel 8 og 9). Dette er et kortfattet sammendrag
          med egne ord og erstatter ikke regelverket. Standarden kan kjøpes hos{' '}
          <a className="link-u" href="https://www.standard.no" target="_blank" rel="noopener noreferrer">Standard Norge</a>.
          Hva som gjelder for akkurat ditt bygg, står i brannkonseptet.
        </p>

        <section className="bg-ink px-6 py-10 text-paper sm:px-10" aria-labelledby="hjelp-h">
          <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
            <h2 id="hjelp-h" className="h2 lg:col-span-7">
              Vil du at noen tar seg av det? <span className="text-mist">BSV har serviceavtaler.</span>
            </h2>
            <div className="flex flex-wrap gap-3 lg:col-span-5 lg:justify-end">
              <a href={BSV.contactUrl} className="btn btn-signal" target="_blank" rel="noopener noreferrer">
                Kontakt BSV <span className="arrow" aria-hidden="true">→</span>
              </a>
              <Link href="/login" className="btn btn-line text-paper">Åpne anlegg</Link>
            </div>
          </div>
        </section>
      </div>
    </PortalShell>
  )
}
