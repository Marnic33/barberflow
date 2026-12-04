import { useEffect, useMemo, useState } from 'react'
import { ExternalLink, Search, Shield } from 'lucide-react'
import { supabase, errText } from '../../lib/supabase'
import type { Plan, PlatformSettings, ShopStatus } from '../../lib/types'
import { money, phoneFmt, waLink } from '../../lib/utils'
import { Button, Card, Empty, Field, Input, Modal, PageHead, Select, Textarea, Toggle, toast } from '../../components/ui'

type Row = {
  id: string; slug: string; name: string; whatsapp: string; plan: string; active: boolean; trial_ends_at: string | null; paid_until: string | null
  billing_cycle: string; billing_provider: string | null; admin_note: string; created_at: string; status: ShopStatus; owner_email: string | null
  bookings_30d: number; pros: number; last_payment: string | null
}
const ST: Record<ShopStatus, string> = { teste: 'bg-amber-500/15 text-amber-300', ativa: 'bg-emerald-500/15 text-emerald-300', atrasada: 'bg-orange-500/15 text-orange-300', bloqueada: 'bg-red-500/15 text-red-300', suspensa: 'bg-zinc-500/20 text-zinc-300' }
const d = (s: string | null) => (s ? new Date(s.length === 10 ? s + 'T12:00' : s).toLocaleDateString('pt-BR') : '—')

export default function Super() {
  const [state, setState] = useState<'loading' | 'login' | 'denied' | 'ok'>('loading')
  const [tab, setTab] = useState<'barbearias' | 'planos' | 'config'>('barbearias')
  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return setState('login')
      const { data: a } = await supabase.from('platform_admins').select('user_id').eq('user_id', data.session.user.id).maybeSingle()
      setState(a ? 'ok' : 'denied')
    })
  }, [])
  if (state === 'loading') return <div className="grid min-h-screen place-items-center text-zinc-500">Carregando…</div>
  if (state !== 'ok') return (
    <div className="grid min-h-screen place-items-center p-6 text-center"><div>
      <Shield className="mx-auto h-10 w-10 text-zinc-500" /><h1 className="mt-3 font-display text-3xl text-white">Painel SaaS</h1>
      <p className="mt-2 text-zinc-400">{state === 'login' ? 'Entre com sua conta de administrador.' : 'Sua conta não é administradora da plataforma.'}</p>
      <a href="/admin" className="mt-5 inline-block rounded-xl bg-brand px-5 py-3 font-bold text-white">Ir para o login</a></div></div>
  )
  return (
    <div className="min-h-screen bg-[#0b0b0d]">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0e0e11]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <div className="flex items-center gap-2 font-display text-xl text-white"><img src="/favicon.svg" alt="" className="h-8 w-8" />BarberFlow <span className="font-sans text-sm font-bold text-amber-300">SaaS</span></div>
          <nav className="no-scrollbar flex flex-1 gap-1 overflow-x-auto">
            {(['barbearias', 'planos', 'config'] as const).map((t) => <button key={t} onClick={() => setTab(t)} className={`shrink-0 rounded-xl px-4 py-2 text-sm font-bold ${tab === t ? 'bg-brand text-white' : 'text-zinc-400 hover:bg-white/5'}`}>{t === 'barbearias' ? 'Barbearias' : t === 'planos' ? 'Planos' : 'Configurações'}</button>)}
          </nav>
          <a href="/admin" className="text-sm font-semibold text-zinc-400">Minha barbearia</a>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-10">{tab === 'barbearias' ? <Shops /> : tab === 'planos' ? <Plans /> : <Settings />}</main>
    </div>
  )
}

function Shops() {
  const [rows, setRows] = useState<Row[]>([])
  const [plans, setPlans] = useState<Plan[]>([])
  const [q, setQ] = useState('')
  const [f, setF] = useState<'todas' | ShopStatus>('todas')
  const [edit, setEdit] = useState<Row | null>(null)
  const load = () => supabase.rpc('super_shops').then(({ data, error }) => { if (error) toast(errText(error), 'err'); setRows((data as Row[]) || []) })
  useEffect(() => { load(); supabase.from('plans').select('*').order('sort').then(({ data }) => setPlans((data as Plan[]) || [])) }, [])

  const price = (r: Row) => { const p = plans.find((x) => x.id === r.plan); if (!p) return 0; return r.billing_cycle === 'yearly' ? Number(p.price_year) / 12 : Number(p.price_month) }
  const k = useMemo(() => {
    const by = (s: ShopStatus) => rows.filter((r) => r.status === s).length
    return { total: rows.length, ativa: by('ativa'), teste: by('teste'), atraso: by('atrasada') + by('bloqueada'), mrr: rows.filter((r) => r.status === 'ativa').reduce((s, r) => s + price(r), 0) }
  }, [rows, plans]) // eslint-disable-line react-hooks/exhaustive-deps
  const shown = rows.filter((r) => (f === 'todas' || r.status === f) && (!q || `${r.name} ${r.slug} ${r.owner_email}`.toLowerCase().includes(q.toLowerCase())))

  return (
    <>
      <PageHead title="Barbearias" sub="Clientes do BarberFlow, status da assinatura e pagamentos." />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[['Barbearias', k.total], ['Pagantes', k.ativa], ['Em teste', k.teste], ['Atraso / vencidas', k.atraso], ['Receita mensal (MRR)', money(k.mrr)]].map(([a, b]) => (
          <div key={a} className="rounded-2xl border border-white/10 bg-zinc-900/70 p-4"><div className="text-xs font-semibold text-zinc-400">{a}</div><div className="mt-1 whitespace-nowrap font-display text-3xl text-white">{b}</div></div>))}
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1"><Search className="absolute left-3 top-3 h-5 w-5 text-zinc-500" /><Input className="pl-10" placeholder="Buscar barbearia, link ou e-mail" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Select value={f} onChange={(e) => setF(e.target.value as typeof f)} className="!w-auto">
          <option value="todas">Todas</option><option value="teste">Em teste</option><option value="ativa">Ativas</option><option value="atrasada">Em atraso</option><option value="bloqueada">Vencidas</option><option value="suspensa">Suspensas</option>
        </Select>
      </div>
      {shown.length === 0 ? <Empty title="Nenhuma barbearia aqui" /> : (
        <div className="grid gap-2">{shown.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-zinc-900/70 p-4">
            <button className="min-w-[220px] flex-1 text-left" onClick={() => setEdit(r)}>
              <div className="flex flex-wrap items-center gap-2"><b className="text-white">{r.name}</b><span className={`rounded-full px-2 py-0.5 text-xs font-bold ${ST[r.status]}`}>{r.status}</span><span className="text-xs text-zinc-500">{plans.find((p) => p.id === r.plan)?.name || r.plan}</span></div>
              <div className="text-sm text-zinc-400">{r.owner_email || '—'} · /b/{r.slug}</div>
              <div className="text-xs text-zinc-500">Teste até {d(r.trial_ends_at)} · Pago até {d(r.paid_until)} · {r.bookings_30d} agend. em 30 dias · {r.pros} prof.{r.admin_note ? ` · ${r.admin_note}` : ''}</div>
            </button>
            <div className="flex gap-2">
              {r.whatsapp && <a href={waLink(r.whatsapp, `Olá, ${r.name}! Aqui é do BarberFlow.`)} target="_blank" rel="noopener" className="inline-flex h-9 items-center rounded-lg bg-emerald-600/15 px-3 text-sm font-bold text-emerald-300">{phoneFmt(r.whatsapp)}</a>}
              <a href={`/b/${r.slug}`} target="_blank" rel="noopener" className="grid h-9 w-9 place-items-center rounded-lg bg-white/5" aria-label="Abrir página"><ExternalLink className="h-4 w-4" /></a>
              <Button size="sm" variant="soft" onClick={() => setEdit(r)}>Gerenciar</Button>
            </div>
          </div>))}</div>
      )}
      {edit && <ShopModal r={edit} plans={plans} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load() }} />}
    </>
  )
}

function ShopModal({ r, plans, onClose, onSaved }: { r: Row; plans: Plan[]; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ plan: r.plan, active: r.active, trial_ends_at: r.trial_ends_at || '', paid_until: r.paid_until || '', billing_cycle: r.billing_cycle, admin_note: r.admin_note })
  const plan = plans.find((p) => p.id === f.plan)
  const [pay, setPay] = useState({ months: '1', amount: '', note: 'Pix' })
  const suggested = plan ? (Number(pay.months) >= 12 ? Number(plan.price_year) * Math.floor(Number(pay.months) / 12) : Number(plan.price_month) * Number(pay.months || 1)) : 0
  async function save() {
    const { error } = await supabase.from('shops').update({ ...f, trial_ends_at: f.trial_ends_at || null, paid_until: f.paid_until || null }).eq('id', r.id)
    if (error) return toast(errText(error), 'err')
    toast('Barbearia atualizada'); onSaved()
  }
  async function addPay() {
    const { error } = await supabase.rpc('super_add_payment', { p_shop: r.id, p_amount: Number(pay.amount || suggested), p_months: Number(pay.months) || 1, p_note: pay.note })
    if (error) return toast(errText(error), 'err')
    toast('Pagamento registrado e validade estendida'); onSaved()
  }
  return (
    <Modal open onClose={onClose} title={r.name}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Plano"><Select value={f.plan} onChange={(e) => setF({ ...f, plan: e.target.value })}>{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
        <Field label="Ciclo"><Select value={f.billing_cycle} onChange={(e) => setF({ ...f, billing_cycle: e.target.value })}><option value="monthly">Mensal</option><option value="yearly">Anual</option></Select></Field>
        <Field label="Teste grátis até"><Input type="date" value={f.trial_ends_at} onChange={(e) => setF({ ...f, trial_ends_at: e.target.value })} /></Field>
        <Field label="Pago até"><Input type="date" value={f.paid_until} onChange={(e) => setF({ ...f, paid_until: e.target.value })} /></Field>
        <Field label="Anotação interna" className="sm:col-span-2"><Input value={f.admin_note} onChange={(e) => setF({ ...f, admin_note: e.target.value })} placeholder="Ex.: vendido por indicação do João" /></Field>
        <div className="sm:col-span-2"><Toggle checked={f.active} onChange={(v) => setF({ ...f, active: v })} label="Conta ativa" hint="Desligar suspende a barbearia na hora." /></div>
      </div>
      <div className="mt-5 flex justify-end"><Button onClick={save}>Salvar alterações</Button></div>
      <div className="mt-6 border-t border-white/10 pt-5">
        <b className="text-white">Registrar pagamento direto (Pix, dinheiro)</b>
        <p className="text-sm text-zinc-400">Soma os meses à validade atual e entra no histórico da barbearia.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <Field label="Meses"><Select value={pay.months} onChange={(e) => setPay({ ...pay, months: e.target.value })}>{[1, 2, 3, 6, 12].map((m) => <option key={m} value={m}>{m}</option>)}</Select></Field>
          <Field label="Valor"><Input type="number" step="0.01" placeholder={suggested.toFixed(2)} value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} /></Field>
          <Field label="Forma"><Input value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} /></Field>
        </div>
        <Button className="mt-3" variant="soft" onClick={addPay}>Registrar {money(Number(pay.amount || suggested))}</Button>
      </div>
    </Modal>
  )
}

function Plans() {
  const [list, setList] = useState<Plan[]>([])
  const load = () => supabase.from('plans').select('*').order('sort').then(({ data }) => setList((data as Plan[]) || []))
  useEffect(() => { load() }, [])
  const set = (i: number, p: Partial<Plan>) => setList(list.map((x, j) => (j === i ? { ...x, ...p } : x)))
  async function save(p: Plan) {
    const { error } = await supabase.from('plans').update({ name: p.name, price_month: Number(p.price_month), price_year: Number(p.price_year), max_professionals: p.max_professionals || null, features: p.features, active: p.active }).eq('id', p.id)
    if (error) return toast(errText(error), 'err'); toast('Plano salvo')
  }
  return (
    <>
      <PageHead title="Planos" sub="Preços que aparecem na página de venda e na tela de assinatura." />
      <div className="grid gap-4 md:grid-cols-2">{list.map((p, i) => (
        <Card key={p.id}>
          <div className="grid gap-4">
            <Field label={`Nome (código: ${p.id})`}><Input value={p.name} onChange={(e) => set(i, { name: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Mensal (R$)"><Input type="number" step="0.01" value={p.price_month} onChange={(e) => set(i, { price_month: Number(e.target.value) })} /></Field>
              <Field label="Anual (R$)"><Input type="number" step="0.01" value={p.price_year} onChange={(e) => set(i, { price_year: Number(e.target.value) })} /></Field>
            </div>
            <Field label="Máx. de profissionais" hint="Vazio = ilimitado"><Input type="number" min={1} value={p.max_professionals ?? ''} onChange={(e) => set(i, { max_professionals: e.target.value ? Number(e.target.value) : null })} /></Field>
            <Field label="Itens do plano (um por linha)"><Textarea value={(p.features || []).join('\n')} onChange={(e) => set(i, { features: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) })} /></Field>
            <Toggle checked={p.active} onChange={(v) => set(i, { active: v })} label="Plano à venda" />
            <Button onClick={() => save(p)}>Salvar {p.name}</Button>
          </div>
        </Card>))}</div>
      <p className="mt-4 text-sm text-zinc-500">Mudar o preço vale para novas assinaturas. Quem já assina pelo Asaas ou Mercado Pago continua no valor antigo até assinar de novo.</p>
    </>
  )
}

function Settings() {
  const [s, setS] = useState<PlatformSettings | null>(null)
  useEffect(() => { supabase.from('platform_settings').select('*').eq('id', 1).maybeSingle().then(({ data }) => setS(data as PlatformSettings)) }, [])
  if (!s) return null
  async function save() {
    const { error } = await supabase.from('platform_settings').update({ trial_days: Number(s!.trial_days), grace_days: Number(s!.grace_days), sales_whatsapp: s!.sales_whatsapp, pix_key: s!.pix_key, sales_message: s!.sales_message }).eq('id', 1)
    if (error) return toast(errText(error), 'err'); toast('Configurações salvas')
  }
  return (
    <>
      <PageHead title="Configurações da plataforma" action={<Button onClick={save}>Salvar</Button>} />
      <Card>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Dias de teste grátis" hint="Vale para barbearias novas."><Input type="number" min={0} value={s.trial_days} onChange={(e) => setS({ ...s, trial_days: Number(e.target.value) })} /></Field>
          <Field label="Dias de tolerância após vencer" hint="Depois disso a agenda online pausa."><Input type="number" min={0} value={s.grace_days} onChange={(e) => setS({ ...s, grace_days: Number(e.target.value) })} /></Field>
          <Field label="WhatsApp de vendas"><Input value={s.sales_whatsapp} onChange={(e) => setS({ ...s, sales_whatsapp: e.target.value })} placeholder="(11) 90000-0000" /></Field>
          <Field label="Chave Pix para pagamento direto"><Input value={s.pix_key} onChange={(e) => setS({ ...s, pix_key: e.target.value })} /></Field>
          <Field label="Mensagem padrão de quem quer assinar" className="sm:col-span-2"><Textarea value={s.sales_message} onChange={(e) => setS({ ...s, sales_message: e.target.value })} /></Field>
        </div>
      </Card>
    </>
  )
}
