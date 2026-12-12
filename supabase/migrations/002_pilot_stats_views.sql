-- Vues du tableau de bord pilote (F12).
create view channel_stats with (security_invoker = on) as
select c.id, c.name, c.type, c.invite_code, c.audience_size,
  (select count(*) from members m where m.channel_id = c.id) as members,
  (select count(*) from members m where m.channel_id = c.id and m.status = 'unsubscribed') as unsubscribed,
  (select coalesce(sum(quantity),0) from orders o where o.channel_id = c.id and o.status = 'paid') as seats_sold,
  (select coalesce(sum(amount_cents),0) from orders o where o.channel_id = c.id and o.status = 'paid') as revenue_cents
from channels c;

create view offer_stats with (security_invoker = on) as
select o.id, o.event_id, e.name as event_name, e.starts_at as event_starts_at, o.category, o.price_cents,
  o.stock_initial, o.status, o.starts_at, o.ends_at,
  (select coalesce(sum(quantity),0) from orders r where r.offer_id = o.id and r.status = 'paid')::int as seats_sold,
  (select coalesce(sum(amount_cents),0) from orders r where r.offer_id = o.id and r.status = 'paid')::int as revenue_cents,
  (select count(*) from orders r where r.offer_id = o.id and r.status = 'paid')::int as orders_paid,
  (select count(*) from sms_messages x join sms_campaigns c on c.id = x.campaign_id where c.offer_id = o.id)::int as sms_sent,
  (select count(*) from sms_messages x join sms_campaigns c on c.id = x.campaign_id where c.offer_id = o.id and x.clicked_at is not null)::int as sms_clicks,
  (select min(sent_at) from sms_campaigns c where c.offer_id = o.id) as first_sms_at,
  (select max(paid_at) from orders r where r.offer_id = o.id and r.status = 'paid') as last_sale_at
from offers o join events e on e.id = o.event_id;

create view campaign_stats with (security_invoker = on) as
select c.id, c.offer_id, c.sent_at, c.text,
  count(x.id)::int as sent,
  count(x.clicked_at)::int as clicks,
  count(*) filter (where m.unsubscribed_at between c.sent_at and c.sent_at + interval '48 hours')::int as unsubscribed_48h
from sms_campaigns c left join sms_messages x on x.campaign_id = c.id left join members m on m.id = x.member_id
group by c.id;
