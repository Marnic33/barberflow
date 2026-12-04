import { admin, env, isUuid, send } from '../_lib.js'

// Configure no Asaas: Integrações › Webhooks › URL https://SEU-DOMINIO/api/webhooks/asaas
// e o mesmo "Token de autenticação" na variável ASAAS_WEBHOOK_TOKEN da Vercel.
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 200, { ok: true })
  const token = env('ASAAS_WEBHOOK_TOKEN')
  if (!token || req.headers['asaas-access-token'] !== token) return send(res, 401, { error: 'token inválido' })
  const sb = admin()
  if (!sb) return send(res, 503, { error: 'não configurado' })

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
  const { event, payment } = body
  if (!payment || !['PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED'].includes(event)) return send(res, 200, { ignored: true })

  let shopId = isUuid(payment.externalReference) ? payment.externalReference : null
  if (!shopId && payment.subscription) {
    const { data } = await sb.from('shops').select('id').eq('provider_subscription_id', payment.subscription).maybeSingle()
    shopId = data?.id || null
  }
  if (!shopId && payment.customer) {
    const { data } = await sb.from('shops').select('id').eq('provider_customer_id', payment.customer).maybeSingle()
    shopId = data?.id || null
  }
  if (!shopId) return send(res, 200, { ignored: 'barbearia não encontrada' })

  const { data: shop } = await sb.from('shops').select('billing_cycle').eq('id', shopId).maybeSingle()
  const { error } = await sb.rpc('apply_payment', {
    p_shop: shopId, p_provider: 'asaas', p_payment_id: payment.id, p_amount: payment.value,
    p_months: shop?.billing_cycle === 'yearly' ? 12 : 1, p_note: `${event} ${payment.billingType || ''}`.trim(),
  })
  if (error) return send(res, 500, { error: error.message })
  return send(res, 200, { ok: true })
}
