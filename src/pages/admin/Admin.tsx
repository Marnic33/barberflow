import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation, useSearchParams } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { BarChart3, CalendarDays, Copy, CreditCard, ExternalLink, Gift, LogOut, Megaphone, MessageCircle, Palette, Scissors, Settings, Shield, Tag, Users, UserSquare2, Clock } from 'lucide-react'
import { supabase, errText } from '../../lib/supabase'
import type { Shop } from '../../lib/types'
import { hexToRgb, nowIn, parseYmd, shopUrl, slugify } from '../../lib/utils'
import { Button, Card, Field, Input, toast } from '../../components/ui'
import Agenda from './Agenda'
import Clientes from './Clientes'
import { Servicos, Equipe } from './Catalog'
import { Promocoes, Fidelidade, Propaganda, Mensagens } from './Marketing'
import { Aparencia, Horarios, Config } from './Settings'
import Relatorios from './Relatorios'
import Assinatura from './Assinatura'

type Ctx = { shop: Shop; save: (p: Partial<Shop>) => Promise<boolean>; reload: () => Promise<void>; isSuper: boolean }
const ShopCtx = createContext<Ctx | null>(null)
export const useShop = () => useContext(ShopCtx)!

const NAV = [
  ['agenda', 'Agenda', CalendarDays], ['clientes', 'Clientes', Users], ['servicos', 'Serviços', Scissors],
  ['equipe', 'Equipe', UserSquare2], ['horarios', 'Horários', Clock], ['promocoes', 'Promoções', Tag],
  ['fidelidade', 'Fidelidade', Gift], ['whatsapp', 'WhatsApp', MessageCircle], ['propaganda', 'Propaganda', Megaphone],
  ['aparencia', 'Aparência', Palette], ['relatorios', 'Relatórios', BarChart3], ['assinatura', 'Assinatura', CreditCard], ['config', 'Configurações', Settings],
] as const

export default function Admin() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [shop, setShop] = useState<Shop | null | undefined>(undefined)
  const [isSuper, setIsSuper] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const load = useCallback(async () => {
    const uid = (await supabase.auth.getUser()).data.user?.id
    supabase.from('platform_admins').select('user_id').eq('user_id', uid || '').maybeSingle().then(({ data }) => setIsSuper(Boolean(data)))
    const { data, error } = await supabase.from('shops').select('*, shop_status').eq('owner_id', uid || '').order('created_at').limit(1)
    if (error) { toast(errText(error), 'err'); setShop(null); return }
    setShop((data?.[0] as Shop) || null)
  }, [])
  useEffect(() => { if (session) load(); else if (session === null) setShop(undefined) }, [session, load])
  useEffect(() => { if (shop) document.documentElement.style.setProperty('--brand', hexToRgb(shop.theme?.primary)) }, [shop])

  const save = async (p: Partial<Shop>) => {
    if (!shop) return false
    const { data, error } = await supabase.from('shops').update(p).eq('id', shop.id).select('*, shop_status').single()
    if (error) { toast(errText(error), 'err'); return false }
    setShop(data as Shop); toast('Salvo'); return true
  }

  if (session === undefined) return <Splash />
  if (!session) return <Login />
  if (shop === undefined) return <Splash />
  if (!shop) return <Onboarding userName={session.user.user_metadata?.name || ''} onDone={load} />

  return (
    <ShopCtx.Provider value={{ shop, save, reload: load, isSuper }}>
      <Layout>
        <Routes>
          <Route index element={<Navigate to="agenda" replace />} />
          <Route path="agenda" element={<Agenda />} />
          <Route path="clientes" element={<Clientes />} />
          <Route path="servicos" element={<Servicos />} />
          <Route path="equipe" element={<Equipe />} />
          <Route path="horarios" element={<Horarios />} />
          <Route path="promocoes" element={<Promocoes />} />
          <Route path="fidelidade" element={<Fidelidade />} />
          <Route path="whatsapp" element={<Mensagens />} />
          <Route path="propaganda" element={<Propaganda />} />
          <Route path="aparencia" element={<Aparencia />} />
          <Route path="relatorios" element={<Relatorios />} />
          <Route path="config" element={<Config />} />
          <Route path="assinatura" element={<Assinatura />} />
          <Route path="*" element={<Navigate to="agenda" replace />} />
        </Routes>
      </Layout>
    </ShopCtx.Provider>
  )
}

function BillingBanner() {
  const { shop } = useShop()
  const st = shop.shop_status
  const today = nowIn(shop.timezone).date
  const left = shop.trial_ends_at ? Math.round((parseYmd(shop.trial_ends_at).getTime() - parseYmd(today).getTime()) / 864e5) : 0
  if (st === 'ativa' || !st) return null
  if (st === 'teste' && left > 7) return null
  const msg = st === 'teste' ? `Teste grátis: ${left <= 0 ? 'termina hoje' : `faltam ${left} dia(s)`}. Assine para não parar a agenda online.`
    : st === 'atrasada' ? 'Pagamento em atraso. A agenda online será pausada em breve.'
    : st === 'suspensa' ? 'Conta suspensa. Fale com o suporte do BarberFlow.'
    : 'Agenda online pausada: a assinatura venceu. Seus dados estão guardados.'
  const red = st !== 'teste'
  return (
    <div className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${red ? 'border-red-500/30 bg-red-500/10 text-red-200' : 'border-amber-500/30 bg-amber-500/10 text-amber-200'}`}>
      <span className="font-semibold">{msg}</span>
      {st !== 'suspensa' && <NavLink to="/admin/assinatura" className="rounded-xl bg-white px-4 py-2 text-sm font-bold text-zinc-900">Assinar agora</NavLink>}
    </div>
  )
}

const Splash = () => <div className="grid min-h-screen place-items-center text-zinc-500">Carregando…</div>

function Layout({ children }: { children: React.ReactNode }) {
  const { shop, isSuper } = useShop()
  const loc = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])
  const link = shopUrl(shop.slug)
  const copy = () => navigator.clipboard.writeText(link).then(() => toast('Link copiado'), () => toast(link))
  return (
    <div className="min-h-screen bg-[#0b0b0d] lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="sticky top-0 z-30 border-b border-white/10 bg-[#0e0e11]/95 backdrop-blur lg:h-screen lg:border-b-0 lg:border-r lg:overflow-y-auto">
        <div className="flex items-center gap-3 px-4 py-3 lg:py-5">
          {shop.logo_url ? <img src={shop.logo_url} alt="" className="h-10 w-10 rounded-xl object-cover" /> : <img src="/favicon.svg" alt="" className="h-10 w-10" />}
          <div className="flex-1"><div className="truncate font-bold text-white">{shop.name}</div><div className="truncate text-xs text-zinc-500">/{shop.slug}</div></div>
          <a href={link} target="_blank" rel="noopener" className="grid h-10 w-10 place-items-center rounded-xl bg-white/5 lg:hidden" aria-label="Abrir página"><ExternalLink className="h-5 w-5" /></a>
        </div>
        <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:pb-6">
          {NAV.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} className={({ isActive }) => `flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold ${isActive ? 'bg-brand text-white' : 'text-zinc-400 hover:bg-white/5 hover:text-white'}`}>
              <Icon className="h-[18px] w-[18px]" />{label}
            </NavLink>
          ))}
          <div className="hidden lg:mt-4 lg:grid lg:gap-2 lg:border-t lg:border-white/10 lg:pt-4">
            <a href={link} target="_blank" rel="noopener" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold text-zinc-300 hover:bg-white/5"><ExternalLink className="h-[18px] w-[18px]" />Ver página do cliente</a>
            <button onClick={copy} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] font-semibold text-zinc-300 hover:bg-white/5"><Copy className="h-[18px] w-[18px]" />Copiar link</button>
            {isSuper && <a href="/super" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold text-amber-300 hover:bg-white/5"><Shield className="h-[18px] w-[18px]" />Painel SaaS</a>}
            <button onClick={() => supabase.auth.signOut()} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] font-semibold text-zinc-500 hover:bg-white/5"><LogOut className="h-[18px] w-[18px]" />Sair</button>
          </div>
        </nav>
      </aside>
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-10"><BillingBanner />{children}</main>
    </div>
  )
}

function Login() {
  const [params] = useSearchParams()
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>(params.get('novo') ? 'up' : 'in')
  const [f, setF] = useState({ name: '', email: '', pass: '' })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg('')
    try {
      if (mode === 'in') {
        const { error } = await supabase.auth.signInWithPassword({ email: f.email, password: f.pass }); if (error) throw error
      } else if (mode === 'up') {
        if (f.pass.length < 6) throw new Error('A senha precisa de pelo menos 6 caracteres.')
        const { data, error } = await supabase.auth.signUp({ email: f.email, password: f.pass, options: { data: { name: f.name }, emailRedirectTo: `${location.origin}/admin` } })
        if (error) throw error
        if (!data.session) setMsg('Conta criada! Abra o e-mail de confirmação e depois entre aqui.')
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(f.email, { redirectTo: `${location.origin}/admin` }); if (error) throw error
        setMsg('Enviamos um link para redefinir a senha.')
      }
    } catch (err) { toast(errText(err), 'err') }
    setBusy(false)
  }
  return (
    <div className="grid min-h-screen place-items-center p-5">
      <Card className="w-full max-w-md">
        <a href="/" className="flex items-center gap-2 font-display text-2xl text-white"><img src="/favicon.svg" alt="" className="h-8 w-8" />BarberFlow</a>
        <h1 className="mt-6 text-2xl font-bold text-white">{mode === 'in' ? 'Entrar no painel' : mode === 'up' ? 'Criar conta da barbearia' : 'Recuperar senha'}</h1>
        <form onSubmit={submit} className="mt-5 grid gap-4">
          {mode === 'up' && <Field label="Seu nome"><Input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>}
          <Field label="E-mail"><Input type="email" required autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          {mode !== 'reset' && <Field label="Senha"><Input type="password" required autoComplete={mode === 'up' ? 'new-password' : 'current-password'} value={f.pass} onChange={(e) => setF({ ...f, pass: e.target.value })} /></Field>}
          <Button size="lg" loading={busy}>{mode === 'in' ? 'Entrar' : mode === 'up' ? 'Criar conta' : 'Enviar link'}</Button>
        </form>
        {msg && <p className="mt-4 rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-300">{msg}</p>}
        <div className="mt-5 flex flex-wrap justify-between gap-2 text-sm">
          {mode !== 'in' && <button className="font-semibold text-brand" onClick={() => setMode('in')}>Já tenho conta</button>}
          {mode !== 'up' && <button className="font-semibold text-brand" onClick={() => setMode('up')}>Criar conta</button>}
          {mode === 'in' && <button className="text-zinc-400" onClick={() => setMode('reset')}>Esqueci a senha</button>}
        </div>
      </Card>
    </div>
  )
}

const RESERVED = ['admin', 'api', 'b', 'app', 'login', 'www', 'barberflow']
function Onboarding({ userName, onDone }: { userName: string; onDone: () => void }) {
  const [f, setF] = useState({ name: '', slug: '', whatsapp: '', pro: userName })
  const [touched, setTouched] = useState(false)
  const [avail, setAvail] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (f.slug.length < 3) { setAvail(null); return }
    const t = setTimeout(async () => { const { data } = await supabase.rpc('slug_available', { p_slug: f.slug }); setAvail(Boolean(data) && !RESERVED.includes(f.slug)) }, 350)
    return () => clearTimeout(t)
  }, [f.slug])
  async function create(e: React.FormEvent) {
    e.preventDefault()
    if (!avail) return toast('Escolha um link disponível', 'err')
    setBusy(true)
    const { data: u } = await supabase.auth.getUser()
    const { data: s, error } = await supabase.from('shops').insert({ owner_id: u.user!.id, name: f.name.trim(), slug: f.slug, whatsapp: f.whatsapp, tagline: 'Corte, barba e acabamento no capricho.' }).select().single()
    if (error) { setBusy(false); return toast(errText(error), 'err') }
    await supabase.from('services').insert([
      { shop_id: s.id, name: 'Corte', duration_min: 30, price: 45, sort: 1 },
      { shop_id: s.id, name: 'Barba', duration_min: 30, price: 35, sort: 2 },
      { shop_id: s.id, name: 'Corte + barba', duration_min: 60, price: 70, sort: 3, description: 'O combo da casa' },
    ])
    await supabase.from('professionals').insert({ shop_id: s.id, name: f.pro.trim() || 'Barbeiro', role: 'Barbeiro', sort: 1 })
    toast('Barbearia criada!'); onDone()
  }
  return (
    <div className="grid min-h-screen place-items-center p-5">
      <Card className="w-full max-w-lg">
        <h1 className="font-display text-4xl text-white">Vamos montar sua barbearia</h1>
        <p className="mt-1 text-zinc-400">Leva 1 minuto. Tudo pode ser mudado depois no painel.</p>
        <form onSubmit={create} className="mt-6 grid gap-4">
          <Field label="Nome da barbearia"><Input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value, slug: touched ? f.slug : slugify(e.target.value) })} placeholder="Ex.: Navalha Fina" /></Field>
          <Field label="Link de agendamento" hint={avail === false ? <span className="text-red-400">Esse link já está em uso.</span> : avail ? <span className="text-emerald-400">Disponível ✓</span> : 'Letras minúsculas, números e hífen.'}>
            <div className="flex items-center rounded-xl border border-white/10 bg-white/5 pl-3.5 text-zinc-500 focus-within:border-brand">
              <span className="shrink-0 text-sm">{location.host}/b/</span>
              <input required className="h-11 w-full bg-transparent pr-3 text-[16px] text-zinc-100 outline-none" value={f.slug} onChange={(e) => { setTouched(true); setF({ ...f, slug: slugify(e.target.value) }) }} />
            </div>
          </Field>
          <Field label="WhatsApp da barbearia" hint="Com DDD. É para onde o cliente manda a confirmação."><Input inputMode="tel" value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} placeholder="(11) 90000-0000" /></Field>
          <Field label="Seu nome (primeiro profissional)"><Input value={f.pro} onChange={(e) => setF({ ...f, pro: e.target.value })} /></Field>
          <Button size="lg" loading={busy}>Criar barbearia</Button>
        </form>
        <button className="mt-4 text-sm text-zinc-500" onClick={() => supabase.auth.signOut()}>Sair</button>
      </Card>
    </div>
  )
}
