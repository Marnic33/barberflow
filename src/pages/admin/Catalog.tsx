import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Scissors, UserSquare2 } from 'lucide-react'
import { supabase, errText, uploadImage } from '../../lib/supabase'
import type { Professional, Service } from '../../lib/types'
import { HUES, initials, money, WDs } from '../../lib/utils'
import { Button, Empty, Field, ImageInput, Input, Modal, PageHead, Textarea, Toggle, toast, useConfirm } from '../../components/ui'
import { useShop } from './Admin'

function useList<T extends { id: string; sort: number }>(table: string) {
  const { shop } = useShop()
  const [list, setList] = useState<T[]>([])
  const load = () => supabase.from(table).select('*').eq('shop_id', shop.id).order('sort').order('created_at').then(({ data }) => setList((data as T[]) || []))
  useEffect(() => { load() }, [shop.id]) // eslint-disable-line react-hooks/exhaustive-deps
  async function move(i: number, d: -1 | 1) {
    const j = i + d; if (j < 0 || j >= list.length) return
    const a = list[i], b = list[j]
    await Promise.all([supabase.from(table).update({ sort: j }).eq('id', a.id), supabase.from(table).update({ sort: i }).eq('id', b.id)])
    load()
  }
  async function remove(id: string) { const { error } = await supabase.from(table).delete().eq('id', id); if (error) toast(errText(error), 'err'); else { toast('Removido'); load() } }
  async function toggle(id: string, active: boolean) { await supabase.from(table).update({ active }).eq('id', id); load() }
  return { list, load, move, remove, toggle }
}

const Order = ({ onUp, onDown }: { onUp: () => void; onDown: () => void }) => (
  <div className="flex flex-col"><button onClick={onUp} className="rounded p-1 text-zinc-500 hover:text-white" aria-label="Subir"><ArrowUp className="h-4 w-4" /></button><button onClick={onDown} className="rounded p-1 text-zinc-500 hover:text-white" aria-label="Descer"><ArrowDown className="h-4 w-4" /></button></div>
)

/* ---------------- serviços ---------------- */
export function Servicos() {
  const { shop } = useShop()
  const { list, load, move, remove, toggle } = useList<Service>('services')
  const [edit, setEdit] = useState<Partial<Service> | null>(null)
  const confirm = useConfirm()
  return (
    <>
      <PageHead title="Serviços" sub="Procedimentos, duração e preço que o cliente vê." action={<Button onClick={() => setEdit({ duration_min: 30, price: 0, active: true })}><Plus className="h-4 w-4" />Novo serviço</Button>} />
      {list.length === 0 ? <Empty icon={<Scissors />} title="Nenhum serviço" action={<Button onClick={() => setEdit({ duration_min: 30, price: 0, active: true })}>Criar o primeiro</Button>} /> : (
        <div className="grid gap-2">{list.map((s, i) => (
          <div key={s.id} className={`flex items-center gap-3 rounded-2xl border border-white/10 bg-zinc-900/70 p-3 ${s.active === false ? 'opacity-50' : ''}`}>
            <Order onUp={() => move(i, -1)} onDown={() => move(i, 1)} />
            {s.image_url ? <img src={s.image_url} alt="" className="h-14 w-14 rounded-xl object-cover" /> : <div className="grid h-14 w-14 place-items-center rounded-xl bg-white/5"><Scissors className="h-5 w-5 text-zinc-500" /></div>}
            <button className="flex-1 text-left" onClick={() => setEdit(s)}><b className="text-white">{s.name}</b><div className="text-sm text-zinc-400">{s.duration_min} min · {money(s.price, shop)}{s.description ? ` · ${s.description}` : ''}</div></button>
            <Toggle checked={s.active !== false} onChange={(v) => toggle(s.id, v)} />
            <Button variant="danger" size="sm" onClick={() => confirm(s.id, () => remove(s.id))}>Excluir</Button>
          </div>))}</div>
      )}
      {edit && <ServiceModal s={edit} count={list.length} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load() }} />}
    </>
  )
}

function ServiceModal({ s, count, onClose, onSaved }: { s: Partial<Service>; count: number; onClose: () => void; onSaved: () => void }) {
  const { shop } = useShop()
  const [f, setF] = useState({ name: s.name || '', description: s.description || '', duration_min: String(s.duration_min ?? 30), price: String(s.price ?? ''), image_url: s.image_url || null })
  const [up, setUp] = useState(false)
  async function save() {
    if (!f.name.trim() || !(Number(f.duration_min) >= 5)) return toast('Informe nome e duração (mín. 5 min)', 'err')
    const row = { shop_id: shop.id, name: f.name.trim(), description: f.description, duration_min: Number(f.duration_min), price: Number(f.price) || 0, image_url: f.image_url }
    const { error } = s.id ? await supabase.from('services').update(row).eq('id', s.id) : await supabase.from('services').insert({ ...row, sort: count })
    if (error) return toast(errText(error), 'err')
    toast('Serviço salvo'); onSaved()
  }
  return (
    <Modal open onClose={onClose} title={s.id ? 'Editar serviço' : 'Novo serviço'}>
      <div className="grid gap-4">
        <ImageInput label="Foto do serviço (opcional)" value={f.image_url} busy={up} onClear={() => setF({ ...f, image_url: null })}
          onPick={async (file) => { setUp(true); try { setF({ ...f, image_url: await uploadImage(shop.id, file, 'servico') }) } catch (e) { toast(errText(e), 'err') } setUp(false) }} />
        <Field label="Nome"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ex.: Degradê" /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Duração (min)"><Input type="number" min={5} step={5} value={f.duration_min} onChange={(e) => setF({ ...f, duration_min: e.target.value })} /></Field>
          <Field label={`Preço (${shop.currency})`}><Input type="number" min={0} step="0.01" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></Field>
        </div>
        <Field label="Descrição curta"><Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Ex.: inclui lavagem e finalização" /></Field>
      </div>
      <div className="mt-6 flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={save} disabled={up}>Salvar</Button></div>
    </Modal>
  )
}

/* ---------------- equipe ---------------- */
export function Equipe() {
  const { list, load, move, remove, toggle } = useList<Professional>('professionals')
  const [edit, setEdit] = useState<Partial<Professional> | null>(null)
  const [svcs, setSvcs] = useState<Service[]>([])
  const { shop } = useShop()
  const confirm = useConfirm()
  useEffect(() => { supabase.from('services').select('*').eq('shop_id', shop.id).order('sort').then(({ data }) => setSvcs((data as Service[]) || [])) }, [shop.id])
  return (
    <>
      <PageHead title="Equipe" sub="Cada profissional tem agenda própria. Dois clientes podem ser atendidos no mesmo horário por pessoas diferentes." action={<Button onClick={() => setEdit({ active: true, days_off: [] })}><Plus className="h-4 w-4" />Novo profissional</Button>} />
      {list.length === 0 ? <Empty icon={<UserSquare2 />} title="Ninguém na equipe" /> : (
        <div className="grid gap-2">{list.map((p, i) => (
          <div key={p.id} className={`flex items-center gap-3 rounded-2xl border border-white/10 bg-zinc-900/70 p-3 ${p.active === false ? 'opacity-50' : ''}`}>
            <Order onUp={() => move(i, -1)} onDown={() => move(i, 1)} />
            {p.photo_url ? <img src={p.photo_url} alt="" className="h-14 w-14 rounded-full object-cover" /> : <div className="grid h-14 w-14 place-items-center rounded-full font-bold text-white" style={{ background: HUES[i % HUES.length] }}>{initials(p.name)}</div>}
            <button className="flex-1 text-left" onClick={() => setEdit(p)}>
              <b className="text-white">{p.name}</b>
              <div className="text-sm text-zinc-400">{p.role || 'Profissional'}{p.days_off?.length ? ` · folga: ${p.days_off.map((d) => WDs[d]).join(', ')}` : ''}{p.commission_pct ? ` · comissão ${p.commission_pct}%` : ''}</div>
              <div className="text-xs text-zinc-500">{!p.service_ids?.length ? 'Faz todos os serviços' : `${p.service_ids.length} serviço(s)`}</div>
            </button>
            <Toggle checked={p.active !== false} onChange={(v) => toggle(p.id, v)} />
            <Button variant="danger" size="sm" onClick={() => confirm(p.id, () => remove(p.id))}>Excluir</Button>
          </div>))}</div>
      )}
      {edit && <ProModal p={edit} svcs={svcs} count={list.length} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load() }} />}
    </>
  )
}

function ProModal({ p, svcs, count, onClose, onSaved }: { p: Partial<Professional>; svcs: Service[]; count: number; onClose: () => void; onSaved: () => void }) {
  const { shop } = useShop()
  const [f, setF] = useState({ name: p.name || '', role: p.role || '', whatsapp: p.whatsapp || '', photo_url: p.photo_url || null, service_ids: p.service_ids || [], days_off: p.days_off || [], commission_pct: String(p.commission_pct ?? 0) })
  const [up, setUp] = useState(false)
  const tog = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v])
  async function save() {
    if (!f.name.trim()) return toast('Informe o nome', 'err')
    const row = { shop_id: shop.id, name: f.name.trim(), role: f.role, whatsapp: f.whatsapp, photo_url: f.photo_url, service_ids: f.service_ids.length ? f.service_ids : null, days_off: f.days_off, commission_pct: Number(f.commission_pct) || 0 }
    const { error } = p.id ? await supabase.from('professionals').update(row).eq('id', p.id) : await supabase.from('professionals').insert({ ...row, sort: count })
    if (error) return toast(errText(error), 'err')
    toast('Profissional salvo'); onSaved()
  }
  const chip = (on: boolean) => `rounded-full border px-3 py-1.5 text-sm font-semibold ${on ? 'border-brand bg-brand/15 text-white' : 'border-white/10 text-zinc-400'}`
  return (
    <Modal open onClose={onClose} title={p.id ? 'Editar profissional' : 'Novo profissional'}>
      <div className="grid gap-4">
        <ImageInput round label="Foto" value={f.photo_url} busy={up} onClear={() => setF({ ...f, photo_url: null })}
          onPick={async (file) => { setUp(true); try { setF({ ...f, photo_url: await uploadImage(shop.id, file, 'pro') }) } catch (e) { toast(errText(e), 'err') } setUp(false) }} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Especialidade"><Input value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} placeholder="Ex.: Degradê e barba" /></Field>
          <Field label="WhatsApp (opcional)"><Input value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} /></Field>
          <Field label="Comissão (%)" hint="Usada no relatório de repasse."><Input type="number" min={0} max={100} value={f.commission_pct} onChange={(e) => setF({ ...f, commission_pct: e.target.value })} /></Field>
        </div>
        <div><div className="mb-2 text-sm font-semibold text-zinc-300">Folga fixa na semana</div>
          <div className="flex flex-wrap gap-2">{WDs.map((d, i) => <button key={d} type="button" className={chip(f.days_off.includes(i))} onClick={() => setF({ ...f, days_off: tog(f.days_off, i) })}>{d}</button>)}</div></div>
        <div><div className="mb-2 text-sm font-semibold text-zinc-300">Serviços que faz <span className="font-normal text-zinc-500">(nenhum marcado = todos)</span></div>
          <div className="flex flex-wrap gap-2">{svcs.map((s) => <button key={s.id} type="button" className={chip(f.service_ids.includes(s.id))} onClick={() => setF({ ...f, service_ids: tog(f.service_ids, s.id) })}>{s.name}</button>)}</div></div>
      </div>
      <div className="mt-6 flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={save} disabled={up}>Salvar</Button></div>
    </Modal>
  )
}

