import { MessageCircle } from 'lucide-react'
import type { Booking, Customer, Messages, Shop } from '../../lib/types'
import { dateLabel, fill, money, shopUrl, toHM, waLink } from '../../lib/utils'

export const DEFAULT_MSG: Messages = {
  client_booked: 'Olá! Acabei de agendar {servico} com {profissional} em {data} às {hora}. Código {codigo}. Nome: {nome}.',
  confirm: 'Olá {nome}! ✂️ Seu horário na {barbearia} está confirmado: {servico} com {profissional}, {data} às {hora}. Código {codigo}.',
  reminder: 'Oi {nome}! Lembrete do seu horário na {barbearia}: {data} às {hora}. Se não puder vir, cancele por aqui: {link}',
  thanks: 'Valeu pela visita, {nome}! 🙌 Você tem {selos} de {meta} selos no cartão fidelidade. Próximo horário: {link}',
  comeback: 'Sentimos sua falta, {nome}! Já faz um tempo desde o último corte. Bora agendar? {link}',
  promo: '{nome}, tem promoção na {barbearia}! Confira e agende: {link}',
}
export const MSG_LABEL: Record<keyof Messages, string> = {
  client_booked: 'Cliente → barbearia (após agendar)', confirm: 'Confirmação', reminder: 'Lembrete',
  thanks: 'Agradecimento pós-atendimento', comeback: 'Sentimos sua falta', promo: 'Divulgar promoção',
}

export function vars(shop: Shop, b?: Partial<Booking> | null, c?: Partial<Customer> | null) {
  const first = (b?.customer_name || c?.name || '').split(' ')[0]
  return {
    nome: first, nome_completo: b?.customer_name || c?.name || '', servico: b?.service_name || '', profissional: b?.professional_name || '',
    data: b?.date ? dateLabel(b.date, shop.locale) : '', hora: b?.start_min != null ? toHM(b.start_min) : '', codigo: b?.code || '',
    valor: b?.total != null ? money(b.total, shop) : '', barbearia: shop.name, link: shopUrl(shop.slug),
    selos: c?.stamps ?? '', meta: shop.loyalty?.visits ?? '',
  }
}
export const msg = (shop: Shop, key: keyof Messages) => shop.messages?.[key] || DEFAULT_MSG[key]

export function WaBtn({ shop, phone, tpl, v, label }: { shop: Shop; phone: string; tpl: keyof Messages; v: Record<string, string | number | undefined>; label: string }) {
  return (
    <a href={waLink(phone, fill(msg(shop, tpl), v), shop.country_code)} target="_blank" rel="noopener"
      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600/15 px-3 text-sm font-bold text-emerald-300 hover:bg-emerald-600/25">
      <MessageCircle className="h-4 w-4" />{label}
    </a>
  )
}

export const STATUS: Record<Booking['status'], { label: string; cls: string }> = {
  pendente: { label: 'Pendente', cls: 'bg-amber-500/15 text-amber-300' },
  confirmado: { label: 'Confirmado', cls: 'bg-sky-500/15 text-sky-300' },
  concluido: { label: 'Concluído', cls: 'bg-emerald-500/15 text-emerald-300' },
  faltou: { label: 'Faltou', cls: 'bg-red-500/15 text-red-300' },
  cancelado: { label: 'Cancelado', cls: 'bg-zinc-500/20 text-zinc-400' },
}
