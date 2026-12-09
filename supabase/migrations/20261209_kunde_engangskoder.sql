-- Kundeinnlogging med engangskode på e-post (09.12.2026)
--
-- Kontaktpersoner på et anlegg i FireCtrl logger inn i Kontrollportal med en kode på 6 sifre
-- som sendes fra noreply@bsvfire.no. Bare portalens server (service role) bruker tabellen:
-- RLS er på og det finnes ingen policyer, så anon og innloggede brukere ser ingenting.
--
-- Koden lagres aldri i klartekst, bare som HMAC (hemmelighet KUNDE_SESJON_HEMMELIGHET i Netlify).
-- Rader slettes av serveren etter ett døgn.

create table if not exists public.kunde_engangskoder (
  id         uuid primary key default gen_random_uuid(),
  epost      text not null,
  kode_hash  text not null,
  ip         text,
  opprettet  timestamptz not null default now(),
  utloper    timestamptz not null,
  forsok     int not null default 0,
  brukt      timestamptz
);

create index if not exists kunde_engangskoder_epost_idx on public.kunde_engangskoder (epost, opprettet desc);
create index if not exists kunde_engangskoder_ip_idx on public.kunde_engangskoder (ip, opprettet desc);

alter table public.kunde_engangskoder enable row level security;
revoke all on public.kunde_engangskoder from anon, authenticated;

-- Sjekker koden mot den nyeste gyldige koden for e-posten. Låser raden (for update), så
-- samtidige gjetninger telles én og én: maks 5 forsøk per kode, deretter må kunden be om ny.
create or replace function public.kunde_bruk_kode(p_epost text, p_kode_hash text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.kunde_engangskoder%rowtype;
begin
  select * into r
    from public.kunde_engangskoder
   where epost = p_epost and brukt is null and utloper > now()
   order by opprettet desc
   limit 1
   for update;

  if not found or r.forsok >= 5 then
    return false;
  end if;

  if r.kode_hash = p_kode_hash then
    update public.kunde_engangskoder set forsok = forsok + 1, brukt = now() where id = r.id;
    return true;
  end if;

  update public.kunde_engangskoder set forsok = forsok + 1 where id = r.id;
  return false;
end;
$$;

revoke all on function public.kunde_bruk_kode(text, text) from public, anon, authenticated;
grant execute on function public.kunde_bruk_kode(text, text) to service_role;

-- Tilbakerulling:
--   drop function if exists public.kunde_bruk_kode(text, text);
--   drop table if exists public.kunde_engangskoder;
