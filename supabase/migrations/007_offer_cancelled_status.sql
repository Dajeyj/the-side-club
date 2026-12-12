-- Une vente peut être annulée (événement annulé) : ses commandes sont remboursées.
alter table offers drop constraint offers_status_check;
alter table offers add constraint offers_status_check check (status in ('draft','published','closed','cancelled'));

-- Un paiement qui arrive sur une vente annulée est traité comme « places parties » : remboursé, jamais confirmé.
create or replace function confirm_order(p_order uuid, p_payment_intent text) returns text language plpgsql set search_path = public as $$
declare r orders; s text;
begin
  select * into r from orders where id = p_order;
  select status into s from offers where id = r.offer_id for update;
  select * into r from orders where id = p_order for update;
  if r.status = 'paid' then return 'already'; end if;
  if s = 'cancelled' or (not (r.status = 'pending' and r.expires_at > now()) and seats_left(r.offer_id) < r.quantity) then
    update orders set status = 'cancelled' where id = p_order; return 'oversold'; end if;
  update orders set status = 'paid', paid_at = now(), stripe_payment_intent = p_payment_intent where id = p_order;
  return 'paid';
end $$;
revoke execute on function confirm_order from public, anon, authenticated;
