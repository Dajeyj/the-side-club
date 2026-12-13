-- Lot 2 : base membres et CRM (F16 à F22). Uniquement des ajouts.

-- F16 : consentement aux offres des partenaires officiels (case non cochée) + journal horodaté de chaque consentement.
alter table members add column partner_consent_at timestamptz, add column deleted_at timestamptz;
create table consents (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references members(id) on delete cascade,
  kind text not null check (kind in ('alerts', 'partners')),
  granted boolean not null,
  text text not null,
  source text not null default 'membre' check (source in ('inscription', 'membre', 'operateur')),
  created_at timestamptz not null default now()
);
create index on consents (member_id, created_at desc);
-- Preuve reprise pour les membres déjà inscrits.
insert into consents (member_id, kind, granted, text, source, created_at)
select id, 'alerts', true, coalesce(sms_consent_text, 'Consentement aux alertes SMS'), 'inscription', sms_consent_at
from members where sms_consent_at is not null;

create table partners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  url text,
  created_at timestamptz not null default now()
);

-- F20 : « Me prévenir pour cet événement ».
create table event_interests (
  member_id uuid not null references members(id) on delete cascade,
  event_id uuid not null references events(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (member_id, event_id)
);

-- F18 : segments (un filtre du CRM enregistré), réutilisables pour cibler une alerte.
create table segments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  filters jsonb not null,
  created_at timestamptz not null default now()
);
alter table sms_campaigns add column segment_id uuid references segments(id) on delete set null;

-- F19 : avant-premières, vendues à l'avance et réservées au club.
alter table offers add column kind text not null default 'last_minute' check (kind in ('last_minute', 'preview'));

-- F18 : droits d'accès. L'équipe du club voit tout ; l'agence partenaire voit les chiffres, jamais de liste nominative.
alter table operators add column role text not null default 'club' check (role in ('club', 'agence'));

alter table consents enable row level security;
alter table partners enable row level security;
alter table event_interests enable row level security;
alter table segments enable row level security;

-- Un membre supprimé (F17) ne reçoit plus rien : il est aussi exclu des alertes et des relances.
create or replace function campaign_recipients(p_offer uuid, p_channels uuid[])
returns setof members language sql stable set search_path = public as $$
  select m.* from members m, offers o join events e on e.id = o.event_id, settings s
  where o.id = p_offer and m.status = 'active' and m.sms_consent_at is not null and not m.is_demo and m.deleted_at is null
    and (p_channels is null or m.channel_id = any(p_channels))
    and (e.sport = any(m.sports) or e.city = any(m.cities) or e.id = any(m.event_ids)
         or exists (select 1 from event_interests i where i.member_id = m.id and i.event_id = e.id))
    and (select count(*) from sms_messages x where x.member_id = m.id and x.kind = 'campaign'
         and x.created_at > now() - interval '7 days') < s.weekly_sms_cap
    and not exists (select 1 from sms_messages x join sms_campaigns c on c.id = x.campaign_id
         where x.member_id = m.id and c.offer_id = p_offer)
$$;
revoke execute on function campaign_recipients from public, anon, authenticated;
