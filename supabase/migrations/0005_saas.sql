-- BarberFlow — cobrança do SaaS (planos, assinatura, pagamentos, painel do dono)

-- ---------- planos e configurações da plataforma ----------
create table if not exists public.plans (
  id text primary key,
  name text not null,
  price_month numeric(10,2) not null default 0,
  price_year numeric(10,2) not null default 0,
  max_professionals int,               -- vazio = ilimitado
  features jsonb not null default '[]',
  sort int not null default 0,
  active boolean not null default true
);
insert into public.plans (id, name, price_month, price_year, max_professionals, features, sort) values
  ('basico', 'Básico', 39.90, 399.00, 2, '["Agenda online com link próprio","WhatsApp com 1 toque","Até 2 profissionais","Clientes e histórico"]', 1),
  ('pro', 'Pro', 69.90, 699.00, null, '["Tudo do Básico","Profissionais ilimitados","Fidelidade e promoções","Relatórios e comissões","Galeria e propaganda"]', 2)
on conflict (id) do nothing;

create table if not exists public.platform_settings (
  id int primary key default 1 check (id = 1),
  trial_days int not null default 30,
  grace_days int not null default 3,
  sales_whatsapp text not null default '',
  pix_key text not null default '',
  sales_message text not null default 'Olá! Quero assinar o BarberFlow para a minha barbearia.'
);
insert into public.platform_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create or replace function public.is_super() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from platform_admins where user_id = auth.uid())
$$;
create or replace function public.trial_days() returns int
language sql stable security definer set search_path = public as $$
  select coalesce((select trial_days from platform_settings where id = 1), 30)
$$;

-- ---------- cobrança na barbearia ----------
alter table public.shops
  add column if not exists trial_ends_at date,
  add column if not exists paid_until date,
  add column if not exists billing_cycle text not null default 'monthly',
  add column if not exists billing_provider text,
  add column if not exists provider_customer_id text,
  add column if not exists provider_subscription_id text,
  add column if not exists billing_doc text,
  add column if not exists billing_email text,
  add column if not exists admin_note text not null default '';
update public.shops set plan = 'pro' where plan is null or plan = 'trial';
alter table public.shops alter column plan set default 'pro';
update public.shops set trial_ends_at = current_date + public.trial_days() where trial_ends_at is null;

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  provider text not null,              -- asaas | mercadopago | manual
  provider_payment_id text,
  amount numeric(10,2) not null default 0,
  months int not null default 1,
  note text not null default '',
  paid_at timestamptz not null default now(),
  unique (provider, provider_payment_id)
);
create index if not exists payments_shop on public.payments(shop_id, paid_at desc);

-- status: teste | ativa | atrasada | bloqueada | suspensa
create or replace function public.shop_status(s public.shops) returns text
language sql stable security definer set search_path = public as $$
  select case
    when not s.active then 'suspensa'
    when s.paid_until is not null and s.paid_until >= current_date then 'ativa'
    when s.trial_ends_at is not null and s.trial_ends_at >= current_date then 'teste'
    when greatest(s.paid_until, s.trial_ends_at) + coalesce((select grace_days from platform_settings where id = 1), 3) >= current_date then 'atrasada'
    else 'bloqueada' end
$$;

-- o dono não pode mexer na própria cobrança (só o painel SaaS e os webhooks)
create or replace function public.shops_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and not public.is_super() then
    if tg_op = 'INSERT' then
      new.plan := 'pro'; new.active := true; new.paid_until := null;
      new.trial_ends_at := current_date + public.trial_days();
      new.billing_provider := null; new.provider_customer_id := null; new.provider_subscription_id := null; new.admin_note := '';
    else
      new.owner_id := old.owner_id; new.plan := old.plan; new.active := old.active;
      new.paid_until := old.paid_until; new.trial_ends_at := old.trial_ends_at; new.billing_cycle := old.billing_cycle;
      new.billing_provider := old.billing_provider; new.provider_customer_id := old.provider_customer_id;
      new.provider_subscription_id := old.provider_subscription_id; new.admin_note := old.admin_note;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists shops_guard on public.shops;
create trigger shops_guard before insert or update on public.shops for each row execute function public.shops_guard();

-- agenda online bloqueada quando a assinatura venceu
create or replace function public.bookings_billing_check() returns trigger
language plpgsql security definer set search_path = public as $$
declare st text;
begin
  if new.origin = 'online' then
    select shop_status(s) into st from shops s where s.id = new.shop_id;
    if st in ('bloqueada', 'suspensa') then raise exception 'Agendamento online indisponível no momento. Fale com a barbearia.'; end if;
  end if;
  return new;
end $$;
drop trigger if exists bookings_billing on public.bookings;
create trigger bookings_billing before insert on public.bookings for each row execute function public.bookings_billing_check();

-- limite de profissionais do plano (no teste vale o Pro)
create or replace function public.professionals_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int; st text; n int;
begin
  if not new.active then return new; end if;
  select p.max_professionals, shop_status(s) into lim, st from shops s left join plans p on p.id = s.plan where s.id = new.shop_id;
  if lim is null or st = 'teste' then return new; end if;
  select count(*) into n from professionals where shop_id = new.shop_id and active and id <> new.id;
  if n >= lim then raise exception 'Seu plano permite até % profissionais ativos. Mude para o Pro em Assinatura.', lim; end if;
  return new;
end $$;
drop trigger if exists professionals_limit on public.professionals;
create trigger professionals_limit before insert or update of active on public.professionals for each row execute function public.professionals_limit();

-- registra pagamento e estende a validade (idempotente por id do provedor)
create or replace function public.apply_payment(p_shop uuid, p_provider text, p_payment_id text, p_amount numeric, p_months int, p_note text default '')
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if p_payment_id is not null and exists (select 1 from payments where provider = p_provider and provider_payment_id = p_payment_id) then
    return false;
  end if;
  insert into payments (shop_id, provider, provider_payment_id, amount, months, note)
  values (p_shop, p_provider, p_payment_id, coalesce(p_amount, 0), greatest(coalesce(p_months, 1), 1), coalesce(p_note, ''));
  update shops set paid_until = (greatest(coalesce(paid_until, current_date), current_date) + make_interval(months => greatest(coalesce(p_months, 1), 1)))::date
  where id = p_shop;
  return true;
end $$;

-- ---------- painel do dono do SaaS ----------
create or replace function public.super_shops() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_super() then raise exception 'Acesso restrito'; end if;
  return coalesce((select json_agg(x order by x.created_at desc) from (
    select s.id, s.slug, s.name, s.whatsapp, s.plan, s.active, s.trial_ends_at, s.paid_until, s.billing_cycle, s.billing_provider,
      s.admin_note, s.created_at, shop_status(s) as status, u.email as owner_email,
      (select count(*) from bookings b where b.shop_id = s.id and b.created_at > now() - interval '30 days') as bookings_30d,
      (select count(*) from professionals p where p.shop_id = s.id and p.active) as pros,
      (select max(paid_at) from payments pm where pm.shop_id = s.id) as last_payment
    from shops s left join auth.users u on u.id = s.owner_id) x), '[]');
end $$;

create or replace function public.super_add_payment(p_shop uuid, p_amount numeric, p_months int, p_note text default '') returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not is_super() then raise exception 'Acesso restrito'; end if;
  return apply_payment(p_shop, 'manual', null, p_amount, p_months, p_note);
end $$;

-- ---------- permissões ----------
alter table public.plans enable row level security;
alter table public.platform_settings enable row level security;
alter table public.platform_admins enable row level security;
alter table public.payments enable row level security;

drop policy if exists plans_read on public.plans;
create policy plans_read on public.plans for select to anon, authenticated using (active or public.is_super());
drop policy if exists plans_super on public.plans;
create policy plans_super on public.plans for all to authenticated using (public.is_super()) with check (public.is_super());

drop policy if exists settings_read on public.platform_settings;
create policy settings_read on public.platform_settings for select to anon, authenticated using (true);
drop policy if exists settings_super on public.platform_settings;
create policy settings_super on public.platform_settings for update to authenticated using (public.is_super()) with check (public.is_super());

drop policy if exists admins_self on public.platform_admins;
create policy admins_self on public.platform_admins for select to authenticated using (user_id = auth.uid());

drop policy if exists payments_owner on public.payments;
create policy payments_owner on public.payments for select to authenticated
  using (shop_id in (select id from public.shops where owner_id = auth.uid()) or public.is_super());
drop policy if exists payments_definer on public.payments;
create policy payments_definer on public.payments for all to postgres using (true) with check (true);

drop policy if exists shops_super on public.shops;
create policy shops_super on public.shops for all to authenticated using (public.is_super()) with check (public.is_super());

grant select on public.plans, public.platform_settings to anon;
grant select, insert, update, delete on public.plans, public.platform_settings, public.platform_admins, public.payments to authenticated;
grant execute on function public.shop_status(public.shops) to anon, authenticated;
grant execute on function public.is_super(), public.super_shops(), public.super_add_payment(uuid, numeric, int, text) to authenticated;
revoke all on function public.apply_payment(uuid, text, text, numeric, int, text) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function public.apply_payment(uuid, text, text, numeric, int, text) to service_role';
    execute 'grant all on public.shops, public.plans, public.payments, public.platform_settings to service_role';
  end if;
end $$;

-- página pública recebe o status da assinatura
create or replace function public.get_public_shop(p_slug text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'shop', json_build_object('id', s.id, 'slug', s.slug, 'name', s.name, 'tagline', s.tagline, 'about', s.about,
      'logo_url', s.logo_url, 'cover_url', s.cover_url, 'whatsapp', s.whatsapp, 'instagram', s.instagram,
      'address', s.address, 'maps_url', s.maps_url, 'theme', s.theme, 'locale', s.locale, 'currency', s.currency,
      'timezone', s.timezone, 'country_code', s.country_code, 'hours', s.hours, 'booking', s.booking,
      'loyalty', s.loyalty, 'gallery', s.gallery, 'status', public.shop_status(s), 'client_message', s.messages->>'client_booked'),
    'services', coalesce((select json_agg(x order by x.sort, x.created_at) from (
      select id, name, description, duration_min, price, image_url, sort, created_at from services
      where shop_id = s.id and active) x), '[]'),
    'professionals', coalesce((select json_agg(x order by x.sort, x.created_at) from (
      select id, name, role, photo_url, service_ids, days_off, sort, created_at from professionals
      where shop_id = s.id and active) x), '[]'),
    'promotions', coalesce((select json_agg(x) from (
      select id, title, description, case when show_banner then code end as code, kind, value, weekdays,
             service_ids, from_min, to_min, starts_on, ends_on
      from promotions where shop_id = s.id and active and show_banner
        and (ends_on is null or ends_on >= (now() at time zone s.timezone)::date)) x), '[]'),
    'ads', coalesce((select json_agg(x order by x.sort, x.created_at) from (
      select id, title, body, image_url, link_url, cta, color, placement, sort, created_at from ads
      where shop_id = s.id and active) x), '[]'))
  from shops s where s.slug = lower(p_slug) and s.active
$$;
