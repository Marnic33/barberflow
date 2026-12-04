import type { Busy, Day, Professional, Service, Shop } from './types'

export const WD = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
export const WDs = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

export const toMin = (t?: string | null) => {
  if (!t) return null
  const [h, m] = t.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}
export const toHM = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const parseYmd = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const addDays = (s: string, n: number) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d) }
export const digits = (s?: string | null) => String(s || '').replace(/\D/g, '')

export function money(v: number, shop?: Pick<Shop, 'locale' | 'currency'> | null) {
  try { return Number(v || 0).toLocaleString(shop?.locale || 'pt-BR', { style: 'currency', currency: shop?.currency || 'BRL' }) }
  catch { return `${shop?.currency || ''} ${Number(v || 0).toFixed(2)}` }
}
export function dateLabel(s: string, locale = 'pt-BR', opts: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'short' }) {
  const t = parseYmd(s).toLocaleDateString(locale, opts)
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** data e minuto atuais no fuso da barbearia */
export function nowIn(tz: string) {
  try {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date()).reduce<Record<string, string>>((a, x) => ({ ...a, [x.type]: x.value }), {})
    return { date: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) }
  } catch { const d = new Date(); return { date: ymd(d), min: d.getHours() * 60 + d.getMinutes() } }
}

export function phoneFmt(s: string) {
  const d = digits(s)
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return d
}
export function waNumber(phone: string, cc = '55') {
  const d = digits(phone)
  if (!d) return ''
  return d.length <= 11 ? cc + d : d
}
export const waLink = (phone: string, text: string, cc = '55') => {
  const n = waNumber(phone, cc)
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`
}
export function fill(tpl: string, vars: Record<string, string | number | undefined>) {
  return (tpl || '').replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? '').toString())
}
export const shopUrl = (slug: string) => `${location.origin}/b/${slug}`
export const safeHttps = (u?: string | null) => (u && /^https:\/\//i.test(u) ? u : '')

export function hexToRgb(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '')
  if (!m) return '225 29 72'
  const n = parseInt(m[1], 16)
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`
}

export const proDoes = (p: Professional, serviceId: string) => !p.service_ids || p.service_ids.length === 0 || p.service_ids.includes(serviceId)

/** horários livres de um dia (o servidor valida de novo ao gravar) */
export function freeSlots(shop: Shop, date: string, svc: Service, pros: Professional[], proId: string | 'any', busy: Busy) {
  const dow = parseYmd(date).getDay()
  const day: Day | undefined = shop.hours.days[dow]
  if (!day?.open) return []
  const open = toMin(day.from)!, close = toMin(day.to)!
  const bf = toMin(day.break_from), bt = toMin(day.break_to)
  const step = Math.max(5, Number(shop.booking.step) || 30), dur = svc.duration_min
  const now = nowIn(shop.timezone)
  const minStart = date === now.date ? now.min + (Number(shop.booking.notice_hours) || 0) * 60 : date < now.date ? 1e9 : -1
  const cands = pros.filter((p) => (proId === 'any' || p.id === proId) && proDoes(p, svc.id) && !p.days_off?.includes(dow))
  const bks = busy.bookings.filter((b) => b.d === date)
  const blks = busy.blocks.filter((b) => b.d === date)
  const ov = (s: number, e: number, t: number) => t < e && s < t + dur
  if (blks.some((b) => !b.p && b.s == null)) return []
  const out: { t: number; free: string[] }[] = []
  for (let t = open; t + dur <= close; t += step) {
    if (t < minStart) continue
    if (bf != null && bt != null && bt > bf && t < bt && t + dur > bf) continue
    if (blks.some((b) => !b.p && b.s != null && ov(b.s, b.e ?? 1440, t))) continue
    const free = cands.filter((p) =>
      !bks.some((b) => b.p === p.id && ov(b.s, b.s + b.m, t)) &&
      !blks.some((b) => b.p === p.id && (b.s == null || ov(b.s, b.e ?? 1440, t))),
    )
    if (free.length) out.push({ t, free: free.map((p) => p.id) })
  }
  return out
}

export const initials = (n: string) => n.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?'
export const HUES = ['#e11d48', '#2563eb', '#059669', '#d97706', '#7c3aed', '#0891b2']

export const CURRENCIES = [
  ['BRL', 'Real (R$)'], ['USD', 'Dólar (US$)'], ['EUR', 'Euro (€)'], ['GBP', 'Libra (£)'], ['ARS', 'Peso argentino'],
  ['CLP', 'Peso chileno'], ['COP', 'Peso colombiano'], ['MXN', 'Peso mexicano'], ['PYG', 'Guarani'], ['UYU', 'Peso uruguaio'],
  ['PEN', 'Sol peruano'], ['AOA', 'Kwanza'], ['MZN', 'Metical'], ['CAD', 'Dólar canadense'], ['AUD', 'Dólar australiano'],
]
export const LOCALES = [['pt-BR', 'Português (Brasil)'], ['pt-PT', 'Português (Portugal)'], ['es-ES', 'Español'], ['en-US', 'English (US)'], ['en-GB', 'English (UK)'], ['fr-FR', 'Français'], ['it-IT', 'Italiano'], ['de-DE', 'Deutsch']]
export const TIMEZONES = ['America/Sao_Paulo', 'America/Manaus', 'America/Cuiaba', 'America/Belem', 'America/Fortaleza', 'America/Recife', 'America/Noronha', 'America/Rio_Branco', 'America/Porto_Velho', 'America/Boa_Vista', 'America/Argentina/Buenos_Aires', 'America/Santiago', 'America/Bogota', 'America/Lima', 'America/Mexico_City', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'America/Asuncion', 'America/Montevideo', 'Europe/Lisbon', 'Europe/London', 'Europe/Madrid', 'Europe/Paris', 'Europe/Rome', 'Africa/Luanda', 'Africa/Maputo', 'Asia/Tokyo', 'Australia/Sydney']

export const slugify = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)
