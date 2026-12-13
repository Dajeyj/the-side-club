-- F14 : lien privé de la vue relais (CE / RH), distinct du lien d'invitation diffusé aux salariés.
alter table channels add column relay_token text unique;
update channels set relay_token = replace(gen_random_uuid()::text, '-', '') where relay_token is null;
alter table channels alter column relay_token set default replace(gen_random_uuid()::text, '-', ''), alter column relay_token set not null;

-- Relance automatique : X heures avant la fin d'une vente pas écoulée (0 = désactivée), une seule fois par vente.
alter table settings add column reminder_hours int not null default 6 check (reminder_hours between 0 and 72);
alter table offers add column reminder_sent_at timestamptz;
alter table sms_campaigns add column is_reminder boolean not null default false;

-- Destinataires de la relance : déjà alertés pour cette vente, sans commande payée, toujours inscrits, sous le plafond hebdomadaire.
create function reminder_recipients(p_offer uuid)
returns setof members language sql stable set search_path = public as $$
  select m.* from members m, settings s
  where m.status = 'active' and m.sms_consent_at is not null
    and exists (select 1 from sms_messages x join sms_campaigns c on c.id = x.campaign_id
                where x.member_id = m.id and c.offer_id = p_offer and not c.is_reminder)
    and not exists (select 1 from orders r where r.offer_id = p_offer and r.member_id = m.id and r.status = 'paid')
    and (select count(*) from sms_messages x where x.member_id = m.id and x.kind = 'campaign'
         and x.created_at > now() - interval '7 days') < s.weekly_sms_cap
$$;
revoke execute on function reminder_recipients from public, anon, authenticated;

-- Le back-office affiche le lien relais de chaque canal.
create or replace view channel_stats with (security_invoker = on) as
select c.id, c.name, c.type, c.invite_code, c.audience_size,
  (select count(*) from members m where m.channel_id = c.id) as members,
  (select count(*) from members m where m.channel_id = c.id and m.status = 'unsubscribed') as unsubscribed,
  (select coalesce(sum(quantity),0) from orders o where o.channel_id = c.id and o.status = 'paid') as seats_sold,
  (select coalesce(sum(amount_cents),0) from orders o where o.channel_id = c.id and o.status = 'paid') as revenue_cents,
  c.relay_token
from channels c;
