import { createClient } from '@supabase/supabase-js'

export const env = (k) => process.env[k] || ''

/** cliente com a chave de serviço (só no servidor) */
export function admin() {
  const url = env('SUPABASE_URL') || env('VITE_SUPABASE_URL')
  const key = env('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) return null
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

export function send(res, status, body) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(body))
}

export const providers = () => ({
  ready: Boolean(env('SUPABASE_SERVICE_ROLE_KEY')),
  asaas: Boolean(env('ASAAS_API_KEY') && env('SUPABASE_SERVICE_ROLE_KEY')),
  mercadopago: Boolean(env('MP_ACCESS_TOKEN') && env('SUPABASE_SERVICE_ROLE_KEY')),
})

const asaasBase = () => (env('ASAAS_ENV') === 'production' ? 'https://api.asaas.com/v3' : 'https://api-sandbox.asaas.com/v3')
export async function asaas(path, opts = {}) {
  const r = await fetch(asaasBase() + path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'BarberFlow', access_token: env('ASAAS_API_KEY'), ...(opts.headers || {}) },
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j?.errors?.[0]?.description || `Asaas respondeu ${r.status}`)
  return j
}

export async function mp(path, opts = {}) {
  const r = await fetch('https://api.mercadopago.com' + path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env('MP_ACCESS_TOKEN')}`, ...(opts.headers || {}) },
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j?.message || `Mercado Pago respondeu ${r.status}`)
  return j
}

export const isUuid = (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(s || ''))
