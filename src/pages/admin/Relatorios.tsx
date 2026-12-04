import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import type { Booking, Professional } from '../../lib/types'
import { addDays, dateLabel, money, nowIn, parseYmd, WDs } from '../../lib/utils'
import { Card, PageHead, Select } from '../../components/ui'
import { useShop } from './Admin'

export default function Relatorios() {
  const { shop } = useShop()
  const today = nowIn(shop.timezone).date
  const [period, setPeriod] = useState('30')
  const [rows, setRows] = useState<Booking[]>([])
  const [pros, setPros] = useState<Professional[]>([])
  const from = period === 'month' ? today.slice(0, 8) + '01' : period === 'lastmonth' ? lastMonth(today)[0] : addDays(today, -Number(period) + 1)
  const to = period === 'lastmonth' ? lastMonth(today)[1] : today
  useEffect(() => {
    supabase.from('bookings').select('*').eq('shop_id', shop.id).gte('date', from).lte('date', to).limit(5000).then(({ data }) => setRows((data as Booking[]) || []))
    supabase.from('professionals').select('*').eq('shop_id', shop.id).then(({ data }) => setPros((data as Professional[]) || []))
  }, [shop.id, from, to])

  const r = useMemo(() => {
    const done = rows.filter((b) => b.status === 'concluido')
    const revenue = done.reduce((s, b) => s + Number(b.total), 0)
    const disc = done.reduce((s, b) => s + Number(b.discount), 0)
    const closed = rows.filter((b) => ['concluido', 'faltou'].includes(b.status)).length
    const noShow = rows.filter((b) => b.status === 'faltou').length
    const canceled = rows.filter((b) => b.status === 'cancelado').length
    const online = rows.filter((b) => b.origin === 'online' && b.status !== 'cancelado').length
    const group = (key: (b: Booking) => string) => Object.entries(done.reduce<Record<string, { n: number; v: number }>>((a, b) => { const k = key(b) || '—'; a[k] = a[k] || { n: 0, v: 0 }; a[k].n++; a[k].v += Number(b.total); return a }, {})).sort((a, b) => b[1].v - a[1].v)
    const byDay: Record<string, number> = {}
    for (let d = from; d <= to; d = addDays(d, 1)) byDay[d] = 0
    done.forEach((b) => { byDay[b.date] = (byDay[b.date] || 0) + Number(b.total) })
    const byWd = Array(7).fill(0); rows.filter((b) => b.status !== 'cancelado').forEach((b) => byWd[parseYmd(b.date).getDay()]++)
    const byHour: Record<number, number> = {}; rows.filter((b) => b.status !== 'cancelado').forEach((b) => { const h = Math.floor(b.start_min / 60); byHour[h] = (byHour[h] || 0) + 1 })
    return { done, revenue, disc, noShowRate: closed ? noShow / closed : 0, canceled, online, svc: group((b) => b.service_name), pro: group((b) => b.professional_name), byDay, byWd, byHour }
  }, [rows, from, to])

  const maxDay = Math.max(1, ...Object.values(r.byDay)), maxWd = Math.max(1, ...r.byWd)
  const hours = Object.keys(r.byHour).map(Number).sort((a, b) => a - b), maxH = Math.max(1, ...Object.values(r.byHour))
  return (
    <>
      <PageHead title="Relatórios" sub={`${dateLabel(from, shop.locale, { day: 'numeric', month: 'short' })} – ${dateLabel(to, shop.locale, { day: 'numeric', month: 'short' })} · considera só atendimentos concluídos no faturamento`} action={
        <Select value={period} onChange={(e) => setPeriod(e.target.value)} className="!w-auto"><option value="7">Últimos 7 dias</option><option value="30">Últimos 30 dias</option><option value="90">Últimos 90 dias</option><option value="month">Este mês</option><option value="lastmonth">Mês passado</option></Select>} />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[['Faturamento', money(r.revenue, shop)], ['Atendimentos', r.done.length], ['Ticket médio', money(r.done.length ? r.revenue / r.done.length : 0, shop)], ['Taxa de faltas', `${Math.round(r.noShowRate * 100)}%`], ['Agendados online', r.online]].map(([k, v]) => (
          <div key={k} className="rounded-2xl border border-white/10 bg-zinc-900/70 p-4"><div className="text-xs font-semibold text-zinc-400">{k}</div><div className="mt-1 whitespace-nowrap font-display text-2xl text-white sm:text-3xl">{v}</div></div>))}
      </div>
      <Card className="mb-5">
        <h2 className="font-bold text-white">Faturamento por dia</h2>
        <div className="mt-4 flex h-44 items-end gap-[2px]">
          {Object.entries(r.byDay).map(([d, v]) => <div key={d} title={`${d}: ${money(v, shop)}`} className="flex-1 rounded-t bg-brand/80 hover:bg-brand" style={{ height: `${Math.max(2, (v / maxDay) * 100)}%`, opacity: v ? 1 : 0.25 }} />)}
        </div>
        <div className="mt-2 flex justify-between text-xs text-zinc-500"><span>{dateLabel(from, shop.locale, { day: 'numeric', month: 'short' })}</span><span>Maior dia: {money(maxDay === 1 ? 0 : maxDay, shop)}</span><span>{dateLabel(to, shop.locale, { day: 'numeric', month: 'short' })}</span></div>
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        <Rank title="Por serviço" rows={r.svc} fmt={(v) => money(v, shop)} />
        <Card><h2 className="font-bold text-white">Por profissional e comissão</h2>
          <div className="mt-3 grid gap-3">{r.pro.length === 0 && <p className="text-sm text-zinc-500">Sem dados no período.</p>}
            {r.pro.map(([name, x]) => { const pct = pros.find((p) => p.name === name)?.commission_pct || 0; return (
              <div key={name} className="flex items-center justify-between gap-3 text-sm"><span><b className="text-white">{name}</b> · {x.n} atend.</span><span className="text-right"><b className="text-white">{money(x.v, shop)}</b>{pct > 0 && <span className="block text-xs text-zinc-400">comissão {pct}%: {money((x.v * pct) / 100, shop)}</span>}</span></div>) })}</div></Card>
        <Card><h2 className="font-bold text-white">Movimento por dia da semana</h2>
          <div className="mt-3 grid gap-2">{r.byWd.map((n, i) => <Bar key={i} label={WDs[i]} pct={n / maxWd} value={String(n)} />)}</div></Card>
        <Card><h2 className="font-bold text-white">Horários mais procurados</h2>
          <div className="mt-3 grid gap-2">{hours.length === 0 && <p className="text-sm text-zinc-500">Sem dados no período.</p>}{hours.map((h) => <Bar key={h} label={`${String(h).padStart(2, '0')}h`} pct={r.byHour[h] / maxH} value={String(r.byHour[h])} />)}</div></Card>
      </div>
      <p className="mt-5 text-sm text-zinc-500">Descontos concedidos no período: {money(r.disc, shop)} · Cancelamentos: {r.canceled}</p>
    </>
  )
}
function Rank({ title, rows, fmt }: { title: string; rows: [string, { n: number; v: number }][]; fmt: (v: number) => string }) {
  const max = Math.max(1, ...rows.map(([, x]) => x.v))
  return <Card><h2 className="font-bold text-white">{title}</h2><div className="mt-3 grid gap-2">{rows.length === 0 && <p className="text-sm text-zinc-500">Sem dados no período.</p>}{rows.map(([k, x]) => <Bar key={k} label={`${k} (${x.n})`} pct={x.v / max} value={fmt(x.v)} />)}</div></Card>
}
function Bar({ label, pct, value }: { label: string; pct: number; value: string }) {
  return <div className="grid grid-cols-[minmax(0,140px)_1fr_auto] items-center gap-3 text-sm"><span className="truncate text-zinc-300">{label}</span><div className="h-3 rounded-full bg-white/5"><div className="h-3 rounded-full bg-brand" style={{ width: `${Math.max(2, pct * 100)}%` }} /></div><span className="whitespace-nowrap text-right font-semibold text-white">{value}</span></div>
}
function lastMonth(today: string): [string, string] {
  const d = parseYmd(today); const first = new Date(d.getFullYear(), d.getMonth() - 1, 1); const last = new Date(d.getFullYear(), d.getMonth(), 0)
  const f = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
  return [f(first), f(last)]
}
