import Link from 'next/link'
import PortalShell, { BSV } from './components/PortalShell'

// Only features that exist in the portal today (QR access, event log, PDF export, documents per anlegg).
const steps = [
  { n: '01', t: 'Skann QR-koden', d: 'Etiketten sitter på brannalarmsentralen. Mobilkameraet åpner riktig anlegg direkte, uten app og uten innlogging.' },
  { n: '02', t: 'Registrer hendelsen', d: 'Alarm, forvarsel, feil, utkobling eller egenkontroll. Dato og klokkeslett fylles inn automatisk.' },
  { n: '03', t: 'Se loggen', d: 'Hele historikken for anlegget på ett sted, med filter på år og type, og eksport til PDF.' },
]

const features = [
  { t: 'Alltid på anlegget', d: 'Loggboken følger anlegget, ikke en perm på et kontor. Alle med tilgang til sentralen kan føre den.' },
  { t: 'Komplett historikk', d: 'Hver hendelse lagres med tidspunkt, type, årsak og hvem som registrerte den.' },
  { t: 'Dokumentasjon samlet', d: 'Brukermanualer og dokumenter for anlegget ligger klare på anleggssiden.' },
  { t: 'Klar til kontroll', d: 'Loggen kan eksporteres til PDF og legges fram ved kontroll, tilsyn eller for forsikringsselskapet.' },
]

export default function Home() {
  return (
    <PortalShell>
      {/* Hero */}
      <section className="grid gap-10 pb-12 sm:pb-16 lg:grid-cols-12 lg:items-end">
        <div className="grid gap-6 lg:col-span-7">
          <p className="label kicker">Kontrollportal fra BSV</p>
          <h1 className="h1">
            Loggboken for brannalarmen. <span className="sub">Alltid på anlegget.</span>
          </h1>
          <p className="lead max-w-[38rem]">
            Skann QR-koden på sentralen for å registrere alarmer, feil og utkoblinger, se hele loggen og finne
            dokumentasjonen for anlegget.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/login?skann=1" className="btn btn-signal">
              Skann QR-kode <span className="arrow" aria-hidden="true">→</span>
            </Link>
            <Link href="/login" className="btn btn-line">Skriv inn kode</Link>
          </div>
        </div>

        <aside className="panel panel-top grid gap-4 p-6 lg:col-span-4 lg:col-start-9">
          <p className="label text-steel">For eiere og styrer</p>
          <p>Hva må eier av et bygg med brannalarm sørge for? Egenkontroll, årlig kontroll og kontrolljournal, kort forklart.</p>
          <Link href="/krav" className="link-u font-semibold">Les om eiers plikter →</Link>
          <p className="border-t border-line pt-4">Kontaktperson hos oss? Se rapporter og avvik for anleggene dine.</p>
          <Link href="/kunde" className="link-u font-semibold">Logg inn med e-post →</Link>
        </aside>
      </section>

      {/* How it works */}
      <section className="border-t border-ink py-12 sm:py-16" aria-labelledby="slik-h">
        <p className="label text-steel"><span className="text-signal-ink">01</span> — Slik fungerer det</p>
        <h2 id="slik-h" className="h2 mt-4">Tre steg. <span className="sub">Under ett minutt.</span></h2>
        <ol className="mt-8 grid gap-0 sm:grid-cols-3 sm:gap-6">
          {steps.map((s) => (
            <li key={s.n} className="grid content-start gap-2 border-b border-line py-5 sm:border-b-0 sm:border-t sm:border-ink sm:pt-5">
              <span className="label text-signal-ink">{s.n}</span>
              <h3 className="text-xl">{s.t}</h3>
              <p className="muted text-[.9375rem]">{s.d}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Features */}
      <section className="border-t border-ink py-12 sm:py-16" aria-labelledby="hvorfor-h">
        <p className="label text-steel"><span className="text-signal-ink">02</span> — Hvorfor digital loggbok</p>
        <h2 id="hvorfor-h" className="h2 mt-4">Mindre leting. <span className="sub">Mer kontroll.</span></h2>
        <dl className="mt-8 grid gap-x-6 sm:grid-cols-2">
          {features.map((f) => (
            <div key={f.t} className="grid gap-1 border-b border-line py-5">
              <dt className="flex items-center gap-3 text-lg font-semibold">
                <span className="h-2 w-2 flex-none bg-signal" aria-hidden="true" />
                {f.t}
              </dt>
              <dd className="muted pl-5 text-[.9375rem]">{f.d}</dd>
            </div>
          ))}
        </dl>
        <p className="muted mt-6 text-[.9375rem]">
          Loggbok for brannalarm i dag. Sprinkler, røykluker, slukkeutstyr og flere loggbøker er under utvikling.
        </p>
      </section>

      {/* CTA */}
      <section className="bg-ink px-6 py-10 text-paper sm:px-10 sm:py-14" aria-labelledby="cta-h">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <h2 id="cta-h" className="h2 lg:col-span-7">
            Vil du ha digital loggbok på ditt anlegg? <span className="text-mist">Snakk med BSV.</span>
          </h2>
          <div className="flex flex-wrap gap-3 lg:col-span-5 lg:justify-end">
            <a href={BSV.contactUrl} className="btn btn-signal" target="_blank" rel="noopener noreferrer">
              Kontakt BSV <span className="arrow" aria-hidden="true">→</span>
            </a>
            <a href={`tel:${BSV.phoneE164}`} className="btn btn-line text-paper">Ring {BSV.phone}</a>
          </div>
        </div>
      </section>

      <p className="mt-8 text-right">
        <Link href="/admin" className="label text-steel hover:text-ink">Admin for BSV →</Link>
      </p>
    </PortalShell>
  )
}
