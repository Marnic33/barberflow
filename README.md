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

## Cobrança do SaaS
Rode as migrações em ordem: `0001` → `0005`. Para virar administrador da plataforma (painel `/super`):
```sql
insert into public.platform_admins (user_id) select id from auth.users where email = 'SEU-EMAIL';
```

Variáveis na Vercel (Settings › Environment Variables):
| Variável | Para quê |
|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | obrigatória para checkout e webhooks (Supabase › Settings › API Keys › secret) |
| `APP_URL` | endereço do app, ex.: `https://barberflow.com.br` |
| `ASAAS_API_KEY`, `ASAAS_ENV` (`sandbox` ou `production`), `ASAAS_WEBHOOK_TOKEN` | Asaas |
| `MP_ACCESS_TOKEN` | Mercado Pago (Access Token de produção ou teste) |

Webhooks:
- Asaas › Integrações › Webhooks: `https://SEU-DOMINIO/api/webhooks/asaas`, eventos de cobrança, token = `ASAAS_WEBHOOK_TOKEN`.
- Mercado Pago › Suas integrações › Webhooks: `https://SEU-DOMINIO/api/webhooks/mercadopago`, eventos Pagamentos e Planos/assinaturas.

Sem chaves, o app funciona só com venda direta: o barbeiro vê a chave Pix e o WhatsApp de vendas, e você registra o pagamento no `/super`.
