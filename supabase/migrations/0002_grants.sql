-- Projetos novos do Supabase não liberam as tabelas para a API automaticamente.
-- O RLS continua valendo: cada dono só enxerga as próprias linhas.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
