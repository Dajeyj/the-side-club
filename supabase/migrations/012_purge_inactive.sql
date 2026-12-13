-- F23 : suppression des membres inactifs au-delà d'une durée de conservation (12 mois par défaut, 0 = jamais).
alter table settings add column retention_months int not null default 12 check (retention_months between 0 and 60);

-- Inactif : aucune inscription, clic sur une alerte, achat, connexion ni changement de consentement depuis p_months mois.
-- Jamais un membre qui a une commande payée pour un événement à venir (ses billets doivent pouvoir être émis).
create function purge_candidates(p_months int)
returns table (id uuid) language sql stable set search_path = public as $$
  select m.id from members m
  where m.deleted_at is null and p_months > 0
    and greatest(
      m.created_at,
      m.sms_consent_at,
      (select max(x.clicked_at) from sms_messages x where x.member_id = m.id),
      (select max(o.paid_at) from orders o where o.member_id = m.id),
      (select max(c.used_at) from otp_codes c where c.phone = m.phone),
      (select max(k.created_at) from consents k where k.member_id = m.id and k.source = 'membre')
    ) < now() - make_interval(months => p_months)
    and not exists (select 1 from orders o join offers f on f.id = o.offer_id join events e on e.id = f.event_id
                    where o.member_id = m.id and o.status = 'paid' and e.starts_at > now())
$$;
revoke execute on function purge_candidates from public, anon, authenticated;
