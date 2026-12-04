import { admin, env, isUuid, mp, send } from '../_lib.js'

// Configure no Mercado Pago: Suas integrações › Webhooks › URL https://SEU-DOMINIO/api/webhooks/mercadopago
// eventos: Pagamentos, Planos e assinaturas. Cada aviso é conferido direto na API do Mercado Pago.
export default async function handler(req, res) {
  const sb = admin()
  if (!sb || !env('MP_ACCESS_TOKEN')) return send(res, 200, { ok: false, reason: 'não configurado' })
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
  const q = req.query || {}
  const type = body.type || body.topic || q.type || q.topic
  const id = body?.data?.id || q['data.id'] || q.id
  if (!id) return send(res, 200, { ignored: true })

  const cycleMonths = async (shopId) => {
    const { data } = await sb.from('shops').select('billing_cycle').eq('id', shopId).maybeSingle()
    return data?.billing_cycle === 'yearly' ? 12 : 1
  }
  try {
    if (type === 'subscription_authorized_payment') {
      const ap = await mp(`/authorized_payments/${id}`)
      const pre = ap.preapproval_id ? await mp(`/preapproval/${ap.preapproval_id}`) : null
      const shopId = pre?.external_reference
      const approved = ap?.payment?.status === 'approved'
      if (approved && isUuid(shopId)) {
        await sb.rpc('apply_payment', { p_shop: shopId, p_provider: 'mercadopago', p_payment_id: String(ap.payment.id), p_amount: ap.transaction_amount, p_months: await cycleMonths(shopId), p_note: 'assinatura' })
      }
    } else if (type === 'subscription_preapproval') {
      const pre = await mp(`/preapproval/${id}`)
      if (isUuid(pre.external_reference)) await sb.from('shops').update({ billing_provider: 'mercadopago', provider_subscription_id: pre.id }).eq('id', pre.external_reference)
    } else if (type === 'payment') {
      const p = await mp(`/v1/payments/${id}`)
      if (p.status === 'approved' && isUuid(p.external_reference)) {
        await sb.rpc('apply_payment', { p_shop: p.external_reference, p_provider: 'mercadopago', p_payment_id: String(p.id), p_amount: p.transaction_amount, p_months: await cycleMonths(p.external_reference), p_note: 'pagamento' })
      }
    }
  } catch (e) {
    return send(res, 200, { error: e.message })
  }
  return send(res, 200, { ok: true })
}
