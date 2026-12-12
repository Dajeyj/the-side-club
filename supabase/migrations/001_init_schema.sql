-- The Side Club : schéma MVP (appliqué au projet Supabase the-side-club le 2026-12-12).
-- Accès uniquement côté serveur (clé secrète) : RLS activée sans politique = aucun accès anonyme.

create table sports (id text primary key, label text not null);
create table cities (id text primary key, label text not null);

create table settings (
  id int primary key default 1 check (id = 1),
  max_seats_per_member int not null default 4,
  hold_minutes int not null default 10,
  weekly_sms_cap int not null default 2
);
insert into settings default values;

create table channels (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('ce','entreprise','clients')),
  invite_code text not null unique,
  audience_size int,
  created_at timestamptz not null default now()
);

create table members (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid references channels(id),
  phone text not null unique,
  email text,
  first_name text not null,
  last_name text not null,
  sms_consent_at timestamptz,
  sms_consent_text text,
  status text not null default 'active' check (status in ('active','unsubscribed')),
  unsubscribed_at timestamptz,
  sports text[] not null default '{}',
  cities text[] not null default '{}',
  event_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

create table operators (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table otp_codes (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  code_hash text not null,
  attempts int not null default 0,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index on otp_codes (phone, created_at desc);

create table events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sport text not null references sports(id),
  venue text not null,
  city text not null references cities(id),
  starts_at timestamptz not null,
  nominative boolean not null default true,
  created_at timestamptz not null default now()
);

create table offers (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id),
  category text not null,
  description text,
  image_url text,
  price_cents int not null check (price_cents > 0),
  stock_initial int not null check (stock_initial > 0),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  status text not null default 'draft' check (status in ('draft','published','closed')),
  created_at timestamptz not null default now()
);

-- Une commande "pending" non expirée EST la réservation temporaire des places (F7).
create table orders (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references offers(id),
  member_id uuid not null references members(id),
  channel_id uuid references channels(id),
  quantity int not null check (quantity > 0),
  amount_cents int not null,
  status text not null default 'pending' check (status in ('pending','paid','expired','cancelled','refunded')),
  expires_at timestamptz not null,
  stripe_session_id text,
  stripe_payment_intent text,
  delivery_status text not null default 'to_issue' check (delivery_status in ('to_issue','issued')),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index on orders (offer_id, status);
create index on orders (member_id);

create table ticket_holders (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  full_name text not null
);

create table sms_campaigns (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references offers(id),
  text text not null,
  channel_ids uuid[],
  sent_at timestamptz not null default now()
);

create table sms_messages (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid references sms_campaigns(id),
  member_id uuid references members(id),
  phone text not null,
  kind text not null check (kind in ('otp','campaign','confirmation')),
  body text not null,
  status text not null default 'sent',
  click_token text unique,
  clicked_at timestamptz,
  created_at timestamptz not null default now()
);
create index on sms_messages (member_id, kind, created_at desc);

do $$ declare t text; begin
  foreach t in array array['sports','cities','settings','channels','members','operators','otp_codes','events','offers','orders','ticket_holders','sms_campaigns','sms_messages']
  loop execute format('alter table %I enable row level security', t); end loop;
end $$;

-- Places encore disponibles = stock - payées - réservations en cours.
create function seats_left(p_offer uuid) returns int language sql stable as $$
  select o.stock_initial - coalesce((select sum(quantity) from orders
    where offer_id = o.id and (status = 'paid' or (status = 'pending' and expires_at > now()))), 0)::int
  from offers o where o.id = p_offer
$$;

-- Réservation atomique : le verrou sur la ligne de l'offre sérialise les acheteurs concurrents.
create function reserve_seats(p_offer uuid, p_member uuid, p_qty int)
returns table (order_id uuid, error text) language plpgsql as $$
declare o offers; s settings; m members; left_ int; mine int; oid uuid;
begin
  select * into o from offers where id = p_offer for update;
  select * into s from settings;
  select * into m from members where id = p_member;
  if o.id is null or o.status <> 'published' or now() < o.starts_at or now() >= o.ends_at then
    return query select null::uuid, 'Cette vente est terminée.'; return; end if;
  if p_qty < 1 then return query select null::uuid, 'Quantité invalide.'; return; end if;
  select coalesce(sum(quantity),0) into mine from orders where offer_id = p_offer and member_id = p_member
    and (status = 'paid' or (status = 'pending' and expires_at > now()));
  if mine + p_qty > s.max_seats_per_member then
    return query select null::uuid, format('Maximum %s places par membre pour cette vente.', s.max_seats_per_member); return; end if;
  left_ := seats_left(p_offer);
  if left_ < p_qty then
    return query select null::uuid, case when left_ = 0 then 'Plus aucune place disponible.' else format('Il ne reste que %s place(s).', left_) end; return; end if;
  insert into orders (offer_id, member_id, channel_id, quantity, amount_cents, expires_at)
    values (p_offer, p_member, m.channel_id, p_qty, p_qty * o.price_cents, now() + make_interval(mins => s.hold_minutes))
    returning id into oid;
  return query select oid, null::text;
end $$;

-- Confirme un paiement. Renvoie 'paid', 'already' ou 'oversold' (paiement arrivé après expiration et places revendues : à rembourser).
create function confirm_order(p_order uuid, p_payment_intent text) returns text language plpgsql as $$
declare r orders;
begin
  select * into r from orders where id = p_order;
  perform 1 from offers where id = r.offer_id for update;
  select * into r from orders where id = p_order for update;
  if r.status = 'paid' then return 'already'; end if;
  if not (r.status = 'pending' and r.expires_at > now()) and seats_left(r.offer_id) < r.quantity then
    update orders set status = 'cancelled' where id = p_order; return 'oversold'; end if;
  update orders set status = 'paid', paid_at = now(), stripe_payment_intent = p_payment_intent where id = p_order;
  return 'paid';
end $$;

-- Destinataires d'une alerte : préférences qui correspondent, consentement, plafond hebdo, pas déjà alertés pour cette vente.
create function campaign_recipients(p_offer uuid, p_channels uuid[])
returns setof members language sql stable as $$
  select m.* from members m, offers o join events e on e.id = o.event_id, settings s
  where o.id = p_offer and m.status = 'active' and m.sms_consent_at is not null
    and (p_channels is null or m.channel_id = any(p_channels))
    and (e.sport = any(m.sports) or e.city = any(m.cities) or e.id = any(m.event_ids))
    and (select count(*) from sms_messages x where x.member_id = m.id and x.kind = 'campaign'
         and x.created_at > now() - interval '7 days') < s.weekly_sms_cap
    and not exists (select 1 from sms_messages x join sms_campaigns c on c.id = x.campaign_id
         where x.member_id = m.id and c.offer_id = p_offer)
$$;

revoke execute on function seats_left, reserve_seats, confirm_order, campaign_recipients from public, anon, authenticated;

insert into sports values ('football','Football'),('rugby','Rugby'),('tennis','Tennis'),('basket','Basket'),('handball','Handball'),
  ('formule1','Formule 1'),('cyclisme','Cyclisme'),('golf','Golf'),('athletisme','Athlétisme'),('concert','Concerts & spectacles');
insert into cities values ('paris','Paris & Île-de-France'),('lyon','Lyon'),('marseille','Marseille'),('bordeaux','Bordeaux'),
  ('toulouse','Toulouse'),('lille','Lille'),('nantes','Nantes'),('nice','Nice'),('montpellier','Montpellier'),('strasbourg','Strasbourg');
