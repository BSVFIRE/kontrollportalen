import type { Metadata } from 'next'
import Link from 'next/link'
import PortalShell, { BSV } from '../components/PortalShell'

// Personvernerklæring for Kontrollportalen (09.12.2026). Samme behandlingsansvarlig og samme 12 måneders logg som
// bsvfire.no/personvern og FireCtrl (kundeportal_logg). Bør leses gjennom av eier før publisering.

export const metadata: Metadata = {
  title: 'Personvern',
  description: 'Hvordan BSV behandler personopplysninger i Kontrollportalen: loggboken, innlogging for kontaktpersoner, tilbud og bestillinger, og logg over visninger.',
}

const OPPDATERT = '11.12.2026'

function Avsnitt({ tittel, children }: { tittel: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-3">
      <h2 className="text-2xl tracking-tight">{tittel}</h2>
      {children}
    </section>
  )
}

function Liste({ punkter }: { punkter: React.ReactNode[] }) {
  return (
    <ul className="grid gap-2">
      {punkter.map((p, i) => (
        <li key={i} className="relative pl-5 before:absolute before:left-0 before:top-[.72em] before:h-[2px] before:w-[.55rem] before:bg-signal">
          {p}
        </li>
      ))}
    </ul>
  )
}

export default function PersonvernPage() {
  return (
    <PortalShell narrow>
      <article className="grid gap-8 py-4 text-[#2c2f32] sm:py-10">
        <header className="grid gap-4">
          <p className="label kicker">Personvern</p>
          <h1 className="h1">Personvern i Kontrollportalen. <span className="sub">Kort og ærlig.</span></h1>
          <p className="lead">
            Her forklarer vi hvilke opplysninger portalen lagrer, hva de brukes til, og hvilke rettigheter du har.
          </p>
        </header>

        <Avsnitt tittel="Behandlingsansvarlig">
          <p>
            {BSV.name}, org.nr. 921 044 879, Sælenveien 44, 5151 Straumsgrend. Spørsmål om personvern sendes til{' '}
            <a className="link-u font-semibold text-ink" href={`mailto:${BSV.email}`}>{BSV.email}</a>.
          </p>
        </Avsnitt>

        <Avsnitt tittel="Loggboken">
          <p>
            Når du registrerer en hendelse, lagres det du skriver inn: type hendelse, tidspunkt, årsak, kommentar og navnet
            du oppgir under «registrert av». Hendelsen blir en del av anleggets loggbok og kan leses av alle som har koden
            til anlegget. Skriv derfor ikke inn mer om deg selv eller andre enn det loggen trenger.
          </p>
          <p>
            Loggboken lagres så lenge virksomheten har serviceavtale med BSV. Avsluttes avtalen, avtaler vi med kunden hva som
            skjer med loggen, for eksempel at den eksporteres og overleveres før den slettes.
          </p>
        </Avsnitt>

        <Avsnitt tittel="Innlogging for kontaktpersoner">
          <p>
            Kontaktpersoner på et anlegg kan logge inn med e-post for å se rapporter, detektorlister og avvik. Det er BSV som
            har registrert deg som kontaktperson i fagsystemet vårt (FireCtrl), som en del av avtalen med virksomheten du
            representerer.
          </p>
          <Liste
            punkter={[
              <>
                <strong>E-postadresse:</strong> brukes til å sende deg en engangskode og til å finne anleggene der du står som
                kontaktperson. Koden lagres ikke i klartekst, bare som en kontrollsum (hash), og slettes etter ett døgn, sammen med IP-adressen
                forespørselen kom fra. IP-adressen brukes bare til å stoppe misbruk, for eksempel gjentatte forsøk på å gjette koder.
              </>,
              <>
                <strong>Innloggingen huskes i 90 dager</strong> fra du sist var innom, med en informasjonskapsel (se under).
                Logger du ut, slettes den fra enheten.
              </>,
              <>
                <strong>Logg over bruk:</strong> hver gang du åpner et anlegg, ser avvik, henter dokumentlisten eller åpner
                et dokument, lagrer vi e-postadressen din, anlegget, hva du gjorde og tidspunktet. Loggen viser hvem som har
                hentet hvilke dokumenter, og slettes etter 12 måneder.
              </>,
            ]}
          />
          <p>
            Rettslig grunnlag er vår berettigede interesse i å gi kundene sikker tilgang til egen dokumentasjon, og i å vite
            hvem som har hentet den (personvernforordningen art. 6 nr. 1 f).
          </p>
        </Avsnitt>

        <Avsnitt tittel="Tilbud og bestillinger">
          <p>
            Som kontaktperson kan du be BSV om tilbud på utbedring av avvik, eller akseptere en pris BSV har gitt. Da lagrer vi:
          </p>
          <Liste
            punkter={[
              <>
                <strong>Hva du sender:</strong> e-postadressen du er logget inn med, navn og telefon hvis du fyller dem ut,
                meldingen din, avvikene det gjelder og tidspunktet. Ved aksept lagrer vi også prisen og vilkårene du godtok.
              </>,
              <>
                <strong>Hvem som får det:</strong> forespørselen eller aksepten sendes på e-post til tilbud@bsvfire.no, og du
                får en kopi. Den vises også på anlegget i FireCtrl. Våre administratorer får et kort varsel uten navn,
                e-post eller telefon.
              </>,
              <>
                <strong>Hvor lenge:</strong> forespørsler og aksepter slettes fra portalens lager etter 12 måneder.
              </>,
              <>
                <strong>Aksept er en bestilling.</strong> Da blir det en ordre i FireCtrl med pris, avvik, navnet ditt og
                kontaktinformasjonen. Ordren og fakturaen oppbevares som en del av oppdraget og regnskapet vårt, så lenge
                regnskapsreglene krever.
              </>,
            ]}
          />
          <p>
            Rettslig grunnlag er at du ber om et tilbud eller inngår en avtale for virksomheten du representerer, og vår
            berettigede interesse i å svare og følge opp (personvernforordningen art. 6 nr. 1 b og f).
          </p>
          <p>
            Velger du å laste ned avvikene som PDF for å spørre andre, lages filen i nettleseren din. Den sendes ikke til oss.
          </p>
        </Avsnitt>

        <Avsnitt tittel="Informasjonskapsler">
          <p>
            Portalen bruker ingen informasjonskapsler til statistikk eller markedsføring. Logger du inn som kontaktperson,
            lagres én nødvendig informasjonskapsel, <span className="font-mono text-[.9375rem]">kp_kunde</span>, som holder deg
            innlogget. Den inneholder e-postadressen din og en signatur, kan ikke leses av skript på siden, og varer i 90 dager
            fra siste bruk. Nødvendige informasjonskapsler krever ikke samtykke.
          </p>
        </Avsnitt>

        <Avsnitt tittel="Hvem som behandler opplysningene for oss">
          <p>Vi bruker leverandører som behandler opplysninger på våre vegne, med databehandleravtale:</p>
          <Liste
            punkter={[
              'Netlify: drift av Kontrollportalen',
              'Supabase: database og fillagring for portalen og FireCtrl, med servere i Stockholm (EU)',
              'Microsoft (Microsoft 365): utsending av engangskoder, tilbudsforespørsler og bekreftelser fra noreply@bsvfire.no, og postboksen tilbud@bsvfire.no',
            ]}
          />
          <p>Opplysninger overføres ikke til land utenfor EØS uten at det finnes et gyldig overføringsgrunnlag.</p>
        </Avsnitt>

        <Avsnitt tittel="Dine rettigheter">
          <p>
            Du kan be om innsyn i opplysningene vi har om deg, og om å få dem rettet eller slettet. Du kan også protestere mot
            behandlingen. Står du som kontaktperson og ikke lenger skal ha tilgang, sier du fra, så fjerner vi deg. Da stopper
            tilgangen med en gang. Kontakt oss på{' '}
            <a className="link-u font-semibold text-ink" href={`mailto:${BSV.email}`}>{BSV.email}</a> eller{' '}
            <a className="link-u font-semibold text-ink" href={`tel:${BSV.phoneE164}`}>{BSV.phone}</a>, så svarer vi innen 30 dager.
          </p>
          <p>
            Mener du at vi behandler opplysningene dine i strid med regelverket, kan du klage til{' '}
            <a className="link-u font-semibold text-ink" href="https://www.datatilsynet.no" target="_blank" rel="noopener noreferrer">
              Datatilsynet ↗<span className="sr-only"> (åpnes i ny fane)</span>
            </a>.
          </p>
        </Avsnitt>

        <p className="label text-steel">Sist oppdatert {OPPDATERT}</p>
        <p><Link href="/" className="link-u">← Til forsiden</Link></p>
      </article>
    </PortalShell>
  )
}
