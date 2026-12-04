import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, Copy, CreditCard, MessageCircle } from 'lucide-react'
import { supabase, errText } from '../../lib/supabase'
import type { Payment, Plan, PlatformSettings } from '../../lib/types'
import { dateLabel, money, waLink } from '../../lib/utils'
import { Button, Card, Field, Input, Modal, PageHead, toast } from '../../components/ui'
import { useShop } from './Admin'

const STATUS_TXT: Record<string, { t: string; cls: string }> = {
  teste: { t: 'Teste grátis', cls: 'bg-amber-500/15 text-amber-300' },
  ativa: { t: 'Ativa', cls: 'bg-emerald-500/15 text-emerald-300' },
  atrasada: { t: 'Em atraso', cls: 'bg-red-500/15 text-red-300' },
  bloqueada: { t: 'Vencida', cls: 'bg-red-500/15 text-red-300' },
  suspensa: { t: 'Suspensa', cls: 'bg-zinc-500/20 text-zinc-300' },
}
const PROVIDER: Record<string, string> = { asaas: 'Asaas', mercadopago: 'Mercado Pago', manual: 'Pix / direto' }

export default function Assinatura() {
  const { shop, reload } = useShop()
  const [params] = useSearchParams()
  const [plans, setPlans] = useState<Plan[]>([])
  const [cfg, setCfg] = useState<PlatformSettings | null>(null)
  const [pays, setPays] = useState<Payment[]>([])
  const [online, setOnline] = useState({ asaas: false, mercadopago: false })
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>(shop.billing_cycle || 'monthly')
  const [pick, setPick] = useState<Plan | null>(null)

  useEffect(() => {
    supabase.from('plans').select('*').eq('active', true).order('sort').then(({ data }) => setPlans((data as Plan[]) || []))
    supabase.from('platform_settings').select('*').eq('id', 1).maybeSingle().then(({ data }) => setCfg(data as PlatformSettings))
    supabase.from('payments').select('*').eq('shop_id', shop.id).order('paid_at', { ascending: false }).limit(24).then(({ data }) => setPays((data as Payment[]) || []))
    fetch('/api/checkout').then((r) => r.json()).then((j) => setOnline({ asaas: !!j.asaas, mercadopago: !!j.mercadopago })).catch(() => null)
    if (params.get('retorno')) { toast('Recebemos seu retorno. A confirmação do pagamento pode levar alguns minutos.'); setTimeout(reload, 4000) }
  }, [shop.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const st = STATUS_TXT[shop.shop_status || 'teste']
  const current = plans.find((p) => p.id === shop.plan)
  const yearlySave = (p: Plan) => Math.max(0, Math.round((1 - Number(p.price_year) / (Number(p.price_month) * 12)) * 100))

  return (
    <>
      <PageHead title="Assinatura" sub="Seu plano do BarberFlow." />
      <Card className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2"><span className={`rounded-full px-3 py-1 text-sm font-bold ${st.cls}`}>{st.t}</span><b className="text-lg text-white">Plano {current?.name || shop.plan}</b></div>
            <p className="mt-2 text-sm text-zinc-400">
              {shop.shop_status === 'teste' && shop.trial_ends_at && `Teste vai até ${dateLabel(shop.trial_ends_at, shop.locale, { day: 'numeric', month: 'long' })}. No teste você usa tudo do Pro.`}
              {shop.shop_status === 'ativa' && shop.paid_until && `Pago até ${dateLabel(shop.paid_until, shop.locale, { day: 'numeric', month: 'long', year: 'numeric' })}${shop.billing_provider ? ` · ${PROVIDER[shop.billing_provider] || shop.billing_provider}` : ''}.`}
              {(shop.shop_status === 'atrasada' || shop.shop_status === 'bloqueada') && 'Renove para reativar o agendamento online. Nada foi apagado.'}
              {shop.shop_status === 'suspensa' && 'Fale com o suporte do BarberFlow.'}
            </p>
          </div>
          <div className="flex rounded-xl border border-white/10 p-1">
            {(['monthly', 'yearly'] as const).map((c) => (
              <button key={c} onClick={() => setCycle(c)} className={`h-10 rounded-lg px-4 text-sm font-bold ${cycle === c ? 'bg-brand text-white' : 'text-zinc-400'}`}>{c === 'monthly' ? 'Mensal' : 'Anual'}</button>
            ))}
          </div>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {plans.map((p) => {
          const price = cycle === 'yearly' ? Number(p.price_year) : Number(p.price_month)
          const isCur = p.id === shop.plan && shop.shop_status === 'ativa'
          return (
            <Card key={p.id} className={p.id === 'pro' ? '!border-brand/60' : ''}>
              <div className="flex items-baseline justify-between gap-2"><h2 className="font-display text-3xl text-white">{p.name}</h2>{p.id === 'pro' && <span className="rounded-full bg-brand px-3 py-1 text-xs font-bold text-white">Mais completo</span>}</div>
              <div className="mt-3 flex items-baseline gap-1"><span className="font-display text-5xl text-white">{money(price)}</span><span className="text-zinc-400">/{cycle === 'yearly' ? 'ano' : 'mês'}</span></div>
              {cycle === 'yearly' && yearlySave(p) > 0 && <p className="text-sm font-semibold text-emerald-400">Economize {yearlySave(p)}% · equivale a {money(price / 12)}/mês</p>}
              <ul className="mt-4 grid gap-2">{(p.features || []).map((f) => <li key={f} className="flex gap-2 text-zinc-300"><Check className="h-5 w-5 shrink-0 text-brand" />{f}</li>)}</ul>
              <Button className="mt-5 w-full" size="lg" variant={isCur ? 'ghost' : 'primary'} onClick={() => setPick(p)}>{isCur ? 'Renovar / trocar pagamento' : `Assinar ${p.name}`}</Button>
            </Card>
          )
        })}
      </div>

      {pays.length > 0 && (
        <Card className="mt-6 !p-0">
          <h2 className="p-4 font-bold text-white">Pagamentos</h2>
          {pays.map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-3 border-t border-white/5 px-4 py-3 text-sm">
              <span>{new Date(p.paid_at).toLocaleDateString(shop.locale)} · {PROVIDER[p.provider] || p.provider} · {p.months} {p.months === 1 ? 'mês' : 'meses'}</span>
              <b className="whitespace-nowrap text-white">{money(p.amount)}</b>
            </div>
          ))}
        </Card>
      )}

      {pick && <PayModal plan={pick} cycle={cycle} online={online} cfg={cfg} onClose={() => setPick(null)} />}
    </>
  )
}

function PayModal({ plan, cycle, online, cfg, onClose }: { plan: Plan; cycle: 'monthly' | 'yearly'; online: { asaas: boolean; mercadopago: boolean }; cfg: PlatformSettings | null; onClose: () => void }) {
  const { shop } = useShop()
  const [doc, setDoc] = useState(shop.billing_doc || '')
  const [email, setEmail] = useState(shop.billing_email || '')
  const [busy, setBusy] = useState<string | null>(null)
  const price = cycle === 'yearly' ? Number(plan.price_year) : Number(plan.price_month)
  const label = `${plan.name} ${cycle === 'yearly' ? 'anual' : 'mensal'} — ${money(price)}`

  async function go(provider: 'asaas' | 'mercadopago') {
    setBusy(provider)
    try {
      const { data } = await supabase.auth.getSession()
      const r = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}` }, body: JSON.stringify({ provider, plan: plan.id, cycle, doc, email }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok || !j.url) throw new Error(j.error || 'Não foi possível abrir o pagamento.')
      window.location.href = j.url
    } catch (e) { toast(errText(e), 'err'); setBusy(null) }
  }
  const salesText = `${cfg?.sales_message || 'Olá! Quero assinar o BarberFlow.'}\nBarbearia: ${shop.name} (/b/${shop.slug})\nPlano: ${label}`
  const noOnline = !online.asaas && !online.mercadopago

  return (
    <Modal open onClose={onClose} title={`Assinar ${label}`}>
      {!noOnline && (
        <div className="grid gap-4">
          <Field label="E-mail para cobrança"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seu@email.com" /></Field>
          {online.asaas && <Field label="CPF ou CNPJ" hint="Exigido pelo Asaas para emitir a cobrança."><Input inputMode="numeric" value={doc} onChange={(e) => setDoc(e.target.value)} /></Field>}
          <div className="grid gap-2 sm:grid-cols-2">
            {online.asaas && <Button size="lg" loading={busy === 'asaas'} disabled={!!busy} onClick={() => go('asaas')}><CreditCard className="h-5 w-5" />Pix, boleto ou cartão</Button>}
            {online.mercadopago && <Button size="lg" variant="soft" loading={busy === 'mercadopago'} disabled={!!busy} onClick={() => go('mercadopago')}>Mercado Pago</Button>}
          </div>
          <p className="text-xs text-zinc-500">A renovação é automática todo {cycle === 'yearly' ? 'ano' : 'mês'}. A liberação acontece assim que o pagamento é confirmado.</p>
        </div>
      )}
      {(cfg?.sales_whatsapp || cfg?.pix_key) && (
        <div className={`${noOnline ? '' : 'mt-6 border-t border-white/10 pt-5'}`}>
          <b className="text-white">{noOnline ? 'Pagamento direto' : 'Ou pague direto'}</b>
          <p className="mt-1 text-sm text-zinc-400">Faça o Pix e mande o comprovante. A liberação é feita manualmente.</p>
          {cfg?.pix_key && (
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-white/5 p-3"><span className="flex-1 break-all font-mono text-sm text-white">{cfg.pix_key}</span>
              <Button size="sm" variant="soft" onClick={() => navigator.clipboard.writeText(cfg.pix_key).then(() => toast('Chave Pix copiada'))}><Copy className="h-4 w-4" /></Button></div>
          )}
          {cfg?.sales_whatsapp && <a href={waLink(cfg.sales_whatsapp, salesText)} target="_blank" rel="noopener" className="mt-3 inline-flex h-12 items-center gap-2 rounded-xl bg-emerald-600 px-5 font-bold text-white"><MessageCircle className="h-5 w-5" />Enviar comprovante no WhatsApp</a>}
        </div>
      )}
      {noOnline && !cfg?.sales_whatsapp && !cfg?.pix_key && <p className="text-zinc-400">As formas de pagamento ainda estão sendo configuradas. Tente novamente em breve.</p>}
    </Modal>
  )
}
