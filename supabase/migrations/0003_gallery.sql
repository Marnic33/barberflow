-- Galeria de fotos da barbearia (trabalhos, ambiente)
alter table public.shops add column if not exists gallery jsonb not null default '[]';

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
