-- Tentatives de connexion au back-office échouées, pour bloquer les essais de mots de passe en série.
create table operator_login_failures (
  id bigint generated always as identity primary key,
  email text not null,
  created_at timestamptz not null default now()
);
create index on operator_login_failures (email, created_at desc);
alter table operator_login_failures enable row level security;
