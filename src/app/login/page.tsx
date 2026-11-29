'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import PortalShell from '../components/PortalShell';
import QrScanner from '../components/QrScanner';

function LoginContent() {
  const [kode, setKode] = useState('');
  const [skanner, setSkanner] = useState(false);
  const router = useRouter();
  const params = useSearchParams();

  // /login?skann=1 (fra forsiden) åpner kameraet direkte
  useEffect(() => {
    if (params.get('skann') === '1') setSkanner(true);
  }, [params]);

  const gaTil = useCallback((k: string) => router.push(`/anlegg?kode=${encodeURIComponent(k.trim())}`), [router]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (kode.trim()) gaTil(kode);
  };

  return (
    <PortalShell narrow>
      <div className="grid gap-8 py-4 sm:py-10">
        <div className="grid gap-4">
          <p className="label kicker">Åpne anlegg</p>
          <h1 className="h1">Skann QR-koden <span className="sub">på anlegget.</span></h1>
          <p className="lead">Etiketten sitter på brannalarmsentralen. Bruk kameraet, eller skriv inn koden som står under QR-koden.</p>
        </div>

        <button type="button" onClick={() => setSkanner(true)} className="btn btn-signal btn-block min-h-14 text-lg">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10" />
          </svg>
          Skann QR-kode
        </button>

        <div className="flex items-center gap-4 text-steel">
          <span className="h-px flex-1 bg-line" />
          <span className="label">eller</span>
          <span className="h-px flex-1 bg-line" />
        </div>

        <form onSubmit={handleSubmit} className="panel panel-top grid gap-5 p-6 sm:p-8">
          <label className="field">
            <span className="field-label">Anleggskode</span>
            <input
              type="text"
              value={kode}
              onChange={(e) => setKode(e.target.value)}
              placeholder="Koden fra etiketten"
              autoCapitalize="off"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              required
              className="input font-mono text-lg tracking-wider"
            />
          </label>
          <button type="submit" className="btn btn-ink btn-block">
            Gå til anlegg <span className="arrow" aria-hidden="true">→</span>
          </button>
        </form>

        <p className="muted text-[.9375rem]">
          Tips: kamera-appen på telefonen kan også åpne QR-koden direkte. Finner du ikke koden? Ring BSV på{' '}
          <a className="link-u text-ink" href="tel:+4790046600">900 46 600</a>.
        </p>
      </div>

      {skanner && <QrScanner onKode={gaTil} onClose={() => setSkanner(false)} />}
    </PortalShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<PortalShell narrow><p className="label text-steel">Laster …</p></PortalShell>}>
      <LoginContent />
    </Suspense>
  );
}
