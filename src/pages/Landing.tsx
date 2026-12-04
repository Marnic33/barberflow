import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, CalendarCheck, Gift, Megaphone, MessageCircle, Palette, Percent, Users, BarChart3 } from 'lucide-react'
import { Pole } from '../components/ui'
import { supabase } from '../lib/supabase'
import type { Plan, PlatformSettings } from '../lib/types'
import { money, waLink } from '../lib/utils'

const FEATURES = [
  [CalendarCheck, 'Agenda online 24h', 'O cliente escolhe serviço, barbeiro e horário pelo link. Sem conflito de horário.'],
  [MessageCircle, 'WhatsApp com 1 toque', 'Confirmação, lembrete, agradecimento e "sentimos sua falta" com mensagens prontas.'],
  [Gift, 'Cartão fidelidade', 'A cada X cortes, o cliente ganha o prêmio que você definir. Desconto aplicado sozinho.'],
  [Percent, 'Promoções e cupons', 'Desconto por dia da semana, horário vazio (happy hour) ou cupom.'],
  [Palette, 'Sua marca', 'Logo, capa, cor e tema claro ou escuro. Link próprio da barbearia.'],
  [Megaphone, 'Espaço de propaganda', 'Banners para produtos, parceiros ou combos, controlados no painel.'],
  [Users, 'Clientes e equipe', 'Histórico, ticket médio, comissão e folgas por profissional.'],
  [BarChart3, 'Relatórios', 'Faturamento por período, serviço e barbeiro. Taxa de faltas.'],
] as const

export default function Landing() {
  const [plans, setPlans] = useState<Plan[]>([])
  const [cfg, setCfg] = useState<PlatformSettings | null>(null)
  useEffect(() => {
    supabase.from('plans').select('*').eq('active', true).order('sort').then(({ data }) => setPlans((data as Plan[]) || []))
    supabase.from('platform_settings').select('*').eq('id', 1).maybeSingle().then(({ data }) => setCfg(data as PlatformSettings))
  }, [])
  return (
    <div className="min-h-screen bg-[#0b0b0d] text-zinc-200">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <div className="flex items-center gap-2 font-display text-2xl text-white"><img src="/favicon.svg" alt="" className="h-8 w-8" />BarberFlow</div>
        <Link to="/admin" className="rounded-full bg-white px-4 py-2 text-sm font-bold text-zinc-900">Entrar</Link>
      </header>
      <section className="mx-auto grid max-w-6xl items-center gap-8 px-5 pb-12 pt-6 md:grid-cols-[1.2fr_.8fr]">
        <div>
          <h1 className="font-display text-5xl leading-[1.02] text-white sm:text-7xl">A agenda da sua barbearia no bolso do cliente.</h1>
          <p className="mt-5 max-w-xl text-lg text-zinc-400">Link de agendamento, painel do barbeiro, WhatsApp, fidelidade e promoções. Em português, real, euro ou a moeda que você usa.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/admin?novo=1" className="inline-flex h-14 items-center rounded-2xl bg-brand px-7 font-bold text-white">Criar minha barbearia</Link>
            <Link to="/admin" className="inline-flex h-14 items-center rounded-2xl border border-white/15 px-7 font-bold text-white">Já tenho conta</Link>
          </div>
        </div>
        <div className="relative h-[340px] sm:h-[440px]"><Pole className="absolute inset-0 h-full w-full" /></div>
      </section>
      <section className="border-t border-white/10 bg-zinc-950">
        <div className="mx-auto grid max-w-6xl gap-4 px-5 py-14 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(([Icon, t, d]) => (
            <div key={t} className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5">
              <Icon className="h-6 w-6 text-brand" />
              <h3 className="mt-3 font-bold text-white">{t}</h3>
              <p className="mt-1 text-sm text-zinc-400">{d}</p>
            </div>
          ))}
        </div>
      </section>
      {plans.length > 0 && (
        <section id="precos" className="mx-auto max-w-6xl px-5 py-14">
          <h2 className="font-display text-4xl text-white sm:text-5xl">Preço justo, sem fidelidade</h2>
          <p className="mt-2 text-zinc-400">{cfg?.trial_days ? `${cfg.trial_days} dias grátis para testar tudo. ` : ''}Sem cartão para começar. Cancele quando quiser.</p>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {plans.map((p) => (
              <div key={p.id} className={`rounded-3xl border p-6 ${p.id === 'pro' ? 'border-brand bg-brand/10' : 'border-white/10 bg-zinc-900/60'}`}>
                <h3 className="font-display text-3xl text-white">{p.name}</h3>
                <div className="mt-2 flex items-baseline gap-1"><span className="font-display text-5xl text-white">{money(p.price_month)}</span><span className="text-zinc-400">/mês</span></div>
                <p className="text-sm text-zinc-400">ou {money(p.price_year)} por ano</p>
                <ul className="mt-4 grid gap-2">{(p.features || []).map((f) => <li key={f} className="flex gap-2 text-zinc-300"><Check className="h-5 w-5 shrink-0 text-brand" />{f}</li>)}</ul>
                <Link to="/admin?novo=1" className="mt-6 flex h-12 items-center justify-center rounded-xl bg-brand font-bold text-white">Começar teste grátis</Link>
              </div>
            ))}
          </div>
          {cfg?.sales_whatsapp && <a href={waLink(cfg.sales_whatsapp, cfg.sales_message || 'Olá! Quero conhecer o BarberFlow.')} target="_blank" rel="noopener" className="mt-6 inline-flex h-12 items-center rounded-xl border border-white/15 px-5 font-bold text-white">Prefere falar com a gente? Chame no WhatsApp</a>}
        </section>
      )}
      <footer className="px-5 py-8 text-center text-sm text-zinc-500">BarberFlow</footer>
    </div>
  )
}
