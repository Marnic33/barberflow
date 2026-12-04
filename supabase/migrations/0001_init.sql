-- BarberFlow — schema multi-barbearia
create extension if not exists pgcrypto;

create or replace function public.hm(t text) returns int
language sql immutable set search_path = public as $$
  select case when t is null or t = '' then null
              else split_part(t, ':', 1)::int * 60 + split_part(t, ':', 2)::int end
$$;

-- ---------- tabelas ----------
create table public.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  name text not null,
  tagline text not null default '',
  about text not null default '',
  logo_url text,
  cover_url text,
  whatsapp text not null default '',
  instagram text not null default '',
  address text not null default '',
  maps_url text not null default '',
  theme jsonb not null default '{"primary":"#e11d48","mode":"dark","radius":"lg"}',
  locale text not null default 'pt-BR',
  currency text not null default 'BRL',
  timezone text not null default 'America/Sao_Paulo',
  country_code text not null default '55',
  hours jsonb not null default '{"days":[
    {"open":false,"from":"09:00","to":"13:00","break_from":"","break_to":""},
    {"open":true,"from":"09:00","to":"19:00","break_from":"12:00","break_to":"13:00"},
    {"open":true,"from":"09:00","to":"19:00","break_from":"12:00","break_to":"13:00"},
    {"open":true,"from":"09:00","to":"19:00","break_from":"12:00","break_to":"13:00"},
    {"open":true,"from":"09:00","to":"19:00","break_from":"12:00","break_to":"13:00"},
    {"open":true,"from":"09:00","to":"20:00","break_from":"12:00","break_to":"13:00"},
    {"open":true,"from":"08:00","to":"17:00","break_from":"","break_to":""}]}',
  booking jsonb not null default '{"step":30,"notice_hours":1,"ahead_days":21,"cancel_hours":2,"require_confirm":false,"show_prices":true,"ask_note":true}',
  loyalty jsonb not null default '{"enabled":false,"visits":10,"reward_type":"free","reward_value":0,"label":"1 corte grátis"}',
  messages jsonb not null default '{
    "client_booked":"Olá! Acabei de agendar {servico} com {profissional} em {data} às {hora}. Código {codigo}. Nome: {nome}.",
    "confirm":"Olá {nome}! ✂️ Seu horário na {barbearia} está confirmado: {servico} com {profissional}, {data} às {hora}. Código {codigo}.",
    "reminder":"Oi {nome}! Lembrete do seu horário na {barbearia}: {data} às {hora}. Se não puder vir, cancele por aqui: {link}",
    "thanks":"Valeu pela visita, {nome}! 🙌 Você tem {selos} de {meta} selos no cartão fidelidade. Próximo horário: {link}",
    "comeback":"Sentimos sua falta, {nome}! Já faz um tempo desde o último corte. Bora agendar? {link}",
    "promo":"{nome}, tem promoção na {barbearia}! Confira e agende: {link}"}',
  gallery jsonb not null default '[]',
  plan text not null default 'trial',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  description text not null default '',
  duration_min int not null default 30 check (duration_min between 5 and 600),
  price numeric(10,2) not null default 0 check (price >= 0),
  image_url text,
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table public.professionals (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  role text not null default '',
  photo_url text,
  whatsapp text not null default '',
  service_ids uuid[],
  days_off int[] not null default '{}',
  commission_pct numeric(5,2) not null default 0,
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null default '',
  phone text not null,
  birthday date,
  notes text not null default '',
  stamps int not null default 0,
  visits int not null default 0,
  total_spent numeric(12,2) not null default 0,
  last_visit date,
  created_at timestamptz not null default now(),
  unique (shop_id, phone)
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  code text not null,
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null default '',
  customer_phone text not null default '',
  service_id uuid references public.services(id) on delete set null,
  service_name text not null default '',
  professional_id uuid references public.professionals(id) on delete set null,
  professional_name text not null default '',
  date date not null,
  start_min int not null check (start_min between 0 and 1439),
  duration_min int not null default 30,
  price numeric(10,2) not null default 0,
  discount numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,
  promo text,
  loyalty_redeemed boolean not null default false,
  payment text not null default '',
  status text not null default 'confirmado' check (status in ('pendente','confirmado','concluido','cancelado','faltou')),
  note text not null default '',
  origin text not null default 'online',
  created_at timestamptz not null default now()
);
create index bookings_shop_date on public.bookings(shop_id, date);
create index bookings_pro_date on public.bookings(professional_id, date);
create index bookings_customer on public.bookings(customer_id);

create table public.promotions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  title text not null,
  description text not null default '',
  code text,                       -- vazio = automática
  kind text not null default 'percent' check (kind in ('percent','fixed')),
  value numeric(10,2) not null default 0 check (value >= 0),
  weekdays int[],                  -- vazio = todos os dias
  service_ids uuid[],              -- vazio = todos os serviços
  from_min int,                    -- janela de horário (happy hour)
  to_min int,
  starts_on date,
  ends_on date,
  show_banner boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.ads (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  title text not null,
  body text not null default '',
  image_url text,
  link_url text,
  cta text not null default 'Saiba mais',
  color text not null default '#1f2937',
  placement text not null default 'top' check (placement in ('top','after_booking')),
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table public.blocks (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  professional_id uuid references public.professionals(id) on delete cascade,
  date date not null,
  start_min int,
  end_min int,
  reason text not null default '',
  created_at timestamptz not null default now()
);
create index blocks_shop_date on public.blocks(shop_id, date);

-- ---------- segurança ----------
create or replace function public.is_shop_owner(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from shops where id = sid and owner_id = auth.uid())
$$;

alter table public.shops enable row level security;
alter table public.services enable row level security;
alter table public.professionals enable row level security;
alter table public.customers enable row level security;
alter table public.bookings enable row level security;
alter table public.promotions enable row level security;
alter table public.ads enable row level security;
alter table public.blocks enable row level security;

create policy shops_owner_sel on public.shops for select to authenticated using (owner_id = auth.uid());
create policy shops_owner_ins on public.shops for insert to authenticated with check (owner_id = auth.uid());
create policy shops_owner_upd on public.shops for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy shops_owner_del on public.shops for delete to authenticated using (owner_id = auth.uid());

do $$ declare t text; begin
  foreach t in array array['services','professionals','customers','bookings','promotions','ads','blocks'] loop
    execute format('create policy %1$s_owner on public.%1$s for all to authenticated using (public.is_shop_owner(shop_id)) with check (public.is_shop_owner(shop_id))', t);
  end loop;
end $$;

-- ---------- gatilhos ----------
create or replace function public.bookings_before_write() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.customer_phone := regexp_replace(coalesce(new.customer_phone, ''), '\D', '', 'g');
  if new.code is null or new.code = '' then
    new.code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
  end if;
  new.discount := least(greatest(coalesce(new.discount, 0), 0), coalesce(new.price, 0));
  new.total := greatest(coalesce(new.price, 0) - new.discount, 0);
  if tg_op = 'INSERT' and new.customer_id is null and length(new.customer_phone) >= 8 then
    insert into customers(shop_id, name, phone) values (new.shop_id, new.customer_name, new.customer_phone)
    on conflict (shop_id, phone) do update set name = case when excluded.name <> '' then excluded.name else customers.name end
    returning id into new.customer_id;
  end if;
  return new;
end $$;
create trigger bookings_bw before insert or update on public.bookings
  for each row execute function public.bookings_before_write();

create or replace function public.bookings_after_status() returns trigger
language plpgsql security definer set search_path = public as $$
declare goal int; was boolean; is_now boolean;
begin
  was := tg_op = 'UPDATE' and old.status = 'concluido';
  is_now := new.status = 'concluido';
  if was = is_now or new.customer_id is null then return new; end if;
  select greatest(coalesce((loyalty->>'visits')::int, 10), 1) into goal from shops where id = new.shop_id;
  if is_now then
    update customers set visits = visits + 1, total_spent = total_spent + new.total,
      last_visit = greatest(coalesce(last_visit, new.date), new.date),
      stamps = case when new.loyalty_redeemed then greatest(stamps - goal, 0) else stamps + 1 end
    where id = new.customer_id;
  else
    update customers set visits = greatest(visits - 1, 0), total_spent = greatest(total_spent - old.total, 0),
      stamps = case when old.loyalty_redeemed then stamps + goal else greatest(stamps - 1, 0) end
    where id = new.customer_id;
  end if;
  return new;
end $$;
create trigger bookings_status after insert or update of status on public.bookings
  for each row execute function public.bookings_after_status();

-- ---------- funções públicas (cliente sem login) ----------
create or replace function public.get_public_shop(p_slug text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'shop', json_build_object('id', s.id, 'slug', s.slug, 'name', s.name, 'tagline', s.tagline, 'about', s.about,
      'logo_url', s.logo_url, 'cover_url', s.cover_url, 'whatsapp', s.whatsapp, 'instagram', s.instagram,
      'address', s.address, 'maps_url', s.maps_url, 'theme', s.theme, 'locale', s.locale, 'currency', s.currency,
      'timezone', s.timezone, 'country_code', s.country_code, 'hours', s.hours, 'booking', s.booking,
      'loyalty', s.loyalty, 'gallery', s.gallery, 'client_message', s.messages->>'client_booked'),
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

create or replace function public.get_busy(p_slug text, p_from date, p_to date) returns json
language plpgsql stable security definer set search_path = public as $$
declare sid uuid;
begin
  if p_to - p_from > 62 then raise exception 'Intervalo muito grande'; end if;
  select id into sid from shops where slug = lower(p_slug) and active;
  if sid is null then return '{"bookings":[],"blocks":[]}'::json; end if;
  return json_build_object(
    'bookings', coalesce((select json_agg(json_build_object('p', professional_id, 'd', date, 's', start_min, 'm', duration_min))
      from bookings where shop_id = sid and date between p_from and p_to and status <> 'cancelado'), '[]'),
    'blocks', coalesce((select json_agg(json_build_object('p', professional_id, 'd', date, 's', start_min, 'e', end_min))
      from blocks where shop_id = sid and date between p_from and p_to), '[]'));
end $$;

create or replace function public.best_discount(s shops, p_service uuid, p_price numeric, p_date date, p_start int, p_coupon text,
  out amount numeric, out label text, out coupon_ok boolean)
language plpgsql stable security definer set search_path = public as $$
declare pr promotions; x numeric; dow int := extract(dow from p_date)::int;
begin
  amount := 0; label := null; coupon_ok := false;
  for pr in select * from promotions where shop_id = s.id and active
    and (starts_on is null or p_date >= starts_on) and (ends_on is null or p_date <= ends_on)
    and (weekdays is null or cardinality(weekdays) = 0 or dow = any(weekdays))
    and (service_ids is null or cardinality(service_ids) = 0 or p_service = any(service_ids))
    and (from_min is null or p_start >= from_min) and (to_min is null or p_start < to_min)
    and (coalesce(code, '') = '' or (coalesce(p_coupon, '') <> '' and upper(code) = upper(trim(p_coupon))))
  loop
    if coalesce(pr.code, '') <> '' then coupon_ok := true; end if;
    x := case when pr.kind = 'percent' then round(p_price * least(pr.value, 100) / 100, 2) else least(pr.value, p_price) end;
    if x > amount then amount := x; label := coalesce(nullif(pr.code, ''), pr.title); end if;
  end loop;
end $$;

create or replace function public.check_coupon(p_slug text, p_code text, p_service uuid, p_date date, p_start int) returns json
language plpgsql stable security definer set search_path = public as $$
declare s shops; sv services; r record;
begin
  select * into s from shops where slug = lower(p_slug) and active;
  select * into sv from services where id = p_service and shop_id = s.id;
  if s.id is null or sv.id is null then return json_build_object('valid', false); end if;
  select * into r from best_discount(s, sv.id, sv.price, p_date, p_start, p_code);
  return json_build_object('valid', r.coupon_ok, 'discount', r.amount, 'label', r.label);
end $$;

create or replace function public.loyalty_status(p_slug text, p_phone text) returns json
language plpgsql stable security definer set search_path = public as $$
declare s shops; c customers; ph text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
begin
  select * into s from shops where slug = lower(p_slug) and active;
  if s.id is null or length(ph) < 10 then return json_build_object('found', false); end if;
  select * into c from customers where shop_id = s.id and phone = ph;
  return json_build_object('found', c.id is not null, 'name', c.name, 'stamps', coalesce(c.stamps, 0),
    'goal', greatest(coalesce((s.loyalty->>'visits')::int, 10), 1), 'enabled', coalesce((s.loyalty->>'enabled')::boolean, false));
end $$;

create or replace function public.create_booking(p_slug text, p_service uuid, p_pro uuid, p_date date, p_start int,
  p_name text, p_phone text, p_note text default '', p_coupon text default null) returns json
language plpgsql security definer set search_path = public as $$
declare
  s shops; sv services; pr professionals; cu customers; b bookings; d jsonb; r record;
  dow int; o int; c int; bf int; bt int; now_local timestamp; goal int;
  ph text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_pro uuid; v_disc numeric := 0; v_label text; v_loy boolean := false;
begin
  if length(trim(coalesce(p_name, ''))) < 2 then raise exception 'Informe seu nome'; end if;
  if length(ph) < 10 then raise exception 'Informe um WhatsApp válido com DDD'; end if;
  select * into s from shops where slug = lower(p_slug) and active;
  if s.id is null then raise exception 'Barbearia não encontrada'; end if;
  select * into sv from services where id = p_service and shop_id = s.id and active;
  if sv.id is null then raise exception 'Serviço indisponível'; end if;

  dow := extract(dow from p_date)::int;
  d := s.hours->'days'->dow;
  if d is null or not coalesce((d->>'open')::boolean, false) then raise exception 'Fechado neste dia'; end if;
  o := hm(d->>'from'); c := hm(d->>'to'); bf := hm(d->>'break_from'); bt := hm(d->>'break_to');
  if p_start < o or p_start + sv.duration_min > c then raise exception 'Fora do horário de funcionamento'; end if;
  if bf is not null and bt is not null and bt > bf and p_start < bt and p_start + sv.duration_min > bf then
    raise exception 'Horário no intervalo'; end if;
  now_local := now() at time zone s.timezone;
  if p_date + make_interval(mins => p_start) < now_local + make_interval(hours => coalesce((s.booking->>'notice_hours')::int, 0)) then
    raise exception 'Esse horário não está mais disponível'; end if;
  if p_date > now_local::date + coalesce((s.booking->>'ahead_days')::int, 30) then raise exception 'Data muito distante'; end if;

  perform pg_advisory_xact_lock(hashtext(s.id::text || p_date::text));
  if exists (select 1 from blocks where shop_id = s.id and date = p_date and professional_id is null
             and (start_min is null or (p_start < end_min and start_min < p_start + sv.duration_min))) then
    raise exception 'Horário bloqueado'; end if;

  for pr in select * from professionals where shop_id = s.id and active and (p_pro is null or id = p_pro)
      and (service_ids is null or cardinality(service_ids) = 0 or p_service = any(service_ids))
      and not (dow = any(days_off)) order by sort, created_at
  loop
    if not exists (select 1 from bookings where professional_id = pr.id and date = p_date and status <> 'cancelado'
                   and p_start < start_min + duration_min and start_min < p_start + sv.duration_min)
       and not exists (select 1 from blocks where professional_id = pr.id and date = p_date
                   and (start_min is null or (p_start < end_min and start_min < p_start + sv.duration_min))) then
      v_pro := pr.id; exit;
    end if;
  end loop;
  if v_pro is null then raise exception 'Esse horário acabou de ser ocupado. Escolha outro.'; end if;
  select * into pr from professionals where id = v_pro;

  select * into cu from customers where shop_id = s.id and phone = ph;
  goal := greatest(coalesce((s.loyalty->>'visits')::int, 10), 1);
  if coalesce((s.loyalty->>'enabled')::boolean, false) and cu.id is not null and cu.stamps >= goal
     and not exists (select 1 from bookings where customer_id = cu.id and loyalty_redeemed and status in ('pendente','confirmado')) then
    v_loy := true;
    v_disc := case s.loyalty->>'reward_type'
      when 'percent' then round(sv.price * least(coalesce((s.loyalty->>'reward_value')::numeric, 0), 100) / 100, 2)
      when 'fixed' then least(coalesce((s.loyalty->>'reward_value')::numeric, 0), sv.price)
      else sv.price end;
    v_label := coalesce(s.loyalty->>'label', 'Fidelidade');
  else
    select * into r from best_discount(s, sv.id, sv.price, p_date, p_start, p_coupon);
    v_disc := r.amount; v_label := r.label;
  end if;

  insert into bookings(shop_id, customer_id, customer_name, customer_phone, service_id, service_name, professional_id,
    professional_name, date, start_min, duration_min, price, discount, promo, loyalty_redeemed, status, note, origin)
  values (s.id, cu.id, trim(p_name), ph, sv.id, sv.name, pr.id, pr.name, p_date, p_start, sv.duration_min, sv.price,
    v_disc, v_label, v_loy,
    case when coalesce((s.booking->>'require_confirm')::boolean, false) then 'pendente' else 'confirmado' end,
    left(coalesce(p_note, ''), 300), 'online')
  returning * into b;
  if cu.id is not null and cu.name is distinct from trim(p_name) then update customers set name = trim(p_name) where id = cu.id; end if;

  return json_build_object('code', b.code, 'date', b.date, 'start_min', b.start_min, 'service', b.service_name,
    'professional', b.professional_name, 'price', b.price, 'discount', b.discount, 'total', b.total,
    'status', b.status, 'promo', b.promo, 'loyalty', b.loyalty_redeemed);
end $$;

create or replace function public.my_bookings(p_slug text, p_phone text) returns json
language plpgsql stable security definer set search_path = public as $$
declare s shops; ph text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
begin
  select * into s from shops where slug = lower(p_slug) and active;
  if s.id is null or length(ph) < 10 then return '[]'::json; end if;
  return coalesce((select json_agg(x order by x.date, x.start_min) from (
    select code, date, start_min, service_name as service, professional_name as professional, total, status
    from bookings where shop_id = s.id and customer_phone = ph
      and date >= (now() at time zone s.timezone)::date and status in ('pendente','confirmado')) x), '[]');
end $$;

create or replace function public.cancel_booking(p_slug text, p_code text, p_phone text) returns json
language plpgsql security definer set search_path = public as $$
declare s shops; b bookings; ph text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
begin
  select * into s from shops where slug = lower(p_slug) and active;
  select * into b from bookings where shop_id = s.id and code = upper(trim(p_code)) and customer_phone = ph
    and status in ('pendente','confirmado');
  if b.id is null then raise exception 'Agendamento não encontrado'; end if;
  if b.date + make_interval(mins => b.start_min) <
     (now() at time zone s.timezone) + make_interval(hours => coalesce((s.booking->>'cancel_hours')::int, 0)) then
    raise exception 'Prazo para cancelar online já passou. Fale com a barbearia.'; end if;
  update bookings set status = 'cancelado' where id = b.id;
  return json_build_object('ok', true);
end $$;

create or replace function public.slug_available(p_slug text) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists(select 1 from shops where slug = lower(p_slug))
$$;

revoke all on function public.best_discount(shops, uuid, numeric, date, int, text) from public, anon, authenticated;
grant execute on function public.get_public_shop(text), public.get_busy(text, date, date),
  public.check_coupon(text, text, uuid, date, int), public.loyalty_status(text, text),
  public.create_booking(text, uuid, uuid, date, int, text, text, text, text),
  public.my_bookings(text, text), public.cancel_booking(text, text, text), public.slug_available(text)
  to anon, authenticated;

-- ---------- imagens ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 3145728, array['image/png','image/jpeg','image/webp','image/gif','image/svg+xml'])
on conflict (id) do nothing;

create policy media_owner_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and exists (select 1 from public.shops where id::text = (storage.foldername(name))[1] and owner_id = auth.uid()));
create policy media_owner_upd on storage.objects for update to authenticated
  using (bucket_id = 'media' and exists (select 1 from public.shops where id::text = (storage.foldername(name))[1] and owner_id = auth.uid()));
create policy media_owner_del on storage.objects for delete to authenticated
  using (bucket_id = 'media' and exists (select 1 from public.shops where id::text = (storage.foldername(name))[1] and owner_id = auth.uid()));

-- ---------- tempo real (agenda do painel) ----------
alter publication supabase_realtime add table public.bookings;
