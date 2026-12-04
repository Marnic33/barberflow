import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Copy, Download, ExternalLink, ImagePlus, LogOut } from 'lucide-react'
import { supabase, errText, uploadImage } from '../../lib/supabase'
import type { BookingCfg, Day, Shop } from '../../lib/types'
import { CURRENCIES, LOCALES, money, shopUrl, slugify, TIMEZONES, WD } from '../../lib/utils'
import { Button, Card, Field, ImageInput, Input, PageHead, Select, Textarea, Toggle, toast } from '../../components/ui'
import { useShop } from './Admin'

const COLORS = ['#e11d48', '#dc2626', '#ea580c', '#d97706', '#16a34a', '#0d9488', '#2563eb', '#7c3aed', '#c026d3', '#f5f5f4']

/* ---------------- aparência ---------------- */
export function Aparencia() {
  const { shop, save } = useShop()
  const [f, setF] = useState({ name: shop.name, tagline: shop.tagline, about: shop.about, logo_url: shop.logo_url, cover_url: shop.cover_url, theme: { ...shop.theme } })
  const [up, setUp] = useState<string | null>(null)
  const [gallery, setGallery] = useState<string[]>(Array.isArray(shop.gallery) ? shop.gallery : [])
  const pick = (k: 'logo_url' | 'cover_url') => async (file: File) => {
    setUp(k); try { setF((x) => ({ ...x, [k]: null })); const url = await uploadImage(shop.id, file, k === 'logo_url' ? 'logo' : 'capa'); setF((x) => ({ ...x, [k]: url })) } catch (e) { toast(errText(e), 'err') } setUp(null)
  }
  useEffect(() => { document.documentElement.style.setProperty('--brand', hexRgb(f.theme.primary)) }, [f.theme.primary])
  return (
    <>
      <PageHead title="Aparência" sub="A cara da sua página de agendamento." action={<a href={shopUrl(shop.slug)} target="_blank" rel="noopener"><Button variant="ghost"><ExternalLink className="h-4 w-4" />Ver página</Button></a>} />
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <Card>
          <div className="grid gap-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <ImageInput label="Logo (quadrado)" value={f.logo_url} busy={up === 'logo_url'} onPick={pick('logo_url')} onClear={() => setF({ ...f, logo_url: null })} />
              <ImageInput label="Capa (foto da barbearia)" value={f.cover_url} busy={up === 'cover_url'} onPick={pick('cover_url')} onClear={() => setF({ ...f, cover_url: null })} />
            </div>
            <Field label="Nome"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Frase de destaque"><Input value={f.tagline} onChange={(e) => setF({ ...f, tagline: e.target.value })} /></Field>
            <Field label="Sobre (opcional)"><Textarea value={f.about} onChange={(e) => setF({ ...f, about: e.target.value })} /></Field>
            <div><div className="mb-2 text-sm font-semibold text-zinc-300">Cor principal</div>
              <div className="flex flex-wrap items-center gap-2">
                {COLORS.map((c) => <button key={c} onClick={() => setF({ ...f, theme: { ...f.theme, primary: c } })} aria-label={c} className={`h-10 w-10 rounded-full border-2 ${f.theme.primary === c ? 'border-white' : 'border-transparent'}`} style={{ background: c }} />)}
                <input type="color" value={f.theme.primary} onChange={(e) => setF({ ...f, theme: { ...f.theme, primary: e.target.value } })} className="h-10 w-14 cursor-pointer rounded-lg bg-transparent" aria-label="Cor personalizada" />
              </div></div>
            <div><div className="mb-2 text-sm font-semibold text-zinc-300">Tema da página do cliente</div>
              <div className="flex gap-2">{(['dark', 'light'] as const).map((m) => <button key={m} onClick={() => setF({ ...f, theme: { ...f.theme, mode: m } })} className={`h-11 rounded-xl border px-5 font-semibold ${f.theme.mode === m ? 'border-brand bg-brand/15 text-white' : 'border-white/10 text-zinc-400'}`}>{m === 'dark' ? 'Escuro' : 'Claro'}</button>)}</div></div>
            <div>
              <div className="mb-1 text-sm font-semibold text-zinc-300">Galeria de fotos <span className="font-normal text-zinc-500">({gallery.length}/12)</span></div>
              <p className="mb-3 text-xs text-zinc-500">Cortes, barbas, o ambiente da barbearia. Aparece na página do cliente como "Nossos trabalhos".</p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {gallery.map((u, i) => (
                  <div key={u} className="group relative aspect-square overflow-hidden rounded-xl bg-white/5">
                    <img src={u} alt="" className="h-full w-full object-cover" />
                    <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/60 p-1">
                      <button className="px-2 text-sm text-white disabled:opacity-30" disabled={i === 0} onClick={() => setGallery(swap(gallery, i, i - 1))} aria-label="Mover para a esquerda">‹</button>
                      <button className="px-2 text-xs font-bold text-red-300" onClick={() => setGallery(gallery.filter((x) => x !== u))}>Remover</button>
                      <button className="px-2 text-sm text-white disabled:opacity-30" disabled={i === gallery.length - 1} onClick={() => setGallery(swap(gallery, i, i + 1))} aria-label="Mover para a direita">›</button>
                    </div>
                  </div>
                ))}
                {gallery.length < 12 && (
                  <label className="grid aspect-square cursor-pointer place-items-center rounded-xl border border-dashed border-white/20 bg-white/5 text-center text-sm text-zinc-400 hover:border-brand">
                    {up === 'gallery' ? 'Enviando…' : <span><ImagePlus className="mx-auto mb-1 h-6 w-6" />Adicionar fotos</span>}
                    <input type="file" accept="image/*" multiple hidden onChange={async (e) => {
                      const files = Array.from(e.target.files || []).slice(0, 12 - gallery.length); e.target.value = ''
                      if (!files.length) return
                      setUp('gallery')
                      const urls: string[] = []
                      for (const file of files) { try { urls.push(await uploadImage(shop.id, file, 'galeria')) } catch (err) { toast(errText(err), 'err') } }
                      setGallery((g) => [...g, ...urls].slice(0, 12)); setUp(null)
                    }} />
                  </label>
                )}
              </div>
            </div>
            <div><Button disabled={!!up} onClick={() => save({ name: f.name.trim() || shop.name, tagline: f.tagline, about: f.about, logo_url: f.logo_url, cover_url: f.cover_url, theme: f.theme, gallery })}>Salvar aparência</Button></div>
          </div>
        </Card>
        <div className={`overflow-hidden rounded-3xl border border-white/10 ${f.theme.mode === 'light' ? 'bg-[#f5f3ef] text-zinc-900' : 'bg-[#121214] text-white'}`}>
          <div className="relative h-36 bg-zinc-800">{f.cover_url && <img src={f.cover_url} alt="" className="h-full w-full object-cover opacity-70" />}</div>
          <div className="-mt-10 px-5 pb-6">
            {f.logo_url ? <img src={f.logo_url} alt="" className="h-20 w-20 rounded-2xl object-cover ring-4 ring-black/20" /> : <div className="grid h-20 w-20 place-items-center rounded-2xl bg-brand font-display text-3xl text-white">{f.name.slice(0, 1)}</div>}
            <div className="mt-3 font-display text-3xl uppercase">{f.name}</div>
            <p className="text-sm opacity-70">{f.tagline}</p>
            <div className="mt-4 h-12 rounded-xl bg-brand text-center font-bold leading-[48px] text-white">Agendar horário</div>
          </div>
        </div>
      </div>
    </>
  )
}
const swap = <T,>(a: T[], i: number, j: number) => { const b = [...a]; [b[i], b[j]] = [b[j], b[i]]; return b }
function hexRgb(h: string) { const n = parseInt((h || '#e11d48').slice(1), 16); return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}` }

/* ---------------- horários ---------------- */
export function Horarios() {
  const { shop, save } = useShop()
  const [days, setDays] = useState<Day[]>(shop.hours.days.map((d) => ({ break_from: '', break_to: '', ...(d as Partial<Day>) }) as Day))
  const [b, setB] = useState<BookingCfg>({ step: 30, notice_hours: 1, ahead_days: 21, cancel_hours: 2, require_confirm: false, show_prices: true, ask_note: true, ...(shop.booking as Partial<BookingCfg>) })
  const setDay = (i: number, p: Partial<Day>) => setDays(days.map((d, j) => (j === i ? { ...d, ...p } : d)))
  function submit() {
    for (const d of days) if (d.open && d.from >= d.to) return toast('Horário de fechar precisa ser depois do de abrir', 'err')
    save({ hours: { days }, booking: { ...b, step: Number(b.step), notice_hours: Number(b.notice_hours), ahead_days: Math.min(60, Math.max(1, Number(b.ahead_days))), cancel_hours: Number(b.cancel_hours) } })
  }
  const copyAll = (i: number) => setDays(days.map((d) => (d.open ? { ...days[i], open: true } : d)))
  return (
    <>
      <PageHead title="Horários" sub="Funcionamento e regras da agenda online." action={<Button onClick={submit}>Salvar horários</Button>} />
      <Card className="mb-5 !p-0">
        {days.map((d, i) => (
          <div key={i} className="grid grid-cols-[110px_1fr] items-center gap-3 border-b border-white/5 p-4 last:border-0 md:grid-cols-[150px_70px_1fr_1fr_auto]">
            <b className="text-white">{WD[i]}</b>
            <div className="md:order-none"><Toggle checked={d.open} onChange={(v) => setDay(i, { open: v })} /></div>
            {d.open ? <>
              <div className="col-span-2 flex items-center gap-2 md:col-span-1"><Input type="time" value={d.from} onChange={(e) => setDay(i, { from: e.target.value })} /><span className="text-zinc-500">às</span><Input type="time" value={d.to} onChange={(e) => setDay(i, { to: e.target.value })} /></div>
              <div className="col-span-2 flex items-center gap-2 md:col-span-1"><span className="shrink-0 text-xs text-zinc-500">Pausa</span><Input type="time" value={d.break_from} onChange={(e) => setDay(i, { break_from: e.target.value })} /><Input type="time" value={d.break_to} onChange={(e) => setDay(i, { break_to: e.target.value })} /></div>
              <button className="col-span-2 text-left text-xs font-semibold text-brand md:col-span-1" onClick={() => copyAll(i)}>Copiar p/ dias abertos</button>
            </> : <span className="col-span-2 text-sm text-zinc-500 md:col-span-3">Fechado</span>}
          </div>
        ))}
      </Card>
      <Card>
        <h2 className="mb-4 text-lg font-bold text-white">Regras do agendamento online</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Intervalo entre horários"><Select value={b.step} onChange={(e) => setB({ ...b, step: Number(e.target.value) })}>{[10, 15, 20, 30, 40, 45, 60].map((v) => <option key={v} value={v}>{v} min</option>)}</Select></Field>
          <Field label="Antecedência mínima (h)" hint="Evita agendamento em cima da hora."><Input type="number" min={0} value={b.notice_hours} onChange={(e) => setB({ ...b, notice_hours: Number(e.target.value) })} /></Field>
          <Field label="Agenda aberta por (dias)"><Input type="number" min={1} max={60} value={b.ahead_days} onChange={(e) => setB({ ...b, ahead_days: Number(e.target.value) })} /></Field>
          <Field label="Cancelar online até (h antes)"><Input type="number" min={0} value={b.cancel_hours} onChange={(e) => setB({ ...b, cancel_hours: Number(e.target.value) })} /></Field>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          <Toggle checked={b.require_confirm} onChange={(v) => setB({ ...b, require_confirm: v })} label="Exigir minha confirmação" hint="Agendamento entra como pendente." />
          <Toggle checked={b.show_prices} onChange={(v) => setB({ ...b, show_prices: v })} label="Mostrar preços" />
          <Toggle checked={b.ask_note} onChange={(v) => setB({ ...b, ask_note: v })} label="Campo de observação" />
        </div>
      </Card>
    </>
  )
}

/* ---------------- configurações ---------------- */
export function Config() {
  const { shop, save } = useShop()
  const [f, setF] = useState({ whatsapp: shop.whatsapp, instagram: shop.instagram, address: shop.address, maps_url: shop.maps_url, locale: shop.locale, currency: shop.currency, timezone: shop.timezone, country_code: shop.country_code, slug: shop.slug })
  const [qr, setQr] = useState('')
  const link = shopUrl(shop.slug)
  useEffect(() => { QRCode.toDataURL(link, { width: 600, margin: 2 }).then(setQr).catch(() => setQr('')) }, [link])
  async function submit() {
    const p: Partial<Shop> = { ...f, slug: slugify(f.slug) }
    if (p.slug !== shop.slug) {
      if ((p.slug || '').length < 3) return toast('Link muito curto', 'err')
      const { data } = await supabase.rpc('slug_available', { p_slug: p.slug })
      if (!data) return toast('Esse link já está em uso', 'err')
      if (!window.confirm(`Mudar o link para /b/${p.slug}? O link antigo para de funcionar.`)) return
    }
    save(p)
  }
  return (
    <>
      <PageHead title="Configurações" sub="Contato, link, idioma, moeda e fuso." action={<Button onClick={submit}>Salvar</Button>} />
      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="grid gap-5">
          <Card><h2 className="mb-4 text-lg font-bold text-white">Contato</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="WhatsApp"><Input value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} /></Field>
              <Field label="Instagram"><Input value={f.instagram} onChange={(e) => setF({ ...f, instagram: e.target.value })} placeholder="@suabarbearia" /></Field>
              <Field label="Endereço" className="sm:col-span-2"><Input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
              <Field label="Link do Google Maps (opcional)" className="sm:col-span-2"><Input value={f.maps_url} onChange={(e) => setF({ ...f, maps_url: e.target.value })} placeholder="https://maps.app.goo.gl/..." /></Field>
            </div></Card>
          <Card><h2 className="mb-4 text-lg font-bold text-white">Região</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Idioma / formato"><Select value={f.locale} onChange={(e) => setF({ ...f, locale: e.target.value })}>{LOCALES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
              <Field label="Moeda" hint={`Exemplo: ${money(45, { locale: f.locale, currency: f.currency })}`}><Select value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })}>{CURRENCIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
              <Field label="Fuso horário"><Select value={f.timezone} onChange={(e) => setF({ ...f, timezone: e.target.value })}>{TIMEZONES.map((t) => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}</Select></Field>
              <Field label="DDI do WhatsApp" hint="55 Brasil · 351 Portugal · 1 EUA"><Input value={f.country_code} onChange={(e) => setF({ ...f, country_code: e.target.value.replace(/\D/g, '') })} /></Field>
            </div></Card>
          <Card><h2 className="mb-4 text-lg font-bold text-white">Link de agendamento</h2>
            <Field label="Endereço" hint="Mudar o link quebra QR codes e posts antigos.">
              <div className="flex items-center rounded-xl border border-white/10 bg-white/5 pl-3.5 text-zinc-500 focus-within:border-brand"><span className="shrink-0 text-sm">{location.host}/b/</span>
                <input className="h-11 w-full bg-transparent pr-3 text-[16px] text-zinc-100 outline-none" value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value.toLowerCase() })} /></div></Field>
          </Card>
          <Card className="flex flex-wrap items-center justify-between gap-3"><span className="text-sm text-zinc-400">Plano: <b className="text-white">{shop.plan === 'trial' ? 'Teste' : shop.plan}</b></span>
            <Button variant="ghost" onClick={() => supabase.auth.signOut().catch((e) => toast(errText(e), 'err'))}><LogOut className="h-4 w-4" />Sair da conta</Button></Card>
        </div>
        <Card className="self-start text-center">
          <h2 className="text-lg font-bold text-white">QR code da agenda</h2>
          <p className="text-sm text-zinc-400">Imprima e cole no espelho e no balcão.</p>
          {qr && <img src={qr} alt="QR code do link" className="mx-auto mt-4 w-56 rounded-xl bg-white p-2" />}
          <div className="mt-3 break-all text-sm text-zinc-300">{link}</div>
          <div className="mt-4 grid gap-2">
            <Button variant="soft" onClick={() => navigator.clipboard.writeText(link).then(() => toast('Link copiado'))}><Copy className="h-4 w-4" />Copiar link</Button>
            {qr && <a href={qr} download={`qr-${shop.slug}.png`}><Button variant="ghost" className="w-full"><Download className="h-4 w-4" />Baixar QR</Button></a>}
          </div>
        </Card>
      </div>
    </>
  )
}
