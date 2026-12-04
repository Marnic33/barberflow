import { useEffect, useState } from 'react'
import { Gift, Megaphone, Plus, Tag } from 'lucide-react'
import { supabase, errText, uploadImage } from '../../lib/supabase'
import type { Ad, Loyalty, Messages, Promotion, Service } from '../../lib/types'
import { dateLabel, fill, money, safeHttps, toHM, toMin, WDs } from '../../lib/utils'
import { Button, Card, Empty, Field, ImageInput, Input, Modal, PageHead, Select, Textarea, Toggle, toast, useConfirm } from '../../components/ui'
import { useShop } from './Admin'
import { DEFAULT_MSG, MSG_LABEL, vars } from './shared'

const chip = (on: boolean) => `rounded-full border px-3 py-1.5 text-sm font-semibold ${on ? 'border-brand bg-brand/15 text-white' : 'border-white/10 text-zinc-400'}`
const tog = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v])

/* ---------------- promoções ---------------- */
export function Promocoes() {
  const { shop } = useShop()
  const [list, setList] = useState<Promotion[]>([])
  const [svcs, setSvcs] = useState<Service[]>([])
  const [edit, setEdit] = useState<Partial<Promotion> | null>(null)
  const confirm = useConfirm()
  const load = () => supabase.from('promotions').select('*').eq('shop_id', shop.id).order('created_at', { ascending: false }).then(({ data }) => setList((data as Promotion[]) || []))
  useEffect(() => { load(); supabase.from('services').select('*').eq('shop_id', shop.id).order('sort').then(({ data }) => setSvcs((data as Service[]) || [])) }, [shop.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const IDEAS: Partial<Promotion>[] = [
    { title: 'Terça e quarta mais barato', description: 'Dias mais vazios com desconto', kind: 'percent', value: 15, weekdays: [2, 3] },
    { title: 'Happy hour', description: 'Corte no começo da tarde', kind: 'percent', value: 10, from_min: 780, to_min: 960 },
    { title: 'Primeira visita', description: 'Use o cupom no agendamento', kind: 'fixed', value: 10, code: 'BEMVINDO' },
  ]
  return (
    <>
      <PageHead title="Promoções" sub="Descontos automáticos por dia/horário ou com cupom. O melhor desconto válido é aplicado ao agendar." action={<Button onClick={() => setEdit({ kind: 'percent', value: 10, active: true, show_banner: true })}><Plus className="h-4 w-4" />Nova promoção</Button>} />
      {list.length === 0 && (
        <Card className="mb-5"><b className="text-white">Ideias para começar</b><p className="text-sm text-zinc-400">Encha horários vazios e traga cliente novo:</p>
          <div className="mt-3 flex flex-wrap gap-2">{IDEAS.map((i) => <Button key={i.title} variant="soft" size="sm" onClick={() => setEdit({ ...i, active: true, show_banner: true })}>{i.title}</Button>)}</div></Card>
      )}
      {list.length === 0 ? <Empty icon={<Tag />} title="Nenhuma promoção" /> : (
        <div className="grid gap-2">{list.map((p) => (
          <div key={p.id} className={`flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-zinc-900/70 p-4 ${p.active ? '' : 'opacity-50'}`}>
            <div className="grid h-14 w-20 place-items-center rounded-xl bg-brand/15 font-display text-xl text-brand">{p.kind === 'percent' ? `${Number(p.value)}%` : money(p.value, shop).replace(/,00$/, '')}</div>
            <button className="min-w-[200px] flex-1 text-left" onClick={() => setEdit(p)}>
              <b className="text-white">{p.title}</b>{p.code && <span className="ml-2 rounded bg-white/10 px-2 py-0.5 font-mono text-xs">{p.code}</span>}
              <div className="text-sm text-zinc-400">{p.weekdays?.length ? p.weekdays.map((d) => WDs[d]).join(', ') : 'Todos os dias'}{p.from_min != null && p.to_min != null ? ` · ${toHM(p.from_min)}–${toHM(p.to_min)}` : ''}{p.ends_on ? ` · até ${dateLabel(p.ends_on, shop.locale, { day: 'numeric', month: 'short' })}` : ''}{p.code ? ' · com cupom' : ' · automática'}</div>
            </button>
            <Toggle checked={!!p.active} onChange={async (v) => { await supabase.from('promotions').update({ active: v }).eq('id', p.id); load() }} />
            <Button variant="danger" size="sm" onClick={() => confirm(p.id, async () => { await supabase.from('promotions').delete().eq('id', p.id); load() })}>Excluir</Button>
          </div>))}</div>
      )}
      {edit && <PromoModal p={edit} svcs={svcs} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load() }} />}
    </>
  )
}

function PromoModal({ p, svcs, onClose, onSaved }: { p: Partial<Promotion>; svcs: Service[]; onClose: () => void; onSaved: () => void }) {
  const { shop } = useShop()
  const [f, setF] = useState({
    title: p.title || '', description: p.description || '', code: p.code || '', kind: p.kind || 'percent', value: String(p.value ?? 10),
    weekdays: p.weekdays || [], service_ids: p.service_ids || [], from: p.from_min != null ? toHM(p.from_min) : '', to: p.to_min != null ? toHM(p.to_min) : '',
    starts_on: p.starts_on || '', ends_on: p.ends_on || '', show_banner: p.show_banner !== false,
  })
  async function save() {
    if (!f.title.trim() || !(Number(f.value) > 0)) return toast('Informe título e valor do desconto', 'err')
    if (f.kind === 'percent' && Number(f.value) > 100) return toast('Percentual máximo é 100', 'err')
    const row = {
      shop_id: shop.id, title: f.title.trim(), description: f.description, code: f.code.trim().toUpperCase() || null, kind: f.kind, value: Number(f.value),
      weekdays: f.weekdays.length ? f.weekdays : null, service_ids: f.service_ids.length ? f.service_ids : null,
      from_min: toMin(f.from), to_min: toMin(f.to), starts_on: f.starts_on || null, ends_on: f.ends_on || null, show_banner: f.show_banner, active: p.active ?? true,
    }
    const { error } = p.id ? await supabase.from('promotions').update(row).eq('id', p.id) : await supabase.from('promotions').insert(row)
    if (error) return toast(errText(error), 'err')
    toast('Promoção salva'); onSaved()
  }
  return (
    <Modal open onClose={onClose} title={p.id ? 'Editar promoção' : 'Nova promoção'}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Título" className="sm:col-span-2"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="Descrição" className="sm:col-span-2"><Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <Field label="Tipo"><Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as 'percent' | 'fixed' })}><option value="percent">Percentual (%)</option><option value="fixed">Valor fixo ({shop.currency})</option></Select></Field>
        <Field label="Desconto"><Input type="number" min={0} step="0.5" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></Field>
        <Field label="Cupom (opcional)" hint="Vazio = desconto automático para todos." className="sm:col-span-2"><Input className="uppercase" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} placeholder="Ex.: BEMVINDO" /></Field>
        <div className="sm:col-span-2"><div className="mb-2 text-sm font-semibold text-zinc-300">Dias da semana <span className="font-normal text-zinc-500">(nenhum = todos)</span></div>
          <div className="flex flex-wrap gap-2">{WDs.map((d, i) => <button key={d} type="button" className={chip(f.weekdays.includes(i))} onClick={() => setF({ ...f, weekdays: tog(f.weekdays, i) })}>{d}</button>)}</div></div>
        <Field label="Horário de (opcional)"><Input type="time" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></Field>
        <Field label="Horário até"><Input type="time" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field>
        <Field label="Começa em (opcional)"><Input type="date" value={f.starts_on} onChange={(e) => setF({ ...f, starts_on: e.target.value })} /></Field>
        <Field label="Termina em (opcional)"><Input type="date" value={f.ends_on} onChange={(e) => setF({ ...f, ends_on: e.target.value })} /></Field>
        <div className="sm:col-span-2"><div className="mb-2 text-sm font-semibold text-zinc-300">Serviços <span className="font-normal text-zinc-500">(nenhum = todos)</span></div>
          <div className="flex flex-wrap gap-2">{svcs.map((s) => <button key={s.id} type="button" className={chip(f.service_ids.includes(s.id))} onClick={() => setF({ ...f, service_ids: tog(f.service_ids, s.id) })}>{s.name}</button>)}</div></div>
        <div className="sm:col-span-2"><Toggle checked={f.show_banner} onChange={(v) => setF({ ...f, show_banner: v })} label="Mostrar banner na página do cliente" hint="Desligado com cupom = cupom secreto, só para quem você mandar." /></div>
      </div>
      <div className="mt-6 flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={save}>Salvar</Button></div>
    </Modal>
  )
}

/* ---------------- fidelidade ---------------- */
export function Fidelidade() {
  const { shop, save } = useShop()
  const [f, setF] = useState<Loyalty>({ enabled: false, visits: 10, reward_type: 'free', reward_value: 0, label: '1 corte grátis', ...(shop.loyalty as Partial<Loyalty>) })
  const [stats, setStats] = useState({ ready: 0, active: 0 })
  useEffect(() => {
    supabase.from('customers').select('stamps').eq('shop_id', shop.id).gt('stamps', 0).then(({ data }) => {
      const l = (data as { stamps: number }[]) || []
      setStats({ active: l.length, ready: l.filter((c) => c.stamps >= (shop.loyalty?.visits || 10)).length })
    })
  }, [shop.id, shop.loyalty?.visits])
  return (
    <>
      <PageHead title="Fidelidade" sub="Cartão de selos digital: cada atendimento concluído vale 1 selo. Ao completar, o prêmio entra sozinho no próximo agendamento." />
      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <Card>
          <div className="grid gap-5">
            <Toggle checked={f.enabled} onChange={(v) => setF({ ...f, enabled: v })} label="Programa de fidelidade ativo" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Selos para ganhar o prêmio"><Input type="number" min={2} max={50} value={f.visits} onChange={(e) => setF({ ...f, visits: Number(e.target.value) })} /></Field>
              <Field label="Prêmio">
                <Select value={f.reward_type} onChange={(e) => setF({ ...f, reward_type: e.target.value as Loyalty['reward_type'] })}>
                  <option value="free">Serviço grátis</option><option value="percent">Desconto em %</option><option value="fixed">Desconto em valor</option>
                </Select></Field>
              {f.reward_type !== 'free' && <Field label={f.reward_type === 'percent' ? 'Percentual' : `Valor (${shop.currency})`}><Input type="number" min={0} value={f.reward_value} onChange={(e) => setF({ ...f, reward_value: Number(e.target.value) })} /></Field>}
              <Field label="Como o prêmio aparece para o cliente"><Input value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} placeholder="1 corte grátis" /></Field>
            </div>
            <div><Button onClick={() => save({ loyalty: { ...f, visits: Math.max(2, Math.min(50, Number(f.visits) || 10)) } })}>Salvar fidelidade</Button></div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-2 text-brand"><Gift className="h-5 w-5" /><b>Prévia do cartão</b></div>
          <p className="mt-2 font-bold text-white">A cada {f.visits} atendimentos, ganhe {f.label}</p>
          <div className="mt-3 grid grid-cols-5 gap-2">{Array.from({ length: Math.min(f.visits, 20) }, (_, i) => <div key={i} className={`grid aspect-square place-items-center rounded-full border-2 text-xs font-bold ${i < 3 ? 'border-brand bg-brand text-white' : 'border-dashed border-white/20 text-zinc-500'}`}>{i < 3 ? '✂' : i + 1}</div>)}</div>
          <div className="mt-5 grid grid-cols-2 gap-3 text-center"><div className="rounded-xl bg-white/5 p-3"><div className="font-display text-3xl text-white">{stats.active}</div><div className="text-xs text-zinc-400">clientes com selos</div></div><div className="rounded-xl bg-white/5 p-3"><div className="font-display text-3xl text-white">{stats.ready}</div><div className="text-xs text-zinc-400">prêmios liberados</div></div></div>
        </Card>
      </div>
    </>
  )
}

/* ---------------- propaganda ---------------- */
export function Propaganda() {
  const { shop } = useShop()
  const [list, setList] = useState<Ad[]>([])
  const [edit, setEdit] = useState<Partial<Ad> | null>(null)
  const confirm = useConfirm()
  const load = () => supabase.from('ads').select('*').eq('shop_id', shop.id).order('sort').order('created_at').then(({ data }) => setList((data as Ad[]) || []))
  useEffect(() => { load() }, [shop.id]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <PageHead title="Propaganda" sub="Banners na página do cliente: produtos, combos, parceiros. No topo ou depois que ele agenda." action={<Button onClick={() => setEdit({ cta: 'Saiba mais', color: '#1f2937', placement: 'top', active: true })}><Plus className="h-4 w-4" />Novo anúncio</Button>} />
      {list.length === 0 ? <Empty icon={<Megaphone />} title="Nenhum anúncio" text="O espaço fica oculto para o cliente até você publicar o primeiro." /> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map((a) => (
          <div key={a.id} className={`overflow-hidden rounded-2xl border border-white/10 ${a.active ? '' : 'opacity-50'}`}>
            <div className="text-white" style={{ background: a.color }}>
              {a.image_url && <img src={a.image_url} alt="" className="h-36 w-full object-cover" />}
              <div className="p-4"><div className="text-xs font-bold opacity-70">{a.placement === 'top' ? 'Topo da página' : 'Após agendar'}</div><div className="font-display text-xl">{a.title}</div>{a.body && <p className="text-sm opacity-90">{a.body}</p>}</div>
            </div>
            <div className="flex items-center gap-2 bg-zinc-900 p-3">
              <Toggle checked={!!a.active} onChange={async (v) => { await supabase.from('ads').update({ active: v }).eq('id', a.id); load() }} />
              <span className="flex-1 text-sm text-zinc-400">{a.active ? 'No ar' : 'Pausado'}</span>
              <Button variant="soft" size="sm" onClick={() => setEdit(a)}>Editar</Button>
              <Button variant="danger" size="sm" onClick={() => confirm(a.id, async () => { await supabase.from('ads').delete().eq('id', a.id); load() })}>Excluir</Button>
            </div>
          </div>))}</div>
      )}
      {edit && <AdModal a={edit} count={list.length} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load() }} />}
    </>
  )
}

function AdModal({ a, count, onClose, onSaved }: { a: Partial<Ad>; count: number; onClose: () => void; onSaved: () => void }) {
  const { shop } = useShop()
  const [f, setF] = useState({ title: a.title || '', body: a.body || '', image_url: a.image_url || null, link_url: a.link_url || '', cta: a.cta || 'Saiba mais', color: a.color || '#1f2937', placement: a.placement || 'top' })
  const [up, setUp] = useState(false)
  async function save() {
    if (!f.title.trim()) return toast('Dê um título ao anúncio', 'err')
    if (f.link_url && !safeHttps(f.link_url)) return toast('O link precisa começar com https://', 'err')
    const row = { shop_id: shop.id, ...f, title: f.title.trim(), link_url: f.link_url || null }
    const { error } = a.id ? await supabase.from('ads').update(row).eq('id', a.id) : await supabase.from('ads').insert({ ...row, sort: count, active: true })
    if (error) return toast(errText(error), 'err')
    toast('Anúncio salvo'); onSaved()
  }
  return (
    <Modal open onClose={onClose} title={a.id ? 'Editar anúncio' : 'Novo anúncio'}>
      <div className="grid gap-4">
        <ImageInput label="Imagem (opcional)" value={f.image_url} busy={up} onClear={() => setF({ ...f, image_url: null })}
          onPick={async (file) => { setUp(true); try { setF({ ...f, image_url: await uploadImage(shop.id, file, 'anuncio') }) } catch (e) { toast(errText(e), 'err') } setUp(false) }} />
        <Field label="Título"><Input maxLength={60} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Ex.: Pomada modeladora R$ 39" /></Field>
        <Field label="Texto"><Textarea maxLength={160} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Link (https://, opcional)"><Input value={f.link_url} onChange={(e) => setF({ ...f, link_url: e.target.value })} placeholder="https://" /></Field>
          <Field label="Texto do botão"><Input maxLength={24} value={f.cta} onChange={(e) => setF({ ...f, cta: e.target.value })} /></Field>
          <Field label="Cor de fundo"><Input type="color" className="!p-1" value={f.color} onChange={(e) => setF({ ...f, color: e.target.value })} /></Field>
          <Field label="Onde aparece"><Select value={f.placement} onChange={(e) => setF({ ...f, placement: e.target.value as Ad['placement'] })}><option value="top">Topo da página</option><option value="after_booking">Depois de agendar</option></Select></Field>
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={save} disabled={up}>Salvar</Button></div>
    </Modal>
  )
}

/* ---------------- mensagens whatsapp ---------------- */
const VARS = ['nome', 'nome_completo', 'servico', 'profissional', 'data', 'hora', 'codigo', 'valor', 'barbearia', 'link', 'selos', 'meta']
export function Mensagens() {
  const { shop, save } = useShop()
  const [m, setM] = useState<Messages>({ ...DEFAULT_MSG, ...(shop.messages || {}) })
  const [focus, setFocus] = useState<keyof Messages>('confirm')
  const sample = vars(shop, { customer_name: 'João Silva', service_name: 'Corte + barba', professional_name: 'Rafael', date: new Date().toISOString().slice(0, 10), start_min: 600, code: 'A1B2C3', total: 70 }, { stamps: 4 })
  const insert = (v: string) => setM({ ...m, [focus]: `${m[focus]}{${v}}` })
  return (
    <>
      <PageHead title="Mensagens de WhatsApp" sub="Modelos usados nos botões verdes da agenda e de clientes. Abre o WhatsApp com o texto pronto; você só toca em enviar." action={<Button onClick={() => save({ messages: m })}>Salvar mensagens</Button>} />
      <Card className="mb-5"><div className="text-sm font-semibold text-zinc-300">Variáveis — toque para inserir no modelo selecionado</div>
        <div className="mt-2 flex flex-wrap gap-2">{VARS.map((v) => <button key={v} onClick={() => insert(v)} className="rounded-lg bg-white/10 px-2.5 py-1 font-mono text-sm text-zinc-200 hover:bg-white/20">{`{${v}}`}</button>)}</div></Card>
      <div className="grid gap-4 lg:grid-cols-2">
        {(Object.keys(MSG_LABEL) as (keyof Messages)[]).map((k) => (
          <Card key={k} className={focus === k ? '!border-brand' : ''}>
            <div className="mb-2 flex items-center justify-between gap-2"><b className="text-white">{MSG_LABEL[k]}</b><button className="text-xs text-zinc-500" onClick={() => setM({ ...m, [k]: DEFAULT_MSG[k] })}>Restaurar padrão</button></div>
            <Textarea value={m[k]} onFocus={() => setFocus(k)} onChange={(e) => setM({ ...m, [k]: e.target.value })} />
            <div className="mt-3 rounded-xl rounded-tl-none bg-emerald-900/40 p-3 text-sm text-emerald-50 whitespace-pre-wrap">{fill(m[k], sample)}</div>
          </Card>
        ))}
      </div>
      <p className="mt-5 text-sm text-zinc-500">Envio 100% automático (sem tocar em enviar) exige a API oficial do WhatsApp Business, que é paga por conversa. Dá para ligar depois.</p>
    </>
  )
}
