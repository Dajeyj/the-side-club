-- Conversion = membres ayant cliqué le SMS de la vente puis payé ÷ membres ayant cliqué.
drop view if exists offer_stats;
create view offer_stats with (security_invoker = on) as
select o.id, o.event_id, e.name as event_name, e.starts_at as event_starts_at, o.category, o.price_cents,
  o.stock_initial, o.status, o.starts_at, o.ends_at,
  (select coalesce(sum(quantity),0) from orders r where r.offer_id = o.id and r.status = 'paid')::int as seats_sold,
  (select coalesce(sum(amount_cents),0) from orders r where r.offer_id = o.id and r.status = 'paid')::int as revenue_cents,
  (select count(*) from orders r where r.offer_id = o.id and r.status = 'paid')::int as orders_paid,
  (select count(*) from sms_messages x join sms_campaigns c on c.id = x.campaign_id where c.offer_id = o.id)::int as sms_sent,
  (select count(distinct x.member_id) from sms_messages x join sms_campaigns c on c.id = x.campaign_id where c.offer_id = o.id and x.clicked_at is not null)::int as sms_clicks,
  (select min(sent_at) from sms_campaigns c where c.offer_id = o.id) as first_sms_at,
  (select max(paid_at) from orders r where r.offer_id = o.id and r.status = 'paid') as last_sale_at,
  (select count(distinct r.member_id) from orders r where r.offer_id = o.id and r.status = 'paid' and exists (
     select 1 from sms_messages x join sms_campaigns c on c.id = x.campaign_id
     where c.offer_id = o.id and x.member_id = r.member_id and x.clicked_at <= r.paid_at))::int as buyers_from_sms
from offers o join events e on e.id = o.event_id;
