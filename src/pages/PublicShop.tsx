import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { CalendarPlus, Check, ChevronLeft, ChevronRight, Clock, Gift, Instagram, MapPin, MessageCircle, Tag, Ticket } from 'lucide-react'
import { supabase, errText } from '../lib/supabase'
import type { Ad, Busy, Professional, PublicData, Service } from '../lib/types'
import { addDays, dateLabel, digits, fill, freeSlots, hexToRgb, HUES, initials, money, nowIn, parseYmd, phoneFmt, proDoes, safeHttps, toHM, waLink, WD, WDs } from '../lib/utils'
import { Pole, toast } from '../components/ui'

type Done = { code: string; date: string; start_min: number; service: string; professional: string; price: number; discount: number; total: number; status: string; promo: string | null; loyalty: boolean }
type Mine = { code: string; date: string; start_min: number; service: string; professional: string; total: number; status: string }

const card = 'pub-card rounded-2xl border border-white/10 bg-zinc-900/70'
const soft = 'pub-soft border border-white/10 bg-white/5'
const inputCls = 'pub-input w-full h-12 rounded-xl border border-white/10 bg-white/5 px-4 text-[16px] outline-none focus:border-brand focus:ring-2 focus:ring-brand/30'
const mute = 'pub-mute text-zinc-400'

export default function PublicShop() {
  const { slug = '' } = useParams()
  const [data, setData] = useState<PublicData | null>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'missing'>('loading')
  const [busy, setBusy] = useState<Busy>({ bookings: [], blocks: [] })
  const [step, setStep] = useState(1)
  const [svc, setSvc] = useState<Service | null>(null)
  const [pro, setPro] = useState<string | null>(null)
  const [date, setDate] = useState<string | null>(null)
  const [time, setTime] = useState<number | null>(null)
  const [form, setForm] = useState({ name: '', phone: '', note: '', coupon: '' })
  const [coupon, setCoupon] = useState<{ ok: boolean; discount: number; label: string | null } | null>(null)
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState<Done | null>(null)
  const [minePhone, setMinePhone] = useState('')
  const [mine, setMine] = useState<Mine[] | null>(null)
  const [zoom, setZoom] = useState<number | null>(null)
  const [loy, setLoy] = useState<{ stamps: number; goal: number; found: boolean; name?: string } | null>(null)

  useEffect(() => {
    try { const s = JSON.parse(localStorage.getItem('bf-client') || '{}'); setForm((f) => ({ ...f, name: s.name || '', phone: s.phone || '' })); setMinePhone(s.phone || '') } catch { /* sem storage */ }
    supabase.rpc('get_public_shop', { p_slug: slug }).then(({ data, error }) => {
      if (error || !data) return setState('missing')
      setData(data as PublicData); setState('ok')
    })
  }, [slug])

  const shop = data?.shop
  useEffect(() => {
    if (!shop) return
    document.documentElement.style.setProperty('--brand', hexToRgb(shop.theme?.primary))
    document.title = `${shop.name} — agende seu horário`
  }, [shop])

  const today = shop ? nowIn(shop.timezone).date : ''
  const ahead = shop ? Math.min(60, Math.max(1, Number(shop.booking.ahead_days) || 21)) : 21
  const loadBusy = async () => {
    if (!shop) return
    const { data } = await supabase.rpc('get_busy', { p_slug: slug, p_from: today, p_to: addDays(today, ahead) })
    if (data) setBusy(data as Busy)
  }
  useEffect(() => { if (step === 3 || step === 4) loadBusy() }, [step]) // eslint-disable-line react-hooks/exhaustive-deps

  const pros = data?.professionals || []
  const prosFor = svc ? pros.filter((p) => proDoes(p, svc.id)) : pros
  const slots = useMemo(() => (shop && svc && date ? freeSlots(shop, date, svc, pros, pro || 'any', busy) : []), [shop, svc, date, pro, busy, pros])
  const days = useMemo(() => Array.from({ length: ahead + 1 }, (_, i) => addDays(today, i)), [today, ahead])

  if (state === 'loading') return <div className="grid min-h-screen place-items-center text-zinc-400">Carregando…</div>
  if (state === 'missing' || !shop || !data) return (
    <div className="grid min-h-screen place-items-center p-6 text-center"><div><h1 className="font-display text-4xl text-white">Barbearia não encontrada</h1><p className="mt-2 text-zinc-400">Confira o link com a barbearia.</p></div></div>
  )

  if (shop.status === 'bloqueada' || shop.status === 'suspensa') return (
    <div className="grid min-h-screen place-items-center bg-[#0b0b0d] p-6 text-center text-white">
      <div className="max-w-md">
        {shop.logo_url ? <img src={shop.logo_url} alt="" className="mx-auto h-20 w-20 rounded-2xl object-cover" /> : <div className="mx-auto grid h-20 w-20 place-items-center rounded-2xl bg-brand font-display text-3xl">{initials(shop.name)}</div>}
        <h1 className="mt-5 font-display text-4xl uppercase">{shop.name}</h1>
        <p className="mt-3 text-zinc-400">O agendamento online está pausado no momento. Fale direto com a barbearia para marcar seu horário.</p>
        {shop.whatsapp && <a href={waLink(shop.whatsapp, 'Olá! Quero agendar um horário.', shop.country_code)} target="_blank" rel="noopener" className="mt-6 inline-flex h-12 items-center gap-2 rounded-xl bg-emerald-600 px-5 font-bold"><MessageCircle className="h-5 w-5" />Chamar no WhatsApp</a>}
      </div>
    </div>
  )
  const light = shop.theme?.mode === 'light'
  const showPrice = shop.booking.show_prices !== false
  const dayInfo = shop.hours.days[parseYmd(today).getDay()]
  const topAds = data.ads.filter((a) => a.placement !== 'after_booking')
  const afterAds = data.ads.filter((a) => a.placement === 'after_booking')
  const loyalty = shop.loyalty
  const gallery = (Array.isArray(shop.gallery) ? shop.gallery : []).filter((u) => safeHttps(u))
  const discount = coupon?.ok ? coupon.discount : 0

  const reset = () => { setStep(1); setSvc(null); setPro(null); setDate(null); setTime(null); setDone(null); setCoupon(null); setForm((f) => ({ ...f, note: '', coupon: '' })) }
  const go = (n: number) => { setStep(n); setTimeout(() => document.getElementById('agendar')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30) }

  async function checkCoupon() {
    if (!svc || !date || time == null || !form.coupon.trim()) return
    const { data } = await supabase.rpc('check_coupon', { p_slug: slug, p_code: form.coupon.trim(), p_service: svc.id, p_date: date, p_start: time })
    const r = data as { valid: boolean; discount: number; label: string | null } | null
    setCoupon(r ? { ok: r.valid, discount: r.discount, label: r.label } : null)
    toast(r?.valid ? `Cupom aplicado: ${money(r.discount, shop)} de desconto` : 'Cupom inválido para esse dia/serviço', r?.valid ? 'ok' : 'err')
  }

  async function confirm() {
    if (!svc || !date || time == null) return
    if (form.name.trim().length < 2) return toast('Informe seu nome', 'err')
    if (digits(form.phone).length < 10) return toast('Informe seu WhatsApp com DDD', 'err')
    setSending(true)
    const { data: r, error } = await supabase.rpc('create_booking', {
      p_slug: slug, p_service: svc.id, p_pro: pro === 'any' ? null : pro, p_date: date, p_start: time,
      p_name: form.name.trim(), p_phone: form.phone, p_note: form.note, p_coupon: form.coupon.trim() || null,
    })
    setSending(false)
    if (error) { toast(errText(error), 'err'); if (/ocupado|disponível/.test(error.message)) { setTime(null); go(4); loadBusy() } return }
    try { localStorage.setItem('bf-client', JSON.stringify({ name: form.name.trim(), phone: form.phone })) } catch { /* ok */ }
    setDone(r as Done); setMinePhone(form.phone)
    setTimeout(() => document.getElementById('agendar')?.scrollIntoView({ behavior: 'smooth' }), 30)
  }

  async function findMine() {
    if (digits(minePhone).length < 10) return toast('Digite o WhatsApp com DDD', 'err')
    const [{ data: m }, { data: l }] = await Promise.all([
      supabase.rpc('my_bookings', { p_slug: slug, p_phone: minePhone }),
      supabase.rpc('loyalty_status', { p_slug: slug, p_phone: minePhone }),
    ])
    setMine((m as Mine[]) || []); setLoy(l as typeof loy)
  }
  async function cancel(code: string) {
    const { error } = await supabase.rpc('cancel_booking', { p_slug: slug, p_code: code, p_phone: minePhone })
    if (error) return toast(errText(error), 'err')
    toast('Agendamento cancelado'); findMine()
  }

  const gcal = (b: Done) => {
    const d = b.date.replace(/-/g, ''), s = toHM(b.start_min).replace(':', '') + '00'
    const e = toHM(b.start_min + (svc?.duration_min || 30)).replace(':', '') + '00'
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(`${b.service} — ${shop.name}`)}&dates=${d}T${s}/${d}T${e}&ctz=${encodeURIComponent(shop.timezone)}&location=${encodeURIComponent(shop.address || '')}`
  }

  const stepNames = ['Serviço', 'Profissional', 'Dia', 'Horário', 'Seus dados']
  const canNext = (step === 1 && svc) || (step === 2 && pro) || (step === 3 && date) || (step === 4 && time != null)

  return (
    <div className={`min-h-screen ${light ? 'light-shop' : 'bg-[#0b0b0d] text-zinc-100'}`}>
      {/* topo */}
      <section className="relative overflow-hidden bg-[#121214] text-white">
        {shop.cover_url && <img src={shop.cover_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />}
        <div className="absolute inset-0 bg-gradient-to-t from-[#121214] via-[#121214]/70 to-transparent" />
        <div className="relative mx-auto grid max-w-6xl items-end gap-6 px-5 pt-8 sm:grid-cols-[1.3fr_.7fr]">
          <div className="pb-10">
            {shop.logo_url
              ? <img src={shop.logo_url} alt={shop.name} className="mb-5 h-20 w-20 rounded-2xl object-cover ring-2 ring-white/20 sm:h-24 sm:w-24" />
              : <div className="mb-5 grid h-20 w-20 place-items-center rounded-2xl bg-brand font-display text-3xl">{initials(shop.name)}</div>}
            <h1 className="font-display text-5xl uppercase leading-[1.02] sm:text-7xl">{shop.name}</h1>
            {shop.tagline && <p className="mt-3 max-w-xl text-lg text-zinc-300">{shop.tagline}</p>}
            <div className="mt-5 flex flex-wrap gap-2 text-sm">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5"><Clock className="h-4 w-4" />{dayInfo?.open ? `Hoje ${dayInfo.from}–${dayInfo.to}` : 'Fechado hoje'}</span>
              {shop.address && <a href={safeHttps(shop.maps_url) || `https://www.google.com/maps/search/${encodeURIComponent(shop.address)}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5"><MapPin className="h-4 w-4" />{shop.address}</a>}
              {shop.whatsapp && <a href={waLink(shop.whatsapp, 'Olá!', shop.country_code)} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5"><MessageCircle className="h-4 w-4" />{phoneFmt(shop.whatsapp)}</a>}
              {shop.instagram && <a href={`https://instagram.com/${shop.instagram.replace(/^@/, '')}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5"><Instagram className="h-4 w-4" />@{shop.instagram.replace(/^@/, '')}</a>}
            </div>
            <button onClick={() => go(step)} className="mt-7 h-14 rounded-2xl bg-brand px-8 text-lg font-bold">Agendar horário</button>
          </div>
          {!shop.cover_url && <div className="relative hidden h-[380px] sm:block"><Pole className="absolute inset-0 h-full w-full" /></div>}
        </div>
      </section>

      {/* promoções */}
      {data.promotions.length > 0 && (
        <section className="mx-auto max-w-6xl px-5 pt-8">
          <div className="snap-row no-scrollbar pb-1">
            {data.promotions.map((p) => (
              <div key={p.id} className="w-[290px] rounded-2xl border-2 border-dashed border-brand/60 bg-brand/10 p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-brand"><Tag className="h-4 w-4" />{p.kind === 'percent' ? `${Number(p.value)}% OFF` : `${money(p.value, shop)} OFF`}</div>
                <div className="mt-1 text-lg font-bold">{p.title}</div>
                {p.description && <p className={`text-sm ${mute}`}>{p.description}</p>}
                <p className={`mt-2 text-xs ${mute}`}>
                  {p.weekdays?.length ? p.weekdays.map((d) => WDs[d]).join(', ') : 'Todos os dias'}
                  {p.from_min != null && p.to_min != null ? ` · ${toHM(p.from_min)}–${toHM(p.to_min)}` : ''}
                  {p.ends_on ? ` · até ${dateLabel(p.ends_on, shop.locale, { day: 'numeric', month: 'short' })}` : ''}
                </p>
                {p.code ? <div className="mt-2 inline-block rounded-lg bg-brand px-2.5 py-1 font-mono text-sm font-bold text-white">{p.code}</div> : <div className={`mt-2 text-xs font-semibold ${mute}`}>Aplicado automaticamente</div>}
              </div>
            ))}
          </div>
        </section>
      )}

      {topAds.length > 0 && <AdsRow ads={topAds} />}

      {gallery.length > 0 && (
        <section className="mx-auto max-w-6xl px-5 pt-10">
          <h2 className="font-display text-3xl">Nossos trabalhos</h2>
          <div className="snap-row no-scrollbar mt-4 pb-1">
            {gallery.map((u, i) => (
              <button key={u} onClick={() => setZoom(i)} className="h-56 w-44 overflow-hidden rounded-2xl sm:h-72 sm:w-56">
                <img src={u} alt={`Foto ${i + 1}`} loading="lazy" className="h-full w-full object-cover transition hover:scale-105" />
              </button>
            ))}
          </div>
        </section>
      )}
      {zoom != null && gallery[zoom] && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4" onClick={() => setZoom(null)}>
          <img src={gallery[zoom]} alt="" className="max-h-[85vh] max-w-full rounded-2xl object-contain" />
          {gallery.length > 1 && <>
            <button aria-label="Anterior" className="absolute left-3 grid h-12 w-12 place-items-center rounded-full bg-white/15 text-white" onClick={(e) => { e.stopPropagation(); setZoom((zoom - 1 + gallery.length) % gallery.length) }}><ChevronLeft /></button>
            <button aria-label="Próxima" className="absolute right-3 grid h-12 w-12 place-items-center rounded-full bg-white/15 text-white" onClick={(e) => { e.stopPropagation(); setZoom((zoom + 1) % gallery.length) }}><ChevronRight /></button>
          </>}
        </div>
      )}

      {/* agendamento */}
      <section id="agendar" className="mx-auto max-w-6xl scroll-mt-4 px-5 py-10">
        <h2 className="font-display text-4xl">Agende em 1 minuto</h2>
        {done ? (
          <div className={`${card} mt-6 p-6 text-center sm:p-10`}>
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-500 text-white"><Check className="h-7 w-7" /></div>
            <p className={`mt-4 ${mute}`}>{done.status === 'pendente' ? 'Pedido enviado — aguarde a confirmação da barbearia' : 'Agendamento confirmado'}</p>
            <div className="mt-2 font-display text-4xl text-brand sm:text-5xl">{toHM(done.start_min)} · {dateLabel(done.date, shop.locale)}</div>
            <p className="mt-3 text-lg">{done.service} com <b>{done.professional}</b></p>
            {showPrice && <p className="mt-1 text-lg">{done.discount > 0 && <s className={`mr-2 ${mute}`}>{money(done.price, shop)}</s>}<b>{money(done.total, shop)}</b>{done.promo && <span className="ml-2 rounded bg-brand/15 px-2 py-0.5 text-sm text-brand">{done.promo}</span>}</p>}
            <p className={`mt-2 text-sm ${mute}`}>Código <b>{done.code}</b> · guarde para cancelar se precisar</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {shop.whatsapp && <a className="inline-flex h-12 items-center gap-2 rounded-xl bg-emerald-600 px-5 font-bold text-white" target="_blank" rel="noopener"
                href={waLink(shop.whatsapp, fill(shop.client_message || '', { nome: form.name, servico: done.service, profissional: done.professional, data: dateLabel(done.date, shop.locale), hora: toHM(done.start_min), codigo: done.code, barbearia: shop.name, valor: money(done.total, shop) }), shop.country_code)}>
                <MessageCircle className="h-5 w-5" />Avisar no WhatsApp</a>}
              <a className={`inline-flex h-12 items-center gap-2 rounded-xl px-5 font-bold ${soft}`} href={gcal(done)} target="_blank" rel="noopener"><CalendarPlus className="h-5 w-5" />Salvar na agenda</a>
              <button className={`h-12 rounded-xl px-5 font-bold ${soft}`} onClick={reset}>Novo agendamento</button>
            </div>
            {afterAds.length > 0 && <div className="mt-8 text-left"><AdsRow ads={afterAds} bare /></div>}
          </div>
        ) : (
          <>
            <ol className="no-scrollbar mt-5 flex gap-2 overflow-x-auto">
              {stepNames.map((n, i) => (
                <li key={n} className={`flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ${i + 1 === step ? 'bg-brand text-white' : i + 1 < step ? 'bg-emerald-500/15 text-emerald-500' : `${soft} ${mute}`}`}>
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-black/20 text-xs">{i + 1 < step ? '✓' : i + 1}</span>{n}
                </li>
              ))}
            </ol>
            <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1fr_320px]">
              <div className={`${card} p-4 sm:p-6`}>
                {step === 1 && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {data.services.length === 0 && <p className={mute}>Nenhum serviço disponível no momento.</p>}
                    {data.services.map((s) => (
                      <button key={s.id} onClick={() => { setSvc(s); setPro(null); setDate(null); setTime(null); setCoupon(null); go(2) }}
                        className={`flex gap-3 rounded-2xl border-2 p-3 text-left transition ${svc?.id === s.id ? 'border-brand bg-brand/10' : `${soft} hover:border-brand/50`}`}>
                        {s.image_url && <img src={s.image_url} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" />}
                        <span className="flex-1">
                          <span className="flex items-baseline justify-between gap-2"><b className="text-lg">{s.name}</b>{showPrice && <span className="whitespace-nowrap font-extrabold text-brand">{money(s.price, shop)}</span>}</span>
                          <span className={`block text-sm ${mute}`}>{s.duration_min} min{s.description ? ` · ${s.description}` : ''}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                {step === 2 && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <ProBtn sel={pro === 'any'} onClick={() => { setPro('any'); setTime(null); go(3) }} name="Sem preferência" role="Primeiro livre" />
                    {prosFor.map((p, i) => <ProBtn key={p.id} sel={pro === p.id} onClick={() => { setPro(p.id); setTime(null); go(3) }} name={p.name} role={p.role} photo={p.photo_url} color={HUES[i % HUES.length]} />)}
                  </div>
                )}
                {step === 3 && svc && (
                  <>
                    <div className="no-scrollbar flex gap-2 overflow-x-auto pb-2">
                      {days.map((d) => {
                        const open = shop.hours.days[parseYmd(d).getDay()]?.open
                        const has = open && freeSlots(shop, d, svc, pros, pro || 'any', busy).length > 0
                        const dt = parseYmd(d)
                        return (
                          <button key={d} disabled={!has} onClick={() => { setDate(d); setTime(null); go(4) }}
                            className={`flex w-[74px] shrink-0 flex-col items-center rounded-2xl border-2 py-3 disabled:opacity-30 ${date === d ? 'border-brand bg-brand/10' : soft}`}>
                            <span className={`text-xs font-semibold ${mute}`}>{d === today ? 'Hoje' : WDs[dt.getDay()]}</span>
                            <span className="font-display text-3xl leading-none">{dt.getDate()}</span>
                            <span className={`text-xs ${mute}`}>{dt.toLocaleDateString(shop.locale, { month: 'short' }).replace('.', '')}</span>
                          </button>
                        )
                      })}
                    </div>
                    <p className={`mt-3 text-sm ${mute}`}>Dias apagados estão fechados ou lotados.</p>
                  </>
                )}
                {step === 4 && date && (
                  <>
                    <h3 className="text-xl font-bold">{dateLabel(date, shop.locale)}</h3>
                    <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-2">
                      {slots.map((s) => (
                        <button key={s.t} onClick={() => { setTime(s.t); setCoupon(null); go(5) }}
                          className={`h-12 rounded-xl border-2 text-lg font-extrabold ${time === s.t ? 'border-brand bg-brand text-white' : soft}`}>{toHM(s.t)}</button>
                      ))}
                    </div>
                    {slots.length === 0 && <p className={mute}>Sem horários livres neste dia. Escolha outro.</p>}
                  </>
                )}
                {step === 5 && (
                  <div className="grid gap-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label><span className="mb-1.5 block text-sm font-semibold">Nome</span><input className={inputCls} autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Como te chamamos?" /></label>
                      <label><span className="mb-1.5 block text-sm font-semibold">WhatsApp</span><input className={inputCls} inputMode="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="(11) 90000-0000" /></label>
                    </div>
                    {shop.booking.ask_note !== false && <label><span className="mb-1.5 block text-sm font-semibold">Observação (opcional)</span><input className={inputCls} value={form.note} maxLength={300} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Ex.: degradê baixo, barba só aparar" /></label>}
                    <div><span className="mb-1.5 block text-sm font-semibold">Cupom (opcional)</span>
                      <div className="flex gap-2"><input className={`${inputCls} uppercase`} value={form.coupon} onChange={(e) => { setForm({ ...form, coupon: e.target.value }); setCoupon(null) }} placeholder="CÓDIGO" />
                        <button className={`h-12 shrink-0 rounded-xl px-4 font-bold ${soft}`} onClick={checkCoupon}><Ticket className="h-5 w-5" /></button></div>
                      <p className={`mt-1 text-xs ${mute}`}>Promoções automáticas e o cartão fidelidade são aplicados na confirmação.</p>
                    </div>
                  </div>
                )}
                <div className="mt-6 flex justify-between gap-3">
                  {step > 1 ? <button onClick={() => go(step - 1)} className={`inline-flex h-12 items-center gap-1 rounded-xl px-4 font-bold ${soft}`}><ChevronLeft className="h-5 w-5" />Voltar</button> : <span />}
                  {step < 5
                    ? <button disabled={!canNext} onClick={() => go(step + 1)} className="inline-flex h-12 items-center gap-1 rounded-xl bg-brand px-5 font-bold text-white disabled:opacity-40">Continuar<ChevronRight className="h-5 w-5" /></button>
                    : <button disabled={sending} onClick={confirm} className="h-14 rounded-2xl bg-brand px-7 text-lg font-bold text-white disabled:opacity-50">{sending ? 'Confirmando…' : 'Confirmar agendamento'}</button>}
                </div>
              </div>
              <aside className={`${card} p-5 lg:sticky lg:top-4`}>
                <h3 className="font-display text-2xl">Resumo</h3>
                <dl className="mt-3 grid gap-3 text-[15px]">
                  <Row k="Serviço" v={svc?.name} />
                  <Row k="Profissional" v={pro === 'any' ? 'Sem preferência' : pros.find((p) => p.id === pro)?.name} />
                  <Row k="Quando" v={date ? `${dateLabel(date, shop.locale)}${time != null ? ` · ${toHM(time)}` : ''}` : undefined} />
                  {showPrice && svc && (
                    <div className="flex justify-between border-t border-dashed border-white/15 pt-3 text-lg font-extrabold">
                      <span>Total</span><span className="text-brand">{discount > 0 && <s className={`mr-2 text-sm font-normal ${mute}`}>{money(svc.price, shop)}</s>}{money(svc.price - discount, shop)}</span>
                    </div>
                  )}
                </dl>
              </aside>
            </div>
          </>
        )}
      </section>

      {/* fidelidade + meus horários */}
      <section className="mx-auto grid max-w-6xl gap-5 px-5 pb-14 md:grid-cols-2">
        {loyalty?.enabled && (
          <div className={`${card} p-5 sm:p-6`}>
            <div className="flex items-center gap-2 text-brand"><Gift className="h-5 w-5" /><b>Cartão fidelidade</b></div>
            <h3 className="mt-2 text-2xl font-bold">A cada {loyalty.visits} atendimentos, ganhe {loyalty.label}</h3>
            <div className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-10">
              {Array.from({ length: Math.min(loyalty.visits, 20) }, (_, i) => (
                <div key={i} className={`grid aspect-square place-items-center rounded-full border-2 text-xs font-bold ${loy && i < loy.stamps ? 'border-brand bg-brand text-white' : 'border-dashed border-white/20'}`}>{loy && i < loy.stamps ? '✂' : i + 1}</div>
              ))}
            </div>
            <p className={`mt-3 text-sm ${mute}`}>{loy?.found ? (loy.stamps >= loy.goal ? 'Prêmio liberado! Ele entra no seu próximo agendamento.' : `Você tem ${loy.stamps} de ${loy.goal} selos.`) : 'Digite seu WhatsApp ao lado para ver seus selos.'}</p>
          </div>
        )}
        <div className={`${card} p-5 sm:p-6 ${loyalty?.enabled ? '' : 'md:col-span-2'}`}>
          <h3 className="font-display text-2xl">Meus horários</h3>
          <p className={`text-sm ${mute}`}>Veja ou cancele seus agendamentos pelo WhatsApp usado.</p>
          <div className="mt-3 flex gap-2"><input className={inputCls} inputMode="tel" value={minePhone} onChange={(e) => setMinePhone(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && findMine()} placeholder="(11) 90000-0000" />
            <button onClick={findMine} className="h-12 shrink-0 rounded-xl bg-brand px-5 font-bold text-white">Buscar</button></div>
          {mine && (
            <div className="mt-4 grid gap-2">
              {mine.length === 0 && <p className={mute}>Nenhum agendamento futuro.</p>}
              {mine.map((b) => (
                <div key={b.code} className={`flex items-center gap-3 rounded-xl p-3 ${soft}`}>
                  <div className="font-display text-2xl leading-none">{toHM(b.start_min)}<span className={`block font-sans text-xs ${mute}`}>{dateLabel(b.date, shop.locale, { day: 'numeric', month: 'short' })}</span></div>
                  <div className="flex-1"><b>{b.service}</b><div className={`text-sm ${mute}`}>com {b.professional}{b.status === 'pendente' ? ' · aguardando confirmação' : ''}</div></div>
                  <CancelBtn onGo={() => cancel(b.code)} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <footer className={`border-t border-white/10 px-5 py-8 text-center text-sm ${mute}`}>
        <div className="mx-auto max-w-6xl">
          <div className="mb-2 grid gap-1 sm:grid-cols-7">
            {shop.hours.days.map((d, i) => <div key={i}><b>{WD[i]}</b><div>{d.open ? `${d.from}–${d.to}` : 'Fechado'}</div></div>)}
          </div>
          <a href="/" className="mt-4 inline-block opacity-70">Agendamento por BarberFlow</a>
        </div>
      </footer>
    </div>
  )
}

function Row({ k, v }: { k: string; v?: string }) {
  return <div><dt className="pub-mute text-xs text-zinc-400">{k}</dt><dd className="font-bold">{v || '—'}</dd></div>
}
function ProBtn({ sel, onClick, name, role, photo, color }: { sel: boolean; onClick: () => void; name: string; role?: string; photo?: string | null; color?: string }) {
  return (
    <button onClick={onClick} className={`flex flex-col items-center rounded-2xl border-2 p-4 text-center ${sel ? 'border-brand bg-brand/10' : 'pub-soft border-white/10 bg-white/5 hover:border-brand/50'}`}>
      {photo ? <img src={photo} alt="" className="h-16 w-16 rounded-full object-cover" />
        : <span className="grid h-16 w-16 place-items-center rounded-full text-xl font-extrabold text-white" style={{ background: color || '#3f3f46' }}>{color ? initials(name) : '★'}</span>}
      <b className="mt-2">{name}</b>{role && <span className="pub-mute text-xs text-zinc-400">{role}</span>}
    </button>
  )
}
function CancelBtn({ onGo }: { onGo: () => void }) {
  const [arm, setArm] = useState(false)
  return <button onClick={() => { if (arm) onGo(); else { setArm(true); setTimeout(() => setArm(false), 3000) } }} className="h-10 shrink-0 rounded-lg border border-white/15 px-3 text-sm font-bold">{arm ? 'Confirmar?' : 'Cancelar'}</button>
}
function AdsRow({ ads, bare }: { ads: Ad[]; bare?: boolean }) {
  const inner = (
    <div className="snap-row no-scrollbar pb-1">
      {ads.map((a) => {
        const url = safeHttps(a.link_url)
        return (
          <article key={a.id} className="grid w-[min(560px,86vw)] overflow-hidden rounded-2xl text-white sm:grid-cols-2" style={{ background: /^#[0-9a-f]{6}$/i.test(a.color) ? a.color : '#1f2937' }}>
            {a.image_url && <img src={a.image_url} alt="" className="h-40 w-full object-cover sm:h-full" />}
            <div className={`flex flex-col justify-center gap-2 p-5 ${a.image_url ? '' : 'sm:col-span-2'}`}>
              <span className="text-xs font-bold opacity-70">Anúncio</span>
              <h3 className="font-display text-2xl leading-tight">{a.title}</h3>
              {a.body && <p className="text-sm opacity-90">{a.body}</p>}
              {url && <a href={url} target="_blank" rel="noopener" className="mt-1 self-start rounded-xl bg-white px-4 py-2 text-sm font-bold text-zinc-900">{a.cta || 'Saiba mais'}</a>}
            </div>
          </article>
        )
      })}
    </div>
  )
  return bare ? inner : <section className="mx-auto max-w-6xl px-5 pt-8">{inner}</section>
}
