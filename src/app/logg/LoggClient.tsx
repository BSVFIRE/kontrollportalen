"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import PortalShell from "../components/PortalShell";

type Hendelse = {
  id: string;
  tidspunkt: string | null;
  type: string;
  arsak: string | null;
  registrert_av: string | null;
  kommentar: string | null;
  feiltype?: string | null;
  enhet?: string | null;
  utkobling_tid?: number | null;
  utkobling_uendelig?: boolean | null;
  firma?: string | null;
  anleggs_type?: string | null;
};

const HENDELSE_TYPER = [
  { value: 'alle', label: 'Alle typer' },
  { value: 'brannalarm', label: 'Brannalarm' },
  { value: 'forvarsel', label: 'Forvarsel' },
  { value: 'feil', label: 'Feil' },
  { value: 'utkobling', label: 'Utkobling' },
  { value: 'egenkontroll', label: 'Egenkontroll' },
  { value: 'avvik', label: 'Avvik' },
  { value: 'kontroll', label: 'Kontroll' },
  { value: 'utbedringer', label: 'Utbedringer' },
];

export default function LoggClient() {
  const searchParams = useSearchParams();
  const anleggKode = searchParams.get("kode") || "";
  const [hendelser, setHendelser] = useState<Hendelse[]>([]);
  const [filteredHendelser, setFilteredHendelser] = useState<Hendelse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  
  // Filter states
  const [selectedYear, setSelectedYear] = useState<string>('alle');
  const [selectedType, setSelectedType] = useState<string>('alle');
  const [availableYears, setAvailableYears] = useState<string[]>([]);

  useEffect(() => {
    const fetchHendelser = async () => {
      setLoading(true);
      setError("");
      try {
        // 1) Foretrukket: databasefunksjonen hendelser_for_kode – gir bare loggen for denne koden.
        //    (Etter at databasen er låst kan ikke anonyme lese hendelser-tabellen direkte.)
        const viaKode = await supabase.rpc("hendelser_for_kode", { p_kode: anleggKode });
        if (!viaKode.error) {
          const anleggFinnes = await supabase.rpc("anlegg_for_kode", { p_kode: anleggKode }).select("id").maybeSingle();
          if (!anleggFinnes.data) {
            setError("Fant ikke anlegg for oppgitt kode.");
            return;
          }
          setHendelser((viaKode.data as Hendelse[]) || []);
          return;
        }
        // 2) Reserve til funksjonen er opprettet i databasen: gammel metode (direkte lesing)
        // Hent anlegg_id basert på kode
        const { data: anlegg, error: anleggError } = await supabase
          .rpc("anlegg_for_kode", { p_kode: anleggKode })
          .select("id")
          .maybeSingle();
        if (anleggError || !anlegg) {
          setError("Fant ikke anlegg for oppgitt kode.");
          setLoading(false);
          return;
        }
        // Hent hendelser for anlegg_id
        const { data, error: hendelserError } = await supabase
          .from("hendelser")
          .select("id, tidspunkt, type, arsak, registrert_av, kommentar, feiltype, enhet, utkobling_tid, utkobling_uendelig, firma, anleggs_type")
          .eq("anlegg_id", anlegg.id)
          .order("tidspunkt", { ascending: false });
        if (hendelserError) throw hendelserError;
        setHendelser(data || []);
      } catch {
        setError("Kunne ikke hente hendelser");
      } finally {
        setLoading(false);
      }
    };
    if (anleggKode) fetchHendelser();
  }, [anleggKode]);

  // Oppdater tilgjengelige år når hendelser endres
  useEffect(() => {
    const years = new Set<string>();
    hendelser.forEach(hendelse => {
      if (hendelse.tidspunkt) {
        const year = new Date(hendelse.tidspunkt).getFullYear().toString();
        years.add(year);
      }
    });
    const sortedYears = Array.from(years).sort((a, b) => parseInt(b) - parseInt(a));
    setAvailableYears(sortedYears);
  }, [hendelser]);

  // Filtrer hendelser basert på valgte filtre
  useEffect(() => {
    let filtered = hendelser;

    // Filtrer på år
    if (selectedYear !== 'alle') {
      filtered = filtered.filter(hendelse => {
        if (!hendelse.tidspunkt) return false;
        const year = new Date(hendelse.tidspunkt).getFullYear().toString();
        return year === selectedYear;
      });
    }

    // Filtrer på type
    if (selectedType !== 'alle') {
      filtered = filtered.filter(hendelse => hendelse.type === selectedType);
    }

    setFilteredHendelser(filtered);
  }, [hendelser, selectedYear, selectedType]);

  // PDF-eksport
  const eksportTilPDF = async () => {
    const jsPDFModule = await import('jspdf');
    const jsPDF = jsPDFModule.default;
    const autoTable = (await import('jspdf-autotable')).default;

    const doc = new jsPDF({ orientation: 'landscape' });
    doc.text('Hendelseslogg', 14, 16);
    const columns = [
      { header: 'Tidspunkt', dataKey: 'tidspunkt' },
      { header: 'Type', dataKey: 'type' },
      { header: 'Årsak', dataKey: 'arsak' },
      { header: 'Registrert av', dataKey: 'registrert_av' },
      { header: 'Kommentar', dataKey: 'kommentar' },
      { header: 'Feiltype', dataKey: 'feiltype' },
      { header: 'Enhet', dataKey: 'enhet' },
      { header: 'Utkobling tid', dataKey: 'utkobling_tid' },
      { header: 'Utkobling uendelig', dataKey: 'utkobling_uendelig' },
      { header: 'Firma', dataKey: 'firma' },
    ];
    const rows = filteredHendelser.map(h => ({
      tidspunkt: h.tidspunkt ? new Date(h.tidspunkt).toLocaleString() : '',
      type: h.type,
      arsak: h.arsak || '',
      registrert_av: h.registrert_av || '',
      kommentar: h.kommentar || '',
      feiltype: h.feiltype || '',
      enhet: h.enhet || '',
      utkobling_tid: h.utkobling_tid !== undefined && h.utkobling_tid !== null ? h.utkobling_tid + ' min' : '',
      utkobling_uendelig: h.utkobling_uendelig === true ? 'Ja' : h.utkobling_uendelig === false ? 'Nei' : '',
      firma: h.firma || '',
    }));
    autoTable(doc, {
      columns,
      body: rows,
      startY: 22,
      styles: { fontSize: 10 },
      columnStyles: {
        kommentar: { cellWidth: 60 },
      },
    });
    doc.save('hendelseslogg.pdf');
  };

  const typeLabel = (v: string) => HENDELSE_TYPER.find((t) => t.value === v)?.label ?? v;
  const fmt = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString('nb-NO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  const utkobling = (h: Hendelse) =>
    h.utkobling_uendelig === true ? 'Ubestemt tid' : h.utkobling_tid !== undefined && h.utkobling_tid !== null ? `${h.utkobling_tid} min` : '';
  const alarmish = (t: string) => t === 'brannalarm' || t === 'forvarsel';

  return (
    <PortalShell back={{ href: `/anlegg?kode=${anleggKode}`, label: 'Anlegget' }}>
      <div className="grid gap-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="grid gap-4">
            <p className="label kicker">Loggbok · Brannalarm</p>
            <h1 className="h1">Hendelseslogg.</h1>
          </div>
          <div className="flex flex-wrap gap-3">
            <a href={`/registrer-hendelse?kode=${anleggKode}`} className="btn btn-signal">
              Registrer hendelse <span className="arrow" aria-hidden="true">→</span>
            </a>
            <button onClick={eksportTilPDF} className="btn btn-line" disabled={filteredHendelser.length === 0}>
              Eksporter til PDF
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-end gap-4 border-b border-ink pb-5">
          <label className="field min-w-[9rem] flex-1 sm:flex-none">
            <span className="label text-steel">År</span>
            <select value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)} className="input">
              <option value="alle">Alle år</option>
              {availableYears.map(year => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
          </label>
          <label className="field min-w-[11rem] flex-1 sm:flex-none">
            <span className="label text-steel">Type</span>
            <select value={selectedType} onChange={(e) => setSelectedType(e.target.value)} className="input">
              {HENDELSE_TYPER.map(type => (
                <option key={type.value} value={type.value}>{type.label}</option>
              ))}
            </select>
          </label>
          <p className="label w-full text-steel sm:ml-auto sm:w-auto" aria-live="polite">
            {filteredHendelser.length} hendelser
          </p>
        </div>

        {loading && <p className="label text-steel">Laster hendelser …</p>}
        {error && <p className="note note-err">{error}</p>}

        {!loading && !error && filteredHendelser.length === 0 && (
          <p className="note">Ingen hendelser funnet med valgte filtre.</p>
        )}

        {!loading && !error && filteredHendelser.length > 0 && (
          <>
            {/* Phones: one card per event */}
            <ul className="grid gap-3 md:hidden">
              {filteredHendelser.map((h) => (
                <li key={h.id} className={`panel grid gap-2 p-4 ${alarmish(h.type) ? 'border-l-[3px] border-l-signal' : ''}`}>
                  <div className="flex items-center justify-between gap-3">
                    <span className={`tag ${alarmish(h.type) ? 'tag-alarm' : ''}`}>{typeLabel(h.type)}</span>
                    <span className="label text-steel">{fmt(h.tidspunkt)}</span>
                  </div>
                  {h.arsak && <p className="font-semibold">{h.arsak}</p>}
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[.9375rem]">
                    {h.enhet && (<><dt className="muted">Enhet</dt><dd className="font-mono">{h.enhet}</dd></>)}
                    {h.feiltype && (<><dt className="muted">Feil</dt><dd>{h.feiltype}</dd></>)}
                    {utkobling(h) && (<><dt className="muted">Utkoblet</dt><dd>{utkobling(h)}</dd></>)}
                    {h.firma && (<><dt className="muted">Firma</dt><dd>{h.firma}</dd></>)}
                    {h.registrert_av && (<><dt className="muted">Av</dt><dd>{h.registrert_av}</dd></>)}
                  </dl>
                  {h.kommentar && <p className="muted border-t border-line pt-2 text-[.9375rem]">{h.kommentar}</p>}
                </li>
              ))}
            </ul>

            {/* Tablet/desktop: table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="table">
                <thead>
                  <tr>
                    <th>Tidspunkt</th>
                    <th>Type</th>
                    <th>Årsak</th>
                    <th>Enhet</th>
                    <th>Feiltype</th>
                    <th>Utkoblet</th>
                    <th>Registrert av</th>
                    <th>Firma</th>
                    <th>Kommentar</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredHendelser.map((h) => (
                    <tr key={h.id}>
                      <td className="whitespace-nowrap font-mono text-[.875rem]">{fmt(h.tidspunkt)}</td>
                      <td><span className={`tag ${alarmish(h.type) ? 'tag-alarm' : ''}`}>{typeLabel(h.type)}</span></td>
                      <td>{h.arsak}</td>
                      <td className="font-mono">{h.enhet || ''}</td>
                      <td>{h.feiltype || ''}</td>
                      <td className="whitespace-nowrap">{utkobling(h)}</td>
                      <td>{h.registrert_av}</td>
                      <td>{h.firma || ''}</td>
                      <td className="muted min-w-[14rem]">{h.kommentar}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </PortalShell>
  );
}
