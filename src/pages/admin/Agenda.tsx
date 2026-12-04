import { useCallback, useEffect, useMemo, useState } from 'react'
import { Ban, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { supabase, errText } from '../../lib/supabase'
import type { Block, Booking, Professional, Service } from '../../lib/types'
import { addDays, dateLabel, digits, money, nowIn, phoneFmt, toHM, toMin } from '../../lib/utils'
import { Button, Card, Empty, Field, Input, Modal, PageHead, Select, Textarea, toast, useConfirm } from '../../components/ui'
import { useShop } from './Admin'
import { STATUS, vars, WaBtn } from './shared'

export default function Agenda() {
  const { shop } = useShop()
  const today = nowIn(shop.timezone).date
  const [date, setDate] = useState(today)
  const [list, setList] = useState<Booking[]>([])
  const [blocks, setBlocks] = useState<Block[]>([])
  const [week, setWeek] = useState<Booking[]>([])
  const [pros, setPros] = useState<Professional[]>([])
  const [svcs, setSvcs] = useState<Service[]>([])
  const [proF, setProF] = useState('all')
  const [edit, setEdit] = useState<Partial<Booking> | null>(null)
  const [blockOpen, setBlockOpen] = useState(false)
  const confirm = useConfirm()

  const load = useCallback(async () => {
    const [b, k, w] = await Promise.all([
      supabase.from('bookings').select('*').eq('shop_id', shop.id).eq('date', date).order('start_min'),
      supabase.from('blocks').select('*').eq('shop_id', shop.id).eq('date', date),
      supabase.from('bookings').select('*').eq('shop_id', shop.id).gte('date', today).lte('date', addDays(today, 6)).in('status', ['pendente', 'confirmado']),
    ])
    setList((b.data as Booking[]) || []); setBlocks((k.data as Block[]) || []); setWeek((w.data as Booking[]) || [])
  }, [shop.id, date, today])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    Promise.all([
      supabase.from('professionals').select('*').eq('shop_id', shop.id).order('sort'),
      supabase.from('services').select('*').eq('shop_id', shop.id).order('sort'),
    ]).then(([p, s]) => { setPros((p.data as Professional[]) || []); setSvcs((s.data as Service[]) || []) })
    const ch = supabase.channel(`bk-${shop.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings', filter: `shop_id=eq.${shop.id}` }, (p) => {
        if (p.eventType === 'INSERT' && (p.new as Booking).origin === 'online') toast(`Novo agendamento: ${(p.new as Booking).customer_name} · ${toHM((p.new as Booking).start_min)}`)
        load()
      }).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [shop.id, load])

  const shown = list.filter((b) => proF === 'all' || b.professional_id === proF)
  const live = shown.filter((b) => b.status !== 'cancelado')
  const prev = live.filter((b) => b.status !== 'faltou').reduce((s, b) => s + Number(b.total), 0)
  const got = shown.filter((b) => b.status === 'concluido').reduce((s, b) => s + Number(b.total), 0)
  const pending = week.filter((b) => b.status === 'pendente')

  async function setStatus(b: Booking, status: Booking['status']) {
    const { error } = await supabase.from('bookings').update({ status }).eq('id', b.id)
    if (error) return toast(errText(error), 'err')
    load()
  }
  async function del(id: string) { const { error } = await supabase.from('bookings').delete().eq('id', id); if (error) toast(errText(error), 'err'); else load() }
  async function delBlock(id: string) { await supabase.from('blocks').delete().eq('id', id); load() }

  return (
    <>
      <PageHead title="Agenda" sub={dateLabel(date, shop.locale)} action={
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={() => setBlockOpen(true)}><Ban className="h-4 w-4" />Bloquear</Button>
          <Button onClick={() => setEdit({ date, status: 'confirmado', origin: 'painel' })}><Plus className="h-4 w-4" />Novo agendamento</Button>
        </div>} />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Button variant="soft" size="sm" onClick={() => setDate(addDays(date, -1))} aria-label="Dia anterior"><ChevronLeft className="h-4 w-4" /></Button>
        <Input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="!h-9 !w-auto" />
        <Button variant="soft" size="sm" onClick={() => setDate(addDays(date, 1))} aria-label="Próximo dia"><ChevronRight className="h-4 w-4" /></Button>
        {date !== today && <Button variant="ghost" size="sm" onClick={() => setDate(today)}>Hoje</Button>}
      </div>

      {pending.length > 0 && (
        <Card className="mb-5 border-amber-500/30 bg-amber-500/5">
          <b className="text-amber-300">{pending.length} pedido(s) aguardando confirmação</b>
          <div className="mt-3 grid gap-2">{pending.map((b) => (
            <div key={b.id} className="flex flex-wrap items-center gap-2 text-sm"><span className="font-bold text-white">{dateLabel(b.date, shop.locale, { day: 'numeric', month: 'short' })} {toHM(b.start_min)}</span>{b.customer_name} · {b.service_name}
              <Button size="sm" onClick={() => setStatus(b, 'confirmado')}>Confirmar</Button>
              <WaBtn shop={shop} phone={b.customer_phone} tpl="confirm" v={vars(shop, b)} label="Avisar" /></div>))}</div>
        </Card>
      )}

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[['Atendimentos', String(live.length)], ['Previsto no dia', money(prev, shop)], ['Recebido (concluídos)', money(got, shop)], ['Próximos 7 dias', String(week.length)]].map(([k, v]) => (
          <div key={k} className="rounded-2xl border border-white/10 bg-zinc-900/70 p-4"><div className="text-xs font-semibold text-zinc-400">{k}</div><div className="mt-1 whitespace-nowrap font-display text-3xl text-white">{v}</div></div>
        ))}
      </div>

      <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto">
        {[{ id: 'all', name: 'Todos' }, ...pros].map((p) => (
          <button key={p.id} onClick={() => setProF(p.id)} className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold ${proF === p.id ? 'border-brand bg-brand/15 text-white' : 'border-white/10 text-zinc-400'}`}>{p.name}</button>
        ))}
      </div>

      {blocks.length > 0 && <div className="mb-3 grid gap-2">{blocks.map((k) => (
        <div key={k.id} className="flex items-center gap-3 rounded-xl border border-dashed border-white/15 p-3 text-sm text-zinc-400">
          <Ban className="h-4 w-4" /><span className="flex-1">Bloqueado {k.start_min == null ? 'o dia todo' : `${toHM(k.start_min)}–${toHM(k.end_min ?? 1440)}`} · {pros.find((p) => p.id === k.professional_id)?.name || 'todos'}{k.reason ? ` · ${k.reason}` : ''}</span>
          <button onClick={() => delBlock(k.id)} className="text-zinc-500 hover:text-white" aria-label="Remover bloqueio"><Trash2 className="h-4 w-4" /></button></div>))}</div>}

      {shown.length === 0 ? <Empty title="Nenhum agendamento neste dia" text="Compartilhe seu link de agendamento no Instagram e no status do WhatsApp." /> : (
        <div className="grid gap-2">
          {shown.map((b) => (
            <div key={b.id} className={`grid gap-3 rounded-2xl border border-white/10 bg-zinc-900/70 p-4 sm:grid-cols-[84px_1fr_auto] ${b.status === 'cancelado' ? 'opacity-50' : ''}`}>
              <div className="font-display text-3xl leading-none text-white">{toHM(b.start_min)}<div className="mt-1 font-sans text-xs text-zinc-500">{b.duration_min} min</div></div>
              <div>
                <div className="flex flex-wrap items-center gap-2"><b className="text-lg text-white">{b.customer_name || 'Sem nome'}</b><span className={`rounded-full px-2 py-0.5 text-xs font-bold ${STATUS[b.status].cls}`}>{STATUS[b.status].label}</span>
                  {b.loyalty_redeemed && <span className="rounded-full bg-brand/15 px-2 py-0.5 text-xs font-bold text-brand">Fidelidade</span>}
                  {b.origin === 'online' && <span className="text-xs text-zinc-500">online</span>}</div>
                <div className="text-sm text-zinc-400">{b.service_name} · {b.professional_name} · <b className="text-zinc-200">{money(b.total, shop)}</b>{b.discount > 0 ? ` (−${money(b.discount, shop)} ${b.promo || ''})` : ''}{b.customer_phone ? ` · ${phoneFmt(b.customer_phone)}` : ''}</div>
                {b.note && <div className="mt-1 text-sm italic text-zinc-300">“{b.note}”</div>}
                {b.customer_phone && b.status !== 'cancelado' && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <WaBtn shop={shop} phone={b.customer_phone} tpl="confirm" v={vars(shop, b)} label="Confirmar" />
                    <WaBtn shop={shop} phone={b.customer_phone} tpl="reminder" v={vars(shop, b)} label="Lembrete" />
                    {b.status === 'concluido' && <WaBtn shop={shop} phone={b.customer_phone} tpl="thanks" v={vars(shop, b)} label="Agradecer" />}
                  </div>)}
              </div>
              <div className="flex flex-wrap items-start gap-2 sm:justify-end">
                <Select value={b.status} onChange={(e) => setStatus(b, e.target.value as Booking['status'])} className="!h-9 !w-auto !text-sm" aria-label="Status">
                  {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </Select>
                <Button variant="soft" size="sm" onClick={() => setEdit(b)}>Editar</Button>
                <Button variant="danger" size="sm" onClick={() => confirm(b.id, () => del(b.id))} aria-label="Excluir"><Trash2 className="h-4 w-4" /></Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {edit && <BookingModal b={edit} pros={pros} svcs={svcs} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load() }} />}
      <BlockModal open={blockOpen} date={date} pros={pros} onClose={() => setBlockOpen(false)} onSaved={() => { setBlockOpen(false); load() }} />
    </>
  )
}

function BookingModal({ b, pros, svcs, onClose, onSaved }: { b: Partial<Booking>; pros: Professional[]; svcs: Service[]; onClose: () => void; onSaved: () => void }) {
  const { shop } = useShop()
  const [f, setF] = useState({
    customer_name: b.customer_name || '', customer_phone: b.customer_phone || '', service_id: b.service_id || svcs.find((s) => s.active !== false)?.id || '',
    professional_id: b.professional_id || pros.find((p) => p.active !== false)?.id || '', date: b.date || '', time: b.start_min != null ? toHM(b.start_min) : '',
    price: b.price != null ? String(b.price) : '', discount: b.discount ? String(b.discount) : '', status: b.status || 'confirmado', note: b.note || '', payment: b.payment || '',
  })
  const [busy, setBusy] = useState(false)
  const svc = svcs.find((s) => s.id === f.service_id)
  const priceShown = f.price !== '' ? f.price : svc ? String(svc.price) : ''
  const [sugg, setSugg] = useState<{ name: string; phone: string }[]>([])
  useEffect(() => {
    const q = f.customer_name.trim()
    if (b.id || q.length < 2) { setSugg([]); return }
    const t = setTimeout(async () => {
      const { data } = await supabase.from('customers').select('name,phone').eq('shop_id', shop.id).or(`name.ilike.%${q.replace(/[,%()]/g, '')}%,phone.ilike.%${digits(q) || 'x'}%`).limit(5)
      setSugg((data as { name: string; phone: string }[]) || [])
    }, 300)
    return () => clearTimeout(t)
  }, [f.customer_name, shop.id, b.id])

  async function save() {
    const st = toMin(f.time)
    if (!f.customer_name.trim() || !svc || !f.professional_id || !f.date || st == null) return toast('Preencha cliente, serviço, profissional, dia e horário', 'err')
    const pro = pros.find((p) => p.id === f.professional_id)!
    const dur = b.id && b.service_id === svc.id ? b.duration_min! : svc.duration_min
    const { data: clash } = await supabase.from('bookings').select('id,start_min,duration_min').eq('professional_id', pro.id).eq('date', f.date).neq('status', 'cancelado').lt('start_min', st + dur)
    const real = ((clash as { id: string; start_min: number; duration_min: number }[]) || []).filter((x) => x.id !== b.id && x.start_min + x.duration_min > st)
    if (real.length && !window.confirm('Esse profissional já tem atendimento nesse horário. Salvar mesmo assim?')) return
    setBusy(true)
    const row = {
      shop_id: shop.id, customer_name: f.customer_name.trim(), customer_phone: f.customer_phone, service_id: svc.id, service_name: svc.name,
      professional_id: pro.id, professional_name: pro.name, date: f.date, start_min: st, duration_min: dur,
      price: Number(priceShown) || 0, discount: Number(f.discount) || 0, status: f.status, note: f.note, payment: f.payment, origin: b.origin || 'painel',
    }
    const { error } = b.id ? await supabase.from('bookings').update(row).eq('id', b.id) : await supabase.from('bookings').insert(row)
    setBusy(false)
    if (error) return toast(errText(error), 'err')
    toast('Agendamento salvo'); onSaved()
  }
  return (
    <Modal open onClose={onClose} title={b.id ? 'Editar agendamento' : 'Novo agendamento'}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Cliente" className="relative">
          <Input value={f.customer_name} onChange={(e) => setF({ ...f, customer_name: e.target.value })} />
          {sugg.length > 0 && <div className="absolute z-10 mt-1 w-full rounded-xl border border-white/10 bg-zinc-800 p-1">{sugg.map((s) => (
            <button key={s.phone} type="button" className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-white/10" onClick={() => { setF({ ...f, customer_name: s.name, customer_phone: s.phone }); setSugg([]) }}>{s.name} · {phoneFmt(s.phone)}</button>))}</div>}
        </Field>
        <Field label="WhatsApp"><Input inputMode="tel" value={f.customer_phone} onChange={(e) => setF({ ...f, customer_phone: e.target.value })} /></Field>
        <Field label="Serviço"><Select value={f.service_id} onChange={(e) => setF({ ...f, service_id: e.target.value, price: '' })}>{svcs.map((s) => <option key={s.id} value={s.id}>{s.name} · {money(s.price, shop)}</option>)}</Select></Field>
        <Field label="Profissional"><Select value={f.professional_id} onChange={(e) => setF({ ...f, professional_id: e.target.value })}>{pros.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
        <Field label="Dia"><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Horário"><Input type="time" step={300} value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
        <Field label="Valor"><Input type="number" min={0} step="0.01" value={priceShown} onChange={(e) => setF({ ...f, price: e.target.value })} /></Field>
        <Field label="Desconto"><Input type="number" min={0} step="0.01" value={f.discount} onChange={(e) => setF({ ...f, discount: e.target.value })} /></Field>
        <Field label="Status"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as Booking['status'] })}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
        <Field label="Pagamento"><Select value={f.payment} onChange={(e) => setF({ ...f, payment: e.target.value })}>{['', 'Pix', 'Dinheiro', 'Cartão de débito', 'Cartão de crédito', 'Outro'].map((p) => <option key={p} value={p}>{p || '—'}</option>)}</Select></Field>
        <Field label="Observação" className="sm:col-span-2"><Textarea value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
      </div>
      <div className="mt-6 flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button loading={busy} onClick={save}>Salvar</Button></div>
    </Modal>
  )
}

function BlockModal({ open, date, pros, onClose, onSaved }: { open: boolean; date: string; pros: Professional[]; onClose: () => void; onSaved: () => void }) {
  const { shop } = useShop()
  const [f, setF] = useState({ pro: '', date, full: true, from: '12:00', to: '14:00', reason: '', until: '' })
  useEffect(() => { setF((x) => ({ ...x, date })) }, [date])
  const days = useMemo(() => {
    if (!f.until || f.until < f.date) return [f.date]
    const out: string[] = []; for (let d = f.date; d <= f.until && out.length < 62; d = addDays(d, 1)) out.push(d); return out
  }, [f.date, f.until])
  async function save() {
    const rows = days.map((d) => ({ shop_id: shop.id, professional_id: f.pro || null, date: d, start_min: f.full ? null : toMin(f.from), end_min: f.full ? null : toMin(f.to), reason: f.reason }))
    const { error } = await supabase.from('blocks').insert(rows)
    if (error) return toast(errText(error), 'err')
    toast(`${rows.length} bloqueio(s) criado(s)`); onSaved()
  }
  return (
    <Modal open={open} onClose={onClose} title="Bloquear horário">
      <p className="mb-4 text-sm text-zinc-400">Folga, feriado, médico, curso… O cliente não verá esses horários.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Quem"><Select value={f.pro} onChange={(e) => setF({ ...f, pro: e.target.value })}><option value="">Barbearia toda</option>{pros.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
        <Field label="Motivo"><Input value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} placeholder="Ex.: feriado" /></Field>
        <Field label="De"><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Até (opcional)"><Input type="date" value={f.until} onChange={(e) => setF({ ...f, until: e.target.value })} /></Field>
        <label className="flex items-center gap-2 text-sm font-semibold sm:col-span-2"><input type="checkbox" className="h-5 w-5 accent-[rgb(var(--brand))]" checked={f.full} onChange={(e) => setF({ ...f, full: e.target.checked })} />Dia inteiro</label>
        {!f.full && <><Field label="Das"><Input type="time" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></Field><Field label="Até"><Input type="time" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field></>}
      </div>
      <div className="mt-6 flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={save}>Bloquear {days.length > 1 ? `${days.length} dias` : ''}</Button></div>
    </Modal>
  )
}
