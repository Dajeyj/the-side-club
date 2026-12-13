-- Données de démo (scripts/demo-data.mjs) : marquées pour être effacées d'un coup et ne jamais recevoir de SMS.
alter table channels add column is_demo boolean not null default false;
alter table members add column is_demo boolean not null default false;
alter table events add column is_demo boolean not null default false;

create or replace function campaign_recipients(p_offer uuid, p_channels uuid[])
returns setof members language sql stable set search_path = public as $$
  select m.* from members m, offers o join events e on e.id = o.event_id, settings s
  where o.id = p_offer and m.status = 'active' and m.sms_consent_at is not null and not m.is_demo
    and (p_channels is null or m.channel_id = any(p_channels))
    and (e.sport = any(m.sports) or e.city = any(m.cities) or e.id = any(m.event_ids))
    and (select count(*) from sms_messages x where x.member_id = m.id and x.kind = 'campaign'
         and x.created_at > now() - interval '7 days') < s.weekly_sms_cap
    and not exists (select 1 from sms_messages x join sms_campaigns c on c.id = x.campaign_id
         where x.member_id = m.id and c.offer_id = p_offer)
$$;

create or replace function reminder_recipients(p_offer uuid)
returns setof members language sql stable set search_path = public as $$
  select m.* from members m, settings s
  where m.status = 'active' and m.sms_consent_at is not null and not m.is_demo
    and exists (select 1 from sms_messages x join sms_campaigns c on c.id = x.campaign_id
                where x.member_id = m.id and c.offer_id = p_offer and not c.is_reminder)
    and not exists (select 1 from orders r where r.offer_id = p_offer and r.member_id = m.id and r.status = 'paid')
    and (select count(*) from sms_messages x where x.member_id = m.id and x.kind = 'campaign'
         and x.created_at > now() - interval '7 days') < s.weekly_sms_cap
$$;
revoke execute on function campaign_recipients, reminder_recipients from public, anon, authenticated;

-- Engagement SMS par canal, pour les tableaux de bord (évite de rapatrier chaque SMS).
create view channel_sms_stats with (security_invoker = on) as
select m.channel_id, count(x.id)::int as sent, count(distinct x.member_id) filter (where x.clicked_at is not null)::int as clickers,
  count(distinct x.member_id)::int as reached
from sms_messages x join members m on m.id = x.member_id
where x.kind = 'campaign'
group by m.channel_id;
