import { useEffect, useMemo, useState } from 'react'
import { Cake, Download, Search, Users } from 'lucide-react'
import { supabase, errText } from '../../lib/supabase'
import type { Booking, Customer } from '../../lib/types'
import { dateLabel, digits, money, nowIn, parseYmd, phoneFmt, toHM } from '../../lib/utils'
import { Button, Card, Empty, Field, Input, Modal, PageHead, Select, Textarea, toast } from '../../components/ui'
import { useShop } from './Admin'
import { STATUS, vars, WaBtn } from './shared'

type Sort = 'recent' | 'visits' | 'spent' | 'away' | 'birthday'

export default function Clientes() {
  const { shop } = useShop()
  const [list, setList] = useState<Customer[]>([])
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>('recent')
  const [open, setOpen] = useState<Customer | null>(null)
  const load = () => supabase.from('customers').select('*').eq('shop_id', shop.id).order('created_at', { ascending: false }).limit(2000)
    .then(({ data }) => setList((data as Customer[]) || []))
  useEffect(() => { load() }, [shop.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const today = nowIn(shop.timezone).date
  const month = Number(today.slice(5, 7))
  const daysSince = (d: string | null) => (d ? Math.round((parseYmd(today).getTime() - parseYmd(d).getTime()) / 864e5) : 9999)
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase(), dq = digits(q)
    let l = list.filter((c) => !t || c.name.toLowerCase().includes(t) || (dq && c.phone.includes(dq)))
    if (sort === 'birthday') l = l.filter((c) => c.birthday && Number(c.birthday.slice(5, 7)) === month)
    if (sort === 'away') l = l.filter((c) => c.visits > 0 && daysSince(c.last_visit) >= 30)
    const by: Record<Sort, (a: Customer, b: Customer) => number> = {
      recent: (a, b) => (b.last_visit || b.created_at).localeCompare(a.last_visit || a.created_at),
      visits: (a, b) => b.visits - a.visits, spent: (a, b) => Number(b.total_spent) - Number(a.total_spent),
      away: (a, b) => daysSince(b.last_visit) - daysSince(a.last_visit), birthday: (a, b) => (a.birthday || '').slice(8).localeCompare((b.birthday || '').slice(8)),
    }
    return [...l].sort(by[sort])
  }, [list, q, sort]) // eslint-disable-line react-hooks/exhaustive-deps

  function exportCsv() {
    const rows = [['Nome', 'WhatsApp', 'Visitas', 'Total gasto', 'Selos', 'Última visita', 'Aniversário', 'Observações'],
      ...shown.map((c) => [c.name, c.phone, c.visits, c.total_spent, c.stamps, c.last_visit || '', c.birthday || '', c.notes])]
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = `clientes-${shop.slug}.csv`; a.click()
  }

  const totalSpent = list.reduce((s, c) => s + Number(c.total_spent), 0)
  const away = list.filter((c) => c.visits > 0 && daysSince(c.last_visit) >= 30).length
  return (
    <>
      <PageHead title="Clientes" sub={`${list.length} cadastrados · ${away} sumidos há 30+ dias`} action={<Button variant="ghost" onClick={exportCsv}><Download className="h-4 w-4" />Exportar CSV</Button>} />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[['Clientes', list.length], ['Ticket médio', money(list.reduce((s, c) => s + c.visits, 0) ? totalSpent / list.reduce((s, c) => s + c.visits, 0) : 0, shop)], ['Voltaram 2+ vezes', list.filter((c) => c.visits >= 2).length], ['Aniversariantes do mês', list.filter((c) => c.birthday && Number(c.birthday.slice(5, 7)) === month).length]].map(([k, v]) => (
          <div key={k} className="rounded-2xl border border-white/10 bg-zinc-900/70 p-4"><div className="text-xs font-semibold text-zinc-400">{k}</div><div className="mt-1 whitespace-nowrap font-display text-3xl text-white">{v}</div></div>))}
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1"><Search className="absolute left-3 top-3 h-5 w-5 text-zinc-500" /><Input className="pl-10" placeholder="Buscar por nome ou telefone" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="!w-auto">
          <option value="recent">Mais recentes</option><option value="visits">Mais visitas</option><option value="spent">Mais gastaram</option>
          <option value="away">Sumidos (30+ dias)</option><option value="birthday">Aniversariantes do mês</option>
        </Select>
      </div>
      {shown.length === 0 ? <Empty icon={<Users />} title="Nenhum cliente aqui" text="Os clientes entram sozinhos quando agendam pelo link." /> : (
        <div className="grid gap-2">
          {shown.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-zinc-900/70 p-4">
              <button className="min-w-[180px] flex-1 text-left" onClick={() => setOpen(c)}>
                <b className="text-white">{c.name || 'Sem nome'}</b>{c.birthday && Number(c.birthday.slice(5, 7)) === month && <Cake className="ml-2 inline h-4 w-4 text-brand" />}
                <div className="text-sm text-zinc-400">{phoneFmt(c.phone)} · {c.visits} visita(s) · {money(c.total_spent, shop)}{shop.loyalty?.enabled ? ` · ${c.stamps}/${shop.loyalty.visits} selos` : ''}</div>
                <div className="text-xs text-zinc-500">{c.last_visit ? `Última visita há ${daysSince(c.last_visit)} dias` : 'Ainda sem atendimento concluído'}</div>
              </button>
              <div className="flex flex-wrap gap-2">
                {c.visits > 0 && daysSince(c.last_visit) >= 30 && <WaBtn shop={shop} phone={c.phone} tpl="comeback" v={vars(shop, null, c)} label="Chamar de volta" />}
                <WaBtn shop={shop} phone={c.phone} tpl="promo" v={vars(shop, null, c)} label="Promoção" />
              </div>
            </div>
          ))}
        </div>
      )}
      {open && <CustomerModal c={open} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); load() }} />}
    </>
  )
}

function CustomerModal({ c, onClose, onSaved }: { c: Customer; onClose: () => void; onSaved: () => void }) {
  const { shop } = useShop()
  const [f, setF] = useState({ name: c.name, phone: c.phone, birthday: c.birthday || '', notes: c.notes, stamps: String(c.stamps) })
  const [hist, setHist] = useState<Booking[]>([])
  useEffect(() => { supabase.from('bookings').select('*').eq('customer_id', c.id).order('date', { ascending: false }).limit(50).then(({ data }) => setHist((data as Booking[]) || [])) }, [c.id])
  async function save() {
    const { error } = await supabase.from('customers').update({ name: f.name, phone: digits(f.phone), birthday: f.birthday || null, notes: f.notes, stamps: Math.max(0, Number(f.stamps) || 0) }).eq('id', c.id)
    if (error) return toast(errText(error), 'err')
    toast('Cliente salvo'); onSaved()
  }
  return (
    <Modal open onClose={onClose} title={c.name || 'Cliente'}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="WhatsApp"><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="Aniversário"><Input type="date" value={f.birthday} onChange={(e) => setF({ ...f, birthday: e.target.value })} /></Field>
        <Field label="Selos de fidelidade" hint="Ajuste manual, se precisar."><Input type="number" min={0} value={f.stamps} onChange={(e) => setF({ ...f, stamps: e.target.value })} /></Field>
        <Field label="Anotações" className="sm:col-span-2" hint="Ex.: máquina 1 nas laterais, alergia a produto X."><Textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      </div>
      <div className="mt-5 flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Fechar</Button><Button onClick={save}>Salvar</Button></div>
      <h3 className="mt-6 mb-2 font-bold text-white">Histórico</h3>
      <Card className="!p-0">
        {hist.length === 0 ? <p className="p-4 text-sm text-zinc-500">Sem atendimentos.</p> : hist.map((b) => (
          <div key={b.id} className="flex items-center justify-between gap-2 border-b border-white/5 px-4 py-3 text-sm last:border-0">
            <span>{dateLabel(b.date, shop.locale, { day: 'numeric', month: 'short', year: '2-digit' })} {toHM(b.start_min)} · {b.service_name} · {b.professional_name}</span>
            <span className="flex items-center gap-2 whitespace-nowrap"><span className={`rounded-full px-2 py-0.5 text-xs font-bold ${STATUS[b.status].cls}`}>{STATUS[b.status].label}</span>{money(b.total, shop)}</span>
          </div>))}
      </Card>
    </Modal>
  )
}
