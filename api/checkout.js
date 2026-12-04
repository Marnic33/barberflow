import { admin, asaas, env, mp, providers, send } from './_lib.js'

// GET  /api/checkout          -> quais formas de pagamento estão ligadas
// POST /api/checkout          -> cria a assinatura e devolve o link de pagamento
//      { provider: 'asaas'|'mercadopago', plan: 'basico'|'pro', cycle: 'monthly'|'yearly', doc, email }
export default async function handler(req, res) {
  const pv = providers()
  if (req.method === 'GET') return send(res, 200, pv)
  if (req.method !== 'POST') return send(res, 405, { error: 'Método não permitido' })

  const sb = admin()
  if (!sb) return send(res, 503, { error: 'Pagamento online ainda não foi configurado.' })
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  const { data: auth } = await sb.auth.getUser(token)
  if (!auth?.user) return send(res, 401, { error: 'Sessão expirada. Entre de novo.' })

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
  const { provider, plan: planId, cycle = 'monthly', doc = '', email = '' } = body
  const { data: shop } = await sb.from('shops').select('*').eq('owner_id', auth.user.id).order('created_at').limit(1).maybeSingle()
  if (!shop) return send(res, 404, { error: 'Barbearia não encontrada.' })
  const { data: plan } = await sb.from('plans').select('*').eq('id', planId).eq('active', true).maybeSingle()
  if (!plan) return send(res, 400, { error: 'Plano inválido.' })

  const yearly = cycle === 'yearly'
  const value = Number(yearly ? plan.price_year : plan.price_month)
  const payerEmail = String(email || auth.user.email || '').trim()
  const appUrl = env('APP_URL') || `https://${req.headers.host}`
  const description = `BarberFlow ${plan.name} (${yearly ? 'anual' : 'mensal'}) — ${shop.name}`

  try {
    if (provider === 'asaas') {
      if (!pv.asaas) return send(res, 503, { error: 'Asaas ainda não foi configurado.' })
      const cpf = String(doc).replace(/\D/g, '')
      if (cpf.length !== 11 && cpf.length !== 14) return send(res, 400, { error: 'Informe um CPF ou CNPJ válido.' })
      let customer = shop.billing_provider === 'asaas' ? shop.provider_customer_id : null
      if (!customer) {
        const c = await asaas('/customers', { method: 'POST', body: JSON.stringify({ name: shop.name, cpfCnpj: cpf, email: payerEmail || undefined, externalReference: shop.id, notificationDisabled: false }) })
        customer = c.id
      }
      if (shop.billing_provider === 'asaas' && shop.provider_subscription_id) {
        await asaas(`/subscriptions/${shop.provider_subscription_id}`, { method: 'DELETE' }).catch(() => null)
      }
      const today = new Date().toISOString().slice(0, 10)
      const sub = await asaas('/subscriptions', {
        method: 'POST',
        body: JSON.stringify({ customer, billingType: 'UNDEFINED', value, nextDueDate: today, cycle: yearly ? 'YEARLY' : 'MONTHLY', description, externalReference: shop.id }),
      })
      const pays = await asaas(`/subscriptions/${sub.id}/payments`)
      const url = pays?.data?.[0]?.invoiceUrl
      await sb.from('shops').update({ billing_provider: 'asaas', provider_customer_id: customer, provider_subscription_id: sub.id, billing_doc: cpf, billing_email: payerEmail, billing_cycle: cycle, plan: plan.id }).eq('id', shop.id)
      if (!url) return send(res, 502, { error: 'Assinatura criada, mas o Asaas não devolveu o link. Tente de novo em instantes.' })
      return send(res, 200, { url })
    }

    if (provider === 'mercadopago') {
      if (!pv.mercadopago) return send(res, 503, { error: 'Mercado Pago ainda não foi configurado.' })
      if (!payerEmail) return send(res, 400, { error: 'Informe o e-mail da conta Mercado Pago.' })
      const pre = await mp('/preapproval', {
        method: 'POST',
        body: JSON.stringify({
          reason: description, external_reference: shop.id, payer_email: payerEmail,
          back_url: `${appUrl}/admin/assinatura?retorno=mercadopago`, status: 'pending',
          auto_recurring: { frequency: yearly ? 12 : 1, frequency_type: 'months', transaction_amount: value, currency_id: 'BRL' },
        }),
      })
      await sb.from('shops').update({ billing_provider: 'mercadopago', provider_subscription_id: pre.id, billing_email: payerEmail, billing_cycle: cycle, plan: plan.id }).eq('id', shop.id)
      return send(res, 200, { url: pre.init_point })
    }
  } catch (e) {
    return send(res, 502, { error: e.message || 'Falha ao falar com o meio de pagamento.' })
  }
  return send(res, 400, { error: 'Forma de pagamento inválida.' })
}
