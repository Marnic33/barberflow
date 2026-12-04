# BarberFlow

Agenda online multi-barbearia (SaaS): página de agendamento do cliente + painel do barbeiro.

**Stack:** React + Vite + TypeScript + Tailwind · Supabase (Postgres, Auth, Storage, Realtime) · Vercel.

## Rotas
- `/` — página de venda do BarberFlow
- `/b/:slug` — página pública de cada barbearia (agendar, promoções, propaganda, fidelidade, meus horários)
- `/admin` — login/cadastro e painel: Agenda, Clientes, Serviços, Equipe, Horários, Promoções, Fidelidade, WhatsApp, Propaganda, Aparência, Relatórios, Configurações

## Banco
Rode `supabase/migrations/0001_init.sql` no SQL Editor do Supabase (ou pelo MCP).
O cliente sem login só acessa funções `security definer` (`get_public_shop`, `get_busy`, `create_booking`,
`check_coupon`, `loyalty_status`, `my_bookings`, `cancel_booking`). As tabelas só são lidas pelo dono (RLS).

## Variáveis de ambiente (Vercel)
```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=...
```

## Supabase Auth
Em Authentication › URL Configuration, coloque a URL da Vercel em **Site URL** e `https://SEU-DOMINIO/admin` em Redirect URLs.
