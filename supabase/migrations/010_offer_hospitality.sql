-- Vente d'hospitalité (loge, salon) : signalée en laiton, la seule teinte réservée à l'hospitalité.
alter table offers add column hospitality boolean not null default false;
