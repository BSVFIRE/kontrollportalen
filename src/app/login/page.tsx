'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import PortalShell from '../components/PortalShell';

export default function LoginPage() {
  const [kode, setKode] = useState('');
  const router = useRouter();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (kode.trim()) {
      router.push(`/anlegg?kode=${kode.trim()}`);
    }
  };

  return (
    <PortalShell narrow>
      <div className="grid gap-8 py-4 sm:py-10">
        <div className="grid gap-4">
          <p className="label kicker">Åpne anlegg</p>
          <h1 className="h1">Skriv inn <span className="sub">anleggskoden.</span></h1>
          <p className="lead">Koden står under QR-koden på etiketten ved brannalarmsentralen.</p>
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
          <button type="submit" className="btn btn-signal btn-block">
            Gå til anlegg <span className="arrow" aria-hidden="true">→</span>
          </button>
        </form>

        <p className="muted text-[.9375rem]">
          Finner du ikke koden? Ring BSV på <a className="link-u text-ink" href="tel:+4790046600">900 46 600</a>.
        </p>
      </div>
    </PortalShell>
  );
}
